import {readFileSync,writeFileSync,existsSync} from 'node:fs'
const file=new URL('./profile.md',import.meta.url)
const limits={称呼:24,城市:48,生活背景:200,交流习惯:120,不想被提及的话题:120}
const clean=(v,n)=>String(v??'').replace(/[\p{Cc}\p{Cf}<>]/gu,' ').replace(/\s+/g,' ').trim().slice(0,n)
export function readProfile(path=file){
 const raw=existsSync(path)?readFileSync(path,'utf8'):''
 const result={skipped:raw.includes('<!-- visited -->')}
 for(const key of Object.keys(limits)){
  const line=raw.match(new RegExp('^ *(?:- *)?'+key+' *[:：](.*)$','m'))
  result[key]=clean(line?.[1],limits[key])
 }
 return result
}
export function writeProfileField(key,value,path=file){
 const p=readProfile(path)
 if(key!=='skipped'&&!Object.hasOwn(limits,key))throw Error('未知字段')
 p[key]=key==='skipped'?true:clean(value,limits[key])
 writeFileSync(path,['# 听众档案',p.skipped?'<!-- visited -->':'',...Object.keys(limits).map(k=>k+'：'+p[k]),''].join('\n'),{mode:0o600})
 return p
}
export function listenerSummary(p){
 return {name:p.称呼,city:p.城市,style:p.交流习惯,avoid:p.不想被提及的话题}
}
export function interview(path=file){
 const questions=['我该怎么称呼你？','你在哪个城市？只写城市就好。','你喜欢我多聊还是安静些？有不想聊的也可以写在「不聊」后面。']
 let step=-1
 return ({survey,q})=>{
  const p=readProfile(path)
  if(survey==='start'){
   if(p.skipped||p.称呼)return {}
   writeProfileField('skipped',true,path)
   step=0
  }else{
   if(survey!==step||step<0||typeof q!=='string'||!q.trim())return {}
   if(/^(跳过|不答|算了|取消)$/.test(q)){step=-1;return {reply:'好，先听歌。'}}
   if(step===2){
    const [style,avoid]=q.split(/(?:不要聊|不想聊|别聊|不聊|不想提及)/,2)
    writeProfileField('交流习惯',style.replace(/[，,。 ]+$/,''),path)
    if(avoid)writeProfileField('不想被提及的话题',avoid,path)
   }else writeProfileField(step?'城市':'称呼',q.replace(step?/^我(?:住)?在/:/^(?:你可以)?叫我/,'').replace(/吧$/,''),path)
   if(++step===3){step=-1;return {reply:'记下了，下次启动就会用上。'}}
  }
  return {step,reply:questions[step]+'（仅存本机档案，启用 AI 时会提供摘要。回复“跳过”结束。）'}
 }
}
