import {renderVoiceWithMeta,qwenReady,edgeEnglishReady,warmupVoice,shutdownVoice} from './voice.mjs'
import {vault} from './vault.mjs'
import {createMemoryStore,safeDialog} from './memory.mjs'
import * as diary from './diary.mjs'
import * as knows from './knows.mjs'
import {join} from 'node:path'
import http from 'node:http'
import {readFileSync,appendFileSync,statSync,writeFileSync} from 'node:fs'
const clips=new Map(['meow','purr'].map(kind=>{
 const path='/kuro-'+kind+'.mp3'
 return [path,readFileSync(new URL('.'+path,import.meta.url))]
}))
for(let i=1;i<=5;i++){
 const path='/skip-en/'+i+'.wav'
 try{clips.set(path,readFileSync(new URL('.'+path,import.meta.url)))}catch(err){if(err.code!=='ENOENT')throw err}
}
const page=readFileSync(new URL('index.html',import.meta.url))
import {acquireRadio,shutdownRadio,ready,engines,chat,host as djHost} from './dj.mjs'
import {readProfile} from './profile.mjs'
import {weatherService} from './weather.mjs'
const conditions=weatherService()
const personal=readProfile()
const port=Number(process.env.PORT)||8786
const host='127.0.0.1:'+port
import {gateway} from './cloud.mjs'
const log=new URL('radio-events.jsonl',import.meta.url)
function record(event){
 if((statSync(log,{throwIfNoEntry:false})?.size||0)>131072)writeFileSync(log,'')
 appendFileSync(log,JSON.stringify(event)+'\n',{mode:0o600})
}
// Do not let the SDK inherit a login, or log upstream replies containing session data.
delete process.env.NETEASE_COOKIE
const memory=createMemoryStore(process.env.RADIO_MEMORY_PATH||join(diary.root,'.radio-memory.json'))
const cloud=gateway(async()=>{
 const logger=(await import('NeteaseCloudMusicApi/util/logger.js')).default
 logger.error=logger.debug=logger.info=logger.warn=()=>{}
 return (await import('NeteaseCloudMusicApi')).default
},record,vault(),{
 discoverCacheTtlMs:21600000,
 discoverCooldownMs:60000
})

async function readJson(req,limit=16384){
 let body='';req.setEncoding('utf8')
 for await(const chunk of req){body+=chunk;if(body.length>limit)throw Object.assign(Error('Payload too large'),{status:413})}
 if(!body.trim())return {}
 try{return JSON.parse(body)}catch{throw Object.assign(Error('Invalid JSON'),{status:400})}
}

import {buildContext,safeText} from './context.mjs'

