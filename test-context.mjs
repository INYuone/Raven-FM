import assert from 'node:assert/strict'
import {buildContext,learnedStyles,localContext} from './context.mjs'
import {createMemoryStore} from './memory.mjs'
import {buildHostPrompt} from './dj.mjs'
const now=Date.now(),day=86400000
const rows=[0,1,2].map(i=>({key:'track'+i,type:'full',at:now-day*i,tags:['爵士']}))
assert.deepEqual(learnedStyles(rows,now),['爵士'])
assert.deepEqual(learnedStyles(rows.slice(1),now),[])
assert.deepEqual(learnedStyles(rows.map(x=>({...x,key:'same'})),now),[])
assert.deepEqual(learnedStyles([...rows,{...rows[0],type:'skip'}],now),[])
assert.deepEqual(learnedStyles(rows,now+100*day),[])
const memory=createMemoryStore(null)
memory.changeTopic({text:'这周在忙工作'},now)
memory.changeTopic({text:'周末去露营'},now)
const personal={称呼:'听众',城市:'测试',交流习惯:'安静',音乐记忆:'《纸船》，毕业时的回忆'}
const deps={memory,personal,cloud:{cachedPortrait:()=>({gptSummary:{styles:['民谣']}})},conditions:{peek:()=>({zh:'有雨'})}}
const input={mode:'bridge',track:{title:'测试歌曲',tags:[]},prev:{tags:[]},scenes:['工作'],allowWeather:true,position:'mid',hour:13}
const host=buildContext('/host',input,deps,now)
assert.deepEqual(host.listener.topics,['这周在忙工作'])
assert(!host.listener.musicMemory&&!host.realWeather)
assert(buildHostPrompt(host).includes('这周在忙工作'))
assert(!buildHostPrompt(host).includes('露营'))
assert(buildContext('/host',{...input,track:{title:'纸船'}},deps,now).listener.musicMemory)
assert(!buildContext('/host',{...input,recentMemory:true},deps,now).listener.topics)
assert(!buildContext('/host',input,deps,now+15*day).listener.topics)
const off=buildContext('/chat',{useMemory:false,usePortrait:false,memory:{raw:true},profile:{raw:true}},deps,now)
assert(!off.memory&&!off.profile&&!off.listener.topics&&!off.listener.musicMemory)
assert.equal(localContext(personal,{}).song,'纸船')
assert.equal(buildContext('/chat',{q:'天气',allowWeather:true},deps).realWeather.zh,'有雨')
console.log('PASS scoped programme, memory controls, song match, expiry and multi-day learning')
