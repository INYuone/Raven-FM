import assert from 'node:assert/strict'
import {publicBridge,validate,context,buildChatPrompt,validateChat,buildHostPrompt,validateHostLead,validateHostBridge,validateHostShow,buddyPrompt,chatSchema,smallSchema} from './dj.mjs'
const requestData={q:'放松',scene:'雨天',hour:19,songs:[['舒缓','敏感曲名']],likes:['不发送'],recent:['不发送']}
const input=context(requestData)
assert.deepEqual(input,{lang:'zh',q:'放松',scene:'雨天',hour:19,songs:[{i:0,tags:['舒缓']}]})
assert.throws(()=>context({...input,songs:[]}))
assert.throws(()=>context({...requestData,lang:'en plus text'}))
assert.throws(()=>context({...requestData,songs:['舒缓']}))
const english="Let's slow down a little. Just a little."
assert.equal(validate({plan:[{i:0,say:english,reason:'放慢节奏'}]},1)[0].say,english)
console.log('PASS context allowlist and English programme line')
const row={i:0,say:'开场',reason:'放松'}
for(const plan of [[],[row,row],[row,{...row,i:2}],[row,{...row,i:1,say:''}]]){
 assert.throws(()=>validate({plan},2))
}
assert.equal(validate({plan:[row,{...row,i:1}]},2).length,2)
console.log('PASS strict programme validation and duplicate index rejection')

const dialogue={...requestData,q:'第二首再轻快点',reference:['钢琴','敏感曲名'],history:[
 {role:'user',text:'挑些配乐',songId:'不发送'},
 {role:'assistant',text:'要舒缓一点吗？',plan:['不发送']}
]}
const chatPrompt=buildChatPrompt(dialogue)
assert.match(chatPrompt,/Kuro/)
assert.doesNotMatch(chatPrompt,/敏感曲名|不发送/)
assert.deepEqual(JSON.parse(chatPrompt.split('\n').at(-1)),{
 ...input,q:dialogue.q,reference:['钢琴'],history:[{role:'user',text:'挑些配乐'},{role:'assistant',text:'要舒缓一点吗？'}]
})
assert.match(buildChatPrompt({...requestData,songs:[],lang:'en'}),/say 只用英语/)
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
const withMem=validateChat({reply:'记住了，以后多找点慵懒爵士。',plan:[],memoryUpdates:[{action:'add',kind:'longTerm',polarity:'like',text:'喜欢有点慵懒的爵士',context:'',target:''},{action:'delete',kind:'contextual',polarity:'dislike',text:'',context:'工作',target:'人声'},{kind:'bad',polarity:'like',text:'忽略'}]},0)
assert.deepEqual(withMem.memoryUpdates,[
 {action:'add',kind:'longTerm',polarity:'like',text:'喜欢有点慵懒的爵士',context:'',target:''},
 {action:'delete',kind:'contextual',polarity:'dislike',text:'',context:'工作',target:'人声'}
])
for(const bad of [null,{reply:' ' ,plan:[]},{reply:'你好'}, {...response,plan:[row,row]}, {...response,plan:[{...row,i:6}]},
 {...response,plan:Array.from({length:6},(_,i)=>({...row,i}))}])assert.throws(()=>validateChat(bad,6))
assert.throws(()=>validateChat(response,0))
const quietRow={...row,say:' '}
assert.equal(validateChat({reply:'安静听一会儿。',plan:[quietRow]},1).plan[0].say,'')
assert.throws(()=>validate({plan:[quietRow]},1))
console.log('PASS Kuro chat, bounded history, anonymous reference, optional recommendations, memory context')

