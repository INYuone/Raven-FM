import {readFileSync,writeFileSync,existsSync} from 'node:fs'
const file=new URL('./profile.md',import.meta.url)
const limits={称呼:24,城市:48,音乐记忆:300,生活背景:200,交流习惯:120,不想被提及的话题:120,音乐品味:300,日常与情境:300}
const clean=(v,n)=>String(v??'').replace(/[\p{Cc}\p{Cf}<>]/gu,' ').replace(/\s+/g,' ').trim().slice(0,n)
export function readProfile(path=file){
 const raw=existsSync(path)?readFileSync(path,'utf8'):''
 const result={skipped:raw.includes('<!-- visited -->')}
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
  result[key]=clean(value,limits[key])
 }
 return result
}
export function writeProfileField(key,value,path=file){
 const p=readProfile(path)
 if(key!=='skipped'&&!Object.hasOwn(limits,key))throw Error('未知字段')
 p[key]=key==='skipped'?true:clean(value,limits[key])
 return saveProfile(p,path)
}
function saveProfile(p,path){
 writeFileSync(path,['# 听众档案',p.skipped?'<!-- visited -->':'',...Object.keys(limits).map(k=>k+'：'+p[k]),''].join('\n'),{mode:0o600})
 return p
}
export function listenerSummary(p){
 return {taste:p.音乐品味,routine:p.日常与情境,name:p.称呼,city:p.城市,musicMemory:p.音乐记忆,style:p.交流习惯,avoid:p.不想被提及的话题}
}
export function interview(path=file){
 const questions=['我该怎么称呼你？','你现在生活在哪座城市？','有没有一首歌，对你来说特别重要？愿意跟我说说为什么吗？']
 let step=-1,draft={}
 return ({survey,q})=>{
  const p=readProfile(path)
  if(survey==='start'||survey==='restart'){
   if(survey==='start'&&(p.skipped||p.称呼))return {}
   if(!existsSync(path))writeProfileField('skipped',true,path)
   step=0
   draft={}
  }else{
   if(survey!==step||step<0||typeof q!=='string'||!q.trim())return {}
   q=q.trim()
   if(/^(跳过|不答|算了|取消)$/.test(q)){
    step=-1;draft={}
    return {reply:'好，先听歌。这次的回答没有保存。'}
   }
   const key=['称呼','城市','音乐记忆'][step]
   const answer=step===0?q.replace(/^(?:你可以)?叫我/,'').replace(/吧$/,''):step===1?q.replace(/^我(?:住)?在/,'').replace(/[。！]$/,''):q
   draft[key]=clean(answer,limits[key])
   if(!draft[key])return {step,reply:questions[step]}
   if(step===2){
    if(/^(暂时没有|没有|暂时不说|不想说|保留原回答)[。！]?$/.test(q))delete draft.音乐记忆
    saveProfile({...p,...draft,skipped:true},path)
    step=-1;draft={}
    return {saved:true,reply:'记下了。以后想改，去设置里的「私人定制」就行。'}
   }
   step++
  }
  const note=['三问答完才保存，回复“取消”可退出。启用 AI 时会提供档案摘要。','只填城市名。开场天气开启时会向 Open-Meteo 查询城市及市级坐标。','只说歌名也可以，回复“暂时不说”可保留原来的音乐记忆。']
  return {step,reply:questions[step]+'（'+note[step]+'）'}
 }
}
