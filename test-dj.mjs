import assert from 'node:assert/strict'
import {dailyGreeting,context,buildChatPrompt,validateChat,buildHostPrompt,validateHost,buddyPrompt,chatSchema,smallSchema} from './dj.mjs'
const requestData={q:'放松',scene:'雨天',hour:19,songs:[['舒缓','敏感曲名']],likes:['不发送'],recent:['不发送']}
const input=context(requestData)
assert.deepEqual(input,{lang:'zh',q:'放松',scene:'雨天',hour:19,songs:[{i:0,tags:['舒缓']}]})
assert.throws(()=>context({...input,songs:[]}))
assert.throws(()=>context({...requestData,lang:'en plus text'}))
assert.throws(()=>context({...requestData,songs:['舒缓']}))
const row={i:0,reason:'放松'}
console.log('PASS chat candidate allowlist')

const dialogue={...requestData,q:'第二首再轻快点',reference:['钢琴','敏感曲名'],history:[
 {role:'user',text:'挑些配乐',songId:'不发送'},
 {role:'assistant',text:'要舒缓一点吗？',plan:['不发送']}
]}
for(const small of [true,false]){
 const prompt=buildChatPrompt({...dialogue,history:[{...dialogue.history[1],dj:'mochi'}]},small)
 assert.match(prompt,/自然接班/)
 assert.equal(JSON.parse(prompt.split('\n').at(-1)).history[0].dj,'mochi')
}
const chatPrompt=buildChatPrompt(dialogue)
assert.match(chatPrompt,/Kuro/)
assert.doesNotMatch(chatPrompt,/敏感曲名|不发送/)
assert.deepEqual(JSON.parse(chatPrompt.split('\n').at(-1)),{
 ...input,q:dialogue.q,reference:['钢琴'],history:[{role:'user',text:'挑些配乐'},{role:'assistant',text:'要舒缓一点吗？'}]
})
assert.deepEqual(chatSchema.properties.plan.items.required,["i","reason"])
assert.match(buildChatPrompt({...requestData,songs:[],lang:'en'}),/spoken 只用英语/)
assert.match(buildChatPrompt({...requestData,songs:[],lang:'zh'}),/用自然口语中文/)
assert.doesNotThrow(()=>buildChatPrompt({...dialogue,reference:null,history:Array(8).fill(dialogue.history[0])}))
for(const change of [{history:'bad'},{history:Array(9).fill(dialogue.history[0])},{history:[{role:'system',text:'拒绝'}]},
 {history:[{role:'user',text:'a'.repeat(301)}]},{history:[{role:'assistant',text:' '}]},{history:[null]},{reference:'歌名'}]){
 assert.throws(()=>buildChatPrompt({...dialogue,...change}),{status:400})
}
const response={reply:'先试试这首。',plan:[row]}
assert.deepEqual(validateChat({...response,unknown:1},5),response)
assert.deepEqual(validateChat({reply:'你想听什么？',plan:[]},0),{reply:'你想听什么？',plan:[]})
const obsolete={memoryUpdates:[{}],topic:'不保留',topicIndex:1,remember:true}
assert.deepEqual(validateChat({...response,...obsolete},5),response)
for(const spec of [chatSchema,smallSchema])for(const key in obsolete){
 assert(!spec.required.includes(key)&&!(key in spec.properties))
}
for(const bad of [null,{reply:' ' ,plan:[]},{reply:'你好'}, {...response,plan:[row,row]}, {...response,plan:[{...row,i:6}]},
 {...response,plan:Array.from({length:6},(_,i)=>({...row,i}))}])assert.throws(()=>validateChat(bad,6))
assert.throws(()=>validateChat(response,0))
console.log('PASS Kuro chat, bounded history, anonymous reference, optional recommendations, memory context')