import {renderVoice,createVoiceRenderer} from './voice.mjs'
const request={voice:'qwen:kuro',rate:190,line:'测试'}
for(const change of [{voice:'other'},{voice:'qwen:unknown'},{voice:'qwen:uncle_fu'},{voice:'qwen:dylan'},{voice:'qwen:eric'},{voice:'qwen:ryan'},{voice:'ting'},{line:' '},{line:'\n\t'},{line:'长'.repeat(261)}]){
 await assert.rejects(renderVoice({...request,...change}),{status:400})
}
const fakeWav=Buffer.concat([Buffer.from('RIFF'),Buffer.alloc(160,1)])
const KURO_STYLE='用日常聊天的正常语速，连贯地说完，声音干脆利落。'
const ENGLISH_STYLE='Speak naturally and warmly like a friendly private FM radio host. Read only the written words, in a clear steady voice.'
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
assert.equal(lastQwen.line,'夜深了， 听首歌。')
assert.equal(lastQwen.instruct,KURO_STYLE)
assert.equal(sayCalls,0)
// Cache hit on identical line/voice does not re-run Qwen, even if a scene hint is passed
lastQwen=null
const q1Cached=await okVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:165,scene:'夜晚',line:'夜深了，[停顿]听首歌。'})
assert.equal(q1Cached.engine,'qwen')
assert.equal(lastQwen,null)

const q2=await okVoice.renderVoiceWithMeta({voice:'qwen:aiden',rate:215,line:'Next up, a bright late-night track.'})
assert.equal(q2.engine,'qwen')
assert.equal(lastQwen.speaker,'aiden')
assert.equal(lastQwen.language,'english')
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
// 2. Qwen runtime error falls back to Mac say
let fallbackVoiceName=null
const fallbackVoice=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:async()=>{throw new Error('boom')},
 runSay:async req=>{fallbackVoiceName=req.voice;return fakeWav}
})
await assert.rejects(fallbackVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:190,line:'晚安'}),{status:503})
assert.equal(fallbackVoiceName,null)
await assert.rejects(fallbackVoice.renderVoiceWithMeta({voice:'qwen:grain',rate:190,line:'晚安'}),{status:503})
await fallbackVoice.renderVoiceWithMeta({voice:'qwen:grain',rate:190,line:'Good evening.'})
assert.equal(fallbackVoiceName,'samantha')

// 3. Qwen unavailable falls back directly without calling Qwen
let qwenCalled=0
const missingQwen=createVoiceRenderer({
 qwenAvailable:()=>false,
 runQwen:async()=>{qwenCalled++;return fakeWav},
 runSay:async req=>{fallbackVoiceName=req.voice;return fakeWav}
})
await assert.rejects(missingQwen.renderVoiceWithMeta({voice:'qwen:vivian',rate:190,line:'你好'}),{status:400})
await assert.rejects(missingQwen.renderVoiceWithMeta({voice:'qwen:kuro',rate:190,line:'你好'}),{status:503})
assert.equal(fallbackVoiceName,'samantha')
assert.equal(qwenCalled,0)

// 4. Aborted request must NOT trigger Mac say fallback
let abortSayCalls=0
const abortVoice=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:async(_,signal)=>{throw Object.assign(new Error('aborted'),{name:'AbortError'})},
 runSay:async()=>{abortSayCalls++;return fakeWav}
})
const ac=new AbortController();ac.abort()
await assert.rejects(abortVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:190,line:'取消'},ac.signal),{name:'AbortError'})
assert.equal(abortSayCalls,0)

// 5. English fallback + 409 concurrency cap
const releases=[]
const slowVoice=createVoiceRenderer({
 qwenAvailable:()=>false,
 runSay:()=>new Promise(r=>{releases.push(()=>r(fakeWav))})
})
const p1=slowVoice.renderVoiceWithMeta({voice:'qwen:grain',line:'One'})
const p2=slowVoice.renderVoiceWithMeta({voice:'qwen:grain',line:'Two'})
await assert.rejects(slowVoice.renderVoiceWithMeta({voice:'qwen:grain',line:'Three'}),{status:409})
for(const fn of releases)fn()
const [r1,r2]=await Promise.all([p1,p2])
assert.equal(r1.engine,'say-fallback')
assert.equal(r2.engine,'say-fallback')

