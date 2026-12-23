import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {synthesizeEdgeEnglish,EDGE_EN_VOICE,EDGE_MOCHI_EN_VOICE} from './edge-voice.mjs'

const root=fileURLToPath(new URL('.',import.meta.url))
const qwenPython=join(root,'.qwen-env','bin','python')
const qwenWorkerScript=join(root,'qwen-tts-worker.py')

const customModel=join(root,'.qwen-model')
const serenaStyle='用标准普通话，自然、连贯地说，语速平稳适中，声音干脆清晰。'
const chineseSeed=42
const englishStyle='Speak naturally and warmly like a friendly private FM radio host'
const enSceneTones=new Map([
 ['黄昏','with a warm golden-hour sunset mood'],
 ['夜晚','with a calm, gentle midnight vibe'],
 ['白天','with a bright, fresh afternoon energy'],
 ['雨天','with a cozy, soft rainy-night intimacy'],
 ['雪天','with a quiet, warm winter fireside feel']
])

const ready=model=>existsSync(qwenPython)&&existsSync(join(model,'model.safetensors'))&&existsSync(qwenWorkerScript)
export const qwenReady=process.env.RADIO_NO_QWEN!=='1'&&ready(customModel)
export const edgeEnglishReady=process.env.RADIO_DISABLE_EDGE_VOICE!=='1'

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

class QwenWorker{
 constructor({python=qwenPython,model=customModel,script=qwenWorkerScript,idleMs=600000,bootTimeoutMs=45000,reqTimeoutMs=25000}={}){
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
 async synthesize({line,language,instruct,speaker,seed},signal){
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
      const request={id,text:line,language,instruct,speaker,output:out}
      if(seed!==undefined)request.seed=seed
      this.proc.stdin.write(JSON.stringify(request)+'\n')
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

const defaultWorker=new QwenWorker({model:customModel})

export function warmupVoice(){
 if(!qwenReady)return
 defaultWorker.ensureReady().then(()=>defaultWorker.armIdle()).catch(()=>{})
}

export function shutdownVoice(){
 defaultWorker.close()
}

export const edgeEnglishVoice=dj=>dj==='vivian'||dj==='edge-female'?'en-US-JennyNeural':dj==='mochi'?EDGE_MOCHI_EN_VOICE:EDGE_EN_VOICE

export function createVoiceRenderer({
 qwenAvailable=()=>qwenReady,
 runQwen=(req,signal)=>defaultWorker.synthesize(req,signal),
 edgeAvailable=()=>false,
 runEdge=(text,signal,{voice})=>synthesizeEdgeEnglish(text,signal,{voice}),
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
 async function renderVoiceWithMeta({line,voice,scene,dj='kuro'},signal){
  if(voice==='qwen:grain')voice='qwen:aiden'
  if(voice==='qwen:kuro')voice='qwen:serena'
  if(!['kuro','mochi','vivian','edge-female'].includes(dj)||typeof line!=='string'||!line.trim()||line.length>260||!["qwen:serena","qwen:aiden"].includes(voice))
   throw Object.assign(new Error('invalid voice input'),{status:400})
  const text=cleanLine(line)
  if(!text||!/[\p{L}\p{N}]/u.test(text))throw Object.assign(new Error('empty line'),{status:400})
  const english=voice==='qwen:aiden'&&!/[一-鿿]/.test(text)
  const tone=english&&enSceneTones.get(scene)
  const cacheKey=JSON.stringify([dj,english,tone,text])
  const hit=cacheGet(cacheKey)
  if(hit)return hit
  if(busy>=2)throw Object.assign(new Error('voice busy'),{status:409})
  busy++
  try{
   if(dj!=='edge-female'&&qwenAvailable(english)){
    const enStyle=dj==='vivian'?'Speak in a gentle young feminine voice, affectionate and playful, like a close friend sharing her favorite song':dj==='mochi'?'Speak warmly, brightly, and genuinely like a cheerful, sunny private FM host':englishStyle
    const zhStyle=dj==='vivian'?'用自然的年轻女生声线说标准普通话，温柔亲近，带一点甜甜的笑意，像挨着好朋友轻声说话，语速舒缓，吐字清楚，不用娃娃音。':dj==='mochi'?'用标准普通话，声音明亮温暖、轻快真诚，带一点阳光笑意，语速自然略活泼，吐字清晰。':serenaStyle
    const instruct=english?enStyle+(tone?', '+tone:'')+'. Read only the written words, in a clear steady voice.':zhStyle
    const wav=await runQwen({line:text,language:english?'english':'chinese',instruct,speaker:dj==='vivian'?'vivian':english?'aiden':'serena',...(english?{}:{seed:chineseSeed})},signal)
    if(signal?.aborted)throw abortError()
    const out={wav:checkWav(wav),engine:'qwen',mime:'audio/wav'}
    cacheSet(cacheKey,out)
    return out
   }
   if((english||dj==='edge-female')&&edgeAvailable()){
    const mp3=await runEdge(text,signal,{dj,voice:english?edgeEnglishVoice(dj):'zh-CN-XiaoxiaoNeural'})
    if(signal?.aborted)throw abortError()
    if(!Buffer.isBuffer(mp3)||mp3.length<128)throw new Error('invalid edge audio')
    const out={wav:mp3,engine:'edge',mime:'audio/mpeg'}
    cacheSet(cacheKey,out)
    return out
   }
   throw Error('CustomVoice unavailable')
  }catch(err){
   if(isAbort(err,signal))throw err
   throw Object.assign(err,{status:503})
  }finally{
   busy--
  }
 }
 async function renderVoice(input,signal){
  return (await renderVoiceWithMeta(input,signal)).wav
 }
 return {renderVoice,renderVoiceWithMeta}
}

const defaultRenderer=createVoiceRenderer({edgeAvailable:()=>edgeEnglishReady})
export const renderVoice=defaultRenderer.renderVoice
export const renderVoiceWithMeta=defaultRenderer.renderVoiceWithMeta
