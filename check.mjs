import {gateway} from './cloud.mjs'
import assert from 'node:assert/strict'
let calls=0
const ids=Array.from({length:475},(_,i)=>({id:i+1}))
const api={playlist_detail:async()=>({body:{code:200,playlist:{trackIds:ids,tracks:[{id:1,name:'one'}]}}}),song_detail:async({ids})=>({body:{code:200,songs:ids.split(',').reverse().map(id=>({id,name:'s'+id}))}}),song_url_v1:async({id})=>{calls++;if(id==='3')throw {body:{code:-460}};return{body:{code:200,data:[{id,url:'http://m.music.126.net/test',freeTrialInfo:id==='2'?{}:null}]}}}}
const routes=gateway(()=>api),send=(status,data)=>({status,data})
const list=await routes('/music/sync',send)
assert.equal(list.data.songs.length,475);assert.equal(list.data.songs[474].title,'s475');assert.equal(calls,0)
for(const [id,status] of [[1,200],[2,403],[3,429],[1,429]])assert.equal((await routes('/music/play/'+id,send)).status,status)
assert.equal(calls,3)
console.log('PASS 475, order, trial, -460, no retry')
assert.equal(routes.blocked(),true)
assert.deepEqual(routes.events().slice(-2).map(e=>e.result),['-460','paused'])
assert.equal(routes.events().at(-2).stage,'song_url_v1')
assert(!JSON.stringify(routes.events()).includes('https:'))
for(const [stage,api2] of [
 ['playlist_detail',{playlist_detail:async()=>({body:{code:-460}})}],
 ['song_detail',{...api,song_detail:async()=>{throw {response:{data:{code:-460}}}}}],
 ['song_url_v1',{song_url_v1:async()=>({body:{code:200,data:[{code:-460}]}})}]
]){
 const g=gateway(()=>api2)
 const r=await g(stage==='song_url_v1'?'/music/play/1':'/music/sync',send)
 assert.equal(r.data.source,'upstream');assert.equal(r.data.stage,stage)
 assert.equal((await g('/music/sync',send)).data.source,'local')
}
console.log('PASS diagnostics: stages, nested errors, local pause, no URLs')
