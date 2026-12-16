import assert from 'node:assert/strict'
import {publicBridge,validate,context,buildPrompt,buildChatPrompt,validateChat,buildOpeningPrompt,validateOpening,buildHostPrompt,validateHostLead,validateHostBridge,validateHostShow} from './dj.mjs'
const requestData={q:'放松',scene:'雨天',hour:19,songs:[['舒缓','敏感曲名']],likes:['不发送'],recent:['不发送']}
const input=context(requestData)
assert.deepEqual(input,{lang:'zh',q:'放松',scene:'雨天',hour:19,songs:[{i:0,tags:['舒缓']}]})
assert.throws(()=>context({...input,songs:[]}))
assert.throws(()=>context({...requestData,lang:'en plus text'}))
assert.throws(()=>context({...requestData,songs:['舒缓']}))
const zh=buildPrompt(requestData)
const en=buildPrompt({...requestData,lang:'en'})
assert.match(zh,/say 只用自然口语中文/)
assert.match(en,/say 只用英语/)
for(const prompt of [zh,en]){
 assert.match(prompt,/一个人的电台/)
 assert.doesNotMatch(prompt,/敏感曲名|不发送/)
 assert.deepEqual(JSON.parse(prompt.split('\n').at(-1)),{...input,lang:prompt===zh?'zh':'en'})
}
assert.match(buildPrompt({...requestData,songs:Array(8).fill([])}),/恰好选 5 个/)
const english="Let's slow down a little. Just a little."
assert.equal(validate({plan:[{i:0,say:english,reason:'放慢节奏'}]},1)[0].say,english)
console.log('PASS persona, English and Chinese prompts, metadata filtering')
const row={i:0,say:'开场',reason:'放松'}
for(const plan of [[],[row,row],[row,{...row,i:2}],[row,{...row,i:1,say:''}]]){
 assert.throws(()=>validate({plan},2))
}
assert.equal(validate({plan:[row,{...row,i:1}]},2).length,2)
console.log('PASS GPT context allowlist, length, duplicate, index, text')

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
const enrichedReq={
 q:'来点舒服的',hour:22,scene:'夜晚',strategy:'深夜陪伴 · 目标 80% 熟悉 / 20% 新发现',
 songs:[{tags:['爵士','舒缓','私密歌名'],familiarity:'熟悉',source:'喜欢',title:'夜曲',artist:'周杰伦',year:2005,relation:'尘封宝藏'},{tags:['轻音乐'],familiarity:'新发现',source:'歌单'}],
 profile:{styles:['爵士','轻音乐'],languages:['华语(60%)'],eras:['10年代(50%)'],topArtists:['周杰伦','五月天','陈奕迅'],recentArtists:['Laufey'],tasteSummary:'长期偏爱爵士与轻音乐。',stableTendency:'偏爱爵士',gaps:['年代分布'],secretUid:'99999'},
 memory:{longTermLikes:['喜欢有点慵懒的爵士'],longTermDislikes:['不喜欢重金属'],contextualHabits:['[工作] 工作时不听人声'],shortTermMoods:['今晚想安静'],slotHabits:['爵士'],recentBehavior:{consecutiveSkips:3},rawKey:'n:12345'}
}
const enrichedPrompt=buildPrompt(enrichedReq)
const enrichedJson=JSON.parse(enrichedPrompt.split('\n').at(-1))
assert.equal(enrichedJson.strategy,'深夜陪伴 · 目标 80% 熟悉 / 20% 新发现')
assert.equal(enrichedJson.songs[0].familiarity,'熟悉')
assert.equal(enrichedJson.songs[0].title,'夜曲')
assert.equal(enrichedJson.songs[0].artist,'周杰伦')
assert.equal(enrichedJson.songs[0].relation,'尘封宝藏')
assert.equal(enrichedJson.songs[1].familiarity,'新发现')
assert.deepEqual(enrichedJson.profile.styles,['爵士','轻音乐'])
assert.deepEqual(enrichedJson.profile.topArtists,['周杰伦','五月天','陈奕迅'])
assert.deepEqual(enrichedJson.profile.recentArtists,['Laufey'])
assert.equal(enrichedJson.profile.tasteSummary,'长期偏爱爵士与轻音乐。')
assert.deepEqual(enrichedJson.memory.longTermLikes,['喜欢有点慵懒的爵士'])
assert.deepEqual(enrichedJson.memory.contextualHabits,['[工作] 工作时不听人声'])
assert.equal(enrichedJson.memory.recentBehavior.consecutiveSkips,3)
assert(!/私密歌名|99999|n:12345/.test(enrichedPrompt))
for(const bad of [null,{reply:' ' ,plan:[]},{reply:'你好'}, {...response,plan:[row,row]}, {...response,plan:[{...row,i:6}]},
 {...response,plan:Array.from({length:6},(_,i)=>({...row,i}))}])assert.throws(()=>validateChat(bad,6))
