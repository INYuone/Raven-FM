import {packs,packId} from './dj-packs.mjs'
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
export const root=process.env.RADIO_DATA_DIR||dirname(process.env.RADIO_MEMORY_PATH||fileURLToPath(import.meta.url))
export function load(path){
 try{return readFileSync(path,'utf8')}catch(e){if(e.code!=='ENOENT')throw e;return ''}
}
export function save(path,text){
 const tmp=path+'.'+process.pid+'.tmp'
 writeFileSync(tmp,text,{mode:0o600,flag:'wx'})
 renameSync(tmp,path)
}
const file=join(root,'.radio-diary.jsonl')
const labels={open:'打开电台',full:'听完',skip:'切走',fav:'收藏',unfav:'取消收藏',repeat:'重听',request:'点歌',chat:'Raven 说：',kuro:'Kuro 说：',todo:'完成待办：'}
export const safe=s=>typeof s==='string'&&!/绝密|机密|密码|密钥|验证码|bearer |sk-[a-z0-9_-]{12,}|口令|token|secret|api.?key|身份证|银行卡|手机号|cookie|password|二维码|登录态|账号|账户|\d{11}|https?:|(?:^|\s)\/[^\s]+\/|\/Users\/|[a-z]:\\/i.test(s)
const clean=(s,n)=>safe(s)?s.replace(/\s+/g,' ').trim().slice(0,n):''
export function recent({hours=720,limit=3000,types}={}){
 const cutoff=Date.now()-Math.min(hours,720)*3600000
 return load(file).split('\n').flatMap(line=>{
  if(!line)return []
  try{
   const r=JSON.parse(line)
   return r.at>=cutoff&&Object.hasOwn(labels,r.type)&&safe([r.text,r.title,r.artist,r.scene].join(" "))&&(!types||types.includes(r.type))?[r]:[]
  }catch{return []}
 }).slice(-limit)
}
export function append(e){
 const {type}=e
 if(e.useMemory===false||!Object.hasOwn(labels,type))return false
 const row={type,at:Date.now()}
 if(type==='chat'||type==='kuro'||type==='todo'){
  if(type==='kuro'&&(e.dj==='mochi'||packId(e.dj)))row.dj=e.dj
  row.text=clean(e.text,type==='kuro'?500:120)
  if(!row.text)return false
 }else if(type!=='open'){
  if(type==='skip'){
   if(e.manual!==true||e.failed||e.auto)return false
   row.sec=Math.max(0,Math.floor(Number(e.sec)||0))
  }
  row.title=clean(e.title,100)
  row.artist=clean(e.artist,80)
  if(!row.title||!row.artist)return false
  row.hour=new Date().getHours()
  row.scene=clean(e.scene,20)
  if(e.scene&&!row.scene)return false
 }
 save(file,[...recent({limit:2999}),row].map(r=>JSON.stringify(r)).join('\n')+'\n')
 return true
}
export const since=ts=>recent().filter(r=>r.at>ts)
export const kuroSaid=({hours=36,limit=6}={})=>recent({hours,limit,types:['kuro']}).map(r=>r.text)
export function format(rows){
 return rows.map(r=>{
  const d=new Date(r.at)
  const [m,day,h,min]=[d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0'))
  return m+'-'+day+' '+h+':'+min+' '+(r.type==='kuro'&&r.dj==='mochi'?'Mochi 说：':packId(r.dj)?(packs.get(r.dj)?.name||r.dj)+' 说：':labels[r.type])+(r.text|| (r.title?'《'+r.title+'》'+r.artist:''))+(r.type==='skip'?' '+r.sec+'秒':'')
 }).join('\n')
}
const normKey=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s._–—-]+/g,'')
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
export function signals(hours=720){
 const tracks={},artists={}
 for(const r of recent({hours,limit:3000})){
  if(!r.title||!r.artist)continue
  const tk=normKey(r.title)+'|'+normKey(r.artist),ak=normKey(r.artist)
  let dt=0,da=0
  if(r.type==='fav'){dt=3;da=1.2}
  else if(r.type==='unfav'){dt=-3;da=-1}
  else if(r.type==='repeat'){dt=2;da=.8}
  else if(r.type==='full'){dt=1.5;da=.6}
  else if(r.type==='request'){dt=1.5;da=.5}
  else if(r.type==='skip'){const early=(Number(r.sec)||0)<20;dt=early?-2:-.7;da=early?-.8:-.2}
  else continue
  const row=tracks[tk]||(tracks[tk]={score:0,lastAt:0})
  row.score=clamp(Math.round((row.score+dt)*10)/10,-6,8)
  if(['full','repeat','request','skip'].includes(r.type)&&r.at>row.lastAt)row.lastAt=r.at
  if(ak&&r.artist!=='未知歌手')artists[ak]=clamp(Math.round(((artists[ak]||0)+da)*10)/10,-4,4)
 }
 for(const k of Object.keys(tracks))if(!tracks[k].score&&!tracks[k].lastAt)delete tracks[k]
 for(const k of Object.keys(artists))if(!artists[k])delete artists[k]
 return {tracks,artists}
}