import {renderVoice,createVoiceRenderer} from './voice.mjs'
const request={voice:'qwen:kuro',rate:190,line:'测试'}
for(const change of [{voice:'other'},{voice:'qwen:unknown'},{voice:'qwen:uncle_fu'},{voice:'qwen:dylan'},{voice:'qwen:eric'},{voice:'qwen:ryan'},{voice:'ting'},{line:' '},{line:'\n\t'},{line:'长'.repeat(261)}]){
 await assert.rejects(renderVoice({...request,...change}),{status:400})
}
const fakeWav=Buffer.concat([Buffer.from('RIFF'),Buffer.alloc(160,1)])
const KURO_STYLE='用标准普通话，自然、连贯地说，语速平稳适中，声音干脆清晰。'
const ENGLISH_STYLE='Speak naturally and warmly like a friendly private FM radio host. Read only the written words, in a clear steady voice.'
// 1. Qwen success + dialect & instruct mapping
let lastQwen=null
const okVoice=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:async req=>{lastQwen=req;return fakeWav},
})
const q1=await okVoice.renderVoiceWithMeta({voice:'qwen:serena',rate:165,line:'夜深了，[停顿]听首歌。'})
assert.equal(q1.engine,'qwen')
assert.equal(lastQwen.speaker,'serena')
assert.equal(lastQwen.language,'chinese')
assert.equal(lastQwen.line,'夜深了， 听首歌。')
assert.equal(lastQwen.instruct,KURO_STYLE)
assert.equal(lastQwen.seed,42)
// Cache hit on identical line/voice does not re-run Qwen, even if a scene hint is passed
lastQwen=null
const q1Cached=await okVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:165,scene:'夜晚',line:'夜深了，[停顿]听首歌。'})
assert.equal(q1Cached.engine,'qwen')
assert.equal(lastQwen,null)

const q2=await okVoice.renderVoiceWithMeta({voice:'qwen:aiden',rate:215,line:'Next up, a bright late-night track.'})
assert.equal(q2.engine,'qwen')
assert.equal(lastQwen.speaker,'aiden')
assert.equal(lastQwen.language,'english')
assert.equal('seed' in lastQwen,false)
assert.equal(lastQwen.instruct,ENGLISH_STYLE)
await okVoice.renderVoiceWithMeta({voice:'qwen:grain',scene:'雨天',line:'Next up, a bright late-night track.'})
assert.match(lastQwen.instruct,/rainy-night/)
assert.equal(lastQwen.speaker,'aiden')

await okVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:190,line:'（轻笑）哈哈，换一首吧。'})
assert.equal(lastQwen.line,'换一首吧。')
for(const scene of ['白天','夜晚','雨天']){
 await okVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:190,scene,line:'今天接着听吧。'})
 assert.equal(lastQwen.instruct,KURO_STYLE)
 assert.equal(lastQwen.speaker,'serena')
}
console.log('PASS CustomVoice Serena uses the approved instruction across scenes')
await assert.rejects(okVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:190,line:'[laughs] 😹'}),{status:400})
console.log('PASS exclude nonverbal cues and laughter from narration')
// Qwen failures leave narration to the text UI.
const failedVoice=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:async()=>{throw new Error('boom')},
})
await assert.rejects(failedVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:190,line:'晚安'}),{status:503})
await assert.rejects(failedVoice.renderVoiceWithMeta({voice:'qwen:grain',rate:190,line:'晚安'}),{status:503})
await assert.rejects(failedVoice.renderVoiceWithMeta({voice:'qwen:grain',line:'Good evening.'}),{status:503})

// An unavailable model skips synthesis.
let qwenCalled=0
const missingQwen=createVoiceRenderer({
 runQwen:async()=>{qwenCalled++;return fakeWav},
 qwenAvailable:()=>false
})
await assert.rejects(missingQwen.renderVoiceWithMeta({voice:'qwen:vivian',rate:190,line:'你好'}),{status:400})
await assert.rejects(missingQwen.renderVoiceWithMeta({voice:'qwen:kuro',line:'你好'}),{status:503})
await assert.rejects(missingQwen.renderVoiceWithMeta({voice:'qwen:aiden',line:'Good evening.'}),{status:503})
assert.equal(qwenCalled,0)