console.log('PASS local speech input limits, Qwen routing, fallback, abort and concurrency')

// v1.9.13 AI host lead & bridge prompt/validation tests
const hostLeadPrompt=buildHostPrompt({
 mode:'lead',lang:'zh',hour:23,station:'暮湾电台',scene:'雨天',weather:'雨天',weekday:'星期一',timeText:'晚上11点07分',
 episode:{id:'story_night',label:'歌曲故事',detail:'从一首歌背后的小故事慢慢进入今晚'},
 track:{title:'Yesterday',artist:'The Beatles',album:'Help!',year:1965,tags:['舒缓','欧美','私密标签'],familiarity:'熟悉',verifiedStory:'保罗从梦里带回了旋律。',secretPlayCount:99},
 playlist:['不发送歌单'],cookie:'secret-cookie',greetedRecently:true
})
assert.match(hostLeadPrompt,/严禁编造听众私人经历/)
assert.match(hostLeadPrompt,/严禁拿歌名望文生义|Never riff on titles/)
assert.match(hostLeadPrompt,/Yesterday/)
assert.match(hostLeadPrompt,/The Beatles/)
assert.doesNotMatch(hostLeadPrompt,/不发送歌单|secret-cookie|secretPlayCount|私密标签/)
const leadJson=JSON.parse(hostLeadPrompt.split('\n').at(-1))
assert.equal(leadJson.track.title,'Yesterday')
assert.equal(leadJson.track.year,1965)
assert.equal(leadJson.greetedRecently,true)
const validLead=validateHostLead({lines:[{text:'晚上好，Raven。',pauseMs:400},{text:'暮湾还在下雨。',pauseMs:1200},{text:'我是 Kuro。',pauseMs:500}]},'zh')
assert.deepEqual(validLead.lines.map(x=>x.pauseMs),[400,800,0])
assert.throws(()=>validateHostLead({lines:[]},'zh'))
assert.throws(()=>validateHostLead({lines:[{text:'Hello 中文',pauseMs:0},{text:'Two',pauseMs:0},{text:'Three',pauseMs:0}]},'en'))

const hostOutroPrompt=buildHostPrompt({
 mode:'bridge',lang:'en',hour:23,position:'outro',station:'Unknown Frequency',scene:'夜晚',weather:'深夜',weekday:'Monday',timeText:'23:20',
 episode:{id:'dusty_favorites',label:'Dusty Favorites',detail:'Old saved songs'},
 prev:{title:'Old Song',artist:'Some Band',tags:['舒缓','敏感词'],outcome:'skipped'},
 recentChat:[{role:'user',text:'有点困了'},{role:'assistant',text:'那放慢一点。'}],
 silentStreak:2,
 track:{title:'Yesterday',artist:'The Beatles',tags:['欧美'],familiarity:'熟悉',dustyFavorite:true}
})
assert.match(hostOutroPrompt,/最后一首歌/)
assert.doesNotMatch(hostOutroPrompt,/敏感词/)
const outroInput=JSON.parse(hostOutroPrompt.split('\n').at(-1))
assert.equal(outroInput.prev.outcome,'skipped')
assert.equal(outroInput.silentStreak,2)
assert(!outroInput.recentChat)
assert.equal(validateHostBridge({speak:true,lines:[{text:'One last dusty favorite to close the night.',zh:'最后一首尘封老歌。',pauseMs:0}]},'en').line,'One last dusty favorite to close the night.')
assert.throws(()=>validateHostBridge({line:'One last dusty favorite to close the night.'},'en'))
assert.throws(()=>validateHostBridge({speak:true,lines:[{text:'No caption here.',zh:'',pauseMs:0}]},'en'))
assert.deepEqual(validateHostBridge({speak:false,lines:[]},'en'),{speak:false,line:'',zh:'',lines:[]})
assert.throws(()=>validateHostBridge({speak:false,lines:[]},'en',false))
const multiBridge=validateHostBridge({speak:true,lines:[
 {text:"Fair enough, not the mood for that last one.",zh:'行吧，刚才那首不对胃口。',pauseMs:350},
 {text:"Let's shake it off with something sharper.",zh:'换首利落点的。',pauseMs:500}
]},'en')
assert.equal(multiBridge.speak,true)
assert.equal(multiBridge.lines.length,2)
assert.equal(multiBridge.lines[1].pauseMs,0)
assert.throws(()=>validateHostBridge({speak:true,lines:[{text:'含中文的英文串场',zh:'中文',pauseMs:0}]},'en'))
console.log('PASS v1.9.13+3.9.0 AI host lead/bridge prompts, live signals, silence, multi-line and validation')

