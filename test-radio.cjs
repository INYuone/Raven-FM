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
a.duration=100;a.volume=1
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
assert(restricted&&ix<3&&fm);assert(queue.every(i=>i<3));assert.equal(calls(),1)
assert.equal(entry(3).skip,0)
select(4,true);assert.equal(ix,4);assert(!fm);assert.equal(calls(),1)
restricted=false;fm=true
select(3,true,true);select(1,false)
await new Promise(done=>setImmediate(done))
assert.equal(ix,1);assert.equal(calls(),2)
console.log('PASS 30 scenes/weather, fallback, no retry, stale response')
})()
`,env).catch(e=>{console.error(e);process.exitCode=1})
