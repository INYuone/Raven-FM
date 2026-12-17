import {listenerSummary} from './profile.mjs'

// Broadcast only a bounded vocabulary, never a quotation from a private turn.
const states=['咖啡','阅读','寒冷','下雨','散步','工作','学习','通勤','休息','疲惫','开心','低落','放空','失眠','独处','运动','做饭','夜晚','温暖','想家']
function statusTags(text,avoid){
 const normalized=text.replace(/好累|有点累|累了/g,'疲惫').replace(/开会|加班|meeting/gi,'工作').replace(/睡不着/g,'失眠')
 return states.filter(tag=>normalized.includes(tag)&&!avoid?.includes(tag)).slice(0,2)
}

const day=86400000
const normalize=s=>String(s||'').trim().toLowerCase()
const songTitle=story=>{
 const text=String(story||'').trim()
 return text.match(/《([^》]{1,60})》/)?.[1]||text.split(/[，。！？、,;；]/)[0].replace(/^(?:我喜欢|我选|是)/,'').trim().slice(0,60)
}

// Require repeated behavior on distinct days. Never turn this into a declared preference.
export function learnedStyles(events=[],now=Date.now()){
 const evidence=new Map()
 for(const e of events){
  if(!['full','repeat','fav','skip'].includes(e.type)||now-e.at>90*day||e.at>now)continue
  for(const tag of e.tags||[]){
   if(['未分类','夜晚','雨','雪'].includes(tag))continue
   if(!evidence.has(tag))evidence.set(tag,{days:new Set(),tracks:new Set(),score:0})
   const row=evidence.get(tag)
   row.score+=(e.type==='skip'?-2:1)*(now-e.at<30*day?1:.5)
   if(e.type!=='skip'){row.days.add(new Date(e.at).toDateString());row.tracks.add(e.key)}
  }
 }
 return [...evidence].filter(([,v])=>v.days.size>=3&&v.tracks.size>=2&&v.score>=3)
  .sort((a,b)=>b[1].score-a[1].score).slice(0,3).map(([tag])=>tag)
}
export function localContext(personal,state,now=Date.now()){
 const style=(personal.交流习惯||'').trim()
 return {song:songTitle(personal.音乐记忆),styles:learnedStyles(state.behaviors?.events,now),
  quiet:/少说|少聊|只听歌|保持安静|尽量安静|要安静|偏安静|喜欢安静|^安静$/.test(style)&&!/允许安静|可以安静|接受安静|不想安静|不要安静/.test(style)}
}
export function buildContext(route,data,{memory,cloud,personal,conditions,knowledge},now=Date.now()){
 const chat=route==='/chat',enabled=data.useMemory!==false
 const listener=listenerSummary(personal)
 const bridge=route==='/host'&&data.mode==='bridge'
 if(!chat){
  delete listener.city
  for(const key of ['taste','routine']){
   if((bridge&&!enabled)||!listener[key])delete listener[key]
   else listener[key]=listener[key].slice(0,90)
  }
 }
 const {trackKey,...request}=data
 const out={...request,listener,profile:undefined,memory:undefined,realWeather:undefined}
 for(const k of ['knows','diary','kuroSaid'])delete out[k]
 if(enabled&&knowledge){
  out.knows=knowledge.visible()
  if(!chat){
   out.diary=knowledge.format(knowledge.recent({hours:48}).filter(r=>r.type!=='kuro').slice(-20))
   out.kuroSaid=knowledge.kuroSaid()
  }
 }
 const musicQuery=!chat||/歌|听|音乐|放|曲|推荐|换|来点|爵士|摇滚|play|music|song/i.test(data.q||'')
 if(!bridge&&musicQuery&&data.usePortrait!==false)out.profile=cloud.cachedPortrait()?.gptSummary
 if(data.allowWeather===true&&personal.城市&&(!chat||/天气|气温|下雨|下雪|几度|weather/i.test(data.q||''))){
  out.realWeather=conditions.peek(personal.城市.replace(/市$/,''))||undefined
 }
 delete out.recentDialog
 delete out.topics
 delete out.recentChat
 if(!chat)delete out.history
 if(!enabled||data.mode!=='show')delete out.recentTracks
 if(!enabled&&!chat)delete out.scenes
 if(chat&&enabled)out.history=memory.getRecentDialog(now,8).map(({role,text})=>({role,text}))
 if(!enabled){delete listener.musicMemory;return out}
 const state=memory.get(now)
 const h=Number.isInteger(data.hour)?data.hour:new Date(now).getHours()
 const slot=h<6||h>=21?3:h<10?0:h<17?1:2
 const summary=memory.summaryForGpt(now,{slot,scene:data.scene,consecutiveSkips:data.consecutiveSkips})
 if(!bridge)out.memory=summary
 const signals=localContext(personal,state,now)
 if(!bridge)listener.observedStyles=signals.styles.filter(tag=>!summary.longTermDislikes.some(s=>s.includes(tag)))
 const topics=(state.topics||[]).filter(t=>t.keep||t.expiresAt>now)
 const moment=state.moments?.find(m=>m.key===trackKey)
 if(moment&&(bridge||chat)&&!data.recentMemory){
  const date=new Date(moment.at).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})
  const action={fav:'收藏过',request:'点播过',repeat:'重听过',full:'累计完整听过至少三次'}[moment.type]
  listener.moment=date+'，听众'+action+(chat?'当前歌曲':'即将播放的歌曲')
 }
 if(chat){
  listener.topics=topics.map(t=>t.text)
  return out
 }
 // Give a programme only the memory relevant to its music. Never read out a private diary.
 const songs=Array.isArray(data.candidates)?data.candidates:[data.track,...(Array.isArray(data.songs)?data.songs:[])]
 const match=signals.song&&songs.some(s=>normalize(s?.title)===normalize(signals.song))
 if(!match||data.recentMemory===true)delete listener.musicMemory
 const hints=[data.theme,data.q,...(Array.isArray(data.scenes)?data.scenes:[])].filter(x=>typeof x==='string'&&x.length>=2)
 const sharedScene=/(工作|写作|阅读|加班|跑步|学习|通勤|散步|睡觉|放松|休息|咖啡|运动)/
 const sceneHints=hints.flatMap(x=>[x,x.match(sharedScene)?.[0]].filter(Boolean))
 const recent=topics.reverse().find(t=>!t.keep&&sceneHints.some(x=>t.text.includes(x)))
 if(!listener.musicMemory&&recent&&!data.recentMemory){
  const [tag]=statusTags(recent.text,listener.avoid)
  if(tag)listener.topics=['近期在'+tag]
 }
 if(route==='/host'){
  const fresh=!bridge||data.freshChat===true
  const last=fresh?memory.getRecentDialog(now,2).find(t=>t.role==='user'&&now-t.at<(bridge?5:15)*60000):null
  const tags=Array.isArray(data.scenes)?data.scenes.filter(tag=>states.includes(tag)&&!listener.avoid?.includes(tag)):[]
  const relevant=tags.length?tags:last?statusTags(last.text,listener.avoid):[]
  out.scenes=fresh?relevant.slice(0,bridge?2:1):[]
  if(bridge&&data.freshChat===true&&last&&!/绝密|机密|密码|口令|token|secret|api.?key|身份证|银行卡|手机号/i.test(last.text)){
   out.lastChat=last.text.trim().slice(0,60)
  }
  if(out.scenes.length&&last)delete listener.topics
 }
 return out
}
