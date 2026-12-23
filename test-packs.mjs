import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import vm from 'node:vm'
import {parsePack,loadPacks,packs,publicPacks} from './dj-packs.mjs'
const home=fs.mkdtempSync(join(os.tmpdir(),'radio pack-'))
try{
 const sample={version:1,id:'local-test',name:'测试',greeting:'你好',zh:'安静陪伴',en:'quiet host',palette:{x:'#abc123'},frames:{sit:['x..x','xxxx','x..x','xxxx']}}
 const raw=JSON.stringify(sample)
 for(const patch of [{id:'kuro'},{id:'../evil'},{name:'<script>'},{frames:{}},{palette:{x:'url()'}},{version:2}])assert.throws(()=>parsePack(JSON.stringify({...sample,...patch})))
 const root=join(home,process.platform==='darwin'?'Library/Application Support':'.config','Raven FM','DJs')
 const path=join(root,'local-test.json')
 assert.equal(loadPacks(root).size,0)
 if(process.platform==='darwin'){
  const options={cwd:home,env:{...process.env,HOME:home}}
  fs.writeFileSync(join(home,'sample.json'),raw)
  execFileSync(process.execPath,[fileURLToPath(new URL('./make-dj.mjs',import.meta.url)),'sample.json'],options)
  execFileSync('./local-test.command',[],options)
  assert.equal(fs.readFileSync(path,'utf8'),raw)
 }else{
  fs.mkdirSync(root,{recursive:true})
  fs.writeFileSync(path,raw)
 }
 fs.writeFileSync(join(root,'local-bad.json'),'{')
 const loaded=loadPacks(root)
 assert.equal(loaded.size,1)
 packs.clear()
 packs.set(sample.id,loaded.get(sample.id))
 assert(!publicPacks().includes(sample.zh))
 const html=fs.readFileSync('index.html','utf8')
 const code=html.split('<script>')[1].split('</script>')[0]
 function preview(data,expected){
  const node=()=>({append(){},setAttribute(){},parentNode:{append(){}}})
  const nodes={},$=id=>nodes[id]??=node()
  const context={$,document:{createElement:node,createElementNS:node},get:()=>sample.id,assert,expected}
  const init=code.slice(code.indexOf('const localDJs='),code.indexOf('\n',code.indexOf('const greeting=()=>'))).replace('/*LOCAL_DJS*/[]',()=>data)
  vm.runInNewContext(init+';assert.equal(dj,expected);assert.equal(nextDJ(),expected==="kuro"?"mochi":"kuro")',context)
  if(expected==='kuro')return
  vm.runInNewContext(code.slice(code.indexOf('function mochiSprite'),code.indexOf('function kitty'))+`
  const a={paused:true},oval=()=>{},positionBubble=()=>{},t=4,voicing=false,mochiSprites={}
  let n=0
  function r(x,y,w,h,color){assert.equal(color,'#abc123');n++}
  for(let sceneIndex=0;sceneIndex<5;sceneIndex++){
   globalThis.scene=sceneIndex
   mochiSprite({x:10,y:80,pose:'walk',goal:1,steps:2,dir:1,love:0},80)
  }
  assert.equal(n,60)`,context)
 }
 preview(publicPacks(),sample.id)
 const {buildChatPrompt}=await import("./dj.mjs")
 const req={dj:sample.id,q:"hello",scene:"雨天",hour:19,songs:[]}
 assert.match(buildChatPrompt(req),/安静陪伴/)
 assert.match(buildChatPrompt({...req,lang:"en"}),/quiet host/)
 fs.unlinkSync(path)
 assert.equal(loadPacks(root).size,0)
 preview('[]','kuro')
 console.log('PASS DJ package, isolated install, 5 scenes, removal and fallback')
}finally{fs.rmSync(home,{recursive:true,force:true})}
{
 const audio=Buffer.concat([Buffer.from('ID3'),Buffer.alloc(250)]).toString('base64')
 const input={version:1,id:'local-edge',name:'测试',zh:'中文',en:'English',voice:'edge-female',greeting:'你好',palette:{x:'#abcdef'},frames:{sit:Array(4).fill('xxxx')},quips:[['下一首','Next'],['继续','More']],recordings:[[audio,audio],[audio,audio]]}
 const p=parsePack(JSON.stringify(input))
 assert.equal(p.recordings[1][1].path,p.quips[1].enFile)
 assert.equal(p.quips[0].zhFile,'/dj-clips/local-edge/0-0.mp3')
 packs.set(p.id,p)
 assert(!publicPacks().includes('recordings'))
 input.recordings[0][1]='bad'
 assert.throws(()=>parsePack(JSON.stringify(input)))
 console.log('PASS bilingual clip validation and public URLs')
}
