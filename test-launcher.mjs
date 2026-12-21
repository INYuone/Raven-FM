import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import {join} from 'node:path'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as sleep} from 'node:timers/promises'
import {makeCatPng,makeIcns,makeIco,checkRunning,installMacApp,prepareWindowsFiles,setupRadio,startRadio} from './launcher.mjs'

function temp(t){
 const dir=fs.mkdtempSync(join(import.meta.dirname,"FM test ' "))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 return dir
}
 async function listen(t){
  const server=http.createServer((req,res)=>{
   res.writeHead(req.url==='/status'?200:404)
   res.end('{}')
  })
  server.listen(0,'127.0.0.1')
  try{await once(server,'listening')}catch(e){
   if(e.code!=='EPERM')throw e
   t.skip('系统禁止监听回环端口')
   return null
  }
  try{
   const res=await fetch('http://127.0.0.1:'+server.address().port+'/status',{signal:AbortSignal.timeout(500)})
   res.body?.cancel().catch(()=>{})
  }catch(e){
   if(e?.cause?.code==='EPERM'){
    await new Promise(resolve=>server.close(resolve))
    t.skip('系统禁止连接回环端口')
    return null
   }
   throw e
  }
  return server
 }
test('PNG, ic08, ICO',()=>{
 const png=makeCatPng(),mac=makeIcns(png),win=makeIco(png)
 assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a')
 for(const offset of [16,20])assert.equal(png.readUInt32BE(offset),256)
 assert.equal(mac.toString('ascii',0,4),'icns')
 assert.equal(mac.toString('ascii',8,12),'ic08')
 assert.equal(mac.readUInt32BE(4),mac.length)
 assert.deepEqual(mac.subarray(16),png)
 assert.equal(win.readUInt32LE(),65536)
 assert.deepEqual(win.subarray(win.readUInt32LE(18)),png)
})
test('status and reuse',async t=>{
 const server=await listen(t)
 if(!server)return
 const port=server.address().port,old=process.env.PORT
 process.env.PORT=String(port)
 try{
  assert(await checkRunning())
  assert(!await checkRunning('http://127.0.0.1:'+port+'/missing'))
  let calls=0
  const projectDir=temp(t)
  await startRadio({projectDir,open:()=>calls++})
  assert.equal(calls,1)
  assert.deepEqual(fs.readdirSync(projectDir),[])
 }finally{
  if(old===undefined)delete process.env.PORT
  else process.env.PORT=old
  await new Promise(resolve=>server.close(resolve))
 }
 assert(!await checkRunning('http://127.0.0.1:'+port+'/status'))
})
test('macOS bundle',t=>{
 const projectDir=temp(t)
 const app=installMacApp({projectDir,targetDir:projectDir,nodePath:"/a b/c'd"})
 assert.equal(app,join(projectDir,'Raven FM.app'))
 const contents=join(app,'Contents'),exe=join(contents,'MacOS/RavenFM')
 assert.match(fs.readFileSync(join(contents,'Info.plist'),'utf8'),/LSUIElement<\/key><true\/>/)
 if(process.platform!=='win32')assert.equal(fs.statSync(exe).mode&0o777,0o755)
 assert(fs.readFileSync(exe,'utf8').includes("exec '/a b/c'\\''d' launcher.mjs start"))
 assert.deepEqual(fs.readFileSync(join(contents,'Resources/AppIcon.icns')),makeIcns(makeCatPng()))
})
test('Windows hidden launch',t=>{
 const projectDir=temp(t)
 const {iconPath,vbsPath}=prepareWindowsFiles({projectDir,nodePath:'C:/Program Files/node.exe'})
 assert.deepEqual(fs.readFileSync(iconPath),makeIco(makeCatPng()))
 const script=fs.readFileSync(vbsPath,'utf16le')
 assert(script.includes('"'+projectDir+'"'))
 assert(script.includes('shell.Run """C:/Program Files/node.exe"" launcher.mjs start", 0, False'))
})
test('initialize only once',t=>{
 const projectDir=temp(t),profile=join(projectDir,'profile.md')
 fs.writeFileSync(join(projectDir,'profile.example.md'),'template')
 for(const expected of ['template','mine']){
  assert.equal(setupRadio({projectDir,platform:'test'}),0)
  assert.equal(fs.readFileSync(profile,'utf8'),expected)
  fs.writeFileSync(profile,'mine')
 }
})
function fixture(t){
 const dir=temp(t)
 for(const file of fs.readdirSync(import.meta.dirname)){
  if(file.endsWith('.mjs')||['index.html','dj-persona.md','dj-mochi.md'].includes(file))fs.copyFileSync(join(import.meta.dirname,file),join(dir,file))
 }
 for(const name of ['meow','purr'])fs.writeFileSync(join(dir,'kuro-'+name+'.mp3'),'')
 return dir
}
test('stop requires same-origin JSON POST and exits', {timeout:10000},async t=>{
 const dir=fixture(t)
 const probe=await listen(t)
 if(!probe)return
 const port=probe.address().port
 await new Promise(resolve=>probe.close(resolve))
 const child=spawn(process.execPath,['server.mjs'],{cwd:dir,stdio:'inherit',env:{...process.env,
  PORT:String(port),RADIO_DATA_DIR:dir,RADIO_MEMORY_PATH:join(dir,'memory.json'),RADIO_NO_UPDATE_CHECK:'1',RADIO_NO_WARMUP:'1'}})
 const exited=once(child,'exit')
 try{
  const origin='http://127.0.0.1:'+port,url=origin+'/server/stop'
  for(let i=0;i<60&&child.exitCode===null&&!await checkRunning(origin+'/status');i++)await sleep(50)
  assert.equal(child.exitCode,null)
  const headers={origin,'Content-Type':'application/json'}
  for(const options of [{method:'GET',headers},{method:'POST',headers:{...headers,origin:'https://example.org'}},{method:'POST',headers:{origin}}]){
   assert.equal((await fetch(url,options)).status,403)
  }
  const res=await fetch(url,{method:'POST',headers,body:'{}'})
  assert.equal(res.status,200)
  assert.deepEqual(await res.json(),{ok:true})
  assert.deepEqual(await Promise.race([exited,sleep(2500,null,{ref:false})]),[0,null])
 }finally{if(child.exitCode===null){child.kill('SIGKILL');await exited}}
})
test('mock status reuses service without writing files',async t=>{
 const projectDir=temp(t)
 const fetchMock=t.mock.method(globalThis,'fetch',async()=>new Response('{}'))
 let calls=0
 await startRadio({projectDir,open:()=>calls++})
 assert.equal(calls,1)
 assert.deepEqual(fs.readdirSync(projectDir),[])
 fetchMock.mock.mockImplementation(async()=>new Response('',{status:503}))
 assert.equal(await checkRunning(),false)
 fetchMock.mock.mockImplementation(async()=>{throw Error('offline')})
 assert.equal(await checkRunning(),false)
})
test('stop handler with simulated HTTP transport',t=>{
 const dir=fixture(t)
 const script=`
 import http from 'node:http'
 import assert from 'node:assert/strict'
 let handle
 http.createServer=fn=>{
  handle=fn
  return {listen(){return this},close(cb){console.log('closed');setImmediate(cb)},closeAllConnections(){}}
 }
 await import('./server.mjs')
 const host='127.0.0.1:8786',origin='http://'+host
 async function request(method,source,type='application/json'){
  const res={writeHead(status){this.status=status},end(data){this.data=JSON.parse(data)}}
  await handle({method,url:'/server/stop',headers:{host,origin:source,'content-type':type}},res)
  return res
 }
 assert.equal((await request('GET',origin)).status,403)
 assert.equal((await request('POST','https://example.org')).status,403)
 assert.equal((await request('POST',origin,'text/plain')).status,403)
 const result=await request('POST',origin)
 assert.equal(result.status,200)
 assert.deepEqual(result.data,{ok:true})
 setTimeout(()=>process.exit(2),2000)
 `
 const r=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:dir,timeout:5000,encoding:'utf8',
  env:{...process.env,PORT:'8786',RADIO_DATA_DIR:dir,RADIO_MEMORY_PATH:join(dir,'memory.json')}})
 assert.equal(r.status,0,r.stderr)
 assert.match(r.stdout,/closed/)
})