// Edge English fallback runs only when Qwen is missing and text is English.
const {edgeEnglishVoice}=await import('./voice.mjs')
assert.equal(edgeEnglishVoice('mochi'),'en-US-AndrewNeural')
assert.equal(edgeEnglishVoice('kuro'),'en-US-BrianNeural')
const fakeMp3=Buffer.concat([Buffer.from([0xff,0xf3,0x64,0xc4]),Buffer.alloc(160,2)])
let edgeCalls=0
const edgeFallback=createVoiceRenderer({
 qwenAvailable:()=>false,
 edgeAvailable:()=>true,
 runEdge:async (text,signal,{dj})=>{assert.equal(dj,edgeCalls?'mochi':'kuro');edgeCalls++;assert.equal(text,'Good evening.');return fakeMp3}
})
const e1=await edgeFallback.renderVoiceWithMeta({voice:'qwen:aiden',line:'Good evening.'})
assert.equal(e1.engine,'edge')
assert.equal(e1.mime,'audio/mpeg')
assert.equal(edgeCalls,1)
await assert.rejects(edgeFallback.renderVoiceWithMeta({voice:'qwen:serena',line:'晚上好'}),{status:503})
assert.equal(edgeCalls,1)
await edgeFallback.renderVoiceWithMeta({voice:'qwen:aiden',line:'Good evening.',dj:'mochi'})
assert.equal(edgeCalls,2)
const qwenWins=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:async()=>fakeWav,
 edgeAvailable:()=>true,
 runEdge:async()=>{throw new Error('should not call edge when qwen is ready')}
})
assert.equal((await qwenWins.renderVoiceWithMeta({voice:'qwen:aiden',line:'Good evening.'})).engine,'qwen')

// Cancellation stays distinguishable from a model failure.
const abortVoice=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:async(_,signal)=>{throw Object.assign(new Error('aborted'),{name:'AbortError'})},
})
const ac=new AbortController();ac.abort()
await assert.rejects(abortVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:190,line:'取消'},ac.signal),{name:'AbortError'})

// 409 concurrency cap
const releases=[]
const slowVoice=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:()=>new Promise(r=>{releases.push(()=>r(fakeWav))})
})
const p1=slowVoice.renderVoiceWithMeta({voice:'qwen:grain',line:'One'})
const p2=slowVoice.renderVoiceWithMeta({voice:'qwen:grain',line:'Two'})
await assert.rejects(slowVoice.renderVoiceWithMeta({voice:'qwen:grain',line:'Three'}),{status:409})
for(const fn of releases)fn()
const [r1,r2]=await Promise.all([p1,p2])
assert.equal(r1.engine,'qwen')
assert.equal(r2.engine,'qwen')

console.log('PASS local speech input limits, Qwen routing, errors, abort and concurrency')


const track={title:'纸船',artist:'某人',id:99,cookie:'private',tags:['钢琴','private']}
for(const event of ['opening','change','outro']){
 const prompt=buildHostPrompt({event,track,prev:track,lang:'en',knows:'喜欢钢琴',diary:'今天休息',kuroSaid:['Hi'],realWeather:{zh:'下雨'},candidates:['private'],side:'private'})
 const data=JSON.parse(prompt.split('\n').at(-1))
 assert.equal(data.event,event)
 assert.deepEqual(data.track,{title:'纸船',artist:'某人',tags:['钢琴']})
 assert.deepEqual(data.prev,data.track)
 assert.equal(data.diary,'今天休息')
 assert.equal(data.knows,'喜欢钢琴')
 assert.equal(data.realWeather.zh,'下雨')
 assert.match(prompt,/"speak":false/)
 assert.doesNotMatch(prompt,/private|targetCount|episodeId|allowSilence|silentStreak/)
}
for(const data of [{mode:'show',track},{event:'bad',track},{event:'opening'}])assert.throws(()=>buildHostPrompt(data),{status:400})
console.log('PASS single host event contract, context and public song metadata')
const silent={speak:false,lines:[]}
const hi={text:'Hi there.',zh:'你好。',pauseMs:999}
assert.deepEqual(validateHost(silent),silent)
assert.deepEqual(validateHost({speak:true,lines:[hi,hi]},'en'),{speak:true,lines:[{...hi,pauseMs:800},{...hi,pauseMs:0}]})
assert.deepEqual(validateHost({speak:true,lines:[hi]},'en',['Hi there!']),silent)
for(const out of [null,{lines:[]},{speak:true,lines:[]},{speak:false,lines:[hi]},...[[''],[hi,hi,hi],[{...hi,zh:''}],[{...hi,text:'汉字'}],[{...hi,pauseMs:'1'}]].map(lines=>({speak:true,lines}))])assert.throws(()=>validateHost(out,'en'))
console.log('PASS model silence, two-line limit, captions, pause bounds and repeated speech')

