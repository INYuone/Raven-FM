import {account} from './account.mjs'
import {songList,analyze} from './discovery.mjs'
export function gateway(load,record=()=>{},store){
 const session=account(store)
 let busy=false,blocked=false
 const events=[]
 function note(stage,result){
 const event={time:new Date().toISOString(),stage,result}
 events.push(event);if(events.length>30)events.shift()
 try{record(event)}catch{}
 }
 function handleStatus(){return blocked}
 async function handle(path,send,query,tab){
 const match=/^\/music\/(qr|cancel|restore|check|disconnect|search|(?:lyric|similar)\/[1-9]\d{0,15}|sync(?:\/[1-9]\d{0,15})?|play\/\d{1,16})$/.exec(path)
 const fail=(code,message)=>send(code,{message})
 if(!match)return fail(404,'未知操作')
 if(match[1]==='search'&&(typeof query!=='string'||!query.trim()||query.length>80))return fail(400,'请输入 1 到 80 字的歌名或歌手。')
 if(['disconnect','cancel','restore'].includes(match[1]))return session.run(match[1],tab,null,send)
 if(blocked){note('local','paused');return send(429,{source:'local',message:'本机已暂停，本次没有请求网易云。'})}
 if(busy)return fail(409,'有请求正在进行，请稍后再点。')
 busy=true
 let stage="module"
 try{
 const api=await load()
 if(['qr','check'].includes(match[1])){
 stage='login_qr'
 return await session.run(match[1],tab,api,send)
 }
 async function call(method,params){
 stage=method
 const response=await api[method]({...params,timeout:12000,randomCNIP:false})
 if(response.body?.code!==200)throw response
 if(method!=='song_url')note(stage,'ok')
 return response.body
 }
 const [action,target]=match[1].split('/')
 if(action==='search'){
 const data=await call('search',{keywords:query.trim(),type:1,limit:20})
 return send(200,{songs:songList(data.result?.songs)})
 }
 if(action==='similar'){
 const data=await call('simi_song',{id:target,limit:20})
 return send(200,{songs:songList(data.songs,target)})
 }
 if(action==='lyric'){
 const data=await call('lyric',{id:target})
 return send(200,data.nolyric?{lines:[],tags:[]}:analyze(data.lrc?.lyric||''))
 }
 if(match[1].startsWith('sync')){
 const id=match[1].split('/')[1]||'70679657'
 const {playlist:p}=await call('playlist_detail',{id})
 if(!p||p.id!=null&&String(p.id)!==id)return fail(422,'歌单不可读或编号不匹配，原缓存已保留。')
 const map=new Map(),ids=[...new Set((p.trackIds?.length?p.trackIds:p.tracks||[]).map(s=>String(s.id)).filter(id=>/^\d{1,16}$/.test(id)))]
 function add(s){if(s.name)map.set(String(s.id),{id:String(s.id),title:s.name,fee:s.fee??null,artist:(s.ar||s.artists||[]).map(x=>x.name).join(' / ')})}
 for(const song of p.tracks||[])add(song)
 const missing=ids.filter(id=>!map.has(id))
 for(let n=0;n<missing.length;n+=100){
 const {songs}=await call('song_detail',{ids:missing.slice(n,n+100).join(',')})
 for(const s of songs||[])add(s)
 }
 const songs=ids.map(id=>map.get(id)).filter(Boolean)
 if(!songs.length)return fail(422,'未读到曲名，原歌单仍保留。')
 return send(200,{id,name:String(p.name||'歌单 '+id).slice(0,100),songs,total:p.trackCount??ids.length})
 }
 const id=match[1].slice(5)
 if(tab&&!session.credentials(tab)){
 const result=await session.run('restore',tab,null,(status,data)=>({status,data}))
 if(result.status!==200)return send(result.status,result.data)
 }
 const cookie=session.credentials(tab)
 if(tab&&!cookie)return send(401,{message:'本机登录已失效，请重新扫码。'})
 const {data}=await call('song_url',{id,br:128000,...(cookie?{cookie}:{})})
 if(cookie&&session.credentials(tab)!==cookie)return send(401,{message:'已断开登录。'})
 const item=data?.[0]
 if(Number(item?.code)===-460)throw {code:-460}
 if((item?.code!=null&&Number(item.code)!==200)||!item?.url||item.freeTrialInfo||String(item.id)!==id){note(stage,item?.freeTrialInfo?'trial':'no_url');return send(403,{reason:item?.freeTrialInfo?'trial':'no_url',message:item?.freeTrialInfo?'网易云仅返回试听片段':'网易云未提供完整播放地址'})}
 stage='audio_host';const u=new URL(item.url)
 if(!/^https?:$/.test(u.protocol)||!u.hostname.endsWith('.music.126.net')||u.port||u.username||u.password){note(stage,'invalid');return fail(422,'未识别音频来源。')}
 u.protocol='https:'
 note('song_url','url_ready');return send(200,{url:u.href})
 }catch(e){
 const code=e?.body?.code??e?.response?.data?.code??e?.code
 if(Number(code)===-460){blocked=true;session.clear();note(stage,'-460');return send(429,{source:'upstream',stage,message:'网易云在 '+stage+' 返回 -460。本次服务已暂停在线访问。'})}
 if(stage==='login_qr'){session.clear();return fail(502,'扫码服务暂不可用，请稍后重试。')}
 if(stage==='song_url'&&tab&&[301,302,401].includes(Number(code))){session.expireLogin(tab);return fail(401,'登录已过期，请重新扫码。')}
 note(stage,['ENOTFOUND','ECONNREFUSED','ETIMEDOUT','EPERM'].includes(code)?code:'failed');return fail(502,'网易云请求失败，已保留原歌单。请检查网络和安装状态。')
 }finally{busy=false}
 }
 handle.events=()=>events.slice()
 handle.blocked=handleStatus
 return handle
}
