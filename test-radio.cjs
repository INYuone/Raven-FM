const fs=require('fs'),vm=require('vm'),assert=require('assert')
const el={},noop=()=>{},ctx={fillRect:noop,fillText:noop,createLinearGradient:()=>({addColorStop:noop})}
const songs=[{id:'101',title:'同名',artist:'A'},{id:'102',title:'同名',artist:'A'}]
const env={URL,Blob,console,localStorage:{getItem:k=>k==='bay.online'?JSON.stringify({songs,total:2}):null,setItem:noop},location:{protocol:'file:'},indexedDB:{open:()=>({})},window:{},setInterval:noop,document:{createElement:()=>({append:noop}),querySelector:s=>el[s]??={getContext:()=>ctx,paused:true,pause:noop,play:()=>Promise.resolve(),close:noop,replaceChildren:noop,append:noop}},assert,songs}
vm.runInNewContext(fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]+`
assert.equal(remoteIds.length,2)
entry(3).fav=true;assert(!fav(4))
assert.equal(rank(0,false,()=>0)[0].i,3)
entry(4).focus=true;assert.equal(rank(2,false,()=>0)[0].i,4)
entry(4).rest=true;assert(!rank().some(x=>x.i===4));entry(4).rest=false
display();fm=true;active=[{i:4},{i:3}];queue=[4,3];useOnline({songs:songs.slice().reverse()});assert.equal(queue.join(','),'4,3')
fm=false;restricted=true;assert(rank().every(x=>x.i<3))
a.duration=100;a.currentTime=1.2;mix();assert.equal(a.volume,.325)
a.currentTime=98.5;mix();assert.equal(a.volume,.325)
a.currentTime=5;intro={duck:true}
for(let n=0;n<6;n++)mix()
assert(Math.abs(a.volume-.143)<.001)
intro=null
for(let n=0;n<20;n++)mix()
assert.equal(a.volume,.65)
$('#vol').value=0;mix();assert.equal(a.volume,0)
$('#vol').value=65;mix()
console.log('PASS fades, ducking, recovery, mute')
a.volume=1
function listenFor(n){a.currentTime=0;session={seconds:0};a.onplaying();for(let i=1;i<=n;i++){a.currentTime=i;capture()}}
listenFor(4);a.onpause();a.onplaying();a.onseeking();a.currentTime=99;a.onseeked();finish('end');assert.equal(entry(0).full,0);assert.equal(entry(0).plays,1)
listenFor(6);session.failed=true;finish('next');assert.equal(entry(0).skip,0)
listenFor(6);finish('next');assert.equal(entry(0).skip,1)
listenFor(96);finish('end');assert.equal(entry(0).full,1)
assert.equal(entry(0).skip,0)
console.log('PASS cache reload, ranking, queue, local, feedback')
`,env)
env.AbortSignal=AbortSignal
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
select(3);assert(session.failed);assert($('span').textContent.includes('会员'))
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
 assert(!JSON.stringify(body).includes('同名'))
 return {ok:true,json:async()=>({plan:body.songs.map((_,i)=>({i,say:'开场'+i,reason:'推荐'}))})}
}
await compose('读书',++token)
assert.equal(lastProgram.source,'GPT 节目');assert.equal(active.length,3)
advance(1);assert.equal($('span').textContent,'开场1')
const previous=lastProgram
await compose('晚安',token-1);assert.equal(lastProgram,previous)
fetch=async()=>({ok:false})
await compose('晚安',++token);assert.equal(lastProgram.source,'本地节目')
console.log('PASS local profile, program, stale response and offline fallback')
let release,requests=0
fetch=()=>{requests++;return new Promise(done=>release=done)}
const task=compose('测试',token)
assert(composing&&$('#quickGPT').disabled&&$('#gptStatus').textContent.includes('等待'))
await compose('重复',token);assert.equal(requests,1)
select(1,false);release({ok:false,status:504});await task
assert(!composing&&!$('#quickGPT').disabled&&ix===1)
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
console.log('PASS manual link, source retention, autoplay block, seek and continuation')
})()
`,env).catch(e=>{console.error(e);process.exitCode=1})
