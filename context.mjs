import {getOccasion,approvedReturn} from './calendar.mjs'
import {listenerSummary} from './profile.mjs'
import {safe} from './diary.mjs'

// Apply the same privacy boundary to free text, including manually edited profile fields.
export const safeText=s=>safe(s)&&!/file:|data:|blob:|base64,|MUSIC_[UA]|qr.?code|session.?id|user.?id|account.?id|\buid\b|登录凭证|账号编号|(?:^|[\s：:])(?:~|\.{1,2})?\/[\w.-]|\/(?:private|home|tmp|var|etc|Volumes)\/|\\\\/i.test(s)

const fields=['dj','q','hour','scene','lang','engine','songs','strategy','djMode','nowPlaying','reference',
 'mode','side','requested','targetCount','station','weekday','timeText','track','candidates','theme',
 'episode','greetedRecently','position','prev','silentStreak','allowSilence']

export function buildContext(route,data,{birthday,memory,personal,conditions,knowledge},now=Date.now()){
 const out=Object.fromEntries(fields.filter(k=>Object.hasOwn(data,k)).map(k=>[k,data[k]]))
 out.listener=Object.fromEntries(Object.entries(listenerSummary(personal)).filter(([,s])=>s&&safeText(s)))
 if(data.allowWeather===true&&out.listener.city){
  out.realWeather=conditions.peek(out.listener.city.replace(/市$/,''))||undefined
 }
 const occasion=getOccasion(new Date(now),birthday)
 if(occasion)out.occasion=occasion
 out.useMemory=data.useMemory!==false
 if(!out.useMemory)return out
 if(Number.isInteger(data.daysAway)&&data.daysAway>=3&&data.daysAway<=3650){
  out.daysAway=data.daysAway
  const line=approvedReturn(data.dj,data.daysAway,data.returnLine)
  if(line)out.returnLine=line
 }
 if(route==='/chat')out.history=memory.getRecentDialog(now,8).map(({role,text,dj})=>({role,text,...(role==='assistant'&&dj?{dj}:{})}))
 if(data.shareDiary!==false&&Array.isArray(data.openTodos)){
  const todos=data.openTodos.filter(safeText).map(s=>s.trim().slice(0,80)).filter(Boolean).slice(0,8)
  if(todos.length)out.openTodos=todos
 }
 if(knowledge&&data.shareDiary!==false){
  out.knows=knowledge.visible().split('\n').filter(safeText).join('\n')
  const recent=knowledge.recent({hours:48}).filter(r=>r.type!=='kuro')
  const rows=[...new Set([...recent.filter(r=>r.type==='todo').slice(-8),
   ...recent.filter(r=>r.type!=='todo').slice(-20)])].sort((a,b)=>a.at-b.at)
  out.diary=knowledge.format(rows).split('\n').filter(safeText).join('\n')
  out.kuroSaid=knowledge.kuroSaid().filter(safeText)
  if(Array.isArray(data.scenes))out.scenes=data.scenes
 }
 return out
}