const knowledge={...diary,visible:knows.visible}
const settings=join(diary.root,'.radio-reflection.json')
let policy={},task,retry
try{policy=JSON.parse(diary.load(settings))}catch{}
async function reflectNow(force=false){
 if(!policy.enabled||(!force&&!knows.shouldReflect()))return false
 if(task)return task
 const seed={taste:personal.音乐品味,style:personal.交流习惯,life:personal.生活背景}
 const controller=new AbortController()
 task=knows.reflect(controller.signal,{engine:policy.engine,seed}).catch(e=>{
  if(e.status===409){
   clearTimeout(retry)
   retry=setTimeout(()=>reflectNow(force).catch(()=>{}),300000)
  }
  throw e
 }).finally(()=>{task=null})
 task.cancel=()=>controller.abort()
 return task
}
setTimeout(()=>reflectNow().catch(()=>{}),30000).unref()
http.createServer(async(req,res)=>{
function send(status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
if(req.headers.host!==host)return send(403,{})
if(req.method==='GET'&&clips.has(req.url)){
 const clip=clips.get(req.url)
 res.writeHead(200,{'Content-Type':req.url.endsWith('.wav')?'audio/wav':'audio/mpeg','Content-Length':clip.length})
 return res.end(clip)
}
if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cache-Control':'no-store'});return res.end(page)}
if(req.url==='/events')return send(200,{events:cloud.events(),blocked:cloud.blocked()})
if(req.url==='/status')return send(200,{ready,engines,blocked:cloud.blocked(),qwenVoice:qwenReady,edgeEnglish:edgeEnglishReady})

const isSameOriginJson=req.method==='POST'&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json'

if(req.url==='/knows'&&req.method==='GET'){
 try{return send(200,{text:knows.display()})}catch{return send(500,{})}
}
if(req.url==='/diary/signals'&&req.method==='GET'){
 try{return send(200,policy.useMemory===false?{tracks:{},artists:{}}:diary.signals())}catch{return send(500,{})}
}
if(isSameOriginJson&&['/diary','/knows/reflect','/knows/settings'].includes(req.url)){
 try{
  const data=await readJson(req,8192)
  if(req.url==='/knows/settings'){
   if(!['workbuddy','codex','auto'].includes(data.engine))return send(400,{})
   const changed=policy.engine!==data.engine
   policy={useMemory:data.useMemory===true,enabled:data.enabled===true&&data.useMemory===true,engine:data.engine}
   if(!policy.enabled||changed)task?.cancel()
   if(!policy.enabled)clearTimeout(retry)
   diary.save(settings,JSON.stringify(policy))
   return send(200,{ok:true})
  }
  if(req.url==='/knows/reflect'){
   if(!policy.enabled||!data.useMemory)return send(403,{})
   return send(200,{ok:await reflectNow(true)})
  }
  if(policy.useMemory===false||data.useMemory!==true)return send(200,{ok:false})
  const ok=[data.text,data.title,data.artist,data.scene].every(s=>s==null||safeText(s))&&diary.append(data)
  if(ok&&data.type==='open')reflectNow().catch(()=>{})
  return send(200,{ok})
 }catch(e){return send(e.status===409?409:500,{})}
}
if(req.url==='/weather'&&isSameOriginJson){
 req.resume()
 return send(200,{realWeather:await conditions.opening(personal.城市)})
}
// A same-origin page holds this connection until it closes or switches engines.
if(req.url==='/radio/live'&&isSameOriginJson){
 req.resume()
 if(!engines.workbuddy)return send(503,{})
 const release=acquireRadio()
 res.writeHead(200,{'Content-Type':'text/plain','Cache-Control':'no-store'})
 res.write('open\n')
 const tick=setInterval(()=>res.write('\n'),30000)
 res.once('close',()=>{clearInterval(tick);release()})
 return
}
if(req.url==='/memory/clear'&&isSameOriginJson){
 try{
  const {scope='dialog'}=await readJson(req)
  if(!['dialog','all'].includes(scope))return send(400,{})
  if(!memory.clearDialog())return send(500,{})
  if(scope==='all'){
   task?.cancel()
   clearTimeout(retry)
   knows.clearAutomatic()
   diary.save(join(diary.root,'.radio-diary.jsonl'),'')
  }
  return send(200,{ok:true})
 }catch(e){return send(e.status||500,{})}
}
if(req.url.startsWith('/music/')&&isSameOriginJson){
 if(req.url==='/music/search'){
  try{
   const data=await readJson(req,1024)
   return cloud(req.url,send,data.query)
  }catch(e){return send(e.status||400,{message:'无法读取搜索词。'})}
 }
 if(req.url==='/music/discover'){
  try{
   const data=await readJson(req,2048)
   return cloud(req.url,send,data,req.headers['x-radio-tab'])
  }catch(e){return send(e.status||400,{message:'无法读取请求参数。'})}
 }
 return cloud(req.url,send,undefined,req.headers['x-radio-tab'],req.headers['x-radio-owner'])
}

if((!['/chat','/voice','/host'].includes(req.url))||!isSameOriginJson)return send(403,{})

try{
const data=await readJson(req,req.url==='/voice'?2048:64000)
if(req.url==='/chat'&&typeof data.q==='string'){
 const q=data.q.trim()
 if(/^你记得我什么[。！!？?]?$/.test(q)){
  const items=Object.entries(personal).filter(([,x])=>x&&safeText(x)).map(([k,x])=>k+'：'+x)
  if(data.useMemory&&policy.useMemory!==false)items.push(knows.visible())
  return send(200,{reply:items.filter(Boolean).join('；')||'还没有记录。'})
 }
 if(/^(清空聊天记忆|忘掉刚才聊的)[。！!？?]?$/.test(q)){
  if(!memory.clearDialog())return send(500,{})
  return send(200,{dialogCleared:true,reply:'聊天记录清空了。'})
 }
}
if(req.url!=='/voice'&&!ready)return send(503,{})
const controller=new AbortController()
res.on('close',()=>{if(!res.writableEnded)controller.abort()})
if(req.url==='/voice'){
 const {wav,engine,mime}=await renderVoiceWithMeta(data,controller.signal)
 res.writeHead(200,{'Content-Type':mime||'audio/wav','Cache-Control':'no-store','X-Voice-Engine':engine})
 return res.end(wav)
}
data.useMemory=data.useMemory===true&&policy.useMemory!==false
const enriched=buildContext(req.url,data,{memory,personal,conditions,knowledge:policy.enabled&&data.shareDiary===true?knowledge:null})
const epoch=memory.dialogEpoch()
if(req.url==='/chat'){
 const reply=await chat(enriched,controller.signal)
 if(controller.signal.aborted||res.destroyed)return
 if(epoch!==memory.dialogEpoch())return send(409,{})
 const canSave=data.useMemory&&policy.useMemory!==false&&safeDialog(data.q)&&safeDialog(reply.reply)
 if(canSave)try{diary.append({type:'chat',text:data.q})}catch{reply.memoryFailed=true}
 if(canSave&&!memory.addDialog(data.q,reply.reply))reply.memoryFailed=true
 return send(200,reply)
}
if(req.url==='/host'){
 const resData=await djHost({...enriched,event:data.event},controller.signal)
 if(epoch!==memory.dialogEpoch())return send(409,{})
 if(controller.signal.aborted||res.destroyed)return
 return send(200,resData)
}
}catch(e){send([400,401,409,413,503,504].includes(e.status)?e.status:502,{})}
}).listen(port,'127.0.0.1',()=>{
 console.log('暮湾电台 http://'+host)
 if(process.env.RADIO_NO_WARMUP!=='1')warmupVoice()
})
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{shutdownRadio();shutdownVoice();process.exit(0)})
