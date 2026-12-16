import {renderVoiceWithMeta,qwenReady,warmupVoice,shutdownVoice} from './voice.mjs'
import {vault} from './vault.mjs'
import {createPortraitStore} from './portrait.mjs'
import {createMemoryStore,safeDialog} from './memory.mjs'
import {research} from './stories.mjs'
import http from 'node:http'
import {readFileSync,appendFileSync,statSync,writeFileSync} from 'node:fs'
const clips=new Map(['meow','purr'].map(kind=>{
 const path='/kuro-'+kind+'.mp3'
 return [path,readFileSync(new URL('.'+path,import.meta.url))]
}))
const page=readFileSync(new URL('index.html',import.meta.url))
import {acquireRadio,shutdownRadio,ready,engines,program,chat,opening,host as djHost} from './dj.mjs'
import {interview,readProfile} from './profile.mjs'
import {weatherService} from './weather.mjs'
const conditions=weatherService()
let personal=readProfile()
const survey=interview()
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
const profilePath=process.env.RADIO_PROFILE_PATH||new URL('.radio-profile.json',import.meta.url)
const memoryPath=process.env.RADIO_MEMORY_PATH||new URL('.radio-memory.json',import.meta.url)
const profileStore=createPortraitStore(profilePath)
// Start on unauthenticated 'default' memory partition until login identity is confirmed.
const memory=createMemoryStore(memoryPath,'default')
const cloud=gateway(async()=>{
 const logger=(await import('NeteaseCloudMusicApi/util/logger.js')).default
 logger.error=logger.debug=logger.info=logger.warn=()=>{}
 return (await import('NeteaseCloudMusicApi')).default
},record,vault(),{
 profileStore,
 onAccountChange:key=>memory.setAccount(key||'default'),
 portraitDelayMs:180,
 portraitCacheTtlMs:86400000,
 portraitCooldownMs:300000,
 discoverCacheTtlMs:21600000,
 discoverCooldownMs:60000
})

async function readJson(req,limit=16384){
 let body='';req.setEncoding('utf8')
 for await(const chunk of req){body+=chunk;if(body.length>limit)throw Object.assign(Error('Payload too large'),{status:413})}
 if(!body.trim())return {}
 try{return JSON.parse(body)}catch{throw Object.assign(Error('Invalid JSON'),{status:400})}
}

import {buildContext,localContext} from './context.mjs'

