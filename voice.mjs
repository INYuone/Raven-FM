import {execFile,spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('.',import.meta.url))
const qwenPython=join(root,'.qwen-env','bin','python')
const qwenWorkerScript=join(root,'qwen-tts-worker.py')

const designModel=join(root,'.qwen-design')
// 4.1.1 起英文固定为调音台「沉声小少爷 Velvet Prince」，种子 77 让沉稳音色在长短句里更稳定。
const kuroStyle='23岁左右的女生，标准普通话，中高音清亮干净，声线通透，实声为主。像一位松弛的年轻电台主播，语速中等，吐字利落，带着若有若无的笑意。尾音偶尔轻轻上挑，流露出一点小得意和俏皮的劲儿，聪明、不端着，也绝不甜腻。'
const englishStyle='Male, 23, standard American English. A young adult with a clear light-medium tenor that sits lower and deeper in the chest; full, warm, rounded low-mid resonance, smooth velvety weight, yet still neat and articulate, never muddy and never sluggish. Confident, proud and a little spoiled, a young prince with a playful teasing streak; crisp consonants and a smug little lilt on stressed words, and a low flustered huff when caught caring. Lower speaking pitch, never shrill, never nasal, never squeaky. Moderate, alert pace, relaxed but lively, never sleepy.'
const englishSeed=77
const sayVoices=new Map([['samantha','Samantha']])
const enSceneTones=new Set(['黄昏','夜晚','白天','雨天','雪天'])

const ready=model=>existsSync(qwenPython)&&existsSync(join(model,'model.safetensors'))&&existsSync(qwenWorkerScript)
export const qwenReady=ready(designModel)

function cleanLine(line){
 // Only send words to the voice model. Keep the original bubble text intact.
 return line.replace(/[（(【\[<*]\s*(?:[轻微浅低偷大苦含干傻忍一]*笑(?:了|着|声|一声|一下|起来)?|带笑|笑着说|停顿|叹气|咯咯笑|laugh(?:s|ing|ter)?|chuckles?|giggles?|pause)\s*[）)】\]>*]/giu,' ')
  .replace(/(?:哈{2,}|嘿{2,}|嘻{2,}|咯{3,}|\b(?:ha){2,}\b)[，,。！!…～~\s]*/giu,' ')
  .replace(/[\[\]\p{Cc}\p{Extended_Pictographic}\uFE0F\u200D]/gu,' ')
  .replace(/\s+/g,' ').trim()
}

function isAbort(err,signal){
 return !!(signal?.aborted||err?.name==='AbortError'||err?.code==='ABORT_ERR')
}

function abortError(){
 return Object.assign(new Error('aborted'),{name:'AbortError',code:'ABORT_ERR'})
}

function checkWav(wav){
 if(!Buffer.isBuffer(wav)||wav.length<128||wav.toString('ascii',0,4)!=='RIFF')throw new Error('invalid wav')
 return wav
}

async function runMacSay({line,voice,rate},signal){
 let dir
 try{
  dir=await mkdtemp(join(tmpdir(),'raven-voice-'))
  const out=join(dir,'clip.wav')
  await new Promise((resolve,reject)=>{
   const child=execFile('/usr/bin/say',['-v',sayVoices.get(voice),'-r',String(rate),'-o',out,'--file-format=WAVE','--data-format=LEI16@22050'],{signal,timeout:5000},err=>err?reject(err):resolve())
   child.stdin.on('error',reject)
   child.stdin.end(line)
  })
  return checkWav(await readFile(out))
 }finally{
  if(dir)await rm(dir,{recursive:true,force:true})
 }
}