const publicSong={title:'稻香',artist:'周杰伦',year:2008,album:'魔杰座'}
const radioInput=JSON.parse(buildChatPrompt({...dialogue,djMode:true,nowPlaying:{...publicSong,id:999,cookie:'private',tags:['爵士'],dustyDays:27}}).split('\n').at(-1))
assert.deepEqual(radioInput.nowPlaying,publicSong)
assert.equal(radioInput.djMode,true)
const sceneTest=['咖啡','token:private','排练','工作']
assert.deepEqual(validateChat({reply:'嗯',plan:[],action:'none',scenes:sceneTest},0).scenes,['咖啡','排练'])
for(const event of ['opening','change']){
 const prompt=buildHostPrompt({event,track:publicSong,scenes:sceneTest,history:dialogue.history})
 assert.doesNotMatch(prompt,/private|挑些配乐/)
 assert.deepEqual(JSON.parse(prompt.split('\n').at(-1)).scenes,['咖啡','排练'])
}
console.log('PASS chat playback metadata and short DJ scene labels')

const {runEngine,buddyOutput}=await import('./dj.mjs')
const routeSignal=new AbortController(),attempts=[]
assert.deepEqual(buddyOutput('{"structured_output":{"reply":"好"}}'),{reply:'好'})
assert.deepEqual(buddyOutput(JSON.stringify({result:'{"reply":"好"}'})),{reply:'好'})
assert.equal(await runEngine('auto',routeSignal.signal,async(name,ms)=>{
 attempts.push(name);assert.equal(ms,name==='codex'?28000:56000)
 if(name==='codex')throw Error('offline')
 return 'ok'
}),'ok')
assert.deepEqual(attempts,['codex','workbuddy'])
assert.equal(await runEngine(undefined,routeSignal.signal,name=>name),'codex')
assert.equal(await runEngine('workbuddy',routeSignal.signal,name=>name),'workbuddy')
await assert.rejects(runEngine('other',routeSignal.signal,()=>{}),{status:400})
await assert.rejects(runEngine('auto',routeSignal.signal,name=>{assert.equal(name,'codex');routeSignal.abort();throw Error()}),{name:'AbortError'})
console.log('PASS engine selection, structured replies, failover and cancellation')

assert.deepEqual(buddyOutput('```json\n{"reply":"好"}\n```'),{reply:'好'})

const dual=validateChat({reply:'一起听吧。',spoken:'Let us listen.',plan:[{i:0,reason:'轻快',say:'Next up.',sayZh:'接下来。'}]},1)
assert.equal(dual.spoken,'Let us listen.')
assert.deepEqual(dual.plan,[{i:0,reason:'轻快'}])
console.log('PASS separate Mandarin captions and English chat audio')
const {plainConversation}=await import('./dj.mjs')
assert(plainConversation('你好'))
for(const q of ['看书想听几首歌','工作时我喜欢古典音乐','下班来一首','我今天好累，帮我换一批'])assert(!plainConversation(q))
assert(!buildChatPrompt({...dialogue,q:'今天好累'},true).includes('"songs"'))
const chatInput={...dialogue,djMode:true}
assert.equal(buddyPrompt(buildChatPrompt(chatInput),chatSchema),buildChatPrompt(chatInput))
const smallInput={...chatInput,q:'今天好累'}
assert.equal(buddyPrompt(buildChatPrompt(smallInput,true),smallSchema),buildChatPrompt(smallInput,true))
assert.match(buddyPrompt('legacy prompt',{type:'object',properties:{}}),/JSON Schema[\s\S]*legacy prompt/)
const trimmed=JSON.parse(buildChatPrompt({...chatInput,q:'聊聊今天心情',songs:Array(8).fill({tags:['舒缓']})}).split('\n').at(-1))
assert.equal(trimmed.songs.length,5)
console.log('PASS unified Codex/WorkBuddy chat prompt and non-music song trimming')


