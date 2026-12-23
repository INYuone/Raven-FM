import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {gateway} from './cloud.mjs'
const id=randomUUID(),other=randomUUID()
const saved=new Map()
const store={get:k=>saved.get(k),put:(k,v)=>saved.set(k,v),remove:k=>saved.delete(k)}
const send=(code,data)=>({code,data})
let state=801,used=false
const api={
 login_qr_key:async()=>({body:{data:{code:200,unikey:'fixture'}}}),
 login_qr_create:async()=>({body:{data:{qrimg:'data:image/png;base64,AAAA'}}}),
 login_qr_check:async()=>({body:{code:state},cookie:['MUSIC_U=simulated-only; Path=/']}),
 song_url:async p=>{used=p.cookie?.MUSIC_U==='simulated-only';return {body:{code:200,data:[{id:p.id,url:'https://m.music.126.net/test'}]}}},
 recommend_songs:async({cookie})=>({body:{code:200,recommend:cookie?[{id:27,name:'每日单曲'}]:[]}}),
 personal_fm:async()=>({body:{code:200,data:[]}}),
 search:async p=>{assert(!p.cookie);return {body:{code:200,result:{songs:[]}}}}
}
const create=()=>gateway(()=>api,undefined,store)
let g=create()
const call=(action,key=id)=>g('/music/'+action,send,undefined,key)
assert.equal((await call('qr')).data.state,'waiting')
assert.equal((await call('check')).data.state,'waiting')
state=802;assert.equal((await call('check')).data.state,'confirm')
assert.equal((await call('check',other)).data.state,'expired')
state=803;const connected=await call('check')
assert(connected.data.saved)
assert(!JSON.stringify([connected,g.events()]).includes('simulated-only'))
assert.equal((await call('play/1',other)).code,401)
assert.equal((await call('play/1')).code,200);assert(used)
assert.equal((await g('/music/search',send,'test',id)).code,200)
const discovery=(await call('discover')).data
assert.equal(discovery.songs[0].id,'27')
assert(!JSON.stringify(discovery).includes(id)&&!JSON.stringify(discovery).includes('simulated-only'))
assert((await call('discover')).data.cached)
assert.deepEqual((await call('discover',other)).data.songs,[])
assert.equal((await call('daily',other)).code,401)
const daily=(await call('daily')).data
assert.equal(daily.songs[0].id,'27')
assert.equal(daily.songs[0].externalSource,'每日推荐')
assert(!JSON.stringify(daily).includes(id)&&!JSON.stringify(daily).includes('simulated-only'))
assert((await call('daily')).data.cached)
console.log('PASS authenticated discovery and daily recommendation cache stay local to the signed-in browser')
g=create()
assert.equal((await call('restore',other)).data.state,'off')
assert.equal((await call('restore')).data.state,'connected')
g=create()
assert.equal((await call('play/1')).code,200)
await call('disconnect');assert.equal(saved.size,0)
assert.equal((await call('restore')).data.state,'off')
await call('qr');state=800;assert.equal((await call('check')).data.state,'expired')
await call('qr');await call('cancel');assert.equal((await call('check')).data.state,'expired')
await call('qr');state=-460;assert.equal((await call('check')).code,429)
assert.equal((await call('disconnect')).code,200)
console.log('PASS scan states, isolation, playback, anonymous search, restart, disconnect, expiry, cancel, -460')

// Account catalogs are authorized by the active login, never a client-supplied UID.
let user=11,seen=[],inFlight
const ok=body=>({body:{code:200,...body}})
Object.assign(api,{
 login_qr_check:async()=>({body:{code:803},cookie:['MUSIC_U=mock'+user]}),
 user_account:async({cookie})=>ok({profile:{userId:Number(cookie.MUSIC_U.slice(4))}}),
 user_playlist:async({cookie,uid,offset})=>{
  seen.push([cookie.MUSIC_U,uid,offset])
  return ok({more:!offset,playlist:offset?[{id:uid+'2',subscribed:true},{id:uid+'3'}]:[{id:uid+'1',specialType:5}]})
 },
 playlist_detail:async({cookie,id})=>{
  if(inFlight)await inFlight
  return ok({playlist:{id,name:'fixture',trackIds:[{id:10}],tracks:[]}})
 },
 song_detail:async({cookie})=>ok({songs:[{id:10,name:cookie?'member':'public'}]})
})
g=create()
const login=async()=>{await call('qr');await call('check');return (await call('playlists')).data}
const detail=(target,owner)=>g('/music/sync/'+target,send,undefined,id,owner)
assert.equal((await call('playlists')).code,401)
const first=await login()
assert.deepEqual(first.lists.map(l=>l.kind),['liked','saved','created'])
assert.deepEqual(seen,[['mock11','11',0],['mock11','11',1]])
assert(!JSON.stringify(first).includes('mock11'))
assert.equal((await call('playlists',other)).code,401)
assert.equal((await detail('111',first.owner)).data.songs[0].title,'member')
assert.equal((await detail('999',first.owner)).code,403)
assert.equal((await g('/music/sync/999',send)).data.songs[0].title,'public')
let release
inFlight=new Promise(resolve=>release=resolve)
const stale=detail('111',first.owner)
await new Promise(resolve=>setImmediate(resolve))
await call('disconnect')
release()
assert.equal((await stale).code,401)
user=22
const second=await login()
assert.notEqual(first.owner,second.owner)
assert.equal((await detail('111',first.owner)).code,401)
assert.equal((await detail('111',second.owner)).code,403)
assert.equal((await detail('221',second.owner)).code,200)
g=create()
await call('restore')
assert.equal((await call('playlists')).data.owner,second.owner)
api.user_account=async()=>({body:{code:301}})
assert.equal((await call('playlists')).code,401)
assert.equal((await call('restore')).data.state,'off')
console.log('PASS playlist pagination, account switch, authorization, logout race, restore, expiry')
