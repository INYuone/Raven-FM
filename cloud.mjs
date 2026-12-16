import {albumStory,interviewStory} from './stories.mjs'
import {portrait,stripInternalCache} from './portrait.mjs'
import {account} from './account.mjs'
import {songList,analyze,trackInfo,credits} from './discovery.mjs'
export function gateway(load,record=()=>{},store,options={}){
 const session=account(store)
 const profileStore=options.profileStore||null
 const onAccountChange=typeof options.onAccountChange==='function'?options.onAccountChange:null
 const cacheTtlMs=options.portraitCacheTtlMs??86400000
 const cooldownMs=options.portraitCooldownMs??0
 const portraitDelayMs=options.portraitDelayMs??0
 const discoverCacheTtlMs=options.discoverCacheTtlMs??21600000
 const discoverCooldownMs=options.discoverCooldownMs??0
 // Do NOT auto-load any previous account's private portrait before confirming login identity.
 let activeAccountKey=null
 let cachedPortrait=null
 const discoverCache=new Map()
 let busy=false,studying=false,blocked=false
 const events=[]
 function note(stage,result){
 const event={time:new Date().toISOString(),stage,result}
 events.push(event);if(events.length>30)events.shift()
 try{record(event)}catch{}
 }
 function handleStatus(){return blocked}
 async function handle(path,send,query,tab){
 const match=/^\/music\/(portrait|discover|qr|cancel|restore|check|disconnect|search|(?:lyric|similar|notes|background)\/[1-9]\d{0,15}|sync(?:\/[1-9]\d{0,15})?|play\/\d{1,16})$/.exec(path)
 const fail=(code,message)=>send(code,{message})
 if(!match)return fail(404,'未知操作')
 if(match[1]==='search'&&(typeof query!=='string'||!query.trim()||query.length>80))return fail(400,'请输入 1 到 80 字的歌名或歌手。')
 if(['disconnect','cancel','restore'].includes(match[1])){
  if(match[1]==='disconnect'){
   if(activeAccountKey)discoverCache.delete(activeAccountKey)
   activeAccountKey=null
   cachedPortrait=null
   profileStore?.unbindTab?.(tab)
   try{onAccountChange?.('default')}catch{}
   return session.run(match[1],tab,null,send)
  }
  if(match[1]==='restore'){
   return session.run(match[1],tab,null,(status,data)=>{
    if(status===200&&data?.state==='connected'){
     const bound=profileStore?.accountForTab?.(tab)||null
     if(bound){
      activeAccountKey=bound
      cachedPortrait=profileStore?.load?.(bound)||null
      try{onAccountChange?.(bound)}catch{}
     }
    }else if(status===200&&data?.state==='off'){
     activeAccountKey=null
     cachedPortrait=null
     try{onAccountChange?.('default')}catch{}
    }
    return send(status,data)
   })
  }
  return session.run(match[1],tab,null,send)
 }
 if(blocked){note('local','paused');return send(429,{source:'local',message:'本机已暂停，本次没有请求网易云。'})}
 const background=match[1].startsWith('background/')
 if(busy||(background&&studying))return fail(409,'有请求正在进行，请稍后再点。')
 if(background)studying=true;else busy=true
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
 if(action==='discover'){
  const cacheKey=activeAccountKey||'default'
  const force=Boolean(query&&typeof query==='object'&&query.force)
  const seeds=Array.isArray(query?.seeds)?query.seeds.map(String).filter(id=>/^[1-9]\d{0,15}$/.test(id)).slice(0,3):[]
  const prev=discoverCache.get(cacheKey)||null
  const now=Date.now()
  if(prev&&!force&&now-prev.time<discoverCacheTtlMs){
   return send(200,{...prev,cached:true})
  }
  if(prev&&force&&discoverCooldownMs>0&&now-prev.time<discoverCooldownMs){
   return send(200,{...prev,cached:true,cooldown:true})
  }
  if(tab&&!session.credentials(tab)){
   try{await session.run('restore',tab,null,(status,data)=>({status,data}))}catch{}
  }
  const cookie=session.credentials(tab)||null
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
   if(portraitDelayMs>0)await new Promise(r=>setTimeout(r,Math.min(120,portraitDelayMs)))
   const fmRes=await tryApi('personal_fm',{cookie})
   if(fmRes)collect(fmRes.data,'私人FM',10)
  }
  for(const sid of seeds.slice(0,2)){
   if(songs.length>=40)break
   if(portraitDelayMs>0)await new Promise(r=>setTimeout(r,Math.min(120,portraitDelayMs)))
   const sim=await tryApi('simi_song',{id:sid,limit:12})
   if(sim)collect(sim.songs,'相似推荐',12)
  }
  if(!songs.length&&prev){
   return send(200,{...prev,cached:true})
  }
  const result={songs,sources,time:now,cached:false}
  if(songs.length)discoverCache.set(cacheKey,result)
  note('discover',songs.length?`ok(${songs.length})`:'empty')
  return send(200,result)
 }
 if(action==='similar'){
 const data=await call('simi_song',{id:target,limit:20})
 return send(200,{songs:songList(data.songs,target)})
 }
 if(background){
  // Best effort only. Neither credentials nor lyric text leave this handler.
  // Three sequential lookups fit inside the player's 15-second budget.
  const lookupTimeout=4500
  const data=await call('song_detail',{ids:target},lookupTimeout)
  const song=data.songs?.find(s=>String(s.id)===target)
  if(!song?.name)return fail(422,'无法核对歌曲')
  const info=trackInfo(song)
  const albumId=String(song.al?.id||song.album?.id||'')
  let story=interviewStory(info)
  if(!story&&!busy&&!blocked&&/^[1-9]\d{0,15}$/.test(albumId)){
   try{
    const record=await call('album',{id:albumId},lookupTimeout)
    story=albumStory(record.album,song)
   }catch(e){if(Number(e?.body?.code??e?.response?.data?.code??e?.code)===-460)throw e}
  }
  if(story)return send(200,{...info,story})
  if(busy||blocked)return send(200,info)
  const lyric=await call('lyric',{id:target},lookupTimeout)
  return send(200,{...info,credits:credits(lyric.lrc?.lyric)})
 }
 if(action==='notes'){
 const data=await call('song_detail',{ids:target},3000)
 const song=data.songs?.find(s=>String(s.id)===target)
 if(!song?.name)return fail(422,'未取得对应歌曲的资料。')
 return send(200,trackInfo(song))
 }
 if(action==='lyric'){
 const data=await call('lyric',{id:target})
 return send(200,data.nolyric?{lines:[],tags:[]}:{...analyze(data.lrc?.lyric||''),credits:credits(data.lrc?.lyric)})
 }
 if(match[1].startsWith('sync')){
 const id=match[1].split('/')[1]||'70679657'
 const {playlist:p}=await call('playlist_detail',{id})
 if(!p||p.id!=null&&String(p.id)!==id)return fail(422,'歌单不可读或编号不匹配，原缓存已保留。')
 const map=new Map(),ids=[...new Set((p.trackIds?.length?p.trackIds:p.tracks||[]).map(s=>String(s.id)).filter(id=>/^\d{1,16}$/.test(id)))]
 function add(s){if(s.name)map.set(String(s.id),trackInfo(s))}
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
 if(action==='portrait'){
 if(!cookie)return fail(401,'请先连接网易云账号。')
 if(!cachedPortrait&&tab){
  const bound=profileStore?.accountForTab?.(tab)||null
  if(bound){
   activeAccountKey=bound
   cachedPortrait=profileStore?.load?.(bound)||null
   try{onAccountChange?.(bound)}catch{}
  }
 }
 const force=Boolean(query&&typeof query==='object'&&query.force)
 const full=Boolean(query&&typeof query==='object'&&query.full)
 const incremental=Boolean(force&&!full&&cachedPortrait)
 const now=Date.now()
 if(cachedPortrait&&!force&&now-cachedPortrait.time<cacheTtlMs){
  return send(200,{...stripInternalCache(cachedPortrait),cached:true})
 }
 if(cachedPortrait&&force&&cooldownMs>0&&now-cachedPortrait.time<cooldownMs){
  const waitSec=Math.max(1,Math.ceil((cooldownMs-(now-cachedPortrait.time))/1000))
  return send(429,{source:'cooldown',message:`画像刚刚更新过，为避免触发风控，请 ${waitSec} 秒后再刷新。`,portrait:stripInternalCache(cachedPortrait)})
 }
 try{
 const result=await portrait(async(method,params)=>{
  if(session.credentials(tab)!==cookie)throw {code:401}
  return call(method,{...params,cookie},4000)
 },{delayMs:portraitDelayMs,incremental,previous:cachedPortrait})
 if(session.credentials(tab)!==cookie)return fail(401,'已断开登录。')
 if(result.accountKey&&result.accountKey!==activeAccountKey){
  activeAccountKey=result.accountKey
  try{onAccountChange?.(activeAccountKey)}catch{}
 }
 cachedPortrait=result
 profileStore?.save?.(result,activeAccountKey)
 if(tab&&activeAccountKey)profileStore?.bindTab?.(tab,activeAccountKey)
 return send(200,{...stripInternalCache(result),cached:false})
 }catch(e){
  const code=Number(e?.body?.code??e?.response?.data?.code??e?.code)
  if(code===-460)throw e
  if([301,302,401].includes(code)){
   if(session.credentials(tab)===cookie){session.clear();activeAccountKey=null;cachedPortrait=null;try{onAccountChange?.('default')}catch{}}
   return fail(401,'本机授权不可用，请重新连接。')
  }
  return send(502,{message:'暂时读不到网易云音乐资料，已保留上次有效画像。',portrait:stripInternalCache(cachedPortrait)})
 }
 }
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
 }finally{if(background)studying=false;else busy=false}
 }
 handle.events=()=>events.slice()
 handle.blocked=handleStatus
 handle.cachedPortrait=()=>activeAccountKey?stripInternalCache(cachedPortrait):null
 handle.activeAccountKey=()=>activeAccountKey
 handle.clearPortrait=()=>{cachedPortrait=null;profileStore?.clear?.(activeAccountKey)}
 return handle
}