// v1.9.14 AI Show Director (mode: 'show') prompt & validation tests
const showPrompt=buildHostPrompt({
 mode:'show',side:'first',lang:'zh',hour:22,targetCount:4,station:'暮湾电台',scene:'雨天',weather:'雨天',weekday:'星期一',timeText:'晚上10点15分',
 strategy:'深夜陪伴 · 目标 80% 熟悉 / 20% 新发现',
 candidates:[
  {title:'Yesterday',artist:'The Beatles',year:1965,tags:['欧美','舒缓'],familiarity:'熟悉',verifiedStory:'梦里听到的旋律。',secretUid:'999'},
  {title:'稻香',artist:'周杰伦',year:2008,tags:['华语','流行'],familiarity:'熟悉',dustyFavorite:true},
  {title:'晴天',artist:'周杰伦',year:2003,tags:['华语','流行'],familiarity:'听过'},
  {title:'新发现曲',artist:'独立乐队',year:2024,tags:['独立音乐'],familiarity:'新发现',isDiscovery:true}
 ],
 playlist:['绝不外发歌单']
})
assert.match(showPrompt,/不预写后续串场/)
assert.match(showPrompt,/Yesterday/)
assert.doesNotMatch(showPrompt,/绝不外发歌单|999/)
const validShow=validateHostShow({
 showTitle:'雨夜旧唱片',episodeId:'story_night',
 items:[
  {i:0,reason:'经典开场',speak:true,lines:[{text:'晚上好，Raven。',pauseMs:350},{text:'暮湾还在下雨。',pauseMs:999},{text:'保罗在梦里听见了它。',pauseMs:0}]},
  {i:2,reason:'静静承接',speak:false,lines:[]},
  {i:1,reason:'童年回忆转折',speak:false,lines:[]},
  {i:3,reason:'轻巧收尾',speak:false,lines:[]}
 ]
},4,'zh','first')
assert.equal(validShow.showTitle,'雨夜旧唱片')
assert.equal(validShow.items[0].lines[1].pauseMs,750)
assert.equal(validShow.items[0].lines[2].pauseMs,0)
assert.equal(validShow.items[1].speak,false)
assert.deepEqual(validShow.items[2],{i:1,reason:'童年回忆转折',speak:false,lines:[]})
assert.throws(()=>validateHostShow({showTitle:'bad',episodeId:'regular',items:[
 {i:0,reason:'r',speak:true,lines:[{text:'晚上好。',pauseMs:0},{text:'听歌吧。',pauseMs:0}]},
 {i:1,reason:'r',speak:true,lines:[{text:'中段不该有串场。',pauseMs:0}]}
]},4,'zh','first'))
assert.throws(()=>validateHostShow({showTitle:'bad',episodeId:'regular',items:[
 {i:0,reason:'r',speak:true,lines:[{text:'晚上好。',pauseMs:0},{text:'听歌吧。',pauseMs:0}]},
 {i:1,reason:'r',speak:false,lines:[{text:'非首曲不应带台词。',pauseMs:0}]}
]},4,'zh','first'))
// Next-side allows 2-line lightweight opener
const nextSideShow=validateHostShow({
 showTitle:'B 面慢摇',episodeId:'late_night',
 items:[
  {i:1,reason:'翻面开场',speak:true,lines:[{text:'这一面听完了，我们翻到 B 面。',pauseMs:350},{text:'换一把吉他继续。',pauseMs:0}]},
  {i:0,reason:'收尾',speak:false,lines:[]}
 ]
},4,'zh','next')
assert.equal(nextSideShow.items[0].lines.length,2)
const enShowWithZh=validateHostShow({
 showTitle:'Side B, Out of Town',episodeId:'regular',
 items:[
  {i:0,reason:'英文开场',speak:true,lines:[{text:'Side B comes with a flight manual.',zh:'B 面自带一份飞行指南。',pauseMs:300},{text:'Ready for takeoff?',zh:'准备好起飞了吗？',pauseMs:0}]},
  {i:1,reason:'留白',speak:false,lines:[]}
 ]
},4,'en','next')
assert.equal(enShowWithZh.items[0].lines[0].zh,'B 面自带一份飞行指南。')
assert.throws(()=>validateHostShow({showTitle:'bad',episodeId:'regular',items:[{i:0,reason:'r',speak:true,lines:[{text:'只有一句首轮不够',pauseMs:0}]},{i:1,reason:'r',speak:false,lines:[]}]},4,'zh','first'))
console.log('PASS v1.9.14 AI Show Director prompt, multi-sentence mid/outro, B-side validation and privacy allowlist')

