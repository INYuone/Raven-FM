import {gateway} from './cloud.mjs'
import assert from 'node:assert/strict'
let calls=0
const ids=Array.from({length:475},(_,i)=>({id:i+1}))
const api={playlist_detail:async()=>({body:{code:200,playlist:{trackIds:ids,tracks:[{id:1,name:'one',fee:1}]}}}),song_detail:async({ids})=>({body:{code:200,songs:ids.split(',').reverse().map(id=>({id,name:'s'+id}))}}),song_url:async({id,br,timeout})=>{assert.equal(br,128000);assert.equal(timeout,12000);calls++;if(id==='3')throw {body:{code:-460}};return{body:{code:200,data:[{id,url:'http://m.music.126.net/test',freeTrialInfo:id==='2'?{}:null}]}}}}
const routes=gateway(()=>api),send=(status,data)=>({status,data})
const list=await routes('/music/sync',send)
assert.equal(list.data.songs[0].fee,1);assert.equal(list.data.songs.length,475);assert.equal(list.data.songs[474].title,'s475');assert.equal(calls,0)
for(const [id,status] of [[1,200],[2,403],[3,429],[1,429]])assert.equal((await routes('/music/play/'+id,send)).status,status)
assert.equal(calls,3)
assert.equal((await gateway(()=>api)('/music/play/2',send)).data.reason,'trial')
console.log('PASS 475, order, trial, -460, no retry')
assert.equal(routes.blocked(),true)
assert.deepEqual(routes.events().slice(-2).map(e=>e.result),['-460','paused'])
assert.equal(routes.events().at(-2).stage,'song_url')
assert(!JSON.stringify(routes.events()).includes('https:'))
for(const [stage,api2] of [
 ['playlist_detail',{playlist_detail:async()=>({body:{code:-460}})}],
 ['song_detail',{...api,song_detail:async()=>{throw {response:{data:{code:-460}}}}}],
 ['song_url',{song_url:async()=>({body:{code:200,data:[{code:-460}]}})}]
]){
 const g=gateway(()=>api2)
 const r=await g(stage==='song_url'?'/music/play/1':'/music/sync',send)
 assert.equal(r.data.source,'upstream');assert.equal(r.data.stage,stage)
 assert.equal((await g('/music/sync',send)).data.source,'local')
}
console.log('PASS diagnostics: stages, nested errors, local pause, no URLs')
let requests=0
const multi=gateway(()=>({playlist_detail:async({id})=>{
 requests++
 return {body:{code:200,playlist:{id:id==='44'?45:id,name:'测试合集',tracks:[{id:7,name:'甲'},{id:7,name:'甲'},{id:8,name:'乙'}]}}}
}}))
for(const v of ['0','-1','1.2','1?id=5','https://music.163.com','11111111111111111'])assert.equal((await multi('/music/sync/'+v,send)).status,404)
assert.equal(requests,0)
const custom=await multi('/music/sync/42',send)
assert.equal(custom.data.id,'42');assert.equal(custom.data.songs.length,2)
assert.equal((await multi('/music/sync/44',send)).status,422)
console.log('PASS numeric playlist routes, mismatch and dedup')
import {analyze} from './discovery.mjs'
const fixture={id:17,name:'测试',artists:[{name:'甲'}]}
const discovery=gateway(()=>({
 search:async({keywords})=>({body:{code:200,result:{songs:[fixture,fixture,{...fixture,id:'invalid'}]}}}),
 simi_song:async()=>({body:{code:200,songs:[fixture,{...fixture,id:18,fee:1}]}}),
 lyric:async()=>({body:{code:200,lrc:{lyric:'[00:02.25][00:12.450]远方\n[00:01]想念\n[00:15]远方'}}})
}))
assert.equal((await discovery('/music/search',send,' ')).status,400)
assert.equal((await discovery('/music/search',send,'搜索样本')).data.songs.length,1)
assert.equal((await discovery('/music/similar/17',send)).data.songs[0].id,'18')
const verses=(await discovery('/music/lyric/17',send)).data
assert.deepEqual(verses.lines.map(l=>l.at),[1,2.25,12.45,15])
assert.equal(verses.tags.find(t=>t.name==='旅途').count,1)
assert.equal(analyze('没有时间轴').lines[0].at,null)
assert(!JSON.stringify(discovery.events()).match(/搜索样本|远方/))
const paused=gateway(()=>({search:async()=>({body:{code:-460}})}))
assert.equal((await paused('/music/search',send,'测试')).status,429)
assert.equal((await paused('/music/similar/17',send)).data.source,'local')
console.log('PASS search, similarity, LRC timeline, themes, privacy, pause')
let simiCalls=0
const extGw=gateway(()=>({
 simi_song:async({id})=>{simiCalls++;return {body:{code:200,songs:[{id:Number(id),name:'种子曲',artists:[{name:'甲'}]},{id:Number(id)+100,name:'站外相似'+id,artists:[{name:'乙'}],fee:0},{id:201,name:'重复曲',artists:[{name:'丙'}],fee:0}]}}}
}))
const d1=await extGw('/music/discover',send,{seeds:['101','102']})
assert.equal(d1.status,200);assert.equal(d1.data.cached,false);assert.equal(simiCalls,2)
assert.equal(d1.data.songs.length,2)
assert(d1.data.songs.every(s=>s.externalSource==='相似推荐'&&s.id!=='101'&&s.id!=='102'))
const d2=await extGw('/music/discover',send,{seeds:['101','102']})
assert.equal(d2.data.cached,true);assert.equal(simiCalls,2)
const extBlocked=gateway(()=>({simi_song:async()=>({body:{code:-460}})}))
assert.equal((await extBlocked('/music/discover',send,{seeds:['101']})).status,429)
assert.equal((await extBlocked('/music/discover',send,{seeds:['101']})).data.source,'local')
console.log('PASS outside-playlist discover pool, dedup, cache and -460 guard')