class QwenWorker{
 constructor({python=qwenPython,model=designModel,script=qwenWorkerScript,idleMs=600000,bootTimeoutMs=45000,reqTimeoutMs=25000}={}){
  this.python=python
  this.model=model
  this.script=script
  this.idleMs=idleMs
  this.bootTimeoutMs=bootTimeoutMs
  this.reqTimeoutMs=reqTimeoutMs
  this.proc=null
  this.readyPromise=null
  this.pending=null
  this.chain=Promise.resolve()
  this.seq=0
  this.idleTimer=null
  process.once('exit',()=>this.close())
 }
 clearIdle(){
  if(this.idleTimer){clearTimeout(this.idleTimer);this.idleTimer=null}
 }
 armIdle(){
  this.clearIdle()
  if(!this.proc)return
  this.idleTimer=setTimeout(()=>this.close(),this.idleMs)
  this.idleTimer.unref?.()
 }
 close(){
  this.clearIdle()
  const proc=this.proc
  this.proc=null
  this.readyPromise=null
  const pending=this.pending
  this.pending=null
  if(pending)pending.reject(new Error('worker closed'))
  if(proc&&!proc.killed){
   try{proc.stdin.end()}catch{}
   try{proc.kill('SIGTERM')}catch{}
  }
 }
 ensureReady(){
  if(this.readyPromise)return this.readyPromise
  const proc=spawn(this.python,['-u',this.script,this.model],{stdio:['pipe','pipe','pipe']})
  this.proc=proc
  const rl=createInterface({input:proc.stdout})
  this.readyPromise=new Promise((resolve,reject)=>{
   let settled=false
   const timer=setTimeout(()=>{
    if(settled)return
    settled=true
    this.close()
    reject(new Error('qwen boot timeout'))
   },this.bootTimeoutMs)
   timer.unref?.()
   const fail=err=>{
    clearTimeout(timer)
    if(!settled){settled=true;reject(err)}
    if(this.proc!==proc)return
    const cur=this.pending
    this.pending=null
    if(cur)cur.reject(err)
    if(this.proc===proc){this.proc=null;this.readyPromise=null}
    this.clearIdle()
   }
   proc.on('error',fail)
   proc.on('exit',code=>fail(new Error(`qwen worker exited (${code??'signal'})`)))
   rl.on('line',raw=>{
    let msg
    try{msg=JSON.parse(raw)}catch{return}
    if(msg.ready&&!settled){
     settled=true
     clearTimeout(timer)
     resolve()
     return
    }
    const cur=this.pending
    if(cur&&msg.id===cur.id){
     this.pending=null
     if(msg.ok)cur.resolve(msg)
     else cur.reject(new Error(msg.error||'qwen synthesis failed'))
    }
   })
  })
  return this.readyPromise
 }
 async synthesize({line,speaker,language,instruct,seed},signal){
  if(signal?.aborted)throw abortError()
  let abortReject=null
  const aborted=signal?new Promise((_,reject)=>{
   abortReject=reject
   if(signal.aborted)return reject(abortError())
   signal.addEventListener('abort',()=>reject(abortError()),{once:true})
  }):null
  const work=this.chain.then(async()=>{
   if(signal?.aborted)throw abortError()
   let dir
   try{
    this.clearIdle()
    await this.ensureReady()
    if(signal?.aborted)throw abortError()
    dir=await mkdtemp(join(tmpdir(),'raven-qwen-'))
    const out=join(dir,'clip.wav')
    const id=++this.seq
    await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>{
      if(this.pending?.id===id){this.pending=null}
      this.close()
      reject(new Error('qwen synthesis timeout'))
     },line.length>120?Math.max(this.reqTimeoutMs,60000):this.reqTimeoutMs)
     timer.unref?.()
     this.pending={
      id,
      resolve:v=>{clearTimeout(timer);resolve(v)},
      reject:e=>{clearTimeout(timer);reject(e)}
     }
     try{
      this.proc.stdin.write(JSON.stringify({id,text:line,speaker,language,instruct,seed,output:out})+'\n')
     }catch(err){
      clearTimeout(timer)
      this.pending=null
      this.close()
      reject(err)
     }
    })
    if(signal?.aborted)throw abortError()
    return checkWav(await readFile(out))
   }finally{
    this.armIdle()
    if(dir)await rm(dir,{recursive:true,force:true})
   }
  })
  this.chain=work.then(()=>{},()=>{})
  return aborted?Promise.race([work,aborted]):work
 }
}

const defaultWorker=new QwenWorker({model:designModel})

export function warmupVoice(){
 if(!qwenReady)return
 defaultWorker.ensureReady().then(()=>defaultWorker.armIdle()).catch(()=>{})
}

export function shutdownVoice(){
 defaultWorker.close()
}

export function createVoiceRenderer({
 qwenAvailable=()=>qwenReady,
 runQwen=(req,signal)=>defaultWorker.synthesize(req,signal),
 runSay=runMacSay,
 cacheSize=24
}={}){
 let busy=0
 const cache=new Map()
 function cacheGet(key){
  if(!cache.has(key))return null
  const val=cache.get(key)
  cache.delete(key);cache.set(key,val)
  return val
 }
 function cacheSet(key,val){
  if(cacheSize<=0)return
  if(cache.has(key))cache.delete(key)
  cache.set(key,val)
  if(cache.size>cacheSize)cache.delete(cache.keys().next().value)
 }
 async function renderVoiceWithMeta({line,voice,scene},signal){
  if(voice==='qwen:aiden')voice='qwen:grain' // Already-open 4.0.2 clients
  const rate=190
  if(typeof line!=='string'||!line.trim()||line.length>260||!["qwen:kuro","qwen:grain"].includes(voice)||(scene!==undefined&&!enSceneTones.has(scene)))
   throw Object.assign(new Error('invalid voice input'),{status:400})
  const text=cleanLine(line)
  if(!text||!/[\p{L}\p{N}]/u.test(text))throw Object.assign(new Error('empty line'),{status:400})
  const english=voice==='qwen:grain'&&!/[一-鿿]/.test(text)
  const cacheKey=JSON.stringify([english,text])
  const hit=cacheGet(cacheKey)
  if(hit)return hit
  if(busy>=2)throw Object.assign(new Error('voice busy'),{status:409})
  busy++
  try{
   if(qwenAvailable(english)){
    try{
     const instruct=english?englishStyle:kuroStyle
     const wav=await runQwen({line:text,speaker:'design',language:english?'english':'chinese',instruct,seed:english?englishSeed:42},signal)
     if(signal?.aborted)throw abortError()
     const out={wav:checkWav(wav),engine:'qwen'}
     cacheSet(cacheKey,out)
     return out
    }catch(err){
     if(isAbort(err,signal))throw err
     if(!english)throw Object.assign(err,{status:503})
    }
   }
   if(!english)throw Object.assign(Error('VoiceDesign unavailable'),{status:503})
   const wav=await runSay({line:text,voice:'samantha',rate},signal)
   return {wav:checkWav(wav),engine:'say-fallback'}
  }finally{
   busy--
  }
 }
 async function renderVoice(input,signal){
  return (await renderVoiceWithMeta(input,signal)).wav
 }
 return {renderVoice,renderVoiceWithMeta}
}

const defaultRenderer=createVoiceRenderer()
export const renderVoice=defaultRenderer.renderVoice
export const renderVoiceWithMeta=defaultRenderer.renderVoiceWithMeta
