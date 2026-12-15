import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {gateway} from './cloud.mjs'
import {createPortraitStore} from './portrait.mjs'

const tab=randomUUID(),store={get:k=>k===tab?'fixture-only':null}
const send=(code,data)=>({code,data})
const song={id:23,ar:[{name:'甲'}],name:'不返回具体曲名',publishTime:Date.UTC(2016,5,1)}
const songRecent={id:29,ar:[{name:'丙'}],name:'Evening Jazz',publishTime:Date.UTC(2023,2,1)}
const responses={
 user_account:{account:{id:987654},profile:{nickname:'私密昵称'}},
 user_playlist:{playlist:[
  {name:'自建',creator:{userId:987654},tags:['爵士','华语']},
  {name:'收藏',userId:91,tags:['民谣']},
  {name:'收藏二',subscribed:true,tags:['爵士','欧美']}
 ]},
 likelist:{ids:[23,23,25]},
 user_record:({type})=>type===1?{weekData:[{song:songRecent}]}:{allData:[{song},{song}]},
 record_recent_song:{data:{list:[{data:song,playTime:'不返回时间'},{data:songRecent,playTime:'不返回时间'}]}},
 record_recent_playlist:{data:{list:[{data:{name:'最近'}}]}},
 artist_sublist:{data:[{name:'乙'}]},
 album_sublist:{data:[{name:'专辑'}]},
 style_preference:{data:{tagPreferenceList:[{tagName:'爵士',ratio:45},{tagName:'轻音乐',ratio:20}]}},
 song_detail:{songs:[{id:25,ar:[{name:'丁'}],name:'Old Melody',publishTime:Date.UTC(1998,8,1)}]}
}
let calls=[],active=0,parallel=false
function fixture(overrides={},options={}){
 const api={}
 for(const [name,body] of Object.entries({...responses,...overrides})){
  api[name]=async params=>{
   calls.push([name,params])
   if(active++)parallel=true
   try{return {body:{code:200,...(typeof body==='function'?await body(params):body)}}}
   finally{active--}
  }
 }
 return gateway(()=>api,undefined,store,options)
}
const read=(g,key,body)=>g('/music/portrait',send,body,key)
const g=fixture()
assert.equal((await read(g)).code,401)
assert.equal((await read(g,randomUUID())).code,401)
assert.equal(calls.length,0)
const {code,data}=await read(g,tab)
assert.equal(code,200)
assert.equal(calls.length,11)
assert(!parallel&&calls.every(([,p])=>p.cookie.MUSIC_U==='fixture-only'&&p.timeout===4000))
assert.deepEqual(data.counts,{liked:2,created:1,saved:2,all:1,week:1,recent:2,recentLists:1,artists:1,albums:1})
assert.deepEqual(data.ids.all,['23'])
assert.deepEqual(data.top.recent,['甲','丙'])
assert.deepEqual(data.top.saved,['收藏','收藏二'])
// Multi-dimensional assertions & provenance
assert.equal(data.styles.top[0].name,'爵士')
assert.equal(data.styles.acquisition,'real')
assert(data.styles.source.includes('曲风偏好'))
assert(data.languages.top.some(x=>x.name==='华语'))
assert(!data.languages.top.some(x=>x.name==='欧美/英文'))
assert(data.languages.top.some(x=>x.name==='欧美'))
assert.equal(data.languages.acquisition,'inferred')
assert(data.eras.distribution.some(x=>x.name==='10年代'))
assert(data.eras.distribution.some(x=>x.name==='90年代'))
assert.equal(data.eras.acquisition,'real')
assert.equal(data.collection.likedInAllRate,100)
assert.equal(data.collection.recentInLikedCount,1)
assert(data.evolution.recentRisingArtists.includes('丙'))
assert.equal(data.evolution.acquisition,'inferred')
assert(Array.isArray(data.dimensions)&&data.dimensions.length===9)
assert.equal(data.dimensions.find(d=>d.key==='liked').status,'real')
assert.equal(data.dimensions.find(d=>d.key==='languages').status,'inferred')
assert.equal(data.completeness.availableCore,9)
assert.equal(data.completeness.percent,100)
assert(data.tasteSummary&&typeof data.tasteSummary.text==='string'&&data.tasteSummary.sufficient===true)
assert(data.accountKey&&data.accountKey.startsWith('acct_')&&!data.accountKey.includes('987654'))
assert(!data._cache)
assert(data.gptSummary&&Array.isArray(data.gptSummary.styles)&&data.gptSummary.styles.includes('爵士'))
assert(Array.isArray(data.gptSummary.topArtists)&&data.gptSummary.topArtists.length<=15)
assert(Array.isArray(data.gptSummary.recentArtists)&&data.gptSummary.recentArtists.length<=5)
// Privacy: no uid, nickname, cookie, or raw song title leaked
assert(!/987654|私密昵称|fixture-only|不返回|Evening Jazz|Old Melody/.test(JSON.stringify([data,g.events()])))
assert.equal((await read(g,randomUUID())).code,401)

