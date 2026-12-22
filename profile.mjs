import {readFileSync,existsSync} from 'node:fs'
const file=new URL('./profile.md',import.meta.url)
import {normalizeBirthday} from './calendar.mjs'
const limits={生日:5,称呼:24,城市:48,音乐记忆:300,生活背景:200,交流习惯:120,不想被提及的话题:120,音乐品味:300,日常与情境:300}
const clean=(v,n)=>String(v??'').replace(/[\p{Cc}\p{Cf}<>]/gu,' ').replace(/\s+/g,' ').trim().slice(0,n)
export function readProfile(path=file){
 const raw=existsSync(path)?readFileSync(path,'utf8'):''
 const result={}
 for(const key of Object.keys(limits)){
  const line=raw.match(new RegExp('^ *(?:- *)?'+key+' *[:：](.*)$','m'))
  let value=line?.[1]||''
  if(line&&['音乐品味','日常与情境'].includes(key)){
   const tail=raw.slice(line.index+line[0].length).split(/\r?\n/).slice(1)
   for(const row of tail){
    if(/^\s*(?:#|<!--|(?:- *)?[^：:]{1,16}[:：])/.test(row))break
    value+=' '+row
   }
  }
  result[key]=key==='生日'?(normalizeBirthday(value.trim())||''):clean(value,limits[key])
 }
 return result
}
export function listenerSummary(p){
 return {taste:p.音乐品味,routine:p.日常与情境,name:p.称呼,city:p.城市,musicMemory:p.音乐记忆,style:p.交流习惯,avoid:p.不想被提及的话题}
}