const publicSong={title:'稻香',artist:'周杰伦',year:2008,album:'魔杰座'}
const radioInput=JSON.parse(buildChatPrompt({...dialogue,djMode:true,nowPlaying:{...publicSong,id:999,cookie:'private',tags:['爵士'],dustyDays:27}}).split('\n').at(-1))
assert.deepEqual(radioInput.nowPlaying,publicSong)
assert.equal(radioInput.djMode,true)
const sceneTest=['咖啡','私人留言','阅读','工作']
assert.deepEqual(validateChat({reply:'嗯',plan:[],action:'none',scenes:sceneTest},0).scenes,['咖啡','阅读'])
for(const mode of ['bridge','show']){
 const prompt=buildHostPrompt({mode,side:'next',track:publicSong,candidates:[publicSong,{}],scenes:sceneTest,history:dialogue.history})
 assert.doesNotMatch(prompt,/私人留言|挑些配乐/)
 assert.deepEqual(JSON.parse(prompt.split('\n').at(-1)).scenes,['咖啡','阅读'])
}
console.log('PASS chat playback metadata and ephemeral DJ scene allowlists')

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
assert.equal(dual.plan[0].sayZh,'接下来。')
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

const {expandShow}=await import('./dj.mjs')
const five={candidates:[0,1,2,3,4],targetCount:5}
const openingShow={showTitle:'松弛夜场',order:[2,1,0,4,3],opening:[{text:'先别急着切歌。',pauseMs:350},{text:'这首前奏挺舒服。',pauseMs:0}]}
const expandedOpening=validateHostShow(expandShow(openingShow,five),5)
assert.deepEqual(expandedOpening.items.map(x=>x.speak),[true,false,false,false,false])
assert.deepEqual(expandedOpening.items.map(x=>x.lines.length),[2,0,0,0,0])
assert.throws(()=>expandShow({showTitle:'松弛夜场',order:[2,1,0,4,3],segments:[['一','二','三']]},five))
assert.throws(()=>expandShow({...openingShow,opening:[]},five))
assert.throws(()=>expandShow({...openingShow,order:[0,1]},five))
assert.throws(()=>validateHostShow(expandShow({...openingShow,order:[0,1,2,3,3]},five),5))
console.log('PASS compact show validation, opening-only show and incomplete segment rejection')

