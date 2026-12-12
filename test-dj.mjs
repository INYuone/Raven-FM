import assert from 'node:assert/strict'
import {validate,context} from './dj.mjs'
const input=context({q:'放松',scene:'雨天',hour:19,songs:[['舒缓','敏感曲名']],likes:['不发送'],recent:['不发送']})
assert.deepEqual(input,{q:'放松',scene:'雨天',hour:19,songs:[{i:0,tags:['舒缓']}]})
assert.throws(()=>context({...input,songs:[]}))
const row={i:0,say:'开场',reason:'放松'}
for(const plan of [[],[row,row],[row,{...row,i:2}],[row,{...row,i:1,say:''}]]){
 assert.throws(()=>validate({plan},2))
}
assert.equal(validate({plan:[row,{...row,i:1}]},2).length,2)
console.log('PASS GPT context allowlist, length, duplicate, index, text')

import {renderVoice,createVoiceRenderer} from './voice.mjs'
const request={voice:'ting',rate:190,line:'测试'}
for(const change of [{voice:'other'},{voice:'qwen:unknown'},{voice:'qwen:uncle_fu'},{voice:'qwen:dylan'},{voice:'qwen:eric'},{voice:'qwen:ryan'},{rate:500},{line:' '},{line:'\n\t'},{line:'长'.repeat(121)}]){
 await assert.rejects(renderVoice({...request,...change}),{status:400})
}
const fakeWav=Buffer.concat([Buffer.from('RIFF'),Buffer.alloc(160,1)])

// 1. Qwen success + dialect & instruct mapping
let lastQwen=null,sayCalls=0
const okVoice=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:async req=>{lastQwen=req;return fakeWav},
 runSay:async()=>{sayCalls++;return fakeWav}
})
const q1=await okVoice.renderVoiceWithMeta({voice:'qwen:serena',rate:165,line:'夜深了，[停顿]听首歌。'})
assert.equal(q1.engine,'qwen')
assert.equal(lastQwen.speaker,'serena')
assert.equal(lastQwen.language,'chinese')
assert.equal(lastQwen.line,'夜深了， 停顿 听首歌。')
assert(lastQwen.instruct.includes('舒缓'))
assert.equal(sayCalls,0)

const q2=await okVoice.renderVoiceWithMeta({voice:'qwen:aiden',rate:215,line:'Next up, a bright late-night track.'})
assert.equal(q2.engine,'qwen')
assert.equal(lastQwen.speaker,'aiden')
assert.equal(lastQwen.language,'auto')
assert(lastQwen.instruct.includes('轻快'))

// 2. Qwen runtime error falls back to Mac say
let fallbackVoiceName=null
const fallbackVoice=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:async()=>{throw new Error('boom')},
 runSay:async req=>{fallbackVoiceName=req.voice;return fakeWav}
})
const fb1=await fallbackVoice.renderVoiceWithMeta({voice:'qwen:aiden',rate:190,line:'晚安'})
assert.equal(fb1.engine,'say-fallback')
assert.equal(fallbackVoiceName,'reed')

// 3. Qwen unavailable falls back directly without calling Qwen
let qwenCalled=0
const missingQwen=createVoiceRenderer({
 qwenAvailable:()=>false,
 runQwen:async()=>{qwenCalled++;return fakeWav},
 runSay:async req=>{fallbackVoiceName=req.voice;return fakeWav}
})
const fb2=await missingQwen.renderVoiceWithMeta({voice:'qwen:vivian',rate:190,line:'你好'})
assert.equal(fb2.engine,'say-fallback')
assert.equal(fallbackVoiceName,'ting')
assert.equal(qwenCalled,0)

// 4. Aborted request must NOT trigger Mac say fallback
let abortSayCalls=0
const abortVoice=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:async(_,signal)=>{throw Object.assign(new Error('aborted'),{name:'AbortError'})},
 runSay:async()=>{abortSayCalls++;return fakeWav}
})
const ac=new AbortController();ac.abort()
await assert.rejects(abortVoice.renderVoiceWithMeta({voice:'qwen:serena',rate:190,line:'取消'},ac.signal),{name:'AbortError'})
assert.equal(abortSayCalls,0)

// 5. Direct Mac say voice + 409 concurrency cap
const releases=[]
const slowVoice=createVoiceRenderer({
 qwenAvailable:()=>false,
 runSay:()=>new Promise(r=>{releases.push(()=>r(fakeWav))})
})
const p1=slowVoice.renderVoiceWithMeta({voice:'ting',rate:190,line:'一'})
const p2=slowVoice.renderVoiceWithMeta({voice:'mei',rate:190,line:'二'})
await assert.rejects(slowVoice.renderVoiceWithMeta({voice:'reed',rate:190,line:'三'}),{status:409})
for(const fn of releases)fn()
const [r1,r2]=await Promise.all([p1,p2])
assert.equal(r1.engine,'say')
assert.equal(r2.engine,'say')

console.log('PASS local speech input limits, Qwen routing, fallback, abort and concurrency')
