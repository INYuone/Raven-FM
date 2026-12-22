import assert from 'node:assert/strict'
import {buildContext} from './context.mjs'
import {createMemoryStore} from './memory.mjs'
import {buildHostPrompt,buildChatPrompt} from './dj.mjs'

const memory=createMemoryStore(null)
for(let i=0;i<6;i++)memory.addDialog('问题'+i,'答复'+i)
const personal={称呼:'听众',城市:'测试市',音乐品味:'爵士'.repeat(70),日常与情境:'读书',音乐记忆:'毕业时的歌',交流习惯:'少说话'}
const deps={memory,personal,conditions:{peek:city=>city==='测试'?{zh:'有雨'}:null},knowledge:{
 visible:()=>'常听民谣',recent:()=>[{type:'chat',text:'今天练琴了'}],format:rows=>rows[0].text,kuroSaid:()=>['试试这一首']
}}
const track={title:'纸船',tags:[],id:'private',cookie:'private',audio:'private',artist:'/Users/private/file'}
const body={q:'你好',hour:13,track,candidates:[track,track],songs:[track],allowWeather:true,
 history:[{role:'user',text:'private'}],accountId:'private',listener:{name:'private'},realWeather:{zh:'private'},
 diary:'private',knows:'private',kuroSaid:['private'],lastChat:'private',recentDialog:'private',cookie:'private'}
for(const event of ['chat','opening','change','outro']){
 const chat=event==='chat',prompt=chat?buildChatPrompt:data=>buildHostPrompt({...data,event})
 const build=options=>buildContext(chat?'/chat':'/host',{...body,...options},deps)
 const input=build({})
 const json=JSON.parse(prompt(input).split('\n').at(-1))
 assert.equal(json.listener.taste,personal.音乐品味)
 assert.equal(json.listener.routine,'读书')
 assert.equal(json.listener.musicMemory,'毕业时的歌')
 assert.equal(json.realWeather.zh,'有雨')
 assert.equal(json.knows,'常听民谣')
 assert.equal(json.diary,'今天练琴了')
 assert.deepEqual(json.kuroSaid,['试试这一首'])
 assert(!prompt(input).includes('private'))
 if(chat){
  assert.equal(json.history.length,8)
  assert.deepEqual(json.history[0],{role:'user',text:'问题2'})
 }else assert(!json.history)
 const off=build({useMemory:false,allowWeather:false,scenes:['练琴'],recentTracks:[track]})
 for(const key of ['history','diary','knows','kuroSaid','scenes','recentTracks','realWeather']){
  assert(!(key in off))
  assert(!Object.hasOwn(JSON.parse(prompt(off).split('\n').at(-1)),key))
 }
 assert.deepEqual(off.listener,input.listener)
 const local=build({shareDiary:false})
 assert(!local.diary&&!local.knows&&!local.kuroSaid)
 if(chat)assert.equal(local.history.length,8)
}
console.log('PASS shared chat and host context, memory, diary and weather switches')
for(const s of ['token:private','Cookie:private','账号 ID 123','userId=123','二维码','data:audio/wav;base64,private','/tmp/private','file:///private']){
 const input=buildContext('/chat',body,{...deps,personal:{...personal,音乐记忆:s}})
 assert(!input.listener.musicMemory)
 assert.throws(()=>buildChatPrompt({...input,q:s}),{status:400})
}
console.log('PASS private metadata, local paths, audio and credentials excluded')

for(const route of ['/host','/chat']){
 const base=buildContext(route,{},deps)
 const selected=buildContext(route,{dj:'mochi',cookie:'private',history:[{text:'private'}],accountId:'private'},deps)
 assert.deepEqual(selected,{...base,dj:'mochi'})
 assert.doesNotMatch(JSON.stringify(selected),/private/)
}
console.log('PASS shared DJ context and privacy boundary')
memory.addDialog('晚上好','汪',Date.now(),'mochi')
assert.equal(buildContext('/chat',{},deps).history.at(-1).dj,'mochi')
const yesterday=Date.now()-86400000
const rows=[...Array.from({length:9},(_,i)=>({type:'todo',at:yesterday+i,text:'完成'+i})),
 ...Array.from({length:22},(_,i)=>({type:'full',at:Date.now()+i,text:'歌曲'+i}))]
const source={...deps,knowledge:{...deps.knowledge,recent:({hours})=>{assert.equal(hours,48);return rows},format:r=>r.map(x=>x.text).join('\n')}}
for(const route of ['/host','/chat']){
 const openTodos=[1,'密码','/tmp/private','  ','  练琴  ',...Array(10).fill('读'.repeat(90))]
 const build=extra=>buildContext(route,{...body,openTodos,...extra},source)
 const result=build({})
 assert.deepEqual(result.diary.split('\n'),rows.filter((_,i)=>i&&i!==9&&i!==10).map(r=>r.text))
 assert.deepEqual(result.openTodos,['练琴',...Array(7).fill('读'.repeat(80))])
 const prompt=route==='/chat'?buildChatPrompt(result):buildHostPrompt({...result,event:'opening'})
 assert.match(prompt,/不要唠叨催促/)
 assert.deepEqual(JSON.parse(prompt.split('\n').at(-1)).openTodos,result.openTodos)
 for(const change of [{shareDiary:false},{useMemory:false},{openTodos:'x'},{openTodos:['密码']}])assert(!('openTodos' in build(change)))
}
console.log('PASS shared DJ history, retained todos and private open todos')
{
 const data={daysAway:8,returnLine:{zh:'fake',en:'fake'}}
 for(const useMemory of [true,false]){
  const out=buildContext('/host',{...data,useMemory},{...deps,birthday:'12-25'},new Date(2026,11,25))
  assert.equal(out.occasion.type,'birthday')
  assert.equal(out.daysAway,useMemory?8:undefined)
  assert.ok(!out.returnLine&&!JSON.stringify(out).includes('12-25'))
 }
 assert.equal(buildContext('/host',{daysAway:3651},deps).daysAway,undefined)
 console.log('PASS calendar privacy')
}
