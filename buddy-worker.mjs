import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

export const buddyEnv={
 HOME:process.env.HOME,PATH:process.env.PATH,LANG:'en_US.UTF-8',TMPDIR:tmpdir(),
 CODEBUDDY_DISABLE_FILE_LOGS:'1',CODEBUDDY_DISABLE_TRACE_COLLECTOR:'1',
 CODEBUDDY_DISABLE_AUTO_MEMORY:'1',CODEBUDDY_CODE_DISABLE_AUTO_MEMORY:'1',
 CODEBUDDY_DISABLE_MEMORY:'1',CODEBUDDY_DISABLE_MODEL_INPUT_MEMORY:'1',
 CODEBUDDY_DISABLE_PARENT_MEMORY:'1',CODEBUDDY_CODE_DISABLE_FILE_CHECKPOINTING:'1'
}
const failure=(status=502)=>Object.assign(Error('CodeBuddy worker unavailable'),{status})
const loginError=s=>/authentication required|please use .login|请先登录|未登录/i.test(s)

export function createLane(cli){
 let current=null
 function start(){
  const cwd=mkdtempSync(join(tmpdir(),'kuro-worker-'))
  const child=spawn(process.execPath,[cli,'--acp','--tools','','--strict-mcp-config',
   '--setting-sources','project','--no-session-persistence','--system-prompt',
   '只执行电台文案任务。只输出符合指定结构的 JSON，不调用工具。'],
   {cwd,env:buddyEnv,stdio:['pipe','pipe','pipe']})
  const w={child,uses:0,session:null,answer:'',next:0}
  current=w
  function stop(err=failure()){
   if(w.closed)return
   w.closed=true
   if(current===w)current=null
   clearTimeout(w.timer)
   w.pending?.reject(err)
   w.pending=null
   child.kill()
   const force=setTimeout(()=>{if(child.exitCode===null&&!child.signalCode)child.kill('SIGKILL')},1500)
   force.unref()
  }
  w.stop=stop
  child.on('close',()=>{stop();rmSync(cwd,{recursive:true,force:true})})
  child.on('error',()=>stop())
  child.stdin.on('error',()=>stop())
  child.stderr.on('data',buf=>{if(loginError(buf))stop(failure(401))})
  function send(data){child.stdin.write(JSON.stringify({jsonrpc:'2.0',...data})+'\n')}
  w.call=(method,params)=>new Promise((resolve,reject)=>{
   if(w.closed||w.pending)return reject(failure())
   const id=++w.next
   w.pending={id,resolve,reject}
   send({id,method,params})
  })
  createInterface({input:child.stdout}).on('line',line=>{
   if(w.closed)return
   let msg
   try{msg=JSON.parse(line)}catch{return}
   if(msg.method){
    // No client capabilities: never grant permissions or execute tool requests.
    if(msg.id!=null)send({id:msg.id,error:{code:-32601,message:'Unsupported'}})
    const u=msg.params?.update
    if(msg.method==='session/update'&&w.session&&msg.params.sessionId===w.session&&u?.sessionUpdate==='agent_message_chunk'&&u.content?.type==='text'){
     w.answer+=u.content.text
     if(w.answer.length>128000)stop()
    }
    return
   }
   if(!w.pending||msg.id!==w.pending.id)return
   const {resolve,reject}=w.pending
   w.pending=null
   if(msg.error)reject(failure(loginError(msg.error.message)?401:502))
   else resolve(msg.result)
  })
  w.prepare=async(init=false)=>{
   w.timer=setTimeout(()=>stop(failure(504)),18000)
   try{
    if(init)await w.call('initialize',{protocolVersion:1,clientCapabilities:{}})
    const {sessionId}=await w.call('session/new',{cwd,mcpServers:[]})
    if(!sessionId||sessionId===w.session)throw failure()
    w.session=sessionId
    return true
   }catch{stop();return false}
   finally{clearTimeout(w.timer)}
  }
  w.ready=w.prepare(true)
  return w
 }
 return {
  warm(){return (current||start()).ready},
  close(){current?.stop()},
  async ask(text,signal,timeout){
   signal.throwIfAborted()
   const w=current||start()
   if(w.running)throw failure(409)
   w.running=true
   const abort=()=>w.stop(signal.reason)
   signal.addEventListener('abort',abort,{once:true})
   let deadline
   try{
    if(!await w.ready){signal.throwIfAborted();return null}
    signal.throwIfAborted()
    // Session startup already has its own 18s guard.
    deadline=setTimeout(()=>w.stop(failure(504)),timeout)
    const result=await w.call('session/prompt',{sessionId:w.session,prompt:[{type:'text',text}]})
    if(result?.stopReason!=='end_turn'||!w.answer.trim())throw failure(loginError(w.answer)?401:502)
    const answer=w.answer
    w.answer=''
    // This CLI version has no reliable session/close. Rotate the process to bound memory.
    if(++w.uses>=6){w.stop();start()}
    else w.ready=w.prepare()
    return answer
   }catch(e){w.stop();throw e}
   finally{clearTimeout(deadline);signal.removeEventListener('abort',abort);w.running=false}
  }
 }
}
