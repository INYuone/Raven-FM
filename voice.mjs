import {execFile,spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('.',import.meta.url))
const qwenPython=join(root,'.qwen-env','bin','python')
const qwenModel=join(root,'.qwen-model')
const qwenWorkerScript=join(root,'qwen-tts-worker.py')

const sayVoices=new Map([
 ['ting','Tingting'],
 ['samantha','Samantha'],
 ['mei','Meijia'],
 ['reed','Reed (中文（中国大陆）)']
])

const qwenVoices=new Map([
 ['qwen:serena',{speaker:'serena',language:'chinese',fallback:'ting'}],
 ['qwen:aiden',{speaker:'aiden',language:'auto',fallback:'reed'}]
])

const rateInstructs=new Map([
 [165,'语速舒缓放松，像深夜私人电台主播自然聊天'],
 [190,'语速自然温和，像私人电台主播轻松播报'],
 [215,'语速轻快明朗，像私人电台主播愉快播报']
])

const sceneTones=new Map([
 ['黄昏','带着傍晚日落余晖的温暖松弛感'],
 ['夜晚','声音轻柔沉静，适合深夜陪伴'],
 ['白天','清爽明朗，带着午后阳光的活力'],
 ['雨天','轻声舒缓，像雨夜窗边轻声聊天'],
 ['雪天','安静柔和，带着冬日壁炉般的暖意']
])

const enRateInstructs=new Map([
 [165,'Speak slowly and softly like a relaxed late-night FM radio host'],
 [190,'Speak naturally and warmly like a friendly private FM radio host'],
 [215,'Speak at an upbeat, breezy pace like a cheerful radio host']
])

const enSceneTones=new Map([
 ['黄昏','with a warm golden-hour sunset mood'],
 ['夜晚','with a calm, gentle midnight vibe'],
 ['白天','with a bright, fresh afternoon energy'],
 ['雨天','with a cozy, soft rainy-night intimacy'],
 ['雪天','with a quiet, warm winter fireside feel']
])

export const qwenReady=existsSync(qwenPython)&&existsSync(join(qwenModel,'config.json'))&&existsSync(qwenWorkerScript)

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
 constructor({python=qwenPython,model=qwenModel,script=qwenWorkerScript,idleMs=600000,bootTimeoutMs=45000,reqTimeoutMs=25000}={}){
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
 async synthesize({line,speaker,language,instruct},signal){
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
      this.proc.stdin.write(JSON.stringify({id,text:line,speaker,language,instruct,output:out})+'\n')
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

const defaultWorker=new QwenWorker()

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
 async function renderVoiceWithMeta({line,voice,rate,scene},signal){
  if(typeof line!=='string'||!line.trim()||line.length>260||(!sayVoices.has(voice)&&!qwenVoices.has(voice))||!rateInstructs.has(rate)||(scene!==undefined&&!sceneTones.has(scene)))
   throw Object.assign(new Error('invalid voice input'),{status:400})
  const text=cleanLine(line)
  if(!text||!/[\p{L}\p{N}]/u.test(text))throw Object.assign(new Error('empty line'),{status:400})
  const cacheKey=JSON.stringify([voice,rate,scene||'',text])
  const hit=cacheGet(cacheKey)
  if(hit)return hit
  if(busy>=2)throw Object.assign(new Error('voice busy'),{status:409})
  busy++
  try{
   if(qwenVoices.has(voice)){
    const spec=qwenVoices.get(voice)
    const useEn=spec.speaker==='aiden'&&!/[\u4e00-\u9fff]/.test(text)
    if(qwenAvailable()){
     try{
      const language=useEn?'english':spec.language
      const base=useEn?enRateInstructs.get(rate):rateInstructs.get(rate)
      const tone=scene&&useEn?enSceneTones.get(scene):''
      const style=tone?(useEn?`${base}, ${tone}`:`${base}，${tone}`):base
      // Preserve the approved Serena sample verbatim, without the host suffix.
      const instruct=spec.speaker==='serena'&&rate===190
       ?'用日常聊天的正常语速，连贯地说完，声音干脆利落。'
       :style+(useEn?'. Read only the written words, in a clear steady voice.':'。保持同一位主播的自然音色和稳定语速，普通话，咬字清楚，只朗读原文。')
      const wav=await runQwen({line:text,speaker:spec.speaker,language,instruct},signal)
      if(signal?.aborted)throw abortError()
      const out={wav:checkWav(wav),engine:'qwen'}
      cacheSet(cacheKey,out)
      return out
     }catch(err){
      if(isAbort(err,signal))throw err
      // Avoid switching to a different speaker halfway through a Chinese programme.
      if(spec.language==='chinese')throw Object.assign(err,{status:503})
     }
    }
    const wav=await runSay({line:text,voice:useEn?'samantha':spec.fallback,rate},signal)
    return {wav:checkWav(wav),engine:'say-fallback'}
   }
   const wav=await runSay({line:text,voice,rate},signal)
   const out={wav:checkWav(wav),engine:'say'}
   cacheSet(cacheKey,out)
   return out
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
