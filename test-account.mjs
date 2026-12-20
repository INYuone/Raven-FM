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
console.log('PASS authenticated discovery cache stays local to the signed-in browser')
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