const longSpeech='A'.repeat(260)
assert.equal(validateChat({reply:'你好',spoken:longSpeech,plan:[]},0).spoken,longSpeech)
assert.throws(()=>validateChat({reply:'你好',spoken:longSpeech+'x',plan:[]},0))
await okVoice.renderVoiceWithMeta({voice:'qwen:grain',rate:190,line:longSpeech})
assert.equal(lastQwen.line,longSpeech)
assert.equal(validateHost({speak:true,lines:[{text:longSpeech,zh:'完整',pauseMs:0}]},'en').lines[0].text,longSpeech)
assert.throws(()=>validateHost({speak:true,lines:[{text:'A'.repeat(261),zh:'不能截半句',pauseMs:0}]},'en'))
const hostRules=buildHostPrompt({event:'change',lang:'zh',hour:12,track:{tags:[]},scenes:['阅读']})
assert.match(hostRules,/不编造具体访谈或八卦/)
console.log('PASS paired speech bounds and grounding')

const {chatDecision}=await import('./dj.mjs')
for(const [q,action] of [
 ['今天真的好累','none'],['今天真的好累，放点舒服的','show'],
 ['最近感觉自己什么都做不好','none'],['这首歌让我想起了大学','none'],
 ['算了，不聊了','none'],['以后晚上别给我放这么吵的','none'],
 ['今天不想听摇滚','none']
]){
 assert(!plainConversation(q))
 const data={...dialogue,q,djMode:true}
 assert(buildChatPrompt(data).includes('收住时不追问'))
 const result=chatDecision(data,{reply:'好',action,plan:[{i:0,reason:'舒缓',say:''}]})
 assert.equal(result.action,action)
 assert.equal(result.plan.length,action==='show'?1:0)
}
console.log('PASS intent routing and music requests')

assert.equal(validateChat({reply:'好'.repeat(100),plan:[]},0).reply.length,100)
assert.throws(()=>validateChat({reply:'好'.repeat(101),plan:[]},0))
for(const lang of ['zh','en'])for(const small of [true,false]){
 const prompt=buildChatPrompt({...dialogue,lang},small)
 assert(prompt.includes('不重复邀请')&&prompt.includes('不必反问')&&prompt.includes('只聊天不提音乐'))
}
console.log('PASS shared chat style, no repeated invitation, 100-character reply')

const badGuess={reply:'好。',action:'show',plan:[],...obsolete}
const stop=chatDecision({...dialogue,q:'算了，不聊了'},badGuess)
assert(!stop.topic&&!stop.memoryUpdates&&stop.action==='none')
assert(!chatDecision({...dialogue,useMemory:false},badGuess).memoryUpdates)
console.log('PASS closing and memory-off responses discard inferred preferences')


for(const small of [true,false]){
 const prompt=buildChatPrompt({...dialogue,lang:'zh'},small)
 assert.doesNotMatch(prompt,/memoryUpdates|topicIndex|remember|longTerm|shortTerm|contextual|咖啡、阅读、寒冷/)
 assert.match(prompt,/最多两个简短标签/)
}
console.log('PASS chat schemas and prompts omit legacy memory fields')

for(const [build,data] of [[buildChatPrompt,dialogue],[buildHostPrompt,{event:'change',track}]]){
 assert.equal(build(data),build({...data,dj:'kuro'}))
 for(const dj of [null,'cat',42])assert.throws(()=>build({...data,dj}),{status:400})
 for(const lang of ['zh','en']){
  const prompt=build({...data,dj:'mochi',lang,knows:'喜欢钢琴'})
  assert.match(prompt,lang==='zh'?/Mochi.*柯基/:/Mochi.*Corgi/)
  assert.match(prompt,/喜欢钢琴/)
  assert.doesNotMatch(prompt,/Kuro/)
 }
}
console.log('PASS Mochi bilingual prompts, shared memory and default Kuro')
{
 const calls=[]
 const renderer=createVoiceRenderer({qwenAvailable:()=>true,runQwen:async req=>{calls.push(req);return fakeWav}})
 for(const [voice,line] of [['qwen:serena','来听听。'],['qwen:aiden','Listen.']]){
  const input={voice,line,scene:'雨天'}
  for(const dj of [undefined,'mochi','kuro','mochi'])await renderer.renderVoiceWithMeta({...input,dj})
  await assert.rejects(renderer.renderVoiceWithMeta({...input,dj:null}),{status:400})
 }
 assert.equal(calls.length,4)
 assert.equal(calls[0].instruct,KURO_STYLE)
 assert.match(calls[1].instruct,/明亮温暖/)
 assert.equal(calls[1].seed,42)
 assert.match(calls[3].instruct,/sunny.*rainy-night/)
}
console.log('PASS Mochi Qwen styles and separate voice caches')

