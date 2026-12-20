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