http.createServer(async(req,res)=>{
function send(status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
if(req.headers.host!==host)return send(403,{})
if(req.method==='GET'&&clips.has(req.url)){
 const clip=clips.get(req.url)
 res.writeHead(200,{'Content-Type':'audio/mpeg','Content-Length':clip.length})
 return res.end(clip)
}
if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cache-Control':'no-store'});return res.end(page)}
if(req.url==='/events')return send(200,{events:cloud.events(),blocked:cloud.blocked()})
if(req.url==='/status')return send(200,{ready,engines,blocked:cloud.blocked(),qwenVoice:qwenReady})
if(req.method==='GET'&&req.url==='/portrait')return send(200,{portrait:cloud.cachedPortrait()})
if(req.method==='GET'&&req.url==='/memory')return send(200,memory.get())

const isSameOriginJson=req.method==='POST'&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json'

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
if(req.url==='/portrait/clear'&&isSameOriginJson){
 cloud.clearPortrait()
 return send(200,{ok:true})
}

if(req.url.startsWith('/memory/')&&isSameOriginJson){
 try{
  const data=await readJson(req,16384)
  if(req.url==='/memory/askStyle'){
   if(data.proactive&&!personal.称呼&&!personal.skipped)return send(200,{})
   const {styles}=localContext(personal,memory.get())
   return send(200,memory.askStyle(styles)||{})
  }
  if(req.url==='/memory/answerStyle'){
   const ok=memory.answerStyle(data.id,data.answer)
   return send(200,{ok,memory:ok?memory.get():undefined})
  }
  if(req.url==='/memory/context')return send(200,localContext(personal,memory.get()))
  if(req.url==='/memory/preference')return send(200,{item:memory.addPreference(data),memory:memory.get()})
  if(req.url==='/memory/preference/update')return send(200,{item:memory.updatePreference(data.id,data),memory:memory.get()})
  if(req.url==='/memory/preference/delete'){memory.deletePreference(data.id);return send(200,{ok:true,memory:memory.get()})}
  if(req.url==='/memory/behavior'){const r=memory.recordBehavior(data);return send(200,{ok:true,...r})}
  if(req.url==='/memory/recommended'){memory.recordRecommendations(data.keys,data.source);return send(200,{ok:true})}
  if(req.url==='/memory/companion')return send(200,{companion:memory.updateCompanion(data)})
  if(req.url==='/memory/clear')return send(200,{memory:memory.clear(data.scope||'all')})
  return send(404,{message:'未知记忆操作。'})
 }catch(e){
  return send([400,404,413].includes(e.status)?e.status:500,{message:e.message||'记忆保存失败。'})
 }
}

if(req.url.startsWith('/music/')&&isSameOriginJson){
 if(req.url==='/music/search'){
  try{
   const data=await readJson(req,1024)
   return cloud(req.url,send,data.query)
  }catch(e){return send(e.status||400,{message:'无法读取搜索词。'})}
 }
 if(req.url==='/music/portrait'||req.url==='/music/discover'){
  try{
   const data=await readJson(req,2048)
   return cloud(req.url,send,data,req.headers['x-radio-tab'])
  }catch(e){return send(e.status||400,{message:'无法读取请求参数。'})}
 }
 return cloud(req.url,send,undefined,req.headers['x-radio-tab'])
}

if((!['/dj','/chat','/voice','/opening','/host'].includes(req.url))||!isSameOriginJson)return send(403,{})

try{
const data=await readJson(req,req.url==='/voice'?2048:64000)
if(req.url==='/chat'&&Object.hasOwn(data,'survey')){
 const result=survey(data)
 if(result.saved)personal=readProfile()
 return send(200,result)
}
if(req.url==='/chat'&&typeof data.q==='string'){
 const q=data.q.trim()
 if(/^你记得我什么[。！!？?]?$/.test(q)){
  const items=Object.entries(personal).filter(([k,x])=>k!=='skipped'&&x).map(([k,x])=>k+'：'+x)
  return send(200,{reply:[...items,...(data.useMemory===false?[]:memory.get().topics.map(t=>t.text))].join('；')||'还没有记录。'})
 }
 if(/^(清空聊天记忆|忘掉刚才聊的)[。！!？?]?$/.test(q)){
  if(!memory.clearDialog())return send(500,{})
  return send(200,{dialogCleared:true,reply:'聊天记录清空了。'})
 }
 const forget=q.match(/^忘掉\s*(.+?)$/)
 if(forget&&forget[1].trim())return send(200,{reply:memory.changeTopic({forget:forget[1].trim()})?'已经忘掉了。':'没有找到匹配的话题或回忆。'})
}
if(req.url!=='/voice'&&!ready)return send(503,{})
const controller=new AbortController()
res.on('close',()=>{if(!res.writableEnded)controller.abort()})
if(req.url==='/voice'){
 const {wav,engine}=await renderVoiceWithMeta(data,controller.signal)
 res.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store','X-Voice-Engine':engine})
 return res.end(wav)
}
const enriched=buildContext(req.url,data,{memory,cloud,personal,conditions})
if(req.url==='/chat'){
 const account=memory.activeAccount(),epoch=memory.dialogEpoch()
 const reply=await chat(enriched,controller.signal)
 if(controller.signal.aborted||res.destroyed)return
 if(account!==memory.activeAccount()||epoch!==memory.dialogEpoch())return send(409,{})
 const canSave=data.useMemory!==false&&safeDialog(data.q)&&safeDialog(reply.reply)
 if(canSave&&!memory.addDialog(data.q,reply.reply))reply.memoryFailed=true
 const {topic,topicIndex,remember}=reply
 delete reply.remember
 delete reply.topic
 delete reply.topicIndex
 const topics=enriched.listener.topics
 if(canSave&&topics&&topic&&data.q.includes(topic)&&account===memory.activeAccount()&&(topicIndex===-1||topics[topicIndex])){
  try{memory.changeTopic({text:topic,previous:topics[topicIndex],keep:remember===true})}catch{reply.memoryFailed=true}
 }
 let memoryChanges=null
 if(Array.isArray(reply.memoryUpdates)&&reply.memoryUpdates.length&&canSave){
  if(account!==memory.activeAccount())return send(409,{})
  try{memoryChanges=memory.applyMemoryUpdates(reply.memoryUpdates)}
  catch{return send(200,{...reply,memoryFailed:true})}
 }
 const savedMemories=memoryChanges?.applied||[]
 const hasChanges=memoryChanges&&(memoryChanges.applied.length||memoryChanges.replaced.length||memoryChanges.deleted.length)
 return send(200,hasChanges?{...reply,savedMemories,memoryChanges}:reply)
}
if(req.url==='/opening'){
 const resData=await opening(enriched,controller.signal)
 if(controller.signal.aborted||res.destroyed)return
 return send(200,resData)
}
if(req.url==='/host'){
 const owner=memory.activeAccount(),epoch=memory.dialogEpoch()
 const sources=enriched.mode==='show'||data.offline?[]:await research(enriched)
 if(controller.signal.aborted||res.destroyed)return
 const resData=await djHost(enriched,controller.signal)
 if(owner!==memory.activeAccount()||epoch!==memory.dialogEpoch())return send(409,{})
 if(sources.length)resData.sources=sources
 if(controller.signal.aborted||res.destroyed)return
 return send(200,resData)
}
const plan=await program(enriched,controller.signal)
send(200,{plan})
}catch(e){send([400,401,409,413,503,504].includes(e.status)?e.status:502,{})}
}).listen(port,'127.0.0.1',()=>{
 console.log('暮湾电台 http://'+host)
 if(process.env.RADIO_NO_WARMUP!=='1')warmupVoice()
})
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{shutdownRadio();shutdownVoice();process.exit(0)})