// Caching & cooldown + disk persistence
const dir=mkdtempSync(join(tmpdir(),'raven-portrait-'))
try{
 const profilePath=join(dir,'profile.json')
 const pStore=createPortraitStore(profilePath)
 calls=[]
 const cachedGw=fixture({},{profileStore:pStore,portraitCacheTtlMs:60000,portraitCooldownMs:60000})
 const first=await read(cachedGw,tab)
 assert.equal(first.code,200)
 assert.equal(first.data.cached,false)
 const fetchedCalls=calls.length
 const second=await read(cachedGw,tab)
 assert.equal(second.code,200)
 assert.equal(second.data.cached,true)
 assert.equal(calls.length,fetchedCalls)
 // Cooldown blocks immediate force refresh without triggering -460
 const forced=await read(cachedGw,tab,{force:true})
 assert.equal(forced.code,429)
 assert.equal(forced.data.source,'cooldown')
 assert.equal(cachedGw.blocked(),false)
 // Reload from disk after simulated restart: MUST NOT auto-expose private portrait before confirming login!
 const switchedAccounts=[]
 const restartedGw=fixture({},{profileStore:createPortraitStore(profilePath),portraitCacheTtlMs:60000,onAccountChange:k=>switchedAccounts.push(k)})
 assert.equal(restartedGw.cachedPortrait(),null)
 // Confirming login via /music/restore binds and restores the authenticated account's cached portrait
 const restoredRes=await restartedGw('/music/restore',send,undefined,tab)
 assert.equal(restoredRes.code,200)
 assert.equal(restoredRes.data.state,'connected')
 assert(restartedGw.cachedPortrait()&&restartedGw.cachedPortrait().styles.top[0].name==='爵士')
 assert.equal(switchedAccounts.at(-1),first.data.accountKey)
 // Incremental update reuses low-frequency endpoints (fewer upstream calls)
 calls=[]
 const incGw=fixture({},{profileStore:createPortraitStore(profilePath),portraitCacheTtlMs:60000,portraitCooldownMs:0})
 await incGw('/music/restore',send,undefined,tab)
 const inc=await read(incGw,tab,{force:true})
 assert.equal(inc.code,200)
 assert.equal(inc.data.updateMode,'incremental')
 assert(inc.data.reused.includes('user_playlist')&&inc.data.reused.includes('artist_sublist'))
 assert(calls.length<fetchedCalls)
 // Upstream failure preserves last valid portrait
 const failGw=fixture({
  likelist:{code:502},user_playlist:{code:502},user_record:{code:502},
  record_recent_song:{code:502},record_recent_playlist:{code:502},
  artist_sublist:{code:502},album_sublist:{code:502}
 },{profileStore:createPortraitStore(profilePath),portraitCacheTtlMs:0,portraitCooldownMs:0})
 await failGw('/music/restore',send,undefined,tab)
 const failRes=await read(failGw,tab,{force:true,full:true})
 assert.equal(failRes.code,502)
 assert(failRes.data.portrait&&failRes.data.portrait.styles.top[0].name==='爵士')
 assert(failGw.cachedPortrait()&&failGw.cachedPortrait().styles.top[0].name==='爵士')
 // Account isolation: switching account writes to a separate partition
 const otherAccountGw=fixture({
  user_account:{account:{id:112233},profile:{nickname:'第二账号'}},
  style_preference:{data:{tagPreferenceList:[{tagName:'电子',ratio:80}]}}
 },{profileStore:createPortraitStore(profilePath),portraitCacheTtlMs:0,portraitCooldownMs:0})
 const otherRes=await read(otherAccountGw,tab,{force:true,full:true})
 assert.equal(otherRes.code,200)
 assert.notEqual(otherRes.data.accountKey,first.data.accountKey)
 assert.equal(otherRes.data.styles.top[0].name,'电子')
 const pStoreCheck=createPortraitStore(profilePath)
 assert.equal(pStoreCheck.listAccounts().length,2)
 assert.equal(pStoreCheck.load(first.data.accountKey).styles.top[0].name,'爵士')
 assert.equal(pStoreCheck.load(otherRes.data.accountKey).styles.top[0].name,'电子')
 // Disconnect clears active cache & tab binding, and after restart does NOT reload old account, while keeping saved account data intact
 await otherAccountGw('/music/disconnect',send,undefined,tab)
 assert.equal(otherAccountGw.cachedPortrait(),null)
 const afterLogoutRestart=fixture({},{profileStore:createPortraitStore(profilePath),portraitCacheTtlMs:60000})
 assert.equal(afterLogoutRestart.cachedPortrait(),null)
 await afterLogoutRestart('/music/restore',send,undefined,tab)
 assert.equal(afterLogoutRestart.cachedPortrait(),null)
 assert.equal(createPortraitStore(profilePath).load(otherRes.data.accountKey).styles.top[0].name,'电子')
 restartedGw.clearPortrait()
 assert.equal(restartedGw.cachedPortrait(),null)
}finally{
 rmSync(dir,{recursive:true,force:true})
}

// Partial failure & explicit gaps
const partial=await read(fixture({
 album_sublist:{code:503},
 record_recent_song:{},
 style_preference:{code:404},
 song_detail:{code:502},
 user_playlist:{playlist:[{name:'无标签',creator:{userId:987654}}]},
 user_record:()=>({allData:[{song:{id:23,ar:[{name:'甲'}],name:'不返回'}}],weekData:[]})
}),tab)
assert.deepEqual(partial.data.failed,['recent','albums'])
assert.equal(partial.data.counts.recent,null)
assert.deepEqual(partial.data.ids.recent,[])
assert(partial.data.gaps.some(x=>x.field==='styles'))
assert(partial.data.gaps.some(x=>x.field==='eras'))
assert(partial.data.gaps.some(x=>x.field==='albums'))

assert.equal((await read(fixture({user_account:{account:null}}),tab)).code,401)
calls=[]
const stop=fixture({user_playlist:{code:-460}})
assert.equal((await read(stop,tab)).code,429)
assert.equal((await read(stop,tab)).code,429)
assert.equal(calls.length,3)
calls=[]
const revoke=fixture({likelist:async()=>{await revoke('/music/disconnect',send,undefined,tab);return {ids:[23]}}})
assert.equal((await read(revoke,tab)).code,401)
assert.equal(calls.length,2)
console.log('PASS read-only portrait, multi-dim analysis, gaps, cache/cooldown, persistence, privacy, -460, logout')