assert.throws(()=>validateChat(response,0))
const quietRow={...row,say:' '}
assert.equal(validateChat({reply:'安静听一会儿。',plan:[quietRow]},1).plan[0].say,'')
assert.throws(()=>validate({plan:[quietRow]},1))
console.log('PASS quiet chat recommendation without spoken intro, strict program validation')
const openPrompt=buildOpeningPrompt({lang:'zh',visitKind:'first',hour:21,dateText:'12月13日',weekday:'星期日',timeText:'晚上9点半',weather:'雨天',weatherLine:'暮湾这边正下着小雨',trackCount:6,newCount:2,recentOpenings:['旧开场']})
assert.match(openPrompt,/暮湾这边正下着小雨/)
assert.deepEqual(validateOpening({greeting:'晚上好，暮湾这边正下着小雨。要现在听吗？',confirmLine:'好，放给你听。'}),{greeting:'晚上好，暮湾这边正下着小雨。要现在听吗？',confirmLine:'好，放给你听。'})
assert.throws(()=>validateOpening({greeting:'',confirmLine:'ok'}))
console.log('PASS Kuro chat, bounded history, anonymous reference, optional recommendations, profile/memory context, opening prompt')

import {renderVoice,createVoiceRenderer} from './voice.mjs'
const request={voice:'qwen:kuro',rate:190,line:'测试'}
for(const change of [{voice:'other'},{voice:'qwen:unknown'},{voice:'qwen:uncle_fu'},{voice:'qwen:dylan'},{voice:'qwen:eric'},{voice:'qwen:ryan'},{voice:'ting'},{voice:'qwen:serena'},{scene:'台风'},{scene:''},{line:' '},{line:'\n\t'},{line:'长'.repeat(261)}]){
 await assert.rejects(renderVoice({...request,...change}),{status:400})
}
const fakeWav=Buffer.concat([Buffer.from('RIFF'),Buffer.alloc(160,1)])
const KURO_STYLE='23岁左右的女生，标准普通话，中高音清亮干净，声线通透，实声为主。像一位松弛的年轻电台主播，语速中等，吐字利落，带着若有若无的笑意。尾音偶尔轻轻上挑，流露出一点小得意和俏皮的劲儿，聪明、不端着，也绝不甜腻。'
const ENGLISH_STYLE='Male, 23, standard American English. A young adult with a clear light-medium tenor that sits lower and deeper in the chest; full, warm, rounded low-mid resonance, smooth velvety weight, yet still neat and articulate, never muddy and never sluggish. Confident, proud and a little spoiled, a young prince with a playful teasing streak; crisp consonants and a smug little lilt on stressed words, and a low flustered huff when caught caring. Lower speaking pitch, never shrill, never nasal, never squeaky. Moderate, alert pace, relaxed but lively, never sleepy.'

// 1. Qwen success + dialect & instruct mapping
let lastQwen=null,sayCalls=0
const okVoice=createVoiceRenderer({
 qwenAvailable:()=>true,
 runQwen:async req=>{lastQwen=req;return fakeWav},
 runSay:async()=>{sayCalls++;return fakeWav}
})
const q1=await okVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:165,scene:'雨天',line:'夜深了，[停顿]听首歌。'})
assert.equal(q1.engine,'qwen')
assert.equal(lastQwen.speaker,'design')
assert.equal(lastQwen.language,'chinese')
assert.equal(lastQwen.line,'夜深了， 听首歌。')
assert.equal(lastQwen.instruct,KURO_STYLE)
assert.equal(lastQwen.seed,42)
assert.equal(sayCalls,0)
// Cache hit on identical line/voice/rate/scene does not re-run Qwen
lastQwen=null
const q1Cached=await okVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:165,scene:'雨天',line:'夜深了，[停顿]听首歌。'})
assert.equal(q1Cached.engine,'qwen')
assert.equal(lastQwen,null)

const q2=await okVoice.renderVoiceWithMeta({voice:'qwen:aiden',rate:215,scene:'夜晚',line:'Next up, a bright late-night track.'})
assert.equal(q2.engine,'qwen')
assert.equal(lastQwen.speaker,'design')
assert.equal(lastQwen.language,'english')
assert.equal(lastQwen.instruct,ENGLISH_STYLE)
assert.equal(lastQwen.seed,77)

await okVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:190,line:'（轻笑）哈哈，换一首吧。'})
assert.equal(lastQwen.line,'换一首吧。')
for(const scene of ['白天','夜晚','雨天']){
 await okVoice.renderVoiceWithMeta({voice:'qwen:kuro',rate:190,scene,line:'今天接着听吧。'})
 assert.equal(lastQwen.instruct,KURO_STYLE)
 assert.equal(lastQwen.seed,42)
}
console.log('PASS VoiceDesign 42 uses the approved instruction across scenes')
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

