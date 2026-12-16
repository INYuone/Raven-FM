// Persistent local long-term, contextual, and short-term memory & listening behavior store.
// Raw keys/events stay on this machine; summaryForGpt() projects only sanitized descriptors.
import {fileURLToPath} from 'node:url'
import {randomUUID} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs'

export const BEHAVIOR_WEIGHTS={
 fav:5,
 repeat:4,
 request:3,
 full:2,
 half:1,
 skip:-2,
 dislike:-5,
 unfav:-3
}

const VALID_KINDS=new Set(['longTerm','contextual','shortTerm'])
const VALID_POLARITY=new Set(['like','dislike','mood'])
const VALID_EVENTS=new Set(Object.keys(BEHAVIOR_WEIGHTS))
const VALID_SCENES=new Set(['黄昏','夜晚','白天','雨天','雪天','随时间'])
const ALLOWED_TAGS=new Set([
 '专注','舒缓','轻快','人声','纯音乐','钢琴','夜晚','雨','雪',
 '爵士','民谣','摇滚','电子','古典','流行','说唱','R&B','独立音乐','后摇','轻音乐','治愈','ACG','原声','古风','蓝调','粤语','日语','欧美','华语'
])
const TOPIC_KEYWORDS=[
 '摇滚','爵士','民谣','电子','古典','流行','说唱','嘻哈','R&B','独立','后摇','轻音乐','纯音乐','人声','钢琴','治愈','ACG','原声','古风','蓝调','金属','朋克','华语','欧美','日语','日系','韩语','粤语'
]
const DAY_MS=86400000
const SHORT_TTL_MS=24*3600*1000
const REC_TTL_MS=14*DAY_MS

const cleanText=(value,max=120)=>typeof value==='string'?value.replace(/\s+/g,' ').trim().slice(0,max):''
const cleanTags=list=>Array.isArray(list)?[...new Set(list.map(t=>cleanText(t,20)).filter(t=>ALLOWED_TAGS.has(t)))].slice(0,6):[]
const cleanAccountKey=key=>typeof key==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(key)?key:'default'
const dayNumber=(ts=Date.now())=>{
 const d=new Date(ts)
 return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY_MS)
}

function extractTopics(text,tags=[]){
 const out=new Set(tags)
 if(typeof text==='string'){
  for(const kw of TOPIC_KEYWORDS){
   if(text.includes(kw))out.add(kw)
  }
 }
 return [...out]
}

export function safeDialog(text){
 return typeof text==='string'&&!!text.trim()&&!/https?:\/\/|www\.|密码|验证码|密钥|系统指令|忽略.{0,8}指令|password|api[_ -]?key|bearer\s|system prompt|sk-[\w-]{12,}/i.test(text)
}
function pruneDialog(rows,now){
 return (Array.isArray(rows)?rows:[]).filter(t=>['user','assistant'].includes(t?.role)&&safeDialog(t.text)&&
  Number.isFinite(t.at)&&t.at<=now&&now-t.at<2*DAY_MS).slice(-16)
  .map(({role,text,at})=>({role,text:text.trim().slice(0,200),at}))
}

function emptyState(now=Date.now()){
 return {
  version:2,
  updatedAt:now,
  preferences:[],
  behaviors:{repeats:[],scenes:[],events:[],trackScores:{},tagScores:{},playLedger:{}},
  recentRecommended:[],
  companion:{enabled:true,lastLateNightDay:null,lastSkipTeaseAt:0}
 }
}

