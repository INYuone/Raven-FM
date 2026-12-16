import {listenerSummary} from './profile.mjs'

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
 return {song:songTitle(personal.音乐记忆),styles:learnedStyles(state.behaviors?.events,now),
  quiet:/少说|安静|少聊|只听歌/.test(personal.交流习惯||'')&&!/不想安静|不要安静/.test(personal.交流习惯||'')}
}
export function buildContext(route,data,{memory,cloud,personal,conditions},now=Date.now()){
 const chat=route==='/chat',enabled=data.useMemory!==false
 const listener=listenerSummary(personal)
 if(!chat)delete listener.city
 const out={...data,listener,profile:undefined,memory:undefined,realWeather:undefined}
 if(data.usePortrait!==false)out.profile=cloud.cachedPortrait()?.gptSummary
 if(chat&&data.allowWeather===true&&/天气|气温|下雨|下雪|几度|weather/i.test(data.q||'')){
  out.realWeather=conditions.peek(personal.城市.replace(/市$/,''))||undefined
 }
 delete out.recentDialog
 delete out.topics
 if(!enabled)delete out.recentChat
 if(chat&&enabled)out.history=memory.getRecentDialog(now,8).map(({role,text})=>({role,text}))
 if(!enabled){delete listener.musicMemory;return out}
 const state=memory.get(now)
 const h=Number.isInteger(data.hour)?data.hour:new Date(now).getHours()
 const slot=h<6||h>=21?3:h<10?0:h<17?1:2
 out.memory=memory.summaryForGpt(now,{slot,scene:data.scene,consecutiveSkips:data.consecutiveSkips})
 const signals=localContext(personal,state,now)
 listener.observedStyles=signals.styles.filter(tag=>!out.memory.longTermDislikes.some(s=>s.includes(tag)))
 const topics=(state.topics||[]).filter(t=>t.expiresAt>now)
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
 const recent=topics.reverse().find(t=>sceneHints.some(x=>t.text.includes(x)))
 if(!listener.musicMemory&&recent&&!data.recentMemory)listener.topics=[recent.text]
 return out
}