const segment=buildOpeningPrompt({segment:true,lang:'en',hour:18,tags:['钢琴','私人歌名'],title:'私人歌名',artist:'私人歌手'})
assert.match(segment,/钢琴/)
assert.doesNotMatch(segment,/私人歌名|私人歌手/)
assert.match(segment,/只用英语/)
console.log('PASS optional program theme uses anonymous music tags')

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
assert.equal(validateHostBridge({line:'One last dusty favorite to close the night.'},'en').line,'One last dusty favorite to close the night.')
assert.deepEqual(validateHostBridge({speak:false,lines:[]},'en'),{speak:false,line:'',zh:'',lines:[]})
assert.throws(()=>validateHostBridge({speak:false,lines:[]},'en',false))
const multiBridge=validateHostBridge({speak:true,lines:[
 {text:"Fair enough, not the mood for that last one.",zh:'行吧，刚才那首不对胃口。',pauseMs:350},
 {text:"Let's shake it off with something sharper.",zh:'换首利落点的。',pauseMs:500}
]},'en')
assert.equal(multiBridge.speak,true)
assert.equal(multiBridge.lines.length,2)
assert.equal(multiBridge.lines[1].pauseMs,0)
assert.throws(()=>validateHostBridge({line:'含中文的英文串场'},'en'))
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
  {i:0,reason:'经典开场',speak:true,lines:[{text:'晚上好，Raven。',pauseMs:350},{text:'暮湾还在下雨。',pauseMs:400},{text:'保罗在梦里听见了它。',pauseMs:999}]},
  {i:2,reason:'静静承接',speak:false,lines:[]},
  {i:1,reason:'童年回忆转折',speak:true,lines:[{text:'刚才那首的余韵还在。',pauseMs:400},{text:'留意一下开头的蟋蟀。',pauseMs:200}]},
  {i:3,reason:'轻巧收尾',speak:true,lines:[{text:'今晚最后一首，留给一点新鲜信号。',pauseMs:0}]}
 ]
},4,'zh','first')
assert.equal(validShow.showTitle,'雨夜旧唱片')
assert.equal(validShow.items[0].lines[2].pauseMs,0)
assert.equal(validShow.items[1].speak,false)
assert.equal(validShow.items[2].lines.length,2)
assert.equal(validShow.items[2].lines[1].pauseMs,0)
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

const {expandShow}=await import('./dj.mjs')
const shortShow={order:[2,1,0,4,3],segments:[['一','二','三'],['观察'],['中段'],['笑话'],['结尾']],topics:['开场','阅读','故事','玩笑','收束']}
const five={candidates:[0,1,2,3,4],targetCount:5}
assert.deepEqual(validateHostShow(expandShow(shortShow,five),5).items.map(x=>x.lines.length),[3,1,1,1,1])
const openingOnlyShow={showTitle:'松弛夜场',order:[2,1,0,4,3],opening:['先别急着切歌。','这首前奏挺舒服。']}
const expandedOpening=validateHostShow(expandShow(openingOnlyShow,five),5)
assert.deepEqual(expandedOpening.items.map(x=>x.speak),[true,false,false,false,false])
assert.throws(()=>expandShow({...shortShow,segments:[]},five))
assert.throws(()=>validateHostShow(expandShow({...shortShow,order:[0,1,2,3,3]},five),5))
console.log('PASS compact show validation, opening-only show and incomplete segment rejection')

const longSpeech='A'.repeat(260)
assert.equal(validateChat({reply:'你好',spoken:longSpeech,plan:[]},0).spoken,longSpeech)
assert.throws(()=>validateChat({reply:'你好',spoken:longSpeech+'x',plan:[]},0))
await okVoice.renderVoiceWithMeta({voice:'qwen:grain',rate:190,line:longSpeech})
assert.equal(lastQwen.line,longSpeech)
assert.equal(validateHostBridge({line:longSpeech,zh:'完整'},'en').lines[0].text,longSpeech)
assert.throws(()=>validateHostBridge({line:'A'.repeat(261),zh:'不能截半句'},'en'))
const credits=buildHostPrompt({mode:'bridge',lang:'zh',hour:12,track:{composer:'作曲甲',lyricist:'作词乙',arranger:'编曲丙',tags:[]},scenes:['阅读']})
assert.match(credits,/作曲甲/);assert.match(credits,/作词乙/);assert.match(credits,/编曲丙/)
assert.match(credits,/不编造具体访谈或八卦/)
console.log('PASS paired speech bounds, public credits and story grounding')

const {readStories,matchStories}=await import('./stories.mjs')
const feed=await readStories('<rss><channel><item><title>Artist - Song</title><description><![CDATA[<p>The artist started out playing piano.</p> <a href="https://songexploder.net/artist">More</a>]]></description></item></channel></rss>')
const sample=[{artist:'Artist',title:'Song'},{artist:'Other',title:'Song'},{artist:'Artist',title:'Song (Live)'},{artist:'Artist',title:'Song',skipStory:true}]
assert.equal(matchStories(sample,feed).length,1)
assert.match(sample[0].verifiedStory,/piano/)
assert(sample.slice(1).every(x=>!x.verifiedStory))
console.log('PASS public interview catalogue, exact song and artist, repeat protection')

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