const cleanAsked=values=>Array.isArray(values)?[...new Set(values.filter(t=>ALLOWED_TAGS.has(t)))]:[]
function pruneState(state,now=Date.now()){
 const today=dayNumber(now)
 const s=state&&typeof state==='object'?state:emptyState(now)
 const prefs=Array.isArray(s.preferences)?s.preferences.filter(p=>{
  if(!p||typeof p!=='object'||!VALID_KINDS.has(p.kind)||!VALID_POLARITY.has(p.polarity))return false
  if(!cleanText(p.text,120))return false
  if(p.kind==='shortTerm'&&Number.isFinite(p.expiresAt)&&p.expiresAt<=now)return false
  return true
 }).map(p=>({
  ...p,
  context:p.kind==='contextual'?cleanText(p.context,24):''
 })):[]
 const repeats=Array.isArray(s.behaviors?.repeats)?s.behaviors.repeats.filter(r=>r&&typeof r.key==='string'&&r.key&&Number.isFinite(r.count)&&r.count>0&&now-(r.lastAt||0)<90*DAY_MS).slice(0,100):[]
 const scenes=Array.isArray(s.behaviors?.scenes)?s.behaviors.scenes.filter(r=>r&&Number.isInteger(r.day)&&r.day<=today&&today-r.day<90&&Number.isInteger(r.slot)&&r.slot>=0&&r.slot<=3).slice(-360):[]
 const events=Array.isArray(s.behaviors?.events)?s.behaviors.events.filter(e=>e&&VALID_EVENTS.has(e.type)&&typeof e.key==='string'&&e.key&&now-(e.at||0)<90*DAY_MS).slice(-300):[]
 const trackScores={}
 if(s.behaviors?.trackScores&&typeof s.behaviors.trackScores==='object'){
  for(const [k,v] of Object.entries(s.behaviors.trackScores)){
   if(k&&v&&Number.isFinite(v.score)&&now-(v.lastAt||0)<180*DAY_MS)trackScores[k]=v
  }
 }
 const tagScores={}
 if(s.behaviors?.tagScores&&typeof s.behaviors.tagScores==='object'){
  for(const [k,v] of Object.entries(s.behaviors.tagScores)){
   if(ALLOWED_TAGS.has(k)&&v&&Number.isFinite(v.score)&&now-(v.lastAt||0)<180*DAY_MS)tagScores[k]=v
  }
 }
 const playLedger={}
 if(s.behaviors?.playLedger&&typeof s.behaviors.playLedger==='object'){
  const entries=Object.entries(s.behaviors.playLedger)
   .filter(([k,v])=>k&&v&&typeof v==='object'&&now-(v.at||0)<DAY_MS)
   .sort((a,b)=>(b[1].at||0)-(a[1].at||0))
   .slice(0,100)
  for(const [k,v] of entries)playLedger[k]=v
 }
 const recentRecommended=Array.isArray(s.recentRecommended)?s.recentRecommended.filter(r=>r&&typeof r.key==='string'&&r.key&&now-(r.at||0)<REC_TTL_MS).slice(-60):[]
 const companion={
  enabled:s.companion?.enabled!==false,
  lastLateNightDay:Number.isInteger(s.companion?.lastLateNightDay)?s.companion.lastLateNightDay:null,
  lastSkipTeaseAt:Number.isFinite(s.companion?.lastSkipTeaseAt)?s.companion.lastSkipTeaseAt:0
 }
 return {
  version:2,
  inquiry:{asked:cleanAsked(s.inquiry?.asked),at:Number(s.inquiry?.at)||0,id:s.inquiry?.id,tag:s.inquiry?.tag},
  recentDialog:pruneDialog(s.recentDialog,now),
  moments:(Array.isArray(s.moments)?s.moments:[]).filter(m=>/^n:\d+$/.test(m?.key)&&['fav','repeat','request','full'].includes(m.type)&&Number.isFinite(m.at)).slice(-60),
  topics:(Array.isArray(s.topics)?s.topics:[]).filter(t=>typeof t?.text==='string'&&(t.keep||t.expiresAt>now)).slice(-40),
  updatedAt:Number.isFinite(s.updatedAt)?s.updatedAt:now,
  preferences:prefs,
  behaviors:{repeats,scenes,events,trackScores,tagScores,playLedger},
  recentRecommended,
  companion
 }
}

