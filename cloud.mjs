import {createHash} from 'node:crypto'
import {account} from './account.mjs'
import {songList,analyze,trackInfo} from './discovery.mjs'
export function gateway(load,record=()=>{},store,options={}){
 const session=account(store)
 const discoverCacheTtlMs=options.discoverCacheTtlMs??21600000
 const discoverCooldownMs=options.discoverCooldownMs??0
 const dailyCacheTtlMs=options.dailyCacheTtlMs??3600000
 let discoverCache=null,dailyCache=null
 const catalogs=new WeakMap()
 let busy=false,blocked=false
 const events=[]
 function note(stage,result){
 const event={time:new Date().toISOString(),stage,result}
 events.push(event);if(events.length>30)events.shift()
 try{record(event)}catch{}
 }
 function handleStatus(){return blocked}
 async function handle(path,send,query,tab,ownerKey){
 const match=/^\/music\/(daily|discover|qr|cancel|restore|check|disconnect|search|(?:lyric|similar)\/[1-9]\d{0,15}|playlists|sync\/[1-9]\d{0,15}|play\/\d{1,16})$/.exec(path)
 const fail=(code,message)=>send(code,{message})
 if(!match)return fail(404,'未知操作')
 if(match[1]==='search'&&(typeof query!=='string'||!query.trim()||query.length>80))return fail(400,'请输入 1 到 80 字的歌名或歌手。')
 if(['disconnect','cancel','restore'].includes(match[1])){
  if(match[1]==='disconnect'){discoverCache=null;dailyCache=null}
  return session.run(match[1],tab,null,send)
 }
 if(blocked){note('local','paused');return send(429,{source:'local',message:'本机已暂停，本次没有请求网易云。'})}
 if(busy)return fail(409,'有请求正在进行，请稍后再点。')
 busy=true
 const login=session.credentials(tab)
 const current=()=>login&&session.credentials(tab)===login
 const expired=()=>fail(401,'网易云连接已更换，请重新连接。')
 let stage="module"
 try{
 const api=await load()
 if(['qr','check'].includes(match[1])){
 stage='login_qr'
 return await session.run(match[1],tab,api,send)
 }
 async function call(method,params,timeout=12000){
 stage=method
 const response=await api[method]({...params,timeout,randomCNIP:false})
 if(response.body?.code!==200)throw response
 if(method!=='song_url')note(stage,'ok')
 return response.body
 }
 const [action,target]=match[1].split('/')
 if(action==='search'){
 const data=await call('search',{keywords:query.trim(),type:1,limit:20})
 return send(200,{songs:songList(data.result?.songs)})
 }
 if(action==='daily'){
  if(tab&&!session.credentials(tab)){
   try{await session.run('restore',tab,null,()=>{})}catch{}
  }
  const cookie=session.credentials(tab)||null
  if(!cookie)return fail(401,'请先扫码登录网易云后再获取每日推荐。')
  const now=Date.now(),d=new Date(now)
  const day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
  const prev=dailyCache?.owner===cookie&&dailyCache.day===day?dailyCache.result:null
  if(prev&&now-prev.time<dailyCacheTtlMs){
   return send(200,{...prev,cached:true})
  }
  const rec=await call('recommend_songs',{cookie})
  if(session.credentials(tab)!==cookie)return fail(401,'已断开登录。')
  const seen=new Set(),songs=[]
  for(const s of songList(rec.data?.dailySongs||rec.recommend)){
   if(seen.has(s.id))continue
   seen.add(s.id)
   songs.push({...s,externalSource:'每日推荐'})
  }
  const result={songs,day,time:now,cached:false}
  if(songs.length)dailyCache={owner:cookie,day,result}
  note('daily',songs.length?`ok(${songs.length})`:'empty')
  return send(200,result)
 }
 if(action==='discover'){
  const force=Boolean(query&&typeof query==='object'&&query.force)
  const seeds=Array.isArray(query?.seeds)?query.seeds.map(String).filter(id=>/^[1-9]\d{0,15}$/.test(id)).slice(0,3):[]
  if(tab&&!session.credentials(tab)){
   try{await session.run('restore',tab,null,()=>{})}catch{}
  }
  const cookie=session.credentials(tab)||null
  const owner=cookie
  const prev=discoverCache?.owner===owner?discoverCache.result:null
  const now=Date.now()
  if(prev&&!force&&now-prev.time<discoverCacheTtlMs){
   return send(200,{...prev,cached:true})
  }
  if(prev&&force&&discoverCooldownMs>0&&now-prev.time<discoverCooldownMs){
   return send(200,{...prev,cached:true,cooldown:true})
  }
  const seen=new Set(seeds),songs=[],sources=[]
  const collect=(raw,sourceLabel,cap=15)=>{
   let added=0
   for(const s of songList(raw)){
    if(seen.has(s.id))continue
    seen.add(s.id)
    songs.push({...s,externalSource:sourceLabel})
    added++
    if(added>=cap||songs.length>=40)break
   }
   if(added>0&&!sources.includes(sourceLabel))sources.push(sourceLabel)
  }
  const tryApi=async(method,params,timeout=6000)=>{
   try{return await call(method,params,timeout)}
   catch(e){
    const code=Number(e?.body?.code??e?.response?.data?.code??e?.code)
    if(code===-460)throw e
    return null
   }
  }
  if(cookie){
   const rec=await tryApi('recommend_songs',{cookie})
   if(rec)collect(rec.data?.dailySongs||rec.recommend,'每日推荐',16)
   await new Promise(resolve=>setTimeout(resolve,120))
   if(session.credentials(tab)!==cookie)return fail(401,'已断开登录。')
   const fmRes=await tryApi('personal_fm',{cookie})
   if(fmRes)collect(fmRes.data,'私人FM',10)
  }
  for(const sid of seeds.slice(0,2)){
   if(songs.length>=40)break
   await new Promise(resolve=>setTimeout(resolve,120))
   const sim=await tryApi('simi_song',{id:sid,limit:12})
   if(sim)collect(sim.songs,'相似推荐',12)
  }
  if(cookie&&session.credentials(tab)!==cookie)return fail(401,'已断开登录。')
  if(!songs.length&&prev){
   return send(200,{...prev,cached:true})
  }
  const result={songs,sources,time:now,cached:false}
  if(songs.length)discoverCache={owner,result}
  note('discover',songs.length?`ok(${songs.length})`:'empty')
  return send(200,result)
 }
 if(action==='similar'){
 const data=await call('simi_song',{id:target,limit:20})
 return send(200,{songs:songList(data.songs,target)})
 }
 if(action==='lyric'){
 const data=await call('lyric',{id:target})
 return send(200,data.nolyric?{lines:[],tags:[]}:analyze(data.lrc?.lyric||''))
 }
 if(action==='playlists'){
  if(!current())return expired()
  const me=await call('user_account',{cookie:{...login}})
  if(!current())return expired()
  const uid=String(me.profile?.userId??me.account?.id??'')
  if(!/^[1-9]\d{0,15}$/.test(uid)){
   session.expireLogin(tab)
   return expired()
  }
  const owner=createHash('sha256').update('raven-fm:netease:'+uid).digest('hex')
  const lists=new Map()
  for(let offset=0;;){
   const page=await call('user_playlist',{uid,offset,limit:100,cookie:{...login}})
   if(!current())return expired()
   if(!Array.isArray(page.playlist))throw Error('Invalid playlist response')
   const before=lists.size
   for(const row of page.playlist){
    const id=String(row?.id)
    if(!/^[1-9]\d{0,15}$/.test(id))continue
    const liked=Number(row.specialType)===5&&!row.subscribed
    lists.set(id,{id,name:liked?'我喜欢的音乐':String(row.name||'歌单').slice(0,100),
     kind:liked?'liked':row.subscribed?'saved':'created',total:Number(row.trackCount)||0})
   }
   if(!page.more)break
   offset+=page.playlist.length
   if(before===lists.size||offset>=10000)throw Error('Incomplete catalog')
  }
  catalogs.set(login,{owner,lists})
  return send(200,{owner,lists:[...lists.values()]})
 }
 if(action==='sync'){
 const id=target
 const catalog=catalogs.get(login)
 if(tab||ownerKey){
  if(!current()||!ownerKey||ownerKey!==catalog?.owner)return expired()
  if(!catalog.lists.has(id))return fail(403,'歌单已移除，请刷新列表。')
 }
 const auth=tab?{cookie:{...login}}:{}
 const {playlist:p}=await call('playlist_detail',{id,...auth})
 if(tab&&!current())return expired()
 if(!p||p.id!=null&&String(p.id)!==id)return fail(422,'歌单不可读或编号不匹配，原缓存已保留。')
 const map=new Map(),ids=[...new Set((p.trackIds?.length?p.trackIds:p.tracks||[]).map(s=>String(s.id)).filter(id=>/^\d{1,16}$/.test(id)))]
 function add(s){if(s.name)map.set(String(s.id),trackInfo(s))}
 for(const song of p.tracks||[])add(song)
 const missing=ids.filter(id=>!map.has(id))
 for(let n=0;n<missing.length;n+=100){
 const {songs}=await call('song_detail',{...auth,ids:missing.slice(n,n+100).join(',')})
 if(tab&&!current())return expired()
 for(const s of songs||[])add(s)
 }
 const songs=ids.map(id=>map.get(id)).filter(Boolean)
 if(!songs.length&&!(p.trackCount===0&&!ids.length))return fail(422,'未读到曲名，原歌单仍保留。')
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
 if((stage==='song_url'||['user_account','user_playlist','playlist_detail','song_detail','recommend_songs'].includes(stage))&&tab&&[301,302,401].includes(Number(code))){if(current()||(!login&&stage==='song_url'))session.expireLogin(tab);return fail(401,'登录已过期，请重新扫码。')}
 note(stage,['ENOTFOUND','ECONNREFUSED','ETIMEDOUT','EPERM'].includes(code)?code:'failed');return fail(502,'网易云请求失败，已保留原歌单。请检查网络和安装状态。')
 }finally{busy=false}
 }
 handle.events=()=>events.slice()
 handle.blocked=handleStatus
 return handle
}