{
 const morning=new Date(2026,11,21,8)
 const info={dj:'mochi',listener:{name:'Raven'},realWeather:{zh:'你那边晴天，约18度。'}}
 const first=dailyGreeting(info,{lines:[{text:'慢慢来呀。'}]},morning)
 assert.equal(first.lines[0].text,'早上好，Raven。今天是周一。你那边晴天，约18度。慢慢来呀。 这里是暮湾电台，我是 Mochi。')
 assert.equal(dailyGreeting({},null,new Date(2026,11,23,20)).lines[0].text,'晚上好。今天是周三。先陪你听首歌吧。 这里是暮湾电台，我是 Kuro。')
 assert.match(dailyGreeting({lang:'en'},null,morning).lines[0].text,/Good morning.*Monday.*Dusk Bay Radio.*Kuro/)
 console.log('PASS daily greeting, weather omission and English station ID')
}
import {host} from './dj.mjs'
import {pickReturnLine} from './calendar.mjs'
{
 const returnLine=pickReturnLine('mochi',17,2)
 const data={dj:'mochi',dailyOpening:true,daysAway:17,returnLine,occasion:{type:'birthday',zh:'生日',en:'Birthday'}}
 // No track/event and an aborted signal would fail the AI path.
 for(const lang of ['zh','en']){
  const {lines:[line]}=await host({...data,lang},AbortSignal.abort())
  assert.ok(line.text.includes(returnLine[lang]))
  assert.ok((line.zh||line.text).includes('今天是你的生日，生日快乐。'+returnLine.zh))
 }
 assert.match(dailyGreeting({occasion:{zh:'冬至',en:'Winter Solstice'}}).lines[0].text,/也是冬至。冬至了/)
 console.log('PASS locked opening bypass')
}
{
 const calls=[]
 const renderer=createVoiceRenderer({qwenAvailable:()=>true,runQwen:async req=>{calls.push(req);return fakeWav}})
 for(const [voice,line] of [['qwen:serena','来听听。'],['qwen:aiden','Listen.']]){
  await renderer.renderVoiceWithMeta({dj:'vivian',voice,line})
 }
 assert.deepEqual(calls.map(r=>r.speaker),['vivian','vivian'])
 assert.equal(edgeEnglishVoice('vivian'),'en-US-JennyNeural')
 console.log('PASS Vivian bilingual voice and English fallback')
}
{
 const selected=[]
 const renderer=createVoiceRenderer({
  qwenAvailable:()=>true,runQwen:()=>assert.fail('Edge profile must bypass Qwen'),
  edgeAvailable:()=>true,runEdge:async(text,signal,{voice})=>{selected.push(voice);return fakeMp3}
 })
 for(const [voice,line] of [['qwen:serena','晚上好。'],['qwen:aiden','Hello.']]){
  const r=await renderer.renderVoiceWithMeta({dj:'edge-female',voice,line})
  assert.equal(r.engine,'edge')
 }
 assert.deepEqual(selected,['zh-CN-XiaoxiaoNeural','en-US-JennyNeural'])
 const offline=createVoiceRenderer({qwenAvailable:()=>true,edgeAvailable:()=>false})
 await assert.rejects(offline.renderVoiceWithMeta({dj:'edge-female',voice:'qwen:serena',line:'晚上好'}),{status:503})
 console.log('PASS Edge bilingual voice selection and offline isolation')
}