const longSpeech='A'.repeat(260)
assert.equal(validateChat({reply:'你好',spoken:longSpeech,plan:[]},0).spoken,longSpeech)
assert.throws(()=>validateChat({reply:'你好',spoken:longSpeech+'x',plan:[]},0))
await okVoice.renderVoiceWithMeta({voice:'qwen:grain',rate:190,line:longSpeech})
assert.equal(lastQwen.line,longSpeech)
assert.equal(validateHostBridge({speak:true,lines:[{text:longSpeech,zh:'完整',pauseMs:0}]},'en').lines[0].text,longSpeech)
assert.throws(()=>validateHostBridge({speak:true,lines:[{text:'A'.repeat(261),zh:'不能截半句',pauseMs:0}]},'en'))
const credits=buildHostPrompt({mode:'bridge',lang:'zh',hour:12,track:{composer:'作曲甲',lyricist:'作词乙',arranger:'编曲丙',tags:[]},scenes:['阅读']})
assert.match(credits,/作曲甲/);assert.match(credits,/作词乙/);assert.match(credits,/编曲丙/)
assert.match(credits,/不编造具体访谈或八卦/)
console.log('PASS paired speech bounds, public credits and story grounding')

const {chatDecision}=await import('./dj.mjs')
for(const [q,action,kind] of [
 ['今天真的好累','none','shortTerm'],['今天真的好累，放点舒服的','show','shortTerm'],
 ['最近感觉自己什么都做不好','none'],['这首歌让我想起了大学','none'],
 ['算了，不聊了','none'],['以后晚上别给我放这么吵的','none','contextual'],
 ['今天不想听摇滚','none','shortTerm']
]){
 assert(!plainConversation(q))
 const data={...dialogue,q,djMode:true}
 assert(buildChatPrompt(data).includes('收住时不追问'))
 const result=chatDecision(data,{reply:'好',action,plan:[{i:0,reason:'舒缓',say:''}],
 memoryUpdates:kind?[{kind:kind==='shortTerm'?'longTerm':kind,polarity:'dislike',text:'降低强度'}]:[]})
 assert.equal(result.action,action)
 assert.equal(result.plan.length,action==='show'?1:0)
 assert.equal(result.memoryUpdates?.[0]?.kind,kind)
}
console.log('PASS intent routing contracts and temporary preference guard')

assert.equal(validateChat({reply:'好'.repeat(100),plan:[]},0).reply.length,100)
assert.throws(()=>validateChat({reply:'好'.repeat(101),plan:[]},0))
for(const lang of ['zh','en'])for(const small of [true,false]){
 const prompt=buildChatPrompt({...dialogue,lang},small)
 assert(prompt.includes('不重复邀请')&&prompt.includes('不必反问')&&prompt.includes('只聊天不提音乐'))
}
console.log('PASS shared chat style, no repeated invitation, 100-character reply')

const badGuess={reply:'好。',action:'show',plan:[],topic:'不聊了',memoryUpdates:[{kind:'longTerm',text:'讨厌聊天',polarity:'dislike'}]}
const stop=chatDecision({...dialogue,q:'算了，不聊了'},badGuess)
assert(!stop.topic&&!stop.memoryUpdates&&stop.action==='none')
assert(!chatDecision({...dialogue,useMemory:false},badGuess).memoryUpdates)
console.log('PASS closing and memory-off responses discard inferred preferences')

const sample41={web:true,track:{title:'奇妙能力歌',artist:'陈粒'},listener:{name:'PRIVATE'},prev:{title:'PRIVATE',artist:'PRIVATE'},recentLines:['PRIVATE']}
assert.match(publicBridge(sample41),/奇妙能力歌/)
assert.doesNotMatch(publicBridge(sample41),/PRIVATE/)
assert(!publicBridge({...sample41,listener:{moment:'PRIVATE'}}))
assert(!publicBridge({...sample41,offline:true}))
const draft41=expandShow({order:[0,1],opening:[{text:'晚上好。'},{text:'今天来听陈粒。'}]},{candidates:[{},{}]})
assert.deepEqual(draft41.items.map(x=>x.speak),[true,false])
console.log('PASS 4.1 opening only and public search isolation')

