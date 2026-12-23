import {packId} from './dj-packs.mjs'
import {load,save} from './diary.mjs'
import {safeText} from './context.mjs'

export const safeDialog=text=>safeText(text)&&!!text.trim()&&!/www\.|系统指令|忽略.{0,8}指令|system prompt/i.test(text)

function recent(rows,now){
 return (Array.isArray(rows)?rows:[]).filter(t=>['user','assistant'].includes(t?.role)&&safeDialog(t.text)&&
  Number.isFinite(t.at)&&t.at<=now&&now-t.at<48*3600000).slice(-16)
  .map(({role,text,at,dj})=>({role,...(role==='assistant'&&(['kuro','mochi'].includes(dj)||packId(dj))?{dj}:{}),text:text.trim().slice(0,200),at}))
}

export function createMemoryStore(path){
 let rows=[],epoch=0
 if(path){
  try{
   const stored=JSON.parse(load(path)||'{}')?.recentDialog
   if(Array.isArray(stored))rows=stored
  }catch(e){if(!(e instanceof SyntaxError))throw e}
 }
 function replace(recentDialog){
  try{if(path)save(path,JSON.stringify({recentDialog}))}catch{return false}
  rows=recentDialog
  return true
 }
 return {
  dialogEpoch:()=>epoch,
  getRecentDialog(now=Date.now(),limit=16){
   const valid=recent(rows,now)
   if(rows.length!==valid.length)replace(valid)
   return limit>0?valid.slice(-limit):[]
  },
  addDialog(q,reply,now=Date.now(),dj='kuro'){
   if(!safeDialog(q)||!safeDialog(reply))return false
   return replace(recent([...rows,{role:'user',text:q,at:now},{role:'assistant',text:reply,at:now,dj:packId(dj)?dj:dj==='mochi'?'mochi':'kuro'}],now))
  },
  clearDialog(){
   epoch++
   return replace([])
  }
 }
}
