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
assert.deepEqual(host.listener.topics,['近期在工作'])
assert(!host.listener.musicMemory&&host.realWeather?.zh==='有雨')
assert(!buildContext('/host',{...input,allowWeather:false},deps,now).realWeather)
assert(buildHostPrompt(host).includes('近期在工作'))
assert(!buildHostPrompt(host).includes('露营'))
assert(buildContext('/host',{...input,track:{title:'纸船'}},deps,now).listener.musicMemory)
assert(!buildContext('/host',{...input,recentMemory:true},deps,now).listener.topics)
assert(!buildContext('/host',input,deps,now+15*day).listener.topics)
const off=buildContext('/chat',{useMemory:false,usePortrait:false,memory:{raw:true},profile:{raw:true}},deps,now)
assert(!off.memory&&!off.profile&&!off.listener.topics&&!off.listener.musicMemory)
assert.equal(localContext(personal,{}).song,'纸船')
assert.equal(localContext({交流习惯:'安静'},{}).quiet,true)
assert.equal(localContext({交流习惯:'可以开玩笑、吐槽。允许安静，不必每次都找话题。'},{}).quiet,false)
assert.equal(buildContext('/chat',{q:'天气',allowWeather:true},deps).realWeather.zh,'有雨')
console.log('PASS scoped programme, memory controls, song match, expiry and multi-day learning')

personal.音乐品味='爵士'.repeat(120)
personal.日常与情境='工作时听钢琴'
memory.addDialog('刚开会，绝密项目代号','好累吧',now)
const chatContext=buildContext('/chat',{history:[{text:'重复'}],q:'你好'},deps,now)
assert.equal(chatContext.history.length,2)
assert.equal(chatContext.listener.taste.length,240)
assert(!chatContext.profile)
const privateInput={...input,history:chatContext.history,recentChat:chatContext.history,recentDialog:chatContext.history,freshChat:true,recentTracks:[{title:'纸船',id:'隐私编号'}]}
const bridge=buildContext('/host',privateInput,deps,now)
assert.deepEqual(bridge.scenes,['工作'])
assert(!bridge.profile&&!bridge.memory&&bridge.listener.taste.length===90&&!bridge.recentTracks)
const show=buildContext('/host',{...privateInput,mode:'show',candidates:[input.track,input.track]},deps,now)
assert.equal(show.listener.taste.length,90)
assert(show.profile&&show.memory)
assert(buildHostPrompt(show).includes('纸船'))
for(const c of [show,bridge]){
 assert.doesNotMatch(buildHostPrompt(c),/绝密|好累吧|隐私编号/)
 const isolated=buildContext('/host',{...c,useMemory:false},deps,now)
 assert(!isolated.scenes&&!isolated.listener.topics&&!isolated.recentTracks&&!isolated.recentChat&&!isolated.recentDialog)
}
console.log('PASS chat history deduplication, show and bridge minimization')

memory.recordBehavior({type:'fav',key:'n:123',playId:'test41'},now)
memory.changeTopic({text:'秘密回忆',keep:true},now)
const remembered=buildContext('/host',{...input,trackKey:'n:123'},deps,now+200*day)
assert.match(remembered.listener.moment,/收藏/)
assert.doesNotMatch(buildHostPrompt(remembered),/n:123|秘密回忆/)
assert(!buildContext('/host',{...input,trackKey:'n:123',useMemory:false},deps,now).listener.moment)
console.log('PASS 4.1 song recall without chat')

memory.addDialog('今天写稿卡壳了，脑子有点胀','先歇会儿吧',now+1000)
const chatLinked=buildContext('/host',{...input,freshChat:true},deps,now+2000)
assert.equal(chatLinked.lastChat,'今天写稿卡壳了，脑子有点胀')
assert.match(buildHostPrompt(chatLinked),/刚发生的事：.*今天写稿卡壳了/)
assert(!buildContext('/host',{...input,freshChat:true,useMemory:false},deps,now+2000).lastChat)
assert(!buildContext('/host',{...input,mode:'show',candidates:[input.track,input.track],freshChat:true},deps,now+2000).lastChat)
console.log('PASS event-driven bridge connects safe lastChat and realWeather')