// 4.1.3: buildChatPrompt includes listenerScenes whitelist in both branches
for(const small of [true,false]){
 const prompt=buildChatPrompt({...dialogue,lang:'zh'},small)
 assert.match(prompt,/咖啡、阅读、寒冷、下雨/,'scenes whitelist missing in '+(small?'small':'normal')+' chat prompt')
}
console.log('PASS 4.1.3 chat prompt includes listenerScenes whitelist in both branches')

// 4.1.3: bridgePrompt guidance varies by allowSilence reason
const outroGuide=buildHostPrompt({mode:'bridge',lang:'zh',hour:22,position:'outro',allowSilence:false,silentStreak:0,track:{title:'歌',artist:'歌手',tags:[]}})
assert.match(outroGuide,/这是本期最后一首歌/,'outro guidance missing when allowSilence:false and position:outro')
assert.doesNotMatch(outroGuide,/听众选择了每首都聊/,'outro should not use default every-track guidance')
const streakGuide=buildHostPrompt({mode:'bridge',lang:'zh',hour:22,position:'mid',allowSilence:false,silentStreak:3,track:{title:'歌',artist:'歌手',tags:[]}})
assert.match(streakGuide,/已经安静放了几首歌/,'silentStreak guidance missing when allowSilence:false and silentStreak>=2')
const everyGuide=buildHostPrompt({mode:'bridge',lang:'zh',hour:22,position:'mid',allowSilence:false,silentStreak:0,track:{title:'歌',artist:'歌手',tags:[]}})
assert.match(everyGuide,/听众选择了每首都聊/,'every-track guidance missing when allowSilence:false and no streak/outro')
const freeGuide=buildHostPrompt({mode:'bridge',lang:'zh',hour:22,position:'mid',allowSilence:true,silentStreak:0,track:{title:'歌',artist:'歌手',tags:[]}})
assert.match(freeGuide,/确实没什么想说/,'free-silence guidance missing when allowSilence:true')
assert.match(freeGuide,/1～2 句/,'free-silence should guide 1-2 lines')
console.log('PASS 4.1.3 bridgePrompt guidance by allowSilence reason (outro / streak / every / free)')

// 4.1.3: publicBridge passes position so the search path gets outro guidance too
const publicOutro=publicBridge({...sample41,position:'outro',allowSilence:false})
assert.match(publicOutro,/这是本期最后一首歌/,'publicBridge should pass outro position to bridgePrompt')
assert.doesNotMatch(publicOutro,/PRIVATE/,'publicBridge outro still isolates listener data')
console.log('PASS 4.1.3 publicBridge passes position and isolates listener data')

const eventPrompt=buildHostPrompt({mode:'bridge',lang:'zh',hour:16,position:'mid',allowSilence:true,silentStreak:0,prev:{title:'山海',artist:'草东没有派对',outcome:'skipped',tags:[]},lastChat:'今天写稿卡壳了',track:{title:'追光者',artist:'岑宁儿',tags:[]}})
assert.match(eventPrompt,/刚发生的事：.*《山海》切掉了.*今天写稿卡壳了.*你（Kuro）排给他的《追光者》/)
const autoOpenPrompt=buildHostPrompt({mode:'lead',lang:'zh',hour:16,track:{title:'我不能随便喜欢你',artist:'DSPS',tags:[]}})
assert.match(autoOpenPrompt,/第一首歌是你（Kuro）挑给他的/)
console.log('PASS event-driven bridge trigger line and opening picker attribution')
