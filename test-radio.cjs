const fs=require('fs'),vm=require('vm'),assert=require('assert')
const html=fs.readFileSync('index.html','utf8')
assert.doesNotMatch(html,/id=rate\b|id=preview\b|qwen:kuro|chineseSpeed|welcome15|cadence|draftShow|silentStreak|prefetchNextSide|strictQuiet|showIssue|maybeRecoverShow|listenerDraft/)
const ids=new Set([...html.matchAll(/\bid=["']?([\w-]+)/g)].map(m=>m[1]))
for(const [,id] of html.matchAll(/\$\(['"]#([\w-]+)['"]\)/g))assert(ids.has(id),'Missing #'+id)
for(const [,id] of html.split('</style>')[0].matchAll(/#([a-zA-Z][\w-]*)/g)){
 if(!/^[a-f0-9]+$/i.test(id))assert(ids.has(id),'Unmatched style #'+id)
}
for(const id of ['knowsManual','saveKnowsManual','knowsManualMsg'])assert(ids.has(id),id)
{
 const tracks=[{},{},{}]
 const fixture={tracks,tagSong:()=>['爵士','未分类'],shareDiary:()=>false}
 vm.runInNewContext(html.slice(html.indexOf('function libraryTasteSeed()'),html.indexOf('function syncKnowledge()')),fixture)
 assert.deepEqual(fixture.libraryTasteSeed(),[])
 const song={id:123456,artist:'小河',title:'纸船',lists:['https://example.com','789123']}
 tracks.push(song,{...song,id:2,title:'/Users/private'}, {...song,archived:true},{...song,artist:'Cookie:private'})
 assert.deepEqual(fixture.libraryTasteSeed(),['常听歌手：小河(2首)','风格标签：爵士(3首)','跨单曲目：纸船 · 小河'])
 assert.deepEqual(fixture.libraryPayload(),{})
 fixture.shareDiary=()=>true
 assert.deepEqual(fixture.libraryPayload().library,fixture.libraryTasteSeed())
}
assert(!ids.has('switchDJ'))
for(const id of ['chatSwitchDJ','djSelect','kuroPixels','mochiPixels','kuro','words','toggleChat','chatOverlay','helloKuro','catEnabled','catLevel','speaker'])assert(ids.has(id),id)
{
 const nodes={},node=id=>nodes[id]??={style:{},classList:{remove(){}},querySelector:node,setAttribute(){}}
 const fixture={shadow:node('root'),bubble:node('bubble'),window:{},host:{style:{setProperty(){}}},
  dj:'mochi',djName:()=>fixture.dj,ticket:{getState:()=>({items:[{}]})},say:text=>fixture.line=text}
 const callbacks=html.slice(html.indexOf('  onTear(item){'),html.indexOf('  onUndo(){say'))
 const paint=html.slice(html.indexOf('window.paintTicketDJ=()=>'),html.indexOf('function syncTicket(){'))
 vm.runInNewContext('const actions={'+callbacks+'};actions.onTear({});'+paint,fixture)
 assert.match(fixture.line,/利落/)
 assert.equal(nodes.text.textContent,'MOCHI CHECKED')
 assert.equal(nodes['.bone'].style.display,'inline')
 vm.runInNewContext('({'+callbacks+'}).onAllDone()',fixture)
 assert.match(fixture.line,/超棒/)
 fixture.dj='kuro';fixture.window.paintTicketDJ()
 assert.equal(nodes.text.textContent,'KURO CHECKED')
 assert.equal(nodes['.paw'].style.display,'inline')
 console.log('PASS ticket handoff, tear and completion')
}
for(const id of ['birthMonth','birthDay','saveBirthday','birthdayMsg','birthdayAsk','birthdayAskGo','birthdayAskSkip'])assert(ids.has(id),id)
{
 const path=require('node:path')
 const dir=fs.mkdtempSync(path.join(__dirname,'birthday-test-'))
 try{
  for(const file of fs.readdirSync(__dirname)){
   if(file.endsWith('.mjs')||['index.html','dj-persona.md','dj-mochi.md'].includes(file))fs.copyFileSync(path.join(__dirname,file),path.join(dir,file))
  }
  for(const name of ['meow','purr'])fs.writeFileSync(path.join(dir,'kuro-'+name+'.mp3'),'')
  fs.writeFileSync(path.join(dir,'profile.md'),'生日：03-08')
  require('node:child_process').execFileSync(process.execPath,['--input-type=module','-e',`
   import http from 'node:http'
   import assert from 'node:assert/strict'
   import fs from 'node:fs'
   import {Readable} from 'node:stream'
   let handle
   http.createServer=fn=>{handle=fn;return {listen(){return this}}}
   await import('./server.mjs')
   const host='127.0.0.1:8786'
   async function request(url,birthday,origin='http://'+host){
    const req=Object.assign(Readable.from([JSON.stringify({birthday})]),{
     url,method:birthday===undefined?'GET':'POST',headers:{host,origin,'content-type':'application/json'}})
    const res={writeHead(code){this.code=code},end(body){this.body=JSON.parse(body)}}
    await handle(req,res)
    return res
   }
   const route='/knows/birthday'
   assert.equal((await request('/knows')).body.birthday,'03-08')
   assert.equal((await request(route,'02-29','https://example.org')).code,403)
   for(const v of [null,'02-30','2000-02-29'])assert.equal((await request(route,v)).code,400)
   const saved=await request(route,'02-29')
   assert.equal(saved.code,200)
   assert.equal(saved.body.hasBirthday,true)
   assert.equal((await request('/knows')).body.birthday,'02-29')
   assert.equal((await request('/status')).body.birthday,undefined)
   if(process.platform!=='win32')assert.equal(fs.statSync('.radio-birthday.json').mode&511,384)
   assert.equal((await request(route,'')).body.hasBirthday,false)
   assert.equal((await request('/knows')).body.birthday,'')
   assert.deepEqual(JSON.parse(fs.readFileSync('.radio-birthday.json')),{birthday:''})
  `],{cwd:dir,env:{...process.env,PORT:'8786',RADIO_DATA_DIR:dir,RADIO_MEMORY_PATH:path.join(dir,'memory.json'),RADIO_NO_UPDATE_CHECK:'1',RADIO_NO_WARMUP:'1'}})
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
 console.log('PASS birthday API and DOM')
}
{
 const state={},nodes={},messages=[]
 const ui={dj:'kuro',memoryOn:()=>true,get:(k,d)=>state[k]??d,save:(k,v)=>state[k]=v,
  $:k=>nodes[k]??={},tracks:[],message:null,intro:null,voicing:false,catSound:null,session:{},
  chatOpen:false,chatThinking:false,document:{querySelector:()=>null},bubble:{},
  speakBubble:text=>messages.push(text),openSettings:tab=>assert.equal(tab,'personal'),
  monthField:{focus(){state.focused=true}}}
 const pool=fs.readFileSync('calendar.mjs','utf8').split('export const RETURN_LINES=')[1].split('export function pickReturnLine')[0]
 vm.runInNewContext(html.slice(html.indexOf('const returnPool='),html.indexOf('const radioDay=')).replace('/*RETURN_LINES*/null',pool.trim())+`
  calendarState={hasBirthday:false}
  welcomeWhenIdle()
 `,ui)
 assert.equal(messages.length,0)
 state.guideSeen=true
 ui.welcomeWhenIdle()
 nodes['#birthdayAskGo'].onclick()
 ui.welcomeWhenIdle()
 assert.ok(state.focused&&state.birthdayAsked&&nodes['#birthdayAsk'].hidden)
 assert.equal(messages.length,1)
 vm.runInNewContext('sessionDaysAway=17;calendarState.occasion={};welcomeWhenIdle()',ui)
 assert.equal(messages[1],ui.returnFields().returnLine.zh)
 assert.match(messages[1],/17/)
 ui.memoryOn=()=>false
 assert.deepEqual(ui.returnFields(),{})
 console.log('PASS birthday prompt and return bubble reuse')
}
if(!process.argv.includes('--skip-wav')){
for(let i=1;i<=5;i++){
 assert.equal(fs.readFileSync('skip-en/'+i+'.wav').toString('ascii',0,4),'RIFF')
 assert.equal(fs.readFileSync('skip-mochi-en/'+i+'.wav').toString('ascii',0,4),'RIFF')
}
assert.equal(fs.readFileSync('mochi-bark.wav').toString('ascii',0,4),'RIFF')
console.log('PASS player DOM references, removed controls and five WAV files')
}else console.log('SKIP WAV headers')
const el={},noop=()=>{},ctx={fillRect:noop,fillText:noop,createLinearGradient:()=>({addColorStop:noop})}
const songs=[{id:'101',title:'同名',artist:'A'},{id:'102',title:'同名',artist:'A'}]
const env={URL,Blob,console,performance,localStorage:{getItem:k=>k==='bay.level'?'100':k==='bay.playlists12.guest'?JSON.stringify([{id:'9',songs,total:2}]):null,setItem:noop},location:{protocol:'file:'},indexedDB:{open:()=>({})},window:{},setInterval:noop,document:{createElement:()=>({append:noop}),querySelector:s=>el[s]??={getContext:()=>ctx,paused:true,pause:noop,play:()=>Promise.resolve(),close:noop,replaceChildren:noop,append:noop}},assert,songs}
const script=html.split('<script>')[1].split('</script>')[0]
vm.runInNewContext(script+`
assert.equal(remoteIds.length,2)
assert.equal($('#level').value,40)
intro={clip:{}}
for(const level of [0,40,60,100]){
 $('#level').value=level;mix()
 assert.equal(intro.clip.volume,Math.min(1,.65*level/40))
}
intro=null;$('#level').value=40
console.log('PASS DJ volume migration and native output bounds')
entry(3).fav=true;assert(!fav(4))
assert.equal(rank(0,false,()=>0)[0].i,3)
entry(4).focus=true;assert.equal(rank(2,false,()=>0)[0].i,4)
entry(4).rest=true;assert(!rank().some(x=>x.i===4));entry(4).rest=false
display();fm=true;active=[{i:4},{i:3}];queue=[4,3];useOnline({songs:songs.slice().reverse()});assert.equal(queue.join(','),'4,3')
fm=false;restricted=true;assert(rank().every(x=>x.i<3))
a.duration=100;a.currentTime=1.2;mix();assert.equal(a.volume,.325)
a.currentTime=98.5;mix();assert.equal(a.volume,.325)
a.currentTime=5;intro={duck:true}
mix(0);mix(120)
assert(Math.abs(a.volume-.143)<.001)
$('#bed').value=35;$('#bed').oninput();mix(performance.now()+200)
assert.equal($('#bedPercent').textContent,'35%')
assert(Math.abs(a.volume-.2275)<.001)
$('#bed').value=22
intro=null
mix(130);mix(1800)
assert.equal(a.volume,.65)
$('#vol').value=0;mix();assert.equal(a.volume,0)
$('#vol').value=65;mix()
console.log('PASS fades, ducking, recovery, mute')
a.paused=true
assert(!userStarted&&!$('#autoOnAir').checked)
assert(queue.length&&queue.includes(ix))
console.log('PASS direct player startup with local queue, no playback before click')
a.volume=1
function listenFor(n){a.currentTime=0;session={seconds:0};a.onplaying();for(let i=1;i<=n;i++){a.currentTime=i;capture()}}
select(0,{go:false})
listenFor(4);a.onpause();a.onplaying();a.onseeking();a.currentTime=99;a.onseeked();finish('end');assert.equal(entry(0).full,0);assert.equal(entry(0).plays,1)
listenFor(6);session.failed=true;finish('next',true);assert.equal(entry(0).skip,0)
listenFor(6);finish('next',false);assert.equal(entry(0).skip,0)
listenFor(6);finish('next',true);assert.equal(entry(0).skip,1)
listenFor(96);finish('end');assert.equal(entry(0).full,1)
assert.equal(entry(0).skip,0)
console.log('PASS cache reload, ranking, queue, local, feedback')
`,env)
env.AbortSignal=AbortSignal
env.AbortController=AbortController
env.setTimeout=setTimeout
env.clearTimeout=clearTimeout
let calls=0
env.fetch=async()=>{calls++;return {status:429,ok:false,json:async()=>({message:'-460'})}}
env.calls=()=>calls
env.setImmediate=setImmediate
env.testAutoplay=async()=>{
 const nodes={},calls=[],files={result:[Object.assign(new Blob(['audio']),{name:'local.mp3'})]}
 const open={result:{transaction:()=>({objectStore:()=>({getAll:()=>files})})}}
 const state={'bay.dj':'mochi','bay.autoOnAir':true,'bay.offline':true,'bay.djQueue34':{keys:['file:local.mp3'],key:'file:local.mp3'}}
 const context=vm.createContext({
  URL,Blob,console,performance,AbortController,AbortSignal,setTimeout,clearTimeout,setInterval:noop,
  localStorage:{getItem:k=>JSON.stringify(state[k])??null,setItem:noop},
  location:{protocol:'http:'},window:{},indexedDB:{open:()=>open},
  document:{createElement:env.document.createElement,querySelector:s=>nodes[s]??={
   getContext:()=>ctx,paused:true,pause:noop,close:noop,replaceChildren:noop,append:noop,
   async play(){calls.push('play');this.paused=false;this.onplaying()}
  }},
  fetch:async path=>{calls.push(path);return {ok:true,json:async()=>path==='/status'?{ready:true}:{speak:false,lines:[]}}}
 })
 vm.runInContext(script,context)
 await new Promise(resolve=>setImmediate(resolve))
 assert(!calls.includes('play')&&!calls.includes('/host'))
 open.onsuccess();files.onsuccess()
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(nodes['#djSelect'].value,'mochi')
 assert.equal(nodes.h2.textContent,'local.mp3')
 assert.deepEqual(calls.filter(p=>['play','/host','/voice'].includes(p)),['play','/host'])
 assert.equal(nodes['#airState'].textContent,'● ON AIR')
 vm.runInContext('endPage()',context)
 console.log('PASS autoplay restores local queue before music, then hosts without waiting for a script')
}
vm.runInContext(`
(async()=>{
await testAutoplay()
for(let k=0;k<5;k++){
 switchScene(k)
 for(let p=0;p<=5;p++){phase=p;draw()}
}
Object.assign(a,{removeAttribute:()=>{},getAttribute:()=>null,load:()=>{}})
restricted=false;fm=true;currentStation=2
active=[{i:3},{i:4}];queue=[3,4]
select(3,{keep:true})
await new Promise(done=>setImmediate(done))
assert(restricted&&ix===3&&session.failed&&fm);assert(queue.every(i=>i>=3));assert.equal(calls(),1)
assert.equal(entry(3).skip,0)
select(4,{});assert.equal(ix,4);assert(!fm);assert.equal(calls(),1)
restricted=false;fm=true
select(3,{keep:true});select(1,{go:false})
await new Promise(done=>setImmediate(done))
assert.equal(ix,1);assert.equal(calls(),2)
console.log('PASS 30 scenes/weather, stop on restriction, no retry, stale response')
restricted=false
fetch=async()=>({status:403,ok:false,json:async()=>({message:'仅支持试听',reason:'trial'})})
select(3,{})
await new Promise(done=>setImmediate(done))
assert.equal(ix,3);assert(session.failed);assert($('#external').href.endsWith('id=101'))
fm=true;select(3,{keep:true,manual:true})
await new Promise(done=>setImmediate(done))
assert(fm&&ix===3&&session.failed);assert($('#playNotice').textContent.includes('仅支持试听'))
assert($('#external').href.endsWith('id=101'))
select(1,{go:false});queue=[]
a.play=async()=>{throw Object.assign(Error(),{name:'NotAllowedError'})}
await start();assert(!session.failed);assert(playback.at(-1).includes('手动播放'))
a.play=async()=>{}
a.currentTime=0;a.paused=false;a.onplaying();a.onseeking();a.currentTime=80;a.onseeked()
assert(!session.counted)
a.currentTime=81;capture();assert(playback.some(x=>x.includes('后段')))
a.ended=true;a.onended();assert(session.auto)
a.currentTime=0;a.onplaying();a.currentTime=1.2;capture()
assert(playback.at(-1).includes('自动接播'))
assert(!JSON.stringify(playback).includes('同名'))
useOnline({songs:[{...songs[0],fee:1},{...songs[1],fee:8}]})
assert.equal(cloudQueue().join(','),'4');assert(rank().every(x=>x.i!==3))
fetch=async()=>{throw Error('unexpected request')}
select(3);assert(session.failed);assert($('#words').textContent.includes('会员'))
assert(!$('#external').hidden)
let requested=[]
fetch=async path=>{requested.push(path);return {ok:true,json:async()=>({url:'https://m.music.126.net/sample'})}}
playCloud();await new Promise(done=>setImmediate(done))
assert.equal(ix,4);assert.deepEqual(requested,['/music/play/102']);assert.equal(queue.join(','),'4')
console.log('PASS fee filters, playlist start, eligible request')
offline=false;restricted=false
useOnline({songs:songs.map(s=>({...s,fee:0}))})
const attempted=[]
fetch=async path=>{attempted.push(path);return {ok:false,status:403,json:async()=>({message:'仅支持试听',reason:'trial'})}}
pack=remoteIds.map(i=>({i}));stationPlay()
await new Promise(done=>setImmediate(done))
assert.equal(attempted.length,2);assert(ix===4&&session.failed)
unavailable.clear();attempted.length=0
stationPlay(0,true)
await new Promise(done=>setImmediate(done))
assert.equal(attempted.length,1);assert(ix===3&&session.failed&&session.manual)
assert.equal($('#sourceLabel').textContent,'网易云音乐')
assert(rank().every(row=>row.i>=3))
unavailable.clear()
console.log('PASS local queue trial skip and manual pin')
assert.equal(parsePlaylist('https://music.163.com/#/playlist?id=123&uid=9'),'123')
assert.equal(parsePlaylist('https://y.music.163.com/m/playlist?id=42'),'42')
for(const text of ['0','-1','https://music.163.com/song?id=42','https://example.com/playlist?id=42'])assert.equal(parsePlaylist(text),null)
const one={id:'111',title:'同名',artist:'甲',fee:0},two={...one,id:'222'},three={...one,id:'333',artist:'乙'}
library=[{id:'1',name:'单A',songs:[one,one,two]},{id:'2',name:'单B',songs:[three,one]}]
scope='2';loadLibrary();restricted=false;offline=false
assert.equal(remoteIds.length,3)
assert.equal(scopedIds().map(i=>tracks[i].id).join(','),'333,111')
assert.equal(describeLibrary().top[0].join(','),'甲,2')
assert.equal(describeLibrary().repeated.length,1)
const shared=remoteIds[0],score=()=>rank(0,false,()=>0).find(r=>r.i===shared)?.score
influence=true;const boosted=score();influence=false;assert.equal(boosted-score(),.5)
entry(shared).skip=1;const penalty=score();influence=true;assert.equal(score(),penalty)
entry(shared).rest=true;assert.equal(score(),undefined)
entry(remoteIds[1]).plays=1
assert.equal(exploreRows().length,1);assert.equal(describeLibrary().heard,1)
offline=true;assert.equal(exploreRows().length,0)
console.log('PASS playlist parsing, identity, artists, boost controls, exploration')
book['n:501']={plays:3};book['n:503']={rest:true};book['n:504']={until:stamp()+90000}
const results=['500','501','502','502','503','504'].map(id=>({id}))
assert.equal(discoveryRows(results,'500').map(x=>x.id).join(','),'502,501')
let concurrent=0
restricted=false
fetch=async()=>{concurrent++;assert.equal(concurrent,1);await new Promise(done=>setImmediate(done));concurrent--;return {ok:true,json:async()=>({})}}
await Promise.all([musicRequest('play/501'),musicRequest('lyric/501'),musicRequest('similar/501')])
console.log('PASS discovery filters, unseen first, serial music requests')
{
 const oldIx=ix,oldTime=a.currentTime,oldFetch=fetch
 const box=$('#verseLines'),oldAppend=box.append
 box.children=[]
 box.append=row=>box.children.push(row)
 ix=remoteIds[0]
 const paths=[]
 fetch=async path=>{
  paths.push(path)
  return {ok:true,json:async()=>({lines:[{at:0,words:'第一句'},{at:2,words:'第二句'}],tags:[]})}
 }
 a.currentTime=0
 await openVerse()
 assert.equal(box.children[0].className,'singing')
 a.currentTime=3
 followVerse()
 assert.equal(box.children[0].className,'')
 assert.equal(box.children[1].className,'singing')
 box.children[0].onclick()
 assert.equal(a.currentTime,0)
 assert.deepEqual(paths,['/music/lyric/'+tracks[ix].id])
 verse=null;box.append=oldAppend;box.children=[];$('#verseBox').hidden=true
 ix=oldIx;a.currentTime=oldTime;fetch=oldFetch
 console.log('PASS synchronized lyric highlight and seek')
}
// Scene tone + next-track intro pre-synthesis cache
for(const p of [0,1,2,3,4,5]){phase=p;assert(['黄昏','夜晚','白天','雨天','雪天'].includes(voiceScene()))}
phase=3;assert.equal(voiceScene(),'雨天')
const origProto=location.protocol
location.protocol='http:'
let audioPlayed=0
Audio=function(){return {play:()=>{audioPlayed++;return Promise.resolve()},pause:()=>{}}}
$('#voice').checked=true;$('#speaker').value='qwen:serena';$('#vol').value=65;$('#level').value=90
assert.equal(programVoice('en'),'qwen:aiden')
assert.equal(programVoice('zh','Something familiar for those sleepy ears.'),'qwen:aiden')
assert.equal(programVoice(undefined,'Something familiar for those sleepy ears.'),'qwen:aiden')
assert.equal(programVoice('zh','Raven，给你换一首。'),'qwen:serena')
$('#speaker').value='qwen:aiden'
assert.equal(programVoice('zh'),'qwen:serena')
$('#speaker').value='qwen:serena'
console.log('PASS bilingual replay voice routing')
{
 const oldFetch=fetch,requests=[]
 fetch=async(path,opts)=>{requests.push([path,JSON.parse(opts.body).voice]);return {ok:false,status:503}}
 for(const [line,lang] of [['测试中文。','zh'],['A test line.','en']]){
  intro={line,lang,display:'保留文字。',trackToken:token,controller:new AbortController()}
  await beginIntro()
  assert.equal(intro,null)
  assert(!bubble.hidden&&speech.textContent==='保留文字。')
  assert.equal(audioPlayed,0)
 }
 assert.deepEqual(requests,[['/voice','qwen:serena'],['/voice','qwen:aiden']])
 fetch=oldFetch
 console.log('PASS failed synthesis keeps captions in both languages')
}
location.protocol=origProto
assert.equal(voiceScene().length,2)
assert(isGreeting('Kuro，你好！'));assert(isGreeting('嗨'));assert(!isGreeting('你好，帮我找一首歌'))
let effects=[]
Audio=function(src){this.play=async()=>effects.push(src);this.pause=()=>{}}
await greet();assert.equal($('#words').textContent,'喵～')
pet();pet()
assert.deepEqual(effects,['kuro-meow.mp3','kuro-purr.mp3'])
syncVol(0);assert(!catSound)
pet();assert.equal(effects.length,2)
syncVol(40);assert.equal($('#vol').value,40);assert.equal($('#mainVol').value,40);assert.equal($('#muteBtn').textContent,'🔊')
$('#muteBtn').onclick();assert.equal($('#vol').value,0);assert.equal($('#muteBtn').textContent,'🔇')
$('#muteBtn').onclick();assert.equal($('#vol').value,40);assert.equal($('#muteBtn').textContent,'🔊')
syncVol(65)
console.log('PASS greeting, pet, no overlap, mute')
console.log('PASS manual link, source retention, autoplay block, seek and continuation')
const beforeHeader=$('span').textContent
say('气泡测试');assert.equal($('#words').textContent,'气泡测试');assert.equal($('span').textContent,beforeHeader)
assert.equal(referenced('第二首再轻一点'),1)
assert.equal(referenced('第5首'),4)
assert.equal(referenced('下一首'),-1)
ai.checked=true;offline=true
turns=[];saveTurn('user','本地操作')
for(let k=0;k<9;k++)saveTurn('assistant','对话'+k)
let sent
fetch=async(path,opt)=>{sent=JSON.parse(opt.body);return {ok:true,json:async()=>({reply:'我听着呢。',plan:[]})}}
const oldIndex=ix
$('#useMemory').checked=true
$('#chatVoice').checked=false
await talk('你好')
assert(!intro);assert.equal(effects.length,2);assert.equal(sent.history,undefined)
assert(!JSON.stringify(sent).includes('本地操作'))
assert.equal(ix,oldIndex);assert.equal($('#words').textContent,'我听着呢。')
// Chat voice reply enabled: triggers Qwen/speech intro with same voice settings, and new message cancels old
$('#chatVoice').checked=true
let voiceReq=null
fetch=async(path,opt)=>{
 if(path==='/chat')return {ok:true,json:async()=>({reply:'收到，这就给你找。',plan:[]})}
 if(path==='/voice'){voiceReq=JSON.parse(opt.body);return {ok:false}}
 return {ok:true,json:async()=>({})}
}
location.protocol='http:'
await talk('今天有点累')
assert.equal($('#words').textContent,'收到，这就给你找。')
assert(voiceReq&&voiceReq.line==='收到，这就给你找。'&&voiceReq.voice===$('#speaker').value)
const oldSpeaker=$('#speaker').value,oldPhase=phase
$('#speaker').value='qwen:aiden';phase=3
await talk('现在几点？')
assert.equal(voiceReq.voice,'qwen:aiden')
assert.match(voiceReq.line,/It's /)
assert.match($('#words').textContent,/现在是/)
assert.equal(turns.at(-1).text,$('#words').textContent)
const savedFetchZh=fetch
fetch=async(path,opt)=>path==='/chat'?{ok:true,json:async()=>({reply:'一起听吧。',spoken:'Let us listen.',plan:[]})}:savedFetchZh(path,opt)
await talk('这首真好听')
assert.equal(voiceReq.line,'Let us listen.')
assert.equal(turns.at(-1).text,'一起听吧。')
assert.equal($('#words').textContent,'一起听吧。')
interruptKuro()
const longChatLine='A'.repeat(259)+'.'
fetch=async(path,opt)=>path==='/chat'?{ok:true,json:async()=>({reply:'完整。',spoken:longChatLine,plan:[]})}:savedFetchZh(path,opt)
await talk('接着聊聊')
assert.equal(voiceReq.line,longChatLine)
assert.equal(turns.at(-1).spoken,longChatLine)
interruptKuro();fetch=savedFetchZh
voiceReq=null
$('#voice').checked=true
console.log('PASS 260-character chat and replay data')
assert.equal(localChatReply('明天上海天气怎么样？',true),'')
assert.equal(localChatReply('按今天天气选歌',true),'')
$('#speaker').value=oldSpeaker;phase=oldPhase
location.protocol='file:'
console.log('PASS Kuro bubble routing, ordinal reference, private history, chat without changing track, chat voice toggle')
offline=false;restricted=false
useOnline({songs:[
 {id:'701',title:'Midnight Jazz',artist:'X',fee:0},
 {id:'702',title:'Fresh Folk',artist:'Y',fee:0},
 {id:'703',title:'New Piano',artist:'Z',fee:0}
]})
const idx701=tracks.findIndex(t=>t.id==='701'),idx702=tracks.findIndex(t=>t.id==='702')
entry(idx701).fav=true;entry(idx701).full=3
const poolBefore=buildCandidatePool(0)
assert(poolBefore.some(p=>p.familiarity==='熟悉')&&poolBefore.some(p=>p.familiarity==='新发现'))
assert(poolBefore.find(p=>p.i===idx701).tags.includes('爵士'))
const scoreBefore=rank(0,false,()=>0).find(r=>r.i===idx701).score
recordRecommendedKeys([keyFor(idx701)])
const scoreAfter=rank(0,false,()=>0).find(r=>r.i===idx701).score
assert.equal(scoreBefore-scoreAfter,6)
// Dynamic 5-scene familiarity/exploration ratio verification on six-track queue
const bulkSongs=[]
for(let k=1;k<=12;k++)bulkSongs.push({id:String(800+k),title:'Familiar '+k,artist:'ArtistF'+(k%6),fee:0})
for(let k=1;k<=12;k++)bulkSongs.push({id:String(900+k),title:'Explore '+k,artist:'ArtistE'+(k%6),fee:0})
useOnline({songs:bulkSongs})
for(let k=1;k<=12;k++){const idx=tracks.findIndex(t=>t.id===String(800+k));entry(idx).fav=true;entry(idx).full=2}
const expectedExp=[4,1,1,1,5] // 30/70 discovery-first for daily, 80/20, 80/20, 90/10, 20/80 for 6-track queue
for(let ch=0;ch<5;ch++){
 station=ch;build()
 assert.equal(pack.length,6)
 const expN=pack.filter(x=>x.familiarity==='新发现').length
 assert.equal(expN,expectedExp[ch])
 for(let j=1;j<pack.length;j++)assert.notEqual(artist(pack[j].i),artist(pack[j-1].i))
}
station=0
useOnline({songs:[
 {id:'701',title:'Midnight Jazz',artist:'X',fee:0},
 {id:'702',title:'Fresh Folk',artist:'Y',fee:0},
 {id:'703',title:'New Piano',artist:'Z',fee:0}
]})
assert.equal(pickDiscoverySeeds()[0],'701')
entry(idx702).rest=true
assert(!pickDiscoverySeeds().includes('702'))
entry(idx702).rest=false
console.log('PASS exploration pool, discovery seeds, rec dedup and five channel ratios')
const diaryEvents=[]
location.protocol='http:'
$('#useMemory').checked=true
fetch=async(path,opt)=>{
 if(path==='/diary')diaryEvents.push(JSON.parse(opt.body))
 return {ok:true,json:async()=>({ok:true})}
}
entry(0).last=0
select(0,{go:false})
a.duration=100;a.currentTime=0;a.volume=1;a.onplaying()
for(let s=1;s<=52;s++){a.currentTime=s;capture()}
$('#play').onclick() // pause
$('#play').onclick() // resume
a.onplaying()
for(let s=53;s<=92;s++){a.currentTime=s;capture()}
finish('end')
finish('end')
assert.deepEqual(diaryEvents.map(e=>e.type),['full'])
assert(diaryEvents[0].title&&diaryEvents[0].artist)
const beforeAuto=diaryEvents.length
select(0,{go:false,auto:true}) // auto=true
a.currentTime=0;a.onplaying()
for(let s=1;s<=4;s++){a.currentTime=s;capture()}
assert(!diaryEvents.slice(beforeAuto).some(e=>e.type==='repeat'))
const beforeManual=diaryEvents.length
select(0,{go:false}) // manual=true, auto=false
a.currentTime=0;a.onplaying()
for(let s=1;s<=4;s++){a.currentTime=s;capture()}
assert(diaryEvents.slice(beforeManual).some(e=>e.type==='repeat'))
finish('next',true)
assert.equal(diaryEvents.at(-1).type,'skip')
assert(diaryEvents.at(-1).manual)
favorite(0);favorite(0)
assert.deepEqual(diaryEvents.slice(-2).map(e=>e.type).sort(),['fav','unfav'])
const previousSkipScore=entry(0).skip
session={running:true,counted:true,seconds:70}
assert(!finish('next',true))
assert.equal(entry(0).skip,previousSkipScore)
assert.equal(diaryEvents.at(-1).sec,70)
const beforeDisabled=diaryEvents.length
for(const failed of [true,false]){
 session={running:true,counted:true,failed,seconds:5}
 finish('next',failed)
}
assert.equal(diaryEvents.length,beforeDisabled)
console.log('PASS late skips recorded without early penalty, automatic and failed skips excluded')
$('#useMemory').checked=false
const oldCount=entry(0).plays
session={running:true,seconds:0}
a.currentTime=0;lastTick=0
for(let s=1;s<=4;s++){a.currentTime=s;capture()}
finish('next',true)
assert.equal(entry(0).plays,oldCount)
assert(!candidatePayload({i:0}).familiarity&&!publicTrackPayload(0,false).familiarity)
favorite(0);favorite(0)
assert.equal(diaryEvents.length,beforeDisabled)
$('#useMemory').checked=true
console.log('PASS diary finish once, manual skip, replay, favorites and opt-out')
// 4) Voice vs greet/pet no overlap
intro={lang:'zh',line:'正在说话',chat:true,controller:new AbortController()}
greet()
assert.equal(intro,null)
intro={lang:'zh',line:'又在说话',chat:true,controller:new AbortController()}
pet()
assert.equal(intro,null)
// 5) Interrupting GPT thinking with a newer chat message ignores stale response
ai.checked=true;$('#chatVoice').checked=false
let resolveFirst,resolveSecond
let chatCall=0
fetch=(path,opt)=>{
 if(path!=='/chat')return Promise.resolve({ok:true,json:async()=>({})})
 chatCall++
 return new Promise(res=>{if(chatCall===1)resolveFirst=()=>res({ok:true,json:async()=>({reply:'过期回复',plan:[]})});else resolveSecond=()=>res({ok:true,json:async()=>({reply:'最新回复',plan:[]})})})
}
const pFirst=talk('第一句')
assert(chatThinking)
const pSecond=talk('第二句')
resolveFirst()
resolveSecond()
await Promise.all([pFirst,pSecond])
assert.equal($('#words').textContent,'最新回复')
location.protocol='file:'
console.log('PASS manual-only repeat, audio conflict and stale chat suppression')
const storeMap=new Map()
localStorage.getItem=k=>storeMap.has(k)?storeMap.get(k):null
localStorage.setItem=(k,v)=>storeMap.set(k,String(v))
localStorage.removeItem=k=>storeMap.delete(k)
offline=false;restricted=false
{
 const oldFetch=fetch,oldOffline=offline,control=$('#realConditions'),oldWeather=control.checked
 const paths=[]
 fetch=async path=>{paths.push(path);return {ok:true,json:async()=>({realWeather:{zh:'有雨'}})}}
 control.checked=true;offline=false
 assert.equal((await readConditions()).zh,'有雨')
 assert(allowWeather())
 control.checked=false
 assert.equal(await readConditions(),null)
 assert(!allowWeather())
 control.checked=true;offline=true
 assert.equal(await readConditions(),null)
 assert.deepEqual(paths,['/weather'])
 fetch=oldFetch;offline=oldOffline;control.checked=oldWeather
 console.log('PASS weather consent and offline mode')
}
assert.equal(localChatReply('今天天气怎么样？',false),'')
// A delayed reply belongs in history, not over a later song, greeting or purr.
ai.checked=true;$('#chatVoice').checked=true
let delayedReply
fetch=()=>new Promise(res=>delayedReply=()=>res({ok:true,json:async()=>({reply:'过时的人声',plan:[]})}))
const talking194=talk('换歌前的问题')
const before194=voiceEpoch
pet()
assert(voiceEpoch>before194)
delayedReply()
await talking194
assert(!intro)
assert.notEqual($('#words').textContent,'过时的人声')
assert.equal(turns.at(-1).text,'过时的人声')
interruptKuro()
speakBubble('正在播报第三首')
intro={line:'正在播报第三首',controller:new AbortController()}
assert.equal($('#words').textContent,'正在播报第三首')
interruptKuro()
console.log('PASS foreground voice ownership and skip bubble isolation')
const chatLen195=turns.length
hideChatOverlay()
openChatInput()
assert(chatOpen&&!$('#chatOverlay').hidden&&$('#toggleChat').hidden)
$('#pinChat').onclick()
assert(chatPinned&&get('chatPinned',false))
$('#chatOverlay').onmouseleave()
assert(!chatHideTimer)
$('#closeChat').onclick()
assert(!chatPinned&&!chatOpen&&!$('#toggleChat').hidden)
assert.equal(turns.length,chatLen195)
console.log('PASS chat window open, pin, close and retain history')
switchScene(2);phase=5;goStudioSpot('chair');cat.x=STUDIO_CHAIR.x;cat.goal=STUDIO_CHAIR.x;draw()
assert.equal(cat.spot,'chair');assert.equal(cat.pose,'work');draw()
goStudioSpot('desk');assert.equal(cat.spot,'desk');draw()
assert(cat.hitTop<cat.headBottom&&cat.headBottom<cat.hitBottom)
switchScene(4);phase=1;draw()
assert.equal(cat.spot,'space')
walk(220,76);assert.equal(cat.goal,220);assert.equal(cat.goalY,76)
for(let i=0;i<6;i++)draw()
assert(cat.hitTop<cat.headBottom&&cat.headBottom<cat.hitBottom)
switchScene(0);assert.equal(cat.spot,'floor');draw()
console.log('PASS studio interior desk/chair poses and space zero-G astro-cat')
// Resume last played track (including non-opening track)
const stored34=new Map(),read34=localStorage.getItem,write34=localStorage.setItem
localStorage.getItem=k=>stored34.get(k)??read34(k)
localStorage.setItem=(k,v)=>stored34.set(k,v)
const offset34=tracks.length
const legacy34=Array.from({length:504},(_,n)=>{
 tracks.push({name:'Legacy '+n,tag:'local'})
 return keyFor(offset34+n)
})
save('playedQueue32',{key:legacy34[175],keys:legacy34})
assert.equal(restoreMusicQueue().ix,offset34+175)
assert.equal(restoreMusicQueue().queue.length,504)
tracks.length=offset34
assert(!episodeSnapshot()||episodeSnapshot().keys.length<=6)
djMode=true;fm=true;active=[{i:0},{i:2},{i:1}];queue=[0,2,1]
select(2,{keep:true,manual:true})
a.paused=false;a.onplaying()
assert.equal(lastPlayedKey,keyFor(2))
select(0,{go:false})
a.paused=true
loadQueue()
assert.equal(ix,2)
assert.deepEqual(queue,[0,2,1])
setHostMode(false)
queue=[1,0,2];ix=1;a.paused=false;rememberLastPlayed()
const before396={queue:queue.slice(),ix,time:a.currentTime,phase,paused:a.paused}
assert(!('visual' in restoreEpisode()))
save('djQueue34',{...get('djQueue34'),visual:4}) // legacy DJ snapshots cannot override the background
$('#place').onclick()
assert.equal(scene,1)
assert.equal(get('musicScene',-1),1)
assert.equal(requestedChannel('学习时放点轻音乐'),null)
assert.deepEqual({queue,ix,time:a.currentTime,phase,paused:a.paused},before396)
assert.deepEqual(restoreMusicQueue(),{queue:[1,0,2],ix:1})
assert.equal(restoreEpisode().start,1)
assert.equal(lastPlayedKey,keyFor(2))
savedDjState=null
setHostMode(true)
assert(fm&&ix===2);assert.deepEqual(queue,[0,2,1])
assert.equal(scene,1)
assert(!$('#place').disabled)
const djPlayback=()=>({queue:queue.slice(),ix,time:a.currentTime,phase,paused:a.paused,currentStation})
const beforeVisual=djPlayback()
for(const expected of [2,3,4,0,1,2]){
 $('#place').onclick()
 assert.equal(scene,expected)
 assert.equal($('#place').textContent,sceneNames[expected]+' ↻')
 assert.equal(get('musicScene',-1),expected)
 assert.deepEqual(djPlayback(),beforeVisual)
}
setHostMode(false);assert.equal(scene,2)
setHostMode(true);assert.equal(scene,2)
console.log('PASS shared manual background, stable playlist, playback and DJ resume')
localStorage.getItem=read34;localStorage.setItem=write34
console.log('PASS independent DJ and music snapshots, legacy playlist isolation')
// Station reshuffle excludes previous batch, and manual track select preserves chosen scene
const mixSongs=[]
for(let k=1;k<=24;k++)mixSongs.push({id:String(950+k),title:'StudioTrack '+k,artist:'ArtistS'+(k%8),fee:0})
useOnline({songs:mixSongs})
restricted=false;offline=false
station=2;switchScene(2);display(false)
const batchA=new Set(pack.map(x=>keyFor(x.i)))
assert.equal(batchA.size,6)
$('#newMix').onclick()
const batchB=new Set(pack.map(x=>keyFor(x.i)))
assert.equal(batchB.size,6)
assert.equal([...batchB].filter(k=>batchA.has(k)).length,0)
stationPlay(0,true);assert.equal(scene,2)
ix=active.at(-1).i
const ended34=active.map(r=>r.i)
advance(1,true)
assert.equal(active.length,6);assert.equal(ix,active[0].i)
assert(!active.some(r=>ended34.includes(r.i)))
assert.equal($('#showCount').textContent,'1 / 6')
console.log('PASS six-track local episode rolls to a fresh six')
select(2,{go:false});assert.equal(scene,2)
console.log('PASS station reshuffle disjoint batches and scene persistence')
// Outside-playlist external discovery pool feeds explore slots in Private Radio
const extLoaded=mergeExternalPool([
 {id:'951',title:'StudioTrack 1',artist:'ArtistS1',fee:0,externalSource:'每日推荐'}, // already in playlist -> skipped
 {id:'7001',title:'Outside Song 1',artist:'ExtArt1',fee:0,externalSource:'每日推荐'},
 {id:'7002',title:'Outside Song 2',artist:'ExtArt2',fee:0,externalSource:'私人FM'},
 {id:'7003',title:'Outside Song 3',artist:'ExtArt3',fee:0,externalSource:'相似推荐'},
 {id:'7004',title:'Outside Song 4',artist:'ExtArt4',fee:0,externalSource:'每日推荐'}
])
assert.equal(extLoaded,4)
station=0;display(false)
assert(pack.some(x=>x.familiarity==='站外新发现'&&tracks[x.i].external))
console.log('PASS outside-playlist external pool feeds local radio')
// v1.9.15 regression tests: discovery-first stratified candidate pool, undefined-safe trackLabel, true dual-mode pause+playlist switch
const brokenCountBefore=tracks.length
mergeExternalPool([{id:'999901',title:'',artist:'空名歌手'},{id:'999902',title:'合法站外新歌',artist:'新锐乐队',fee:0,externalSource:'每日推荐'}])
assert.equal(tracks.length,brokenCountBefore+1)
assert.equal(trackLabel({title:'仅标题'}),'仅标题')
assert.equal(trackLabel({}),'未命名曲目')
const cands1915=buildCandidatePool(4).map(r=>r.i)
assert(cands1915.length>=3)
assert(cands1915.every(idx=>tracks[idx]&&trackLabel(tracks[idx])!=='undefined'))
assert(cands1915.some(idx=>tracks[idx].id==='999902'))
console.log('PASS v1.9.15 discovery-first stratified candidate pool, undefined-safe titles and true dual-mode switch')

// v1.9.16 regression tests: literal "undefined" filtering, no duplicate artist suffix, no built-in tracks in real library order, unplayed liked -> 新发现
const beforeLen1916=tracks.length
useOnline({songs:[
 {id:'916001',title:'undefined',artist:'',fee:0},
 {id:'916002',title:undefined,artist:'',fee:0},
 {id:'916003',title:'垃圾飞行指南 · 门门',artist:'门门',fee:0},
 {id:'916004',title:'真正的新曲',artist:'未知新星',fee:0}
]})
assert(!tracks.some(t=>!t.archived&&isBadTitle(t.name||t.title)))
const idxDup=tracks.findIndex(t=>t.id==='916003')
assert.equal(tracks[idxDup].name,'垃圾飞行指南 · 门门')
const idxNew=tracks.findIndex(t=>t.id==='916004')
fm=false;queue=[];ix=idxNew
const realOrder=listeningOrder()
assert(!realOrder.includes(0)&&!realOrder.includes(1)&&!realOrder.includes(2))
assert.equal(songMeta(idxNew).familiarity,'新发现')
console.log('PASS v1.9.16 literal undefined cleanup, no duplicate artist, built-in exclusion and Unknown Frequency freshness')

// v1.9.17 regression test: DJ broadcast shows in Kuro bubble (with optional Chinese subtitle for English voice)
showHostBubble('Side B comes with a flight manual.','B 面自带一份飞行指南。')
assert.equal($('#words').textContent,'B 面自带一份飞行指南。')
assert.equal($('#kuro').hidden,false)
hideHostBubble()
assert.equal($('#kuro').hidden,true)
console.log('PASS v1.9.17 Kuro bubble DJ captions and English-voice Chinese subtitle display')

// v1.9.18 regression tests: first-slot explore preference on discovery channels + avoid repeating #1 lead
const bulk1918=[]
for(let k=1;k<=6;k++)bulk1918.push({id:String(9800+k),title:'Fam1918-'+k,artist:'AF'+k,fee:0})
for(let k=1;k<=6;k++)bulk1918.push({id:String(9900+k),title:'New1918-'+k,artist:'AN'+k,fee:0})
useOnline({songs:bulk1918})
for(let k=1;k<=6;k++){const idx=tracks.findIndex(t=>t.id===String(9800+k));entry(idx).fav=true;entry(idx).full=3}
station=4;build()
assert(pack.length>=6)
assert.equal(pack[0].familiarity,'新发现') // Unknown Frequency #1 must be a discovery song, not familiar!
const firstKeyA=keyFor(pack[0].i)
build()
assert.notEqual(keyFor(pack[0].i),firstKeyA) // #1 rotates away from previous #1 lead
console.log('PASS v1.9.18 discovery-first #1 slot, lead anti-lock rotation')

// Listener mail. Simulate model replies and transport independently.
ai.checked=true;djMode=true;fm=true;restricted=false;offline=false
location.protocol='http:';$('#voice').checked=true;$('#chatVoice').checked=false;$('#gptOpening').checked=true
$('#speaker').value='qwen:serena';$('#vol').value=60;$('#level').value=80
resetListener();interruptKuro()
const mailLibrary=remoteIds.slice(0,10)
ix=mailLibrary[0];active=mailLibrary.slice(0,5).map(i=>({i,key:keyFor(i)}));queue=active.map(r=>r.i)
Object.assign(tracks[ix],{album:'专辑',year:2008})
Object.assign(tracks[mailLibrary[6]],{title:'稻香',artist:'周杰伦'})
tracks[mailLibrary[7]].artist='陈粒'
a.paused=false;a.currentTime=22;session={running:true}
const startQueue=queue.slice(),mailCalls=[]
let mailReply={action:'none',scenes:['咖啡','阅读']}
fetch=async(path,opts)=>{
 const body=JSON.parse(opts.body)
 mailCalls.push(body)
 return {ok:true,json:async()=>path==='/chat'?{reply:'好呀。',plan:[],...mailReply}:{speak:false,lines:[]}}
}
const tickMail=()=>new Promise(r=>setImmediate(r))
await talk('在泡咖啡看书')
assert.equal(mailCalls[0].nowPlaying.album,'专辑')
assert.deepEqual(queue,startQueue)
assert.deepEqual(sceneTags(),['咖啡','阅读'])
assert.equal(listenerAction('这首有点吵，后面几首换柔一点',{action:'tail'}),'tail')
assert.equal(listenerAction('我不想把后面几首换掉',{action:'tail'}),'')
assert.equal(listenerAction('这首前奏好绝',{action:'next',request:'前奏'}),'')
mailReply={action:'next',request:'稻香'}
await talk('下一首不要放《稻香》')
assert.deepEqual(queue,startQueue)
await talk('下一首想听《稻香》')
assert.equal(queue[1],mailLibrary[6]);assert.equal(ix,startQueue[0])
mailReply={action:'next',request:'陈粒'}
await talk('帮我插一首陈粒')
assert.equal(queue[1],mailLibrary[7]);assert.equal(queue[2],mailLibrary[6])
mailReply={action:'tail',plan:[{i:0,reason:'柔和',say:'慢慢来。'}]}
const beforeTail=queue.slice()
await talk('这首有点吵，后面几首换柔一点')
assert.deepEqual(queue.slice(0,3),beforeTail.slice(0,3));assert.equal(a.currentTime,22)
assert.equal(new Set(queue).size,queue.length)
assert.equal(reviseRadio([{i:mailLibrary[8],key:keyFor(mailLibrary[8])}]),1)
assert.equal(queue[3],mailLibrary[8])
ix=queue[1];session={running:true};a.onplaying();await tickMail()
assert(mailCalls.some(e=>e.type==='request'&&e.title===tracks[ix].title&&e.useMemory))
console.log('PASS playing a requested song posts a named diary entry')
interruptKuro()
mailReply={action:'show',request:'发呆的轻音乐',plan:[{i:0,reason:'轻松'}]}
const beforeShow=queue.slice()
await talk('刚忙完有点累，放几首适合发呆的');await tickMail()
assert.deepEqual(queue,beforeShow)
assert.equal(turns.at(-1).plan[0].why,'轻松')
const nBeforeFast=mailCalls.length
await talk('想听一点新的歌');await tickMail()
assert.equal(mailCalls.length,nBeforeFast+1)
assert.equal(mailCalls.at(-1).q,'想听一点新的歌')
assert.deepEqual(queue,beforeShow)
assert.equal($('#level').value,80)
$('#level').oninput()
assert.equal($('#djPercent').textContent,'80%')
console.log('PASS single request for new music, unchanged queue, live DJ volume label')
assert.equal(requestedChannel('我在工作，需要一些适合专注的歌'),2)
assert.equal(requestedChannel('要学习了，放点钢琴曲'),2)
assert.equal(requestedChannel('工作结束了，想听老歌'),3)
assert.equal(requestedChannel('想听点没听过的歌'),4)
assert.equal(requestedChannel('睡前想听几首慢歌'),1)
for(const q of ['今天工作好累','学习需要时间','不要放工作音乐','如果要学习，推荐什么歌','放《工作》'])assert.equal(requestedChannel(q),null)
switchScene(4)
mailReply={action:'show',request:'轻音乐',scenes:['工作']}
await talk('我正在工作，放点轻音乐');await tickMail()
assert.equal(scene,4);assert.equal(turns.at(-1).channel,2);assert(turns.at(-1).plan.length)
assert.deepEqual(queue,beforeShow)
console.log('PASS requested activity outranks AI theme, no switch for idle or negative chat')
let finishMail
fetch=()=>new Promise(resolve=>{finishMail=()=>resolve({ok:true,json:async()=>({action:'next',request:'稻香',reply:'收到',plan:[]})})})
const staleMail=talk('下一首想听《稻香》')
setHostMode(false)
const musicOrder=queue.slice(),musicIndex=ix
finishMail();await staleMail
assert.deepEqual(queue,musicOrder);assert.equal(ix,musicIndex)
ai.checked=false
for(const text of ['播放稻香','下一首','在泡咖啡看书']){
 $('#req').value=text;await $('form').onsubmit({preventDefault(){}})
 assert.equal(ix,musicIndex);assert.deepEqual(queue,musicOrder)
}
saveTurn('user','不应长期保存的测试消息')
assert(!localStorage.getItem('bay.kuroTurns'))
assert(turns.length)
endPage()
assert.equal(turns.length,0)
assert(!localStorage.getItem('bay.kuroTurns'))
saveTurn('user','旧对话')
fetch=async()=>({ok:true,json:async()=>({dialogCleared:true,reply:'已清空'})})
const oldClearProtocol=location.protocol
location.protocol='http:'
$('#req').value='忘掉刚才聊的'
await $('form').onsubmit({preventDefault(){}})
location.protocol=oldClearProtocol
assert.equal(turns.length,0)
console.log('PASS page-only chat lifecycle and server clear signal')
console.log('PASS DJ listener requests, tail, opt-in recommendations, stale and music-mode isolation')

intro=null;voicing=false;chatOpen=false;djMode=true
assert.equal(typeof $('#miniChat').onclick,'function')
$('#miniChat').onclick()
assert(chatOpen)
{
 const saved=fetch,proto=location.protocol,requests=[]
 location.protocol='http:'
 fetch=async(path,opts)=>{
  requests.push([path,JSON.parse(opts.body).q])
  return {ok:true,json:async()=>({reply:'已处理。'})}
 }
 for(const q of ['你记得我什么']){
  $('#req').value=q
  await $('form').onsubmit({preventDefault(){}})
  assert.equal(turns.at(-1).text,'已处理。')
 }
 assert.deepEqual(requests,[['/chat','你记得我什么']])
 fetch=saved;location.protocol=proto
}
console.log('PASS mini player opens chat and handles memory commands')
{
 const delay=ms=>new Promise(r=>setTimeout(r,ms))
 const hosts=[],voices=[],clips=[],assets=[],events=[]
 const silence={speak:false,lines:[]}
 const spoken=(text,zh)=>({speak:true,lines:[{text,zh,pauseMs:0}]})
 let respond=body=>body.event==='change'?spoken('Listen closely.','仔细听。'):silence
 let voiceResponse=()=>({ok:true,blob:async()=>new Blob(['audio'])})
 Audio=function(){this.play=async()=>{clips.push(intro.line)};this.pause=()=>{}}
 fetch=async(path,options={})=>{
  const data=options.body&&JSON.parse(options.body)
  if(path==='/status')return {ok:true,json:async()=>({ready:true,engines:{codex:true,workbuddy:true}})}
  if(path==='/host'){
   hosts.push(data)
   const answer=await respond(data,options.signal)
   return answer.status?{ok:false,status:answer.status}:{ok:true,json:async()=>answer}
  }
  if(path==='/voice'){voices.push(data);return voiceResponse(options.signal)}
  if(path.startsWith('/skip-en/')||path.startsWith('/skip-mochi-en/')){assets.push(path);return {ok:true,blob:async()=>new Blob(['wav'])}}
  if(path==='/diary')events.push(data)
  return {ok:true,json:async()=>({})}
 }
 engine.value='auto';engine.options=['auto','workbuddy','codex'].map(value=>({value}))
 assert(await $('#probeKuro').onclick())
 assert(ai.checked&&!ai.disabled&&engine.options.every(o=>!o.disabled))
 assert($('#kuroHealth').textContent.includes('自动切换'))
 releaseLink()
 console.log('PASS engine probe, settings and automatic selection')
 $('#speaker').value='qwen:aiden';$('#voice').checked=true
 $('#gptOpening').checked=true;$('#useMemory').checked=true
 $('#shareDiary').checked=true;$('#realConditions').checked=true
 a.play=async()=>{a.paused=false;a.currentTime=0;a.ended=false;a.onplaying()}
 a.pause=()=>{a.paused=true;a.onpause()}
 const begin=()=>{
  pack=[0,1,2].map(i=>({i,key:keyFor(i)}))
  stationPlay()
 }
 const end=()=>{a.ended=true;a.onended()}
 begin()
 assert(!a.paused&&ix===0)
 await tickMail()
 assert.deepEqual(hosts.map(x=>x.event),['opening','change'])
 assert.equal(hosts[1].track.title,publicTrackPayload(1,true).title)
 assert.equal(hosts[1].prev.title,hosts[0].track.title)
 assert(hosts.every(x=>x.useMemory&&x.shareDiary&&x.allowWeather&&x.engine==='auto'&&!x.mode&&!x.candidates))
 assert.equal(voices.length,1);assert.equal(voices[0].voice,'qwen:aiden')
 assert(!intro&&!clips.length)
 a.onplaying();a.onseeking();a.onseeked();a.ontimeupdate()
 assert.equal(hosts.length,2)
 end();await delay(150)
 assert.equal(ix,1);assert.deepEqual(clips,['Listen closely.'])
 assert.equal(speech.textContent,'仔细听。')
 assert.equal(voices.length,1);assert.equal(hosts.at(-1).event,'outro')
 assert.equal(events.filter(e=>e.type==='kuro').length,1)
 assert(turns.at(-1).broadcast&&turns.at(-1).spoken==='Listen closely.')
 intro.clip.onended();await tickMail()
 end();await tickMail()
 assert.equal(ix,2);assert(!intro&&!a.paused)
 console.log('PASS immediate music, one prefetch, ready voice reuse, caption, diary and silent outro')
 let releaseLate,signalLate
 respond=(body,signal)=>body.event==='change'?new Promise(resolve=>{signalLate=signal;releaseLate=resolve}):silence
 begin();await tickMail()
 end();assert(signalLate.aborted&&!intro&&ix===1&&!a.paused)
 releaseLate(spoken('Late.','迟到。'));await tickMail()
 assert(!intro);assert.equal(voices.length,1)
 respond=body=>body.event==='change'?spoken('Delayed voice.','慢。'):silence
 voiceResponse=signal=>new Promise(resolve=>{signalLate=signal;releaseLate=resolve})
 begin();await tickMail();end()
 assert(signalLate.aborted)
 releaseLate({ok:true,blob:async()=>new Blob(['late'])});await tickMail()
 assert(!intro&&ix===1&&!a.paused)
 console.log('PASS late copy and unfinished audio discarded on track change')
 respond=()=>({status:409})
 const beforeBusy=hosts.length
 begin();await tickMail()
 for(let k=0;k<4;k++){a.onplaying();a.ontimeupdate();await prefetchNext()}
 assert.equal(hosts.length,beforeBusy+2);assert(!intro&&!a.paused)
 assert.deepEqual(hosts.slice(-2).map(h=>h.event),['opening','change'])
 console.log('PASS 409 does not retry, replan or interrupt music')
 respond=()=>silence
 begin();await tickMail()
 $('#next').onclick();$('#next').onclick()
 await delay(240);assert.equal(assets.length,0)
 await delay(260)
 assert.equal(assets.length,1);assert.equal(assets[0],skipAsset(clips.at(-1)))
 assert(SKIP_QUIPS.some(q=>q.en===clips.at(-1)))
 assert.equal(voices.length,2)
 const firstQuip=clips.at(-1)
 $('#skipDJ').onclick()
 assert.notEqual(nextSkipQuip('en',false).text,firstQuip)
 assert.deepEqual(SKIP_QUIPS.map(q=>skipAsset(q.en)),[1,2,3,4,5].map(i=>'/skip-en/'+i+'.wav'))
 console.log('PASS 320ms skip debounce, rotation and five local English assets without synthesis')
 voiceResponse=()=>({ok:true,blob:async()=>new Blob(['audio'])})
 respond=body=>body.event==='opening'?{speak:true,lines:[{text:'Hello.',zh:'你好。',pauseMs:30},{text:'Stay awhile.',zh:'坐一会儿。',pauseMs:0}]}:silence
 begin();await delay(150)
 assert.equal(hosts.at(-2).dailyOpening,true)
 assert.equal(get('dailyOpening',''),radioDay())
 assert.equal(clips.at(-1),'Hello.');intro.clip.onended()
 await delay(180)
 assert.equal(clips.at(-1),'Stay awhile.')
 $('#skipDJ').onclick();assert(!intro&&!a.paused)
 const count=hosts.length
 $('#play').onclick();$('#play').onclick();await tickMail()
 assert(!intro&&hosts.length===count)
 {
  const before=[ix,...queue],oldKey=voiceKey('Hello.','en'),oldSave=localStorage.setItem
  let savedDJ,stopped=false
  localStorage.setItem=(k,v)=>{if(k==='bay.dj')savedDJ=JSON.parse(v)}
  const pending=session.host=new AbortController()
  const voice=new AbortController()
  intro={controller:voice,clip:{pause(){stopped=true}}}
  saveTurn('assistant','猫的留言')
  $('#chatSwitchDJ').onclick()
  assert.equal(savedDJ,'mochi');assert.equal($('#djSelect').value,'mochi')
  assert.equal(mochiSprites.sit.length,26);assert.equal(mochiSprites.sit[0].length,26)
  assert.equal(mochiSprites.walk.length,4);assert.equal(mochiSprites.space.length,30)
  assert(mochiSprites.sleep.length===17&&mochiSprites.dj.length===26&&mochiSprites.happy.length===26)
  assert(!a.paused&&pending.signal.aborted&&voice.signal.aborted&&stopped&&!session.next&&!session.ready)
  assert.deepEqual([ix,...queue],before)
  assert.notEqual(oldKey,voiceKey('Hello.','en'))
  assert.equal(skipAsset(SKIP_QUIPS[0].en),null)
  assert.equal(skipAsset(MOCHI_SKIP_QUIPS[0].en),'/skip-mochi-en/1.wav')
  const wavCount=assets.length,voiceCount=voices.length
  const playingQuip=playLines({lang:'en',lines:[nextSkipQuip('en',false)]})
  await delay(150)
  assert(MOCHI_SKIP_QUIPS.some(q=>q.zh===speech.textContent))
  assert.equal(assets.length,wavCount+1)
  assert(assets.at(-1).startsWith('/skip-mochi-en/')&&assets.at(-1).endsWith('.wav'))
  assert.equal(voices.length,voiceCount)
  intro?.clip?.onended?.();await playingQuip
  assert.deepEqual(turns.slice(-2).map(x=>x.dj),['kuro','mochi'])
  for(const turn of turns.slice(-2))assert(messageAvatar(turn.role,turn.dj).innerHTML.includes(turn.dj+'Pixels'))
  for(let k=0;k<5;k++){
   switchScene(k)
   for(const pose of ['walk','sit','dj','happy','sleep','watch','wash']){
    cat.pose=pose;cat.until=t+20;draw()
    if(k===2){cat.spot='desk';draw();cat.spot='chair'}
   }
  }
  a.ontimeupdate();await tickMail()
  assert.equal(hosts.at(-1).dj,'mochi')
  $('#chatSwitchDJ').onclick();assert.equal(dj,'kuro')
  localStorage.setItem=oldSave
  console.log('PASS DJ handoff, live queue, cancellation, avatars, five scenes and Mochi silent quips')
 }
 assert.equal(JSON.parse(storeMap.get('bay.dailyOpening')),radioDay())
 console.log('PASS two-line opening, interrupt and resume without a second greeting')
 $('#voice').checked=false;$('#voice').oninput()
 const noVoice=voices.length
 respond=()=>spoken('Text only.','只显示文字。')
 begin();await tickMail()
 assert.equal(speech.textContent,'只显示文字。');assert.equal(voices.length,noVoice);assert(!intro)
 assert.equal(hosts.at(-2).dailyOpening,undefined)
 save('dailyOpening','yesterday')
 ai.disabled=true;kuroCheck={}
 let releaseProbe
 initialProbe=new Promise(resolve=>{releaseProbe=resolve})
 const beforeProbe=hosts.length
 begin();await tickMail()
 assert.equal(hosts.length,beforeProbe)
 ai.disabled=false;kuroCheck=null;releaseProbe();await tickMail()
 assert.equal(hosts.at(-2).dailyOpening,true)
 assert.equal(get('dailyOpening',''),radioDay())
 console.log('PASS daily opening waits for startup probe, repeats next day only')
 $('#gptOpening').checked=false;$('#gptOpening').oninput()
 const noHost=hosts.length
 begin();await tickMail()
 assert.equal(hosts.length,noHost)
 $('#gptOpening').checked=true;$('#gptOpening').oninput();await tickMail()
 assert(session.next.result)
 setHostMode(false);assert(!session.next&&a.paused&&!intro)
 await start();await tickMail()
 assert.equal(hosts.length,noHost+1)
 console.log('PASS host switch, text-only playback and music-mode isolation')
 // Diary signals boost/penalize local ranking & consecutive early skips temporarily avoid same tag
 // Use fresh IDs so randomized station history for 9901-9906 cannot affect ranking.
 const baseLen=tracks.length
 tracks.push(
  {id:89901,name:'温柔歌',title:'温柔歌',artist:'小众歌手',tag:'摇滚'},
  {id:89902,name:'早切歌',title:'早切歌',artist:'噪音团',tag:'摇滚'},
  {id:89903,name:'民谣歌',title:'民谣歌',artist:'木吉他',tag:'民谣'}
 )
 diarySignals={
  tracks:{
   '温柔歌|小众歌手':{score:6,lastAt:0},
   '早切歌|噪音团':{score:-5,lastAt:0}
  },
  artists:{'小众歌手':3,'噪音团':-3}
 }
 const r1=rank(0,false,()=>0)
 const sBoost=r1.find(x=>x.i===baseLen).score
 const sDrop=r1.find(x=>x.i===baseLen+1).score
 assert(sBoost>sDrop+6,'diary signals should separate liked and early-skipped tracks')
 recentSkipTags.length=0
 recentSkipTags.push({at:stamp(),tags:['摇滚']},{at:stamp(),tags:['摇滚']})
 assert(avoidedSkipTags().has('摇滚'))
 const r2=rank(0,false,()=>0)
 assert(r2.find(x=>x.i===baseLen).score<sBoost-5,'consecutive early skips should temporarily penalize same tag')
 assert.equal(r2.find(x=>x.i===baseLen+2).score,r1.find(x=>x.i===baseLen+2).score)
 diarySignals={tracks:{},artists:{}};recentSkipTags.length=0;tracks.length=baseLen
 console.log('PASS diary signals ranking and consecutive-skip temporary tag avoidance')
 // Direct NetEase daily recommendations playback from chat
 assert(isDailyMixRequest('播放今天网易云的日推'))
 assert(isDailyMixRequest('帮我放一下今天的网易云每日推荐'))
 assert(isDailyMixRequest('今日日推'))
 assert(!isDailyMixRequest('别放今天的日推'))
 assert(!isDailyMixRequest('今天日推怎么样'))
 restricted=false;offline=false;musicPending=null;signedIn=false
 $('#req').value='播放今天网易云的日推'
 await $('form').onsubmit({preventDefault(){}})
 assert.match(turns.at(-1).text,/扫码登录/)
 signedIn=true
 const origFetchDaily=fetch
 fetch=async(url,opts)=>{
  if(url==='/music/daily')return {ok:true,status:200,json:async()=>({songs:[
   {id:'77001',title:'日推一',artist:'歌手甲',fee:0},
   {id:'77002',title:'日推二',artist:'歌手乙',fee:0},
   {id:'77003',title:'日推三',artist:'歌手丙',fee:0}
  ]})}
  if(String(url).startsWith('/music/play/'))return {ok:true,status:200,json:async()=>({url:'https://m.music.126.net/daily.mp3'})}
  return origFetchDaily(url,opts)
 }
 setHostMode(true)
 $('#req').value='播放今天网易云的日推'
 await $('form').onsubmit({preventDefault(){}})
 await tickMail()
 fetch=origFetchDaily
 assert.equal(tracks[ix].id,'77001')
 assert.deepEqual(queue.map(i=>tracks[i].id),['77001','77002','77003'])
 assert.match(turns.at(-1).text,/共 3 首.*日推一/)
 console.log('PASS direct NetEase daily recommendations playback from DJ chat')
 endPage()
}
})()
`,env).catch(e=>{console.error(e);process.exitCode=1})
{
 const fixture={window:{},ticket:{getState:()=>({items:Array(10).fill({text:'读'.repeat(90)})})},memoryOn:()=>true,$:()=>({checked:true})}
 vm.runInNewContext(html.match(/window\.ravenOpenTodos=.*$/m)[0]+'\n'+html.slice(html.indexOf('function diaryFields()'),html.indexOf('function shareDiary()'))+html.match(/function shareDiary\(\).*$/m)[0],fixture)
 assert.deepEqual(fixture.diaryFields().openTodos,Array(8).fill('读'.repeat(80)))
 fixture.memoryOn=()=>false
 assert(!('openTodos' in fixture.diaryFields()))
 const notices=[],status={}
 const ui={message:null,intro:null,voicing:false,chatThinking:false,catSound:null,dj:'mochi',$:()=>status,speakBubble:s=>notices.push(s)}
 vm.runInNewContext(html.slice(html.indexOf('let updateNotified'),html.indexOf('async function checkKuro')),ui)
 for(let i=0;i<2;i++)ui.showUpdate({available:true,message:'新歌'})
 assert.equal(notices.length,1)
 assert.match(notices[0],/汪.*新歌/)
 assert.match(status.textContent,/新歌/)
 console.log('PASS ticket bridge and one silent update notice')
}
