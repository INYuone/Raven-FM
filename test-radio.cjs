const fs=require('fs'),vm=require('vm'),assert=require('assert')
const el={},noop=()=>{},ctx={fillRect:noop,fillText:noop,createLinearGradient:()=>({addColorStop:noop})}
const songs=[{id:'101',title:'同名',artist:'A'},{id:'102',title:'同名',artist:'A'}]
const env={URL,Blob,console,performance,localStorage:{getItem:k=>k==='bay.level'?'100':k==='bay.online'?JSON.stringify({songs,total:2}):null,setItem:noop},location:{protocol:'file:'},indexedDB:{open:()=>({})},window:{},setInterval:noop,document:{createElement:()=>({append:noop}),querySelector:s=>el[s]??={getContext:()=>ctx,paused:true,pause:noop,play:()=>Promise.resolve(),close:noop,replaceChildren:noop,append:noop}},assert,songs}
vm.runInNewContext(fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]+`
assert.equal(remoteIds.length,2)
assert.equal($('#level').value,40)
intro={clip:{}}
for(const level of [0,40,60,100]){
 $('#level').value=level;mix()
 assert.equal(intro.clip.volume,Math.min(1,.65*level/40))
}
intro=null;$('#level').value=40
console.log('PASS DJ volume migration and native output bounds')
assert.deepEqual([0,6,10,17,21].map(h=>timeSlot(new Date(2026,1,2,h))),[3,0,1,2,3])
const testDays=[0,1,2,89,90,-1].map(d=>({day:100-d,slot:2,tags:['钢琴']}))
assert.equal(prune(testDays,100).length,4)
assert(!habit(testDays.slice(0,2),2,100))
assert(!habit([testDays[0],testDays[0],testDays[1]],2,100))
assert(!habit(testDays,1,100))
assert.equal(habit(prune(testDays,100),2,100).days,4)
assert.equal(habit([...testDays.slice(0,3),...[20,21,22,23].map(day=>({day,slot:2,tags:['专注']}))],2,100).tag,'钢琴')
assert(!habit([0,1,2].map(day=>({day,slot:2,tags:[]})),2,2))
console.log('PASS memory calendar, expiry, distinct dates, time slots, recency')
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
a.paused=false;session.inLead=true;mix(2000);mix(2120)
assert(Math.abs(a.volume-.143)<.001)
intro={duck:true};mix(2400);intro=null;mix(3200)
assert(Math.abs(a.volume-.143)<.001)
session.inLead=false;mix(3300);mix(4100)
assert(Math.abs(a.volume-.3965)<.001)
mix(4900);assert.equal(a.volume,.65)
a.paused=true
console.log('PASS continuous music bed across speech gaps and 1.6 second recovery')
a.volume=1
function listenFor(n){a.currentTime=0;session={seconds:0};a.onplaying();for(let i=1;i<=n;i++){a.currentTime=i;capture()}}
select(0,false)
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
vm.runInContext(`
(async()=>{
for(let k=0;k<5;k++){
 switchScene(k)
 for(let p=0;p<=5;p++){phase=p;draw()}
}
Object.assign(a,{removeAttribute:()=>{},getAttribute:()=>null,load:()=>{}})
restricted=false;fm=true;currentStation=2
active=[{i:3},{i:4}];queue=[3,4]
select(3,true,true)
await new Promise(done=>setImmediate(done))
assert(restricted&&ix===3&&session.failed&&fm);assert(queue.every(i=>i>=3));assert.equal(calls(),1)
assert.equal(entry(3).skip,0)
select(4,true);assert.equal(ix,4);assert(!fm);assert.equal(calls(),1)
restricted=false;fm=true
select(3,true,true);select(1,false)
await new Promise(done=>setImmediate(done))
assert.equal(ix,1);assert.equal(calls(),2)
console.log('PASS 30 scenes/weather, stop on restriction, no retry, stale response')
restricted=false
fetch=async()=>({status:403,ok:false,json:async()=>({message:'仅支持试听',reason:'trial'})})
select(3,true)
await new Promise(done=>setImmediate(done))
assert.equal(ix,3);assert(session.failed);assert($('#external').href.endsWith('id=101'))
fm=true;select(3,true,true)
await new Promise(done=>setImmediate(done))
assert(fm&&ix===3&&session.failed);assert($('#playNotice').textContent.includes('仅支持试听'))
assert($('#external').href.endsWith('id=101'))
select(1,false);queue=[]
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
assert(musicProfile([{artist:'甲',rest:true,full:3,plays:4}]).includes('少放 1 首'))
assert(!musicProfile([{artist:'甲',rest:true,full:3,plays:4}]).includes('甲'))
assert(musicProfile([{artist:'乙',fav:true}]).includes('乙'))
ai.checked=true;offline=true;$('#taste').value='学习'
fetch=async(path,options)=>{
 const body=JSON.parse(options.body)
 assert(!JSON.stringify(body).includes('secret-cookie'))
 return {ok:true,json:async()=>({plan:body.songs.map((_,i)=>({i,say:'开场'+i,reason:'推荐'}))})}
}
await compose('读书',++token)
assert.equal(lastProgram.source,'GPT 节目');assert.equal(active.length,3)
advance(1);a.paused=false;a.onplaying();assert.equal($('#hostText').textContent,'开场1');stopIntro()
const previous=lastProgram
await compose('晚安',token-1);assert.equal(lastProgram,previous)
fetch=async()=>({ok:false})
await compose('晚安',++token);assert.equal(lastProgram.source,'本地节目')
console.log('PASS local profile, program, stale response and offline fallback')
let release,requests=0
fetch=()=>{requests++;return new Promise(done=>release=done)}
const task=compose('测试',token)
assert(composing&&$('#requestSong').disabled&&$('#gptStatus').textContent.includes('等待'))
await compose('重复',token);assert.equal(requests,1)
select(1,false);release({ok:false,status:504});await task
assert(!composing&&!$('#requestSong').disabled&&ix===1)
assert($('#gptStatus').textContent.includes('超时')&&$('#gptStatus').textContent.includes('播放状态已改变'))
offline=false;restricted=false
useOnline({songs:songs.map(s=>({...s,fee:0}))})
const attempted=[]
fetch=async path=>{attempted.push(path);return {ok:false,status:403,json:async()=>({message:'仅支持试听',reason:'trial'})}}
pack=remoteIds.map(i=>({i,say:'test'}));stationPlay()
await new Promise(done=>setImmediate(done))
assert.equal(attempted.length,2);assert(ix===4&&session.failed)
unavailable.clear();attempted.length=0
stationPlay(0,true)
await new Promise(done=>setImmediate(done))
assert.equal(attempted.length,1);assert(ix===3&&session.failed&&session.manual)
assert.equal($('#sourceLabel').textContent,'网易云音乐')
assert(rank().every(row=>row.i>=3))
unavailable.clear()
console.log('PASS GPT progress, duplicate guard, changed playback, trial stop, manual pin')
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
// Scene tone + next-track intro pre-synthesis cache
for(const p of [0,1,2,3,4,5]){phase=p;assert(['黄昏','夜晚','白天','雨天','雪天'].includes(voiceScene()))}
phase=3;assert.equal(voiceScene(),'雨天')
const voiceReqs=[]
const origProto=location.protocol
location.protocol='http:'
let audioPlayed=0
Audio=function(){return {play:()=>{audioPlayed++;return Promise.resolve()},pause:()=>{}}}
fetch=async(url,opts)=>{
 voiceReqs.push({url,body:JSON.parse(opts.body)})
 return {ok:true,headers:{get:k=>k==='X-Voice-Engine'?'qwen':''},blob:async()=>new Blob(['RIFF'])}
}
$('#voice').checked=true;$('#speaker').value='qwen:serena';$('#rate').value='190';$('#vol').value=65;$('#level').value=90
fm=true;ix=0;active=[{i:0,say:'第一首'},{i:1,say:'第二首串词'}];intro=null;a.paused=false;a.currentTime=5
assert.equal($('#cadence').value,'1')
$('#cadence').value='3'
prefetchNextIntro()
assert.equal(voiceReqs.length,0)
assert(shouldSpeak(0)&&shouldSpeak(3)&&!shouldSpeak(2))
$('#cadence').value='0';assert(shouldSpeak(0)&&!shouldSpeak(3))
$('#cadence').value='1';assert(shouldSpeak(1))
assert.equal(chineseSpeed('窗外下着一场小雨。',4,190),1.16)
assert.equal(chineseSpeed('窗外下着一场小雨。',1,190),.86)
assert.equal(chineseSpeed('Aiden stays the same.',5,190),1)
assert.equal(programVoice('en'),'qwen:aiden')
assert.equal(programVoice('zh','Something familiar for those sleepy ears.'),'qwen:aiden')
assert.equal(programVoice(undefined,'Something familiar for those sleepy ears.'),'qwen:aiden')
assert.equal(programVoice('zh','Raven，给你换一首。'),'qwen:serena')
$('#speaker').value='qwen:aiden'
assert.equal(programVoice('zh'),'qwen:serena')
$('#speaker').value='qwen:serena'
console.log('PASS cadence, suppressed prefetch, bilingual replay')
prefetchNextIntro()
prefetchNextIntro()
assert.equal(voiceReqs.length,1)
assert.equal(voiceReqs[0].url,'/voice')
assert.equal(voiceReqs[0].body.line,'第二首串词')
assert.equal(voiceReqs[0].body.scene,'雨天')
await preIntro.promise
assert(preIntro&&preIntro.done)
// Switching track and running beginIntro consumes cache with 0 extra fetch calls
ix=1;intro={line:'第二首串词',controller:new AbortController()}
await beginIntro()
assert.equal(voiceReqs.length,1)
assert.equal(audioPlayed,1)
assert.equal(preIntro,null)
stopIntro()
// Changing scene invalidates cached prefetch
ix=0;a.currentTime=5;prefetchNextIntro();await preIntro.promise;assert(preIntro)
$('#view').onclick()
assert.equal(preIntro,null)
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
turns=[];saveTurn('user','本地操作',false)
for(let k=0;k<9;k++)saveTurn('assistant','对话'+k,true)
let sent
fetch=async(path,opt)=>{sent=JSON.parse(opt.body);return {ok:true,json:async()=>({reply:'我听着呢。',plan:[]})}}
const oldIndex=ix
$('#chatVoice').checked=false
await talk('你好')
assert(!intro);assert.equal(effects.length,2);assert.equal(sent.history.length,6)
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
await talk('你觉得今天天气怎么样？')
assert.equal(voiceReq.voice,'qwen:aiden')
assert.match(voiceReq.line,/rain here in Dusk Bay/)
assert.match($('#words').textContent,/暮湾在下雨/)
assert.equal(turns.at(-1).text,$('#words').textContent)
const savedFetchZh=fetch
fetch=async(path,opt)=>path==='/chat'?{ok:true,json:async()=>({reply:'一起听吧。',spoken:'Let us listen.',plan:[]})}:savedFetchZh(path,opt)
await talk('这首真好听')
assert.equal(voiceReq.line,'Let us listen.')
assert.equal(turns.at(-1).text,'一起听吧。')
assert.equal($('#words').textContent,'一起听吧。')
interruptKuro();fetch=savedFetchZh
assert.equal(localChatReply('明天上海天气怎么样？',true),'')
assert.equal(localChatReply('按今天天气选歌',true),'')
$('#speaker').value=oldSpeaker;phase=oldPhase
location.protocol='file:'
console.log('PASS Kuro bubble routing, ordinal reference, private history, chat without changing track, chat voice toggle')
// Phase 3 frontend checks: familiarity/exploration pool, recent rec dedup, multi-dim portrait & restrained skip tease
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
recordRecommendedKeys([keyFor(idx701)],'gpt')
const scoreAfter=rank(0,false,()=>0).find(r=>r.i===idx701).score
assert.equal(scoreBefore-scoreAfter,6)
// Dynamic 5-scene familiarity/exploration ratio verification on final 10-track queue
const bulkSongs=[]
for(let k=1;k<=12;k++)bulkSongs.push({id:String(800+k),title:'Familiar '+k,artist:'ArtistF'+(k%6),fee:0})
for(let k=1;k<=12;k++)bulkSongs.push({id:String(900+k),title:'Explore '+k,artist:'ArtistE'+(k%6),fee:0})
useOnline({songs:bulkSongs})
for(let k=1;k<=12;k++){const idx=tracks.findIndex(t=>t.id===String(800+k));entry(idx).fav=true;entry(idx).full=2}
const expectedExp=[7,2,2,1,8] // 30/70 discovery-first for daily, 80/20, 80/20, 90/10, 20/80 for 10-track queue
for(let ch=0;ch<5;ch++){
 station=ch;build()
 assert.equal(pack.length,10)
 const expN=pack.filter(x=>x.familiarity==='新发现').length
 assert.equal(expN,expectedExp[ch])
 for(let j=1;j<pack.length;j++)assert.notEqual(artist(pack[j].i),artist(pack[j-1].i))
}
station=0
// Restore 3-song set for portrait & welcome checks
useOnline({songs:[
 {id:'701',title:'Midnight Jazz',artist:'X',fee:0},
 {id:'702',title:'Fresh Folk',artist:'Y',fee:0},
 {id:'703',title:'New Piano',artist:'Z',fee:0}
]})
applyPortrait({
 time:Date.now(),counts:{liked:10,all:5,week:2,recent:3,created:1,saved:1,recentLists:1,artists:1,albums:1},
 top:{all:['甲'],week:['乙'],recent:['乙'],created:['自建'],saved:['收藏'],recentLists:[],artists:['甲'],albums:[]},
 ids:{liked:['701'],all:['701'],week:['702'],recent:['702']},failed:[],
 styles:{top:[{name:'爵士',share:60}],source:'歌单标签',acquisition:'inferred'},
 languages:{top:[{name:'华语',share:70}],method:'样本曲名字符估算',acquisition:'inferred'},
 eras:{distribution:[{name:'10年代',share:80}],known:4,unknown:1,acquisition:'real'},
 collection:{summary:'自建歌单 1 张、收藏歌单 1 张'},
 evolution:{stableSummary:'核心风格偏向 爵士',recentSummary:'近期新活跃歌手：乙',acquisition:'inferred'},
 completeness:{availableCore:9,totalCore:9,percent:100,uniqueSongs:15,playlists:2},
 tasteSummary:{text:'你长期偏爱爵士类音乐；常听语种以华语为主（约 70%）。',sufficient:true,evidence:['风格依据：歌单标签']},
 gaps:[{field:'albums',label:'收藏专辑',reason:'接口未返回'}]
})
assert($('#tasteSummaryText').textContent.includes('爵士'))
assert($('#portraitMeta').textContent.includes('100%'))
assert($('#cloudSummary').textContent.includes('[真实获取]')&&$('#cloudSummary').textContent.includes('[推断分析]')&&$('#cloudSummary').textContent.includes('接口不可获取'))
// Consecutive manual skip tease & 30-min cooldown
$('#companionOn').checked=true;memoryState.companion={enabled:true,lastLateNightDay:null,lastSkipTeaseAt:0}
consecutiveSkips=2;maybeTeaseSkip();assert.notEqual($('#words').textContent,'今天这么挑剔吗？我换个方向找找。')
consecutiveSkips=3;maybeTeaseSkip();assert.equal($('#words').textContent,'今天这么挑剔吗？我换个方向找找。')
assert.equal(consecutiveSkips,0)
speakBubble('普通气泡');consecutiveSkips=3;maybeTeaseSkip();assert.equal($('#words').textContent,'普通气泡')
// Radio welcome guide & portrait launch actions
assert(!$('#portraitActions').hidden)
userStarted=false;a.paused=true;loading=false;composing=false
offer()
assert(!$('#welcome15').hidden&&$('#greet15').textContent.includes('欢迎回到暮湾电台')&&$('#greet15').textContent.includes('爵士'))
assert(!$('#pickPortrait15').hidden)
// Opening DJ time & date broadcast script (zh & en)
const sampleDate=new Date(2026,11,13,10,48,0)
const zhOpen=openingScript(sampleDate,false)
assert(zhOpen.includes('12月13日')&&zhOpen.includes('10点48分')&&zhOpen.includes('暮湾电台'))
const enOpen=openingScript(sampleDate,true)
assert(enOpen.includes('December 13')&&enOpen.includes('10:48')&&enOpen.includes('Raven FM'))
const openPack=buildOpeningPack()
assert(openPack.list.length>=1&&openPack.list[0].autoGreeting&&openPack.list[0].say===openPack.line&&openPack.greetingZh)
console.log('PASS balanced familiarity/exploration pool, rec dedup, multi-dim portrait view, restrained skip tease, welcome guide, DJ opening broadcast')
// v1.9.1 regression tests: stable playId across pause/resume/seek, auto-replay no repeat bonus, voice/cat conflict & chat interruption, enforcePlanRatio
const recordedBehaviors=[]
location.protocol='http:'
$('#useMemory').checked=true
fetch=async(path,opt)=>{
 if(path==='/memory/behavior')recordedBehaviors.push(JSON.parse(opt.body))
 return {ok:true,json:async()=>({ok:true})}
}
// 1) Half -> pause -> resume -> full keeps identical playId (no +3 double count)
entry(0).last=0
select(0,false,false,true,false,false)
const pid1=session.playId
assert(pid1&&pid1.startsWith('pl_'))
a.duration=100;a.currentTime=0;a.volume=1;a.onplaying()
for(let s=1;s<=52;s++){a.currentTime=s;capture()}
$('#play').onclick() // pause
$('#play').onclick() // resume
assert.equal(session.playId,pid1)
a.onplaying()
for(let s=53;s<=92;s++){a.currentTime=s;capture()}
finish('end')
const evForPid1=recordedBehaviors.filter(e=>e.playId===pid1).map(e=>e.type)
assert.deepEqual(evForPid1,['half','full'])
// 2) System auto-replay of recent track MUST NOT trigger repeat (+4)
const beforeAuto=recordedBehaviors.length
select(0,false,false,false,false,true) // auto=true
assert.notEqual(session.playId,pid1)
a.currentTime=0;a.onplaying()
for(let s=1;s<=4;s++){a.currentTime=s;capture()}
assert(!recordedBehaviors.slice(beforeAuto).some(e=>e.type==='repeat'))
// 3) Manual replay of recent track DOES trigger repeat (+4)
const beforeManual=recordedBehaviors.length
select(0,false,false,true,false,false) // manual=true, auto=false
a.currentTime=0;a.onplaying()
for(let s=1;s<=4;s++){a.currentTime=s;capture()}
assert(recordedBehaviors.slice(beforeManual).some(e=>e.type==='repeat'))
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
// 6) enforcePlanRatio adjusts GPT all-familiar plan to 60/40 (3 familiar + 2 explore) with consistent say/why
const ratioPool=[
 {i:0,key:'f1',familiarity:'熟悉',why:'熟悉1'},{i:1,key:'f2',familiarity:'熟悉',why:'熟悉2'},{i:2,key:'f3',familiarity:'熟悉',why:'熟悉3'},
 {i:3,key:'f4',familiarity:'熟悉',why:'熟悉4'},{i:4,key:'f5',familiarity:'熟悉',why:'熟悉5'},
 {i:5,key:'e1',familiarity:'新发现',why:'新发现1'},{i:6,key:'e2',familiarity:'新发现',why:'新发现2'}
]
const allFamPlan=ratioPool.slice(0,5).map(p=>({key:p.key,lang:'zh',say:'原串场'+p.key,why:'原理由'+p.key}))
const adjusted=enforcePlanRatio(allFamPlan,ratioPool,0,'zh',false)
assert.equal(adjusted.length,5)
assert.equal(adjusted.filter(r=>r.key.startsWith('e')).length,2)
assert(adjusted.filter(r=>r.key.startsWith('e')).every(r=>!r.say.includes('原串场')&&r.why.includes('策略配比补位')))
location.protocol='file:'
console.log('PASS v1.9.1 regressions: playId stability, manual-only repeat, audio conflict/interruption, GPT ratio enforcement')
// v1.9.2 regression tests: 10 consecutive opens anti-repetition, differentiated greetings, unconfirmed no-autoplay, 3 buttons & NL replies, weather consistency, manual override cancels opening
const storeMap=new Map()
localStorage.getItem=k=>storeMap.has(k)?storeMap.get(k):null
localStorage.setItem=(k,v)=>storeMap.set(k,String(v))
localStorage.removeItem=k=>storeMap.delete(k)
// Seed 15 real online songs
const openSongs=Array.from({length:15},(_,idx)=>({id:String(1200+idx),title:'开场测试曲'+idx,artist:'歌手'+idx,fee:0}))
useOnline({songs:openSongs})
offline=false;restricted=false
// 1) 10 consecutive opens: verify opening track anti-repetition (with recording ONLY on actual play)
const openers=[]
for(let run=0;run<10;run++){
 const batch=selectOpeningTracks(null,'',()=>((run*37)%100)/100)
 assert(batch.length>=5&&batch.length<=8)
 // Before actual play, history has not added this song yet
 const histBefore=getOpeningHistory().map(x=>x.key)
 assert(!histBefore.includes(batch[0].key))
 openers.push(batch[0].key)
 // Record only when playback starts
 recordOpeningTrackPlayed(batch[0].key)
}
const uniqueOpeners=new Set(openers).size
assert.equal(uniqueOpeners,10,'10 consecutive opens with 15 songs should have 0% opener repetition')
// 2) Differentiated greetings across first / repeat_today / returning & weather consistency
phase=3;save('weather19',null) // 雨天
const wRain=resolveVirtualWeather(new Date(2026,11,13,21,30,0))
assert.equal(wRain.label,'雨天')
const gFirst=localOpeningGreeting({now:new Date(2026,11,13,21,30,0),en:false,visitKind:'first',weather:wRain,trackCount:6,newCount:2})
assert(gFirst.greeting.includes('暮湾')&&gFirst.greeting.includes('雨'))
const gSecond=localOpeningGreeting({now:new Date(2026,11,13,22,10,0),en:false,visitKind:'repeat_today',weather:wRain,trackCount:6,newCount:2,hasLastProgram:true})
assert(gSecond.greeting.includes('又见面')||gSecond.greeting.includes('回来'))
const gReturn=localOpeningGreeting({now:new Date(2026,11,18,20,0,0),en:false,visitKind:'returning',weather:wRain,trackCount:6,newCount:2})
assert(gReturn.greeting.includes('好久不见')||gReturn.greeting.includes('几天'))
assert.match(localOpeningGreeting({hasLastProgram:true}).greeting,/接着/)
assert.doesNotMatch(localOpeningGreeting({visitKind:'repeat_today'}).greeting,/接着|继续/)
assert.match(localOpeningGreeting({en:true,hasLastProgram:true}).greeting,/Continue/)
// Weather persistence across refresh & overcast (阴天) phase=6
phase=6;const wCloudy=weatherForPhase(6)
assert.equal(wCloudy.label,'阴天')
draw()
assert.equal($('#view').textContent,'阴天 ↻')
// 3) Interactive opening does NOT auto-play before user confirms; shuffle avoids previous batch; NL "先不听" dismisses; manual select cancels opening
Audio=function(src){this.play=async()=>{effects.push(src);setImmediate(()=>this.onended?.())};this.pause=()=>{}}
a.paused=true;userStarted=false;loading=false;composing=false;ai.checked=false
$('#autoOnAir').checked=false
await startInteractiveOpening()
assert.equal(a.paused,true,'Music must NOT auto-play before user confirms')
assert(pendingOpening&&pendingOpening.awaiting)
assert(!$('#shuffleOpening15').hidden&&!$('#requestOpening15').hidden)
const batch1Keys=new Set(pendingOpening.list.map(x=>x.key))
shuffleOpeningBatch()
assert(pendingOpening.list.some(x=>!batch1Keys.has(x.key)))
// NL "先不听" dismisses quietly
$('#req').value='先不听';await $('form').onsubmit({preventDefault:()=>{}})
assert.equal(pendingOpening,null)
assert.equal(a.paused,true)
// Manual track selection cancels in-flight opening task
await startInteractiveOpening()
assert(pendingOpening&&pendingOpening.awaiting)
const epBefore=openingEpoch
select(0,false)
assert(openingEpoch>epBefore)
assert(!pendingOpening.awaiting)
console.log('PASS v1.9.2 regressions: 10-open 0% repetition, differentiated greetings, weather linkage, unconfirmed no-autoplay, buttons/NL/cancel')
// Opening state must be committed by an actual playing event, never a requested selection.
restricted=true
assert.equal(selectOpeningTracks().length,0)
restricted=false
const queue193=selectOpeningTracks()
const before193=JSON.stringify(getOpeningHistory())
const prior193=lastProgram
const abort193=new AbortController()
openingAbort=abort193
pendingOpening={awaiting:true,list:queue193,lang:'zh'}
intro={line:'开场',chat:true,opening:true,controller:new AbortController()}
$('#req').value='先不听。'
await $('form').onsubmit({preventDefault(){}})
assert(abort193.signal.aborted&&!intro&&!pendingOpening)
pendingOpening={awaiting:true,list:queue193,lang:'zh'}
const start193=start
start=()=>{}
$('#req').value='好啊，放吧！'
await $('form').onsubmit({preventDefault(){}})
assert.equal(ix,queue193[0].i)
assert.equal(JSON.stringify(getOpeningHistory()),before193)
assert.equal(lastProgram,prior193)
session.failed=true;a.paused=false;commitOpeningPlayback()
assert.equal(JSON.stringify(getOpeningHistory()),before193)
session.failed=false;commitOpeningPlayback()
const played193=JSON.stringify(getOpeningHistory())
assert.equal(getOpeningHistory().at(-1).key,queue193[0].key)
assert.equal(lastProgram.rows.length,queue193.length)
tune(1);a.paused=false;commitOpeningPlayback()
assert.equal(lastProgram.resumeKey,queue193[1].key)
assert.equal(JSON.stringify(getOpeningHistory()),played193)
resumeOpeningProgram()
assert.equal(ix,queue193[1].i)
start=start193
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
consecutiveSkips=3;memoryState.companion.lastSkipTeaseAt=0;maybeTeaseSkip()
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
// Resume last played track (including non-opening track and awaiting async login restore)
select(2,true,false,true)
a.paused=false;a.onplaying()
assert.equal(lastPlayedKey,keyFor(2))
select(0,false)
a.paused=true
bootRestore=new Promise(r=>setTimeout(()=>{signedIn=true;r()},10))
await resumeOpeningProgram()
assert.equal(ix,2)
bootRestore=null
console.log('PASS resume last played track and await bootRestore')
// Station reshuffle excludes previous batch, and manual track select preserves chosen scene
const mixSongs=[]
for(let k=1;k<=24;k++)mixSongs.push({id:String(950+k),title:'StudioTrack '+k,artist:'ArtistS'+(k%8),fee:0})
useOnline({songs:mixSongs})
restricted=false;offline=false
station=2;switchScene(2);display(false)
const batchA=new Set(pack.map(x=>keyFor(x.i)))
assert.equal(batchA.size,10)
$('#newMix').onclick()
const batchB=new Set(pack.map(x=>keyFor(x.i)))
assert.equal(batchB.size,10)
assert.equal([...batchB].filter(k=>batchA.has(k)).length,0)
stationPlay(0,true);assert.equal(scene,2)
select(2,false);assert.equal(scene,2)
console.log('PASS station reshuffle disjoint batches and scene persistence')
// Outside-playlist external discovery pool feeds explore slots in Private Radio & Daily Opening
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
const openWithExt=selectOpeningTracks()
assert(openWithExt.some(x=>x.familiarity==='站外新发现'))
console.log('PASS outside-playlist external pool feeds radio and daily opening explore slots')
interruptKuro()
const origPause1915=a.pause;let pauseCalls1915=0
a.pause=()=>{pauseCalls1915++;a.paused=true}
tracks[3].archived=false;tracks[4].archived=false
pendingOpening=null;fm=true;active=[{i:4,say:'dj'},{i:3,say:'dj2'}];queue=[4,3];ix=4;a.paused=false;a.currentTime=14
session={seconds:14,playId:'stable199'}
setHostMode(false);hostCurrent()
assert(!intro&&!shouldSpeak(0)&&!$('#airGroup').hidden&&$('#hostCompose').hidden&&a.paused&&pauseCalls1915>0&&!fm)
setHostMode(true)
assert(fm&&queue[0]===4&&$('#showCount').textContent==='1 / 2')
$('#speaker').value='qwen:aiden';$('#voice').checked=true;$('#cadence').value='1';a.paused=false
session.hostSeen=false;chatThinking=false;hostCurrent()
assert(intro&&intro.lang==='en'&&!/[一-鿿]/.test(intro.line))
assert.match($('#words').textContent,/[一-鿿]/)
assert.equal(turns.at(-1).spoken,intro.line)
assert.equal(turns.at(-1).text,$('#words').textContent)
const hostJob=intro
hostCurrent();assert.equal(intro,hostJob)
setHostMode(false)
assert(!intro&&hostJob.controller.signal.aborted&&$('#hostText').hidden&&a.paused)
setHostMode(true)
assert.deepEqual(queue,[4,3])
a.pause=origPause1915
assert.match(hostLine(1,1,3,null),/sixty beats/)
assert.equal(hostLine(4,0,2,{say:'First up.',lang:'en'}),'First up.')
console.log('PASS listening and DJ modes, queue identity, one narration per track, English and interrupt')
const noteSample={id:'186016',title:'晴天',artist:'周杰伦',name:'晴天'}
assert.equal(storyCards.length,16)
for(const card of storyCards){
 assert(card.zh.length<=120&&card.en.length<=120&&card.url.startsWith('https://'))
 assert.equal(storyFor({title:card.title.split('|')[0],artist:card.artist.split('|')[0]}),card)
}
assert.match(noteLine(noteSample,true),/Panasonic/)
assert.match(noteLine({...noteSample,title:'青花瓷'},false),/青铜器/)
assert.equal(storyFor({...noteSample,title:'晴天 (Live)'}),null)
assert.equal(storyFor({...noteSample,artist:'其他人'}),null)
const unknownSample={...noteSample,id:'888812',title:'未收录歌曲'}
assert.equal(noteLine(unknownSample,false),'')
storeNote(unknownSample,{year:2003,album:'测试唱片',private:'discard'})
assert.equal(factsFor(unknownSample).private,undefined)
assert.match(noteLine(unknownSample,true),/2003/)
storeNote(unknownSample,{composer:'测试作曲',lyrics:'discard'},true)
assert.match(noteLine(unknownSample,false),/测试作曲/)
notesCache.get(unknownSample.id).expires=0
assert.equal(noteLine(unknownSample,false),'')
console.log('PASS 16 sourced bilingual cards, variant exclusion, credits and expiry')
setHostMode(true)
phase=3
const leadSong=tracks.push({...noteSample,title:'青花瓷',name:'青花瓷'})-1
for(const voice of ['qwen:aiden','qwen:serena']){
 $('#speaker').value=voice
 const script=leadScript(leadSong,{dailyOpening:true,say:'confirmation only'},new Date(2026,11,14,21,30))
 assert(script.lines.length>=4&&script.lines.length<=5)
 assert.equal(script.pauses.length,script.lines.length)
 assert.equal(script.pauses.at(-1),0)
 assert(script.lines.every(x=>x&&x.length<=120&&!x.includes('confirmation only')))
 assert.match(script.lines[2],voice==='qwen:aiden'?/bronze/:/青铜器/)
 if(voice==='qwen:aiden')assert(!/[一-鿿]/.test(script.lines.join('')))
}
const oldBegin=beginIntro
const broadcastLines=[]
beginIntro=()=>{broadcastLines.push(intro.line);stopIntro('','ended')}
ix=1;fm=false;queue=[1,2];session={seconds:0};a.paused=true
assert(await presentLead(token))
assert(broadcastLines.length>=4&&broadcastLines.length<=5)
assert(session.hostSeen&&!session.inLead&&a.paused)
beginIntro=()=>{token++;stopIntro()}
assert.equal(await presentLead(token),false)
beginIntro=()=>stopIntro('','blocked')
assert.equal(await presentLead(token),false)
assert(session.needsLead&&$('#seek').disabled===false)

// v1.9.13 regression tests: episode archetypes, AI full lead draft, pauses, smart cadence, AI bridge & episode outro
$('#speaker').value='qwen:serena';ai.checked=true;$('#gptOpening').checked=true
const dustyIdx=tracks.push({id:'770001',title:'旧时光',artist:'测试歌手',name:'旧时光'})-1
book[keyFor(dustyIdx)]={plays:5,full:4,skip:0,night:1,fav:true,last:Date.now()-35*86400000}
assert.equal(isDustyFavorite(dustyIdx),true)
const dustyScript=leadScript(dustyIdx,null,new Date(2026,11,14,23,15))
assert.equal(dustyScript.episode.id,'dusty_favorites')
assert.equal(dustyScript.lines.length,4)
assert.match(dustyScript.lines.join(''),/很久没有听过|特别节目/)

const monIdx=tracks.push({id:'770002',title:'清晨曲',artist:'测试歌手',name:'清晨曲'})-1
const monScript=leadScript(monIdx,null,new Date(2026,11,14,8,15)) // 2026-12-14 is Monday
assert.equal(monScript.episode.id,'weekday_mood')
assert.match(monScript.lines.join(''),/星期一/)

// AI lead draft overrides local script cleanly with pauses
broadcastLines.length=0
beginIntro=()=>{broadcastLines.push(intro.line);stopIntro('','ended')}
ix=dustyIdx;fm=false;queue=[dustyIdx,monIdx,leadSong];a.paused=true
session={seconds:0,draft:{lang:'zh',key:keyFor(dustyIdx),episode:{id:'dusty_favorites',label:'尘封收藏'},ctrl:new AbortController(),lines:[{text:'晚上好，Raven。',pauseMs:10},{text:'今晚是一期尘封收藏。',pauseMs:10},{text:'准备好了吗。',pauseMs:0}]}}
assert(await presentLead(token))
assert.deepEqual(broadcastLines,['晚上好，Raven。','今晚是一期尘封收藏。','准备好了吗。'])
assert.equal(currentEpisode.id,'dusty_favorites')

// Smart cadence: quiet on track 2, speaks on outro when total>=3, speaks on dusty/story mid-track
$('#cadence').value='3';lastSpokenPos=0
assert.equal(shouldSpeak(0,4,[dustyIdx,monIdx,monIdx,leadSong]),true)
assert.equal(shouldSpeak(1,4,[dustyIdx,monIdx,monIdx,leadSong]),false)
assert.equal(shouldSpeak(2,4,[dustyIdx,monIdx,leadSong,monIdx]),true) // story card mid-track
assert.equal(shouldSpeak(3,4,[dustyIdx,monIdx,monIdx,monIdx]),true) // outro
// Local outro echoes episode theme, and AI bridge cache overrides when ready
assert.match(hostLine(monIdx,3,4,null),/旧歌单/)
bridgeCache.set(keyFor(monIdx)+':zh:outro','今晚的旧歌单先翻到这里，晚安。')
assert.equal(hostLine(monIdx,3,4,null),'今晚的旧歌单先翻到这里，晚安。')
bridgeCache.clear()
beginIntro=oldBegin
console.log('PASS v1.9.13 narrative archetypes, AI lead draft, breath pauses, smart cadence and episode outro')

// v1.9.14 regression tests: AI Show Director, multi-sentence mid-segment, B-side handoff, dual-mode right status bar
setHostMode(false)
assert.equal($('#airGroup').hidden,false)
assert.equal($('#hostCompose').hidden,true)
assert.match($('#airState').textContent,/已暂停|播放中/)
assert($('#showTitle').textContent.length>0)
assert($('#showCount').textContent.length>0)
setHostMode(true)
assert.equal($('#hostCompose').hidden,true)
assert.match($('#airState').textContent,/待播|ON AIR/)

// Lightweight local B-side opener (never falls back to static "这里是暮湾电台，我是 Kuro")
const bScript=leadScript(monIdx,{side:'next'},new Date(2026,11,14,22,0))
assert.equal(bScript.lines.length,2)
assert.match(bScript.lines[0],/翻到 B 面/)

// Multi-sentence mid-program AI segment + AI deliberate silence
const segHeard=[]
const oldB=beginIntro
beginIntro=()=>{segHeard.push(intro.line);stopIntro('','ended')}
fm=true;active=[
 {i:0,key:keyFor(0),lang:'zh',aiShow:true,speak:true,lines:[{text:'开场一',pauseMs:0}]},
 {i:1,key:keyFor(1),lang:'zh',aiShow:true,speak:false,lines:[]},
 {i:2,key:keyFor(2),lang:'zh',aiShow:true,speak:true,lines:[{text:'中段第一句。',pauseMs:5},{text:'中段第二句。',pauseMs:0}]}
]
queue=[0,1,2];$('#cadence').value='3';$('#speaker').value='qwen:serena';a.paused=false
ix=1;session={seconds:0};hostCurrent()
assert.equal(segHeard.length,0) // AI deliberate silence respected
ix=2;session={seconds:0};hostCurrent()
await new Promise(r=>setTimeout(r,30))
assert.deepEqual(segHeard,['中段第一句。','中段第二句。'])

// B-side AI show auto-handoff on advance wrap
nextSideDraft={show:{showTitle:'B 面新企划',episodeId:'late_night',side:'next',rows:[
 {i:1,key:keyFor(1),lang:'zh',aiShow:true,side:'next',speak:true,lines:[{text:'翻面一',pauseMs:0},{text:'翻面二',pauseMs:0}]},
 {i:0,key:keyFor(0),lang:'zh',aiShow:true,side:'next',speak:false,lines:[]}
]}}
advance(1,true)
assert.equal(activeShow.source,'ai')
assert.equal(activeShow.showTitle,'B 面新企划')
assert.equal(activeShow.side,'next')
assert.equal(ix,1)
beginIntro=oldB
console.log('PASS v1.9.14 AI Show Director, multi-sentence mid-segment, B-side handoff and music-mode right status bar')

// v1.9.15 regression tests: discovery-first stratified candidate pool, undefined-safe trackLabel, true dual-mode pause+playlist switch
const brokenCountBefore=tracks.length
mergeExternalPool([{id:'999901',title:'',artist:'空名歌手'},{id:'999902',title:'合法站外新歌',artist:'新锐乐队',fee:0,externalSource:'每日推荐'}])
assert.equal(tracks.length,brokenCountBefore+1)
assert.equal(trackLabel({title:'仅标题'}),'仅标题')
assert.equal(trackLabel({}),'未命名曲目')
const cands1915=buildShowCandidates([],new Set(),16)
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
// Unplayed song in cloudIds.liked (not in week/all charts, not locally fav) should be '新发现' so Unknown Frequency works!
cloudIds={liked:new Set(['916004']),week:new Set(),all:new Set()}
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
console.log('PASS v1.9.18 discovery-first #1 slot, lead anti-lock rotation and exploreByPortrait')

// Listener mail. Simulate model replies and transport independently.
ai.checked=true;djMode=true;fm=true;restricted=false;offline=false
location.protocol='http:';$('#voice').checked=true;$('#chatVoice').checked=false;$('#gptOpening').checked=true
$('#speaker').value='qwen:serena';$('#vol').value=60;$('#level').value=80
cancelShowDrafts();resetListener();interruptKuro()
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
 return {ok:true,json:async()=>path==='/chat'?{reply:'好呀。',plan:[],...mailReply}:body.mode==='bridge'?{line:'慢慢翻书吧。'}:{
 showTitle:'夜色',episodeId:'regular',items:[0,1,2,3,4].map(i=>({i,speak:i%2===0,lines:i%2===0?[{text:'节目台词'}]:[]}))
 }}
}
const tickMail=()=>new Promise(r=>setImmediate(r))
const beforeGap=$('#cadence').value
$('#cadence').value='1'
active[1]={...active[1],aiShow:true,speak:false,lang:'zh',lines:[]}
prefetchNextIntro();await tickMail()
assert(mailCalls.some(x=>x.mode==='bridge'))
assert.deepEqual(queue,startQueue)
const gapIx=ix
ix=queue[1];session={running:true};clearPreIntro();bridgeCache.clear()
hostCurrent()
assert(!intro,'missing AI row must leave music alone')
assert(await presentLead(token))
assert(!intro&&!session.inLead&&!$('#seek').disabled)
const oldAired=aired.slice()
saveTurn('assistant','听到这一句我突然有个问题。',false,{broadcast:true})
assert(repeatedCopy('听到这一句，我突然有个问题！'))
assert(publicTrackPayload(ix,false).skipStory)
assert(hostHistory().recentLines.includes('听到这一句我突然有个问题。'))
aired.splice(0,aired.length,...oldAired)
console.log('PASS silence on missing lead, recent broadcast history and repeated copy')
ix=gapIx;session={running:true}
assert(repeatedCopy('词和曲都出自某某。'))
assert.equal(noteLine({id:'999001',title:'模拟',artist:'模拟'},false),'')
resetListener();session.bridgeAttempt=null;mailCalls.length=0
console.log('PASS every-track mode fills silent AI rows without modifying queue')
await talk('在泡咖啡看书')
assert.equal(mailCalls[0].nowPlaying.album,'专辑')
assert.deepEqual(queue,startQueue)
active[1]={...active[1],aiShow:true,speak:true,lang:'zh',lines:[{text:'原稿'}]}
prefetchNextIntro();await tickMail()
assert.deepEqual(mailCalls.find(x=>x.mode==='bridge').scenes,['咖啡','阅读'])
prefetchNextSide();await tickMail()
assert.deepEqual(mailCalls.find(x=>x.side==='next').scenes,['咖啡','阅读'])
assert.deepEqual(queue,startQueue)
$('#cadence').value=beforeGap
const readySide=nextSideDraft
updateScene(['寒冷'])
assert.equal(nextSideDraft,readySide)
assert.equal(listenerAction('这首有点吵，后面几首换柔一点',{action:'tail'}),'tail')
assert.equal(listenerAction('我不想把后面几首换掉',{action:'tail'}),'')
assert.equal(listenerAction('这首前奏好绝',{action:'next',request:'前奏'}),'')
mailReply={action:'next',request:'稻香'}
await talk('下一首不要放《稻香》')
assert.deepEqual(queue,startQueue)
await talk('下一首想听《稻香》')
assert.equal(queue[1],mailLibrary[6]);assert.equal(ix,startQueue[0]);assert(!nextSideDraft)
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
ix=queue[1];session={running:true};hostCurrent()
assert.match(turns.at(-1).text,/刚才你点的/);assert(turns.at(-1).broadcast)
interruptKuro()
mailReply={action:'show',request:'发呆的轻音乐'}
const beforeShow=queue.slice()
await talk('刚忙完有点累，放几首适合发呆的');await tickMail()
assert.deepEqual(queue,beforeShow)
assert.equal(listenerDraft.show.rows.length,5)
assert.equal(mailCalls.at(-1).theme,'发呆的轻音乐')
const nBeforeFast=mailCalls.length
await talk('想听一点新的歌');await tickMail()
assert.equal(mailCalls.length,nBeforeFast+1)
assert.equal(mailCalls.at(-1).mode,'show')
assert.equal(mailCalls.at(-1).requested,true)
assert.deepEqual(queue,beforeShow)
assert(!quickTheme('不要放新歌'))
assert.equal($('#level').value,80)
$('#level').oninput()
assert.equal($('#djPercent').textContent,'80%')
console.log('PASS single request for new music, unchanged queue, live DJ volume label')
const savedLaunch=stationPlay
let launchCount=0
stationPlay=(n,manual,lead)=>{assert(lead&&manual&&n===0);launchCount++}
const readyTicket=listenerDraft
launchListenerShow(readyTicket);launchListenerShow(readyTicket)
assert.equal(launchCount,1)
stationPlay=savedLaunch
const savedManualPlay=playProgram
let manualShow=false
playProgram=()=>{manualShow=true}
await compose('晚风',token)
assert(manualShow&&lastProgram.rows.every(r=>r.aiShow))
assert(mailCalls.some(x=>x.mode==='show'&&x.theme==='晚风'))
playProgram=savedManualPlay
console.log('PASS manual DJ compose uses director')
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
saveTurn('user','不应长期保存的测试消息',true)
assert(!localStorage.getItem('bay.kuroTurns'))
assert(turns.length)
endPage()
assert.equal(turns.length,0)
assert(!localStorage.getItem('bay.kuroTurns'))
console.log('PASS page-only chat lifecycle')
console.log('PASS DJ listener mail, B side, requests, tail, opt-in show, stale and music-mode isolation')

console.log('PASS v1.9.3 interrupt, confirmation, failed playback, history, resume and blocked cloud')
})()
`,env).catch(e=>{console.error(e);process.exitCode=1})