const noteApi=gateway(()=>({
 song_detail:async({ids,timeout,cookie})=>{
  assert.equal(timeout,3000);assert.equal(cookie,undefined)
  if(ids==='88')throw {body:{code:-460}}
  return {body:{code:200,songs:[{id:12,name:'例曲',ar:[{name:'甲'}],al:{name:'样本'},publishTime:Date.UTC(2010,2,4),private:'drop'}]}}
 },
 lyric:async()=>({body:{code:200,lrc:{lyric:'[00:00.00]作词：甲\n[00:01]作曲 : 乙\n[00:02]编曲：丙\n[00:03]普通歌词'}}})
}))
assert.deepEqual((await noteApi('/music/notes/12',send)).data,{id:'12',title:'例曲',artist:'甲',fee:null,year:2010,album:'样本'})
assert.equal((await noteApi('/music/notes/13',send)).status,422)
assert.deepEqual((await noteApi('/music/lyric/12',send)).data.credits,{lyricist:'甲',composer:'乙',arranger:'丙'})
assert.equal((await noteApi('/music/notes/88',send)).status,429)
assert.equal((await noteApi('/music/notes/12',send)).data.source,'local')
console.log('PASS credits, record identity, metadata allowlist and pause')

const {albumStory}=await import('./discovery.mjs')
const record36={id:36,name:'纸飞机',ar:[{name:'测试歌手'}],al:{id:123,name:'专辑'}}
const album36={id:123,description:'《另一首》的灵感来自雨天。《纸飞机》的录音保留了第一遍的吉他声。'}
assert.equal(albumStory(album36,record36).facts,'《纸飞机》的录音保留了第一遍的吉他声。')
assert.equal(albumStory({...album36,id:99},record36),null)
assert.equal(albumStory(album36,{...record36,name:'纸飞机 (Live)'}),null)
assert.equal(albumStory({...album36,description:'《纸飞机》和《另一首》的录音是同一天。'},record36),null)
let finish36
const api36=gateway(async()=>({
 song_detail:async()=>({body:{code:200,songs:[record36]}}),
 album:async args=>{assert.equal(args.cookie,undefined);assert.equal(args.timeout,4500);return new Promise(resolve=>{finish36=()=>resolve({body:{code:200,album:album36}})})},
 lyric:async()=>({body:{code:200,lrc:{lyric:'作词：小张'}}})
}))
const slow36=api36('/music/background/36',send)
await new Promise(resolve=>setImmediate(resolve))
assert.equal((await api36('/music/notes/36',send)).status,200)
finish36()
assert.equal((await slow36).data.story.url,'https://music.163.com/album?id=123')
console.log('PASS exact album match and foreground access during background research')
const lookupTimes=[]
const credit36=gateway(async()=>({
 song_detail:async({timeout})=>{lookupTimes.push(timeout);return ({body:{code:200,songs:[record36]}})},
 album:async({timeout})=>{lookupTimes.push(timeout);return ({body:{code:200,album:{id:123,description:'这是一张专辑。'}}})},
 lyric:async({timeout})=>{lookupTimes.push(timeout);return ({body:{code:200,lrc:{lyric:'作词：甲\n作曲：乙\n正文不传回'}}})}
}))
const result36=await credit36('/music/background/36',send)
assert.deepEqual(lookupTimes,[4500,4500,4500])
assert.deepEqual(result36.data.credits,{composer:'乙',lyricist:'甲'})
assert(!JSON.stringify(result36).includes('正文不传回'))
const paused36=gateway(async()=>({
 song_detail:async()=>({body:{code:200,songs:[record36]}}),
 album:async()=>{throw {body:{code:-460}}}
}))
assert.equal((await paused36('/music/background/36',send)).status,429)
assert.equal((await paused36('/music/background/36',send)).data.source,'local')
console.log('PASS credit-only fallback, no lyric text and upstream pause')
