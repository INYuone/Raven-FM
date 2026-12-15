import assert from 'node:assert/strict'
import {createLane} from './buddy-worker.mjs'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const folder=mkdtempSync(join(tmpdir(),'radio-test-'))
const cli=join(folder,'test.mjs')
writeFileSync(cli,`
import {createInterface} from 'node:readline'
let session=0
function send(v){console.log(JSON.stringify(v))}
createInterface({input:process.stdin}).on('line',line=>{
 const {id,method,params}=JSON.parse(line)
 if(method==='initialize')send({id,result:{}})
 if(method==='session/new')send({id,result:{sessionId:String(++session)}})
 if(method==='session/prompt'){
  if(params.prompt[0].text==='wait')return
  send({method:'session/update',params:{sessionId:'wrong',update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:'old'}}}})
  send({method:'session/update',params:{sessionId:params.sessionId,update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:JSON.stringify([process.pid,params.sessionId])}}}})
  send({id,result:{stopReason:'end_turn'}})
 }
})
`)
const chat=createLane(cli),dj=createLane(cli)
const ask=async lane=>JSON.parse(await lane.ask('ok',new AbortController().signal,3000))
try{
 assert.deepEqual(await Promise.all([chat.warm(),dj.warm()]),[true,true])
 const first=await ask(chat),second=await ask(chat)
 assert.equal(first[0],second[0]);assert.notEqual(first[1],second[1])
 const ctrl=new AbortController()
 const pending=dj.ask('wait',ctrl.signal,3000)
 assert.equal((await ask(chat))[0],first[0])
 ctrl.abort()
 await assert.rejects(pending,{name:'AbortError'})
 assert.notEqual((await ask(dj))[0],first[0])
 await assert.rejects(chat.ask('wait',new AbortController().signal,100),{status:504})
 assert.notEqual((await ask(chat))[0],first[0])
 console.log('PASS warm workers, separate sessions, concurrent DJ, abort, timeout and restart')
}finally{chat.close();dj.close();rmSync(folder,{recursive:true,force:true})}