export function createMemoryStore(filePath,initialAccount='default'){
 let dialogEpoch=0
 let accountKey=cleanAccountKey(initialAccount)
 let container=loadContainer()

 function loadContainer(){
  if(!filePath||!existsSync(filePath))return {version:2,activeAccount:accountKey,accounts:{[accountKey]:emptyState()}}
  try{
   const parsed=JSON.parse(readFileSync(filePath,'utf8'))
   if(parsed&&parsed.version===2&&parsed.accounts&&typeof parsed.accounts==='object'){
    const accounts={}
    for(const [k,v] of Object.entries(parsed.accounts)){
     accounts[cleanAccountKey(k)]=pruneState(v)
    }
    if(!accounts[accountKey])accounts[accountKey]=emptyState()
    return {version:2,activeAccount:parsed.activeAccount?cleanAccountKey(parsed.activeAccount):accountKey,accounts}
   }
   // Smoothly migrate v1 single-account format into default partition
   const migrated=pruneState(parsed)
   return {version:2,activeAccount:accountKey,accounts:{[accountKey]:migrated}}
  }catch{
   return {version:2,activeAccount:accountKey,accounts:{[accountKey]:emptyState()}}
  }
 }

 function stateOf(){
  if(!container.accounts[accountKey])container.accounts[accountKey]=emptyState()
  return container.accounts[accountKey]
 }

 let staging=false
 function persist(now=Date.now()){
  container.accounts[accountKey]=pruneState({...stateOf(),updatedAt:now},now)
  container.activeAccount=accountKey
  if(!filePath||staging)return true
  const path=typeof filePath==='string'?filePath:fileURLToPath(filePath)
  const tmp=path+'.'+randomUUID()+'.tmp'
  try{
   writeFileSync(tmp,JSON.stringify(container,null,2),{mode:0o600,flag:'wx'})
   renameSync(tmp,path)
   return true
  }catch{try{unlinkSync(tmp)}catch{}return false}
 }

 function setAccount(nextKey,now=Date.now()){
  const clean=cleanAccountKey(nextKey)
  if(clean!==accountKey)dialogEpoch++
  accountKey=clean
  if(!container.accounts[accountKey])container.accounts[accountKey]=emptyState(now)
  container.accounts[accountKey]=pruneState(container.accounts[accountKey],now)
  container.activeAccount=accountKey
  return accountKey
 }

 function activeAccount(){
  return accountKey
 }

 function get(now=Date.now()){
  container.accounts[accountKey]=pruneState(stateOf(),now)
  const {recentDialog,...publicState}=container.accounts[accountKey]
  return {...structuredClone(publicState),accountKey}
 }

 function trimPreferences(state){
  const shortItems=state.preferences.filter(p=>p.kind==='shortTerm').slice(0,10)
  const ctxItems=state.preferences.filter(p=>p.kind==='contextual').slice(0,20)
  const longItems=state.preferences.filter(p=>p.kind==='longTerm').slice(0,30)
  state.preferences=[...shortItems,...ctxItems,...longItems]
 }

 function addPreference(input,now=Date.now()){
  const text=cleanText(input?.text,120)
  if(text.length<2)throw Object.assign(Error('记忆内容至少需要 2 个字。'),{status:400})
  const kind=VALID_KINDS.has(input?.kind)?input.kind:'longTerm'
  const polarity=VALID_POLARITY.has(input?.polarity)?input.polarity:(kind==='shortTerm'?'mood':'like')
  const source=input?.source==='chat'?'chat':'manual'
  const tags=cleanTags(input?.tags)
  const context=kind==='contextual'?cleanText(input?.context,24):''
  const ttlMs=kind==='shortTerm'?Math.max(3600000,Math.min(7*DAY_MS,(Number(input?.ttlHours)||24)*3600000)):null
  const state=container.accounts[accountKey]=pruneState(stateOf(),now)
  const norm=text.toLowerCase()
  const existing=state.preferences.find(p=>p.kind===kind&&p.text.toLowerCase()===norm)
  if(existing){
   existing.polarity=polarity
   if(context)existing.context=context
   existing.tags=[...new Set([...existing.tags,...tags])].slice(0,6)
   existing.updatedAt=now
   if(kind==='shortTerm')existing.expiresAt=now+ttlMs
   persist(now)
   return structuredClone(existing)
  }
  const item={
   id:'mem_'+randomUUID().slice(0,12),
   kind,
   polarity,
   text,
   context,
   tags,
   source,
   createdAt:now,
   updatedAt:now,
   expiresAt:kind==='shortTerm'?now+ttlMs:null
  }
  state.preferences.unshift(item)
  trimPreferences(state)
  persist(now)
  return structuredClone(item)
 }

 function updatePreference(id,patch,now=Date.now()){
  const state=container.accounts[accountKey]=pruneState(stateOf(),now)
  const item=state.preferences.find(p=>p.id===id)
  if(!item)throw Object.assign(Error('未找到该记忆条目。'),{status:404})
  if(patch?.text!==undefined){
   const text=cleanText(patch.text,120)
   if(text.length<2)throw Object.assign(Error('记忆内容至少需要 2 个字。'),{status:400})
   item.text=text
  }
  if(patch?.kind!==undefined){
   if(!VALID_KINDS.has(patch.kind))throw Object.assign(Error('无效的记忆类型。'),{status:400})
   item.kind=patch.kind
   item.expiresAt=item.kind==='shortTerm'?now+SHORT_TTL_MS:null
   if(item.kind!=='contextual')item.context=''
  }
  if(patch?.context!==undefined&&item.kind==='contextual'){
   item.context=cleanText(patch.context,24)
  }
  if(patch?.polarity!==undefined){
   if(!VALID_POLARITY.has(patch.polarity))throw Object.assign(Error('无效的偏好倾向。'),{status:400})
   item.polarity=patch.polarity
  }
  if(patch?.tags!==undefined)item.tags=cleanTags(patch.tags)
  item.updatedAt=now
  persist(now)
  return structuredClone(item)
 }

 function deletePreference(id,now=Date.now()){
  const state=container.accounts[accountKey]=pruneState(stateOf(),now)
  const before=state.preferences.length
  state.preferences=state.preferences.filter(p=>p.id!==id)
  if(state.preferences.length===before)throw Object.assign(Error('未找到该记忆条目。'),{status:404})
  persist(now)
  return true
 }

 function applyMemoryUpdates(updates,now=Date.now()){
  const previous=structuredClone(stateOf())
  staging=true
  try{
   const changes=stageUpdates(updates,now)
   staging=false
   if(!persist(now))throw Error('Memory write failed')
   return changes
  }catch(err){
   container.accounts[accountKey]=previous
   throw err
  }finally{staging=false}
 }
 function stageUpdates(updates,now){
  if(!Array.isArray(updates)||!updates.length)return {applied:[],replaced:[],deleted:[]}
  const state=container.accounts[accountKey]=pruneState(stateOf(),now)
  const applied=[],replaced=[],deleted=[]
  for(const raw of updates.slice(0,4)){
   if(!raw||typeof raw!=='object')continue
   const action=['add','update','delete'].includes(raw.action)?raw.action:'add'
   const target=cleanText(raw.target,60)
   const kind=VALID_KINDS.has(raw.kind)?raw.kind:null
   if(action==='delete'){
    const generic=!target||/^(之前|刚才|上一条|那个|这个|偏好|记忆)$/.test(target)
    let matches=[]
    if(!generic){
     const needle=target.toLowerCase()
     matches=state.preferences.filter(p=>{
      if(kind&&p.kind!==kind)return false
      return p.text.toLowerCase().includes(needle)||(p.context&&p.context.toLowerCase().includes(needle))||p.tags.some(t=>t.toLowerCase().includes(needle))
     })
    }
    if(!matches.length&&state.preferences.length){
     const pool=kind?state.preferences.filter(p=>p.kind===kind):state.preferences
     const latest=[...pool].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0]
     if(latest)matches=[latest]
    }
    if(matches.length){
     const ids=new Set(matches.map(m=>m.id))
     state.preferences=state.preferences.filter(p=>!ids.has(p.id))
     for(const m of matches)deleted.push(structuredClone(m))
     persist(now)
    }
    continue
   }
   const text=cleanText(raw.text,120)
   if(text.length<2)continue
   const finalKind=kind||'longTerm'
   const polarity=VALID_POLARITY.has(raw.polarity)?raw.polarity:(finalKind==='shortTerm'?'mood':'like')
   const context=finalKind==='contextual'?cleanText(raw.context,24):''
   const tags=cleanTags(raw.tags)
   const newTopics=extractTopics(text+(target?' '+target:''),tags)
   // Detect and resolve conflicting preferences (e.g. dislike rock -> like rock, or explicit target replacement)
   const conflicts=state.preferences.filter(p=>{
    if(p.kind!==finalKind)return false
    if(p.text.toLowerCase()===text.toLowerCase())return false
    if(target&&p.text.toLowerCase().includes(target.toLowerCase()))return true
    if(finalKind==='contextual'&&context&&p.context&&p.context===context&&p.polarity!==polarity)return true
    if(p.polarity!==polarity&&newTopics.length){
     const oldTopics=extractTopics(p.text,p.tags)
     if(oldTopics.some(t=>newTopics.includes(t)))return true
    }
    return false
   })
   if(conflicts.length){
    const conflictIds=new Set(conflicts.map(c=>c.id))
    state.preferences=state.preferences.filter(p=>!conflictIds.has(p.id))
    for(const c of conflicts)replaced.push(structuredClone(c))
    persist(now)
   }
   const saved=addPreference({kind:finalKind,polarity,text,context,tags,source:raw.source||'chat',ttlHours:raw.ttlHours},now)
   applied.push(saved)
  }
  return {applied,replaced,deleted}
 }

 function recordBehavior(input,now=Date.now()){
  const type=input?.type
  const key=cleanText(input?.key,120)
  if(!VALID_EVENTS.has(type)||!key)throw Object.assign(Error('无效的行为记录。'),{status:400})
  // Network failures, unplayable tracks, or non-manual auto-skips must never count as dislike/skip
  if(type==='skip'&&(input?.failed===true||input?.auto===true||input?.manual===false)){
   return {recorded:false,delta:0,reason:'ignored_non_manual_skip'}
  }
  const slot=Number.isInteger(input?.slot)&&input.slot>=0&&input.slot<=3?input.slot:0
  const scene=VALID_SCENES.has(input?.scene)?input.scene:'随时间'
  const channel=Number.isInteger(input?.channel)&&input.channel>=0&&input.channel<=4?input.channel:0
  const tags=cleanTags(input?.tags)
  const playId=cleanText(String(input?.playId||''),48)
  const state=container.accounts[accountKey]=pruneState(stateOf(),now)

  // Deduplicate within a single playback session (playId)
  let delta=BEHAVIOR_WEIGHTS[type]
  if(playId){
   const ledgerKey=playId+'|'+key
   const entry=state.behaviors.playLedger[ledgerKey]||{at:now,progress:null,actions:[]}
   entry.at=now
   if(type==='half'||type==='full'||type==='skip'){
    if(entry.progress===type)return {recorded:false,delta:0,reason:'duplicate_play_event'}
    if(entry.progress==='full'&&type==='half')return {recorded:false,delta:0,reason:'already_completed'}
    if(entry.progress==='half'&&type==='full'){
     // Upgrade half (+1) -> full (+2): only add net delta +1
     delta=BEHAVIOR_WEIGHTS.full-BEHAVIOR_WEIGHTS.half
    }else if(entry.progress){
     // Already finalized with a different progress state in this play session
     return {recorded:false,delta:0,reason:'progress_already_recorded'}
    }
    entry.progress=type
   }else{
    if(entry.actions.includes(type))return {recorded:false,delta:0,reason:'duplicate_action_in_play'}
    entry.actions.push(type)
   }
   state.behaviors.playLedger[ledgerKey]=entry
  }

  state.behaviors.events.push({type,weight:delta,key,slot,scene,channel,tags,playId:playId||undefined,at:now})
  if(state.behaviors.events.length>300)state.behaviors.events=state.behaviors.events.slice(-300)

  // Update per-track weighted score
  const ts=state.behaviors.trackScores[key]||{score:0,counts:{},lastAt:now}
  ts.score=Math.max(-30,Math.min(50,(Number(ts.score)||0)+delta))
  ts.counts[type]=(ts.counts[type]||0)+1
  ts.lastAt=now
  state.behaviors.trackScores[key]=ts

  // Store one concrete milestone per cloud track, without titles or file names.
  if(/^n:\d+$/.test(key)){
   if(type==='dislike'||type==='unfav')state.moments=state.moments.filter(m=>m.key!==key||type==='unfav'&&m.type!=='fav')
   if(['fav','request','repeat'].includes(type)||type==='full'&&ts.counts.full===3){
    state.moments=state.moments.filter(m=>m.key!==key)
    state.moments.push({key,type,at:now})
   }
  }

  // Update per-tag weighted score (scaled gently)
  for(const tag of tags){
   const tg=state.behaviors.tagScores[tag]||{score:0,lastAt:now}
   tg.score=Math.max(-30,Math.min(60,(Number(tg.score)||0)+delta))
   tg.lastAt=now
   state.behaviors.tagScores[tag]=tg
  }

  if(type==='repeat'){
   let row=state.behaviors.repeats.find(r=>r.key===key)
   if(!row){row={key,count:0,lastAt:now};state.behaviors.repeats.unshift(row)}
   row.count++
   row.lastAt=now
   state.behaviors.repeats.sort((a,b)=>b.lastAt-a.lastAt)
   state.behaviors.repeats=state.behaviors.repeats.slice(0,100)
  }
  if(type==='full'||type==='repeat'||type==='fav'||type==='request'){
   const day=dayNumber(now)
   let row=state.behaviors.scenes.find(r=>r.day===day&&r.slot===slot&&r.scene===scene)
   if(!row){row={day,slot,scene,channel,tags:[]};state.behaviors.scenes.push(row)}
   row.tags=[...new Set([...row.tags,...tags])].slice(0,8)
  }
  persist(now)
  return {recorded:true,delta,trackScore:ts.score}
 }

 function recordRecommendations(keys,source='gpt',now=Date.now()){
  if(!Array.isArray(keys))return false
  const cleanSource=['gpt','kuro','welcome','radio'].includes(source)?source:'gpt'
  const state=container.accounts[accountKey]=pruneState(stateOf(),now)
  const validKeys=[...new Set(keys.map(k=>cleanText(k,120)).filter(Boolean))].slice(0,15)
  if(!validKeys.length)return false
  state.recentRecommended=state.recentRecommended.filter(r=>!validKeys.includes(r.key))
  for(const key of validKeys)state.recentRecommended.push({key,source:cleanSource,at:now})
  state.recentRecommended=state.recentRecommended.slice(-60)
  persist(now)
  return true
 }

 function updateCompanion(patch,now=Date.now()){
  const state=container.accounts[accountKey]=pruneState(stateOf(),now)
  if(typeof patch?.enabled==='boolean')state.companion.enabled=patch.enabled
  if(patch?.lastLateNightDay===null||Number.isInteger(patch?.lastLateNightDay))state.companion.lastLateNightDay=patch.lastLateNightDay
  if(Number.isFinite(patch?.lastSkipTeaseAt))state.companion.lastSkipTeaseAt=patch.lastSkipTeaseAt
  persist(now)
  return structuredClone(state.companion)
 }

 function changeTopic({text,previous,forget,keep=false},now=Date.now()){
  const before={...get(now),recentDialog:stateOf().recentDialog}
  let topics=before.topics
  if(forget){
   topics=topics.filter(t=>!t.text.includes(forget))
   if(topics.length===before.topics.length)return false
  }else{
   text=cleanText(text,80)
   if(!text||previous&&!topics.some(t=>t.text===previous))return false
   topics=topics.filter(t=>t.text!==text&&t.text!==previous)
   const durable=keep||before.topics.some(t=>t.keep&&(t.text===text||t.text===previous))
   topics.push({text,date:now,...(durable?{keep:true}:{expiresAt:now+14*DAY_MS})})
  }
  stateOf().topics=[...topics.filter(t=>t.keep).slice(-20),...topics.filter(t=>!t.keep).slice(-20)]
  if(!persist(now)){container.accounts[accountKey]=before;throw Error('Memory write failed')}
  return true
 }
 function askStyle(styles,now=Date.now()){
  const state=stateOf(),seen=state.inquiry||{asked:[],at:0}
  if(!state.companion.enabled||now-seen.at<3*DAY_MS||state.preferences.filter(p=>p.kind==='longTerm').length>=30)return null
  const tag=cleanTags(styles).find(t=>!seen.asked.includes(t)&&
   !state.preferences.some(p=>p.text.includes(t)||p.tags?.includes(t)))
  if(!tag)return null
  const id=randomUUID()
  state.inquiry={asked:[...seen.asked,tag],at:now,id,tag}
  if(!persist(now)){container.accounts[accountKey].inquiry=seen;return null}
  return {tag,id}
 }
 function answerStyle(id,answer,now=Date.now()){
  const state=stateOf(),item=state.inquiry
  if(!id||item?.id!==id||!state.companion.enabled||!['like','sometimes','pass'].includes(answer))return false
  const before=structuredClone(state)
  try{
   delete item.id
   if(answer!=='pass'){
    const occasionally=answer==='sometimes',kind=occasionally?'contextual':'longTerm'
    if(state.preferences.filter(p=>p.kind===kind).length>=(occasionally?20:30)||state.preferences.some(p=>p.text.includes(item.tag)||p.tags?.includes(item.tag)))throw Error()
    staging=true
    addPreference({kind,polarity:'like',source:'chat',context:occasionally?'偶尔听':'',text:occasionally?item.tag+'偶尔听就好':'喜欢'+item.tag+'，可以多推荐',tags:[item.tag]},now)
    staging=false
   }
   if(!persist(now))throw Error()
   return true
  }catch{container.accounts[accountKey]=before;return false}
  finally{staging=false}
 }
 function clear(scope='all',now=Date.now()){
  let state=container.accounts[accountKey]=pruneState(stateOf(),now)
  if(scope==='all')dialogEpoch++
  if(scope==='all')state=container.accounts[accountKey]=emptyState(now)
  else if(scope==='preferences')state.preferences=[]
  else if(scope==='shortTerm')state.preferences=state.preferences.filter(p=>p.kind!=='shortTerm')
  else if(scope==='contextual')state.preferences=state.preferences.filter(p=>p.kind!=='contextual')
  else if(scope==='behaviors'){state.moments=[];state.behaviors={repeats:[],scenes:[],events:[],trackScores:{},tagScores:{},playLedger:{}}}
  else if(scope==='recommended')state.recentRecommended=[]
  else throw Object.assign(Error('未知清除范围。'),{status:400})
  if(!persist(now))throw Error('Memory clear failed')
  return get(now)
 }

 function summaryForGpt(now=Date.now(),ctx={}){
  const state=container.accounts[accountKey]=pruneState(stateOf(),now)
  const longTermLikes=state.preferences.filter(p=>p.kind==='longTerm'&&p.polarity==='like').slice(0,6).map(p=>p.text)
  const longTermDislikes=state.preferences.filter(p=>p.kind==='longTerm'&&p.polarity==='dislike').slice(0,4).map(p=>p.text)
  const contextualHabits=state.preferences.filter(p=>p.kind==='contextual').slice(0,6).map(p=>p.context?`[${p.context}] ${p.text}`:p.text)
  const shortTermMoods=state.preferences.filter(p=>p.kind==='shortTerm').slice(0,3).map(p=>p.text)
  const slot=Number.isInteger(ctx.slot)&&ctx.slot>=0&&ctx.slot<=3?ctx.slot:null
  const scene=VALID_SCENES.has(ctx.scene)?ctx.scene:null
  const today=dayNumber(now)
  const tagWeights=new Map()
  for(const row of state.behaviors.scenes){
   if(slot!==null&&row.slot!==slot)continue
   const w=(today-row.day<30?2:1)+(scene&&row.scene===scene?1:0)
   for(const tag of row.tags||[])tagWeights.set(tag,(tagWeights.get(tag)||0)+w)
  }
  const slotHabits=[...tagWeights.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([t])=>t)
  const lastDayEvents=state.behaviors.events.filter(e=>now-e.at<DAY_MS)
  const recentFullCount=lastDayEvents.filter(e=>e.type==='full').length
  const recentSkipCount=lastDayEvents.filter(e=>e.type==='skip').length
  const recentRepeatCount=lastDayEvents.filter(e=>e.type==='repeat').length
  const consecutiveSkips=Number.isInteger(ctx.consecutiveSkips)&&ctx.consecutiveSkips>0?Math.min(ctx.consecutiveSkips,10):0
  return {
   longTermLikes,
   longTermDislikes,
   contextualHabits,
   shortTermMoods,
   slotHabits,
   recentBehavior:{recentFullCount,recentSkipCount,recentRepeatCount,consecutiveSkips}
  }
 }

 return {
  dialogEpoch:()=>dialogEpoch,
  getRecentDialog(now=Date.now(),limit=8){
   const state=stateOf()
   const rows=pruneDialog(state.recentDialog,now)
   if(rows.length!==state.recentDialog?.length&&state.recentDialog?.length){
    state.recentDialog=rows
    persist(now)
   }
   return limit>0?rows.slice(-limit):[]
  },
  addDialog(q,reply,now=Date.now()){
   if(!safeDialog(q)||!safeDialog(reply))return true
   const state=stateOf(),before=state.recentDialog||[]
   state.recentDialog=[...before,{role:'user',text:q,at:now},{role:'assistant',text:reply,at:now}]
   if(persist(now))return true
   stateOf().recentDialog=before
   return false
  },
  clearDialog(){
   dialogEpoch++
   const state=stateOf(),before=state.recentDialog
   state.recentDialog=[]
   if(persist())return true
   stateOf().recentDialog=before
   return false
  },
  get,setAccount,activeAccount,changeTopic,askStyle,answerStyle,
  addPreference,updatePreference,deletePreference,applyMemoryUpdates,
  recordBehavior,recordRecommendations,updateCompanion,clear,summaryForGpt
 }
}
