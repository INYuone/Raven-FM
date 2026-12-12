import {renderVoiceWithMeta,qwenReady,shutdownVoice} from './voice.mjs'
import {vault} from './vault.mjs'
import http from 'node:http'
import {readFileSync,appendFileSync,statSync,writeFileSync} from 'node:fs'
const page=readFileSync(new URL('index.html',import.meta.url))
import {ready,program} from './dj.mjs'
const host='127.0.0.1:8786'
import {gateway} from './cloud.mjs'
const log=new URL('radio-events.jsonl',import.meta.url)
function record(event){
 if((statSync(log,{throwIfNoEntry:false})?.size||0)>131072)writeFileSync(log,'')
 appendFileSync(log,JSON.stringify(event)+'\n',{mode:0o600})
}
// Do not let the SDK inherit a login, or log upstream replies containing session data.
delete process.env.NETEASE_COOKIE
const cloud=gateway(async()=>{
 const logger=(await import('NeteaseCloudMusicApi/util/logger.js')).default
 logger.error=logger.debug=logger.info=logger.warn=()=>{}
 return (await import('NeteaseCloudMusicApi')).default
},record,vault())
http.createServer(async(req,res)=>{
function send(status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
if(req.headers.host!==host)return send(403,{})
if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cache-Control':'no-store'});return res.end(page)}
if(req.url==='/events')return send(200,{events:cloud.events(),blocked:cloud.blocked()})
if(req.url==='/status')return send(200,{ready,blocked:cloud.blocked(),qwenVoice:qwenReady})
if(req.url.startsWith('/music/')&&req.method==='POST'&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json'){
 if(req.url!=='/music/search')return cloud(req.url,send,undefined,req.headers['x-radio-tab'])
 try{
 let body='';req.setEncoding('utf8')
 for await(const part of req){body+=part;if(body.length>1024)return send(413,{})}
 return cloud(req.url,send,JSON.parse(body).query)
 }catch{return send(400,{message:'无法读取搜索词。'})}
}
if((!['/dj','/voice'].includes(req.url))||req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return send(403,{})
if(req.url==='/dj'&&!ready)return send(503,{})
try{
let body='';req.setEncoding('utf8');for await(const chunk of req){body+=chunk;if(body.length>(req.url==='/voice'?1024:64000))return send(413,{})}
let data=JSON.parse(body)
const controller=new AbortController()
res.on('close',()=>{if(!res.writableEnded)controller.abort()})
if(req.url==='/voice'){
 const {wav,engine}=await renderVoiceWithMeta(data,controller.signal)
 res.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store','X-Voice-Engine':engine})
 return res.end(wav)
}
const plan=await program(data,controller.signal)
send(200,{plan})
}catch(e){send([400,409,503,504].includes(e.status)?e.status:502,{})}
}).listen(8786,'127.0.0.1',()=>console.log('暮湾电台 http://'+host))
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{shutdownVoice();process.exit(0)})
