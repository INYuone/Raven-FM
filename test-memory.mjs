import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,statSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createMemoryStore,BEHAVIOR_WEIGHTS} from './memory.mjs'

const dir=mkdtempSync(join(tmpdir(),'raven-memory-'))
const file=join(dir,'memory.json')
try{
 const now=Date.UTC(2026,11,13,22,0,0)
 const store=createMemoryStore(file)
 const path41=join(dir,'41.json'),m41=createMemoryStore(path41),past=Date.now()-200*86400000
 m41.recordBehavior({type:'fav',key:'n:123',playId:'test41'},past)
 m41.changeTopic({text:'毕业那年一起听的歌',keep:true},past)
 m41.changeTopic({text:'临时事情'},past)
 const reboot=createMemoryStore(path41)
 assert.deepEqual(reboot.get().topics.map(t=>t.text),['毕业那年一起听的歌'])
 assert.equal(reboot.get().moments[0].key,'n:123')
 reboot.setAccount('second')
 assert.equal(reboot.get().moments.length,0)
 assert.equal(reboot.get().topics.length,0)
 reboot.setAccount('default')
 assert(reboot.changeTopic({forget:'毕业'}))
 reboot.recordBehavior({type:'unfav',key:'n:123',playId:'test42'})
 assert.equal(reboot.get().moments.length,0)
 console.log('PASS 4.1 durable memories, account switching and removal')

 const file2=join(dir,'chat.json'),chat=createMemoryStore(file2),at=Date.now()
 for(let i=0;i<10;i++)chat.addDialog('聊'+i,'好'.repeat(250),at)
 chat.addDialog('密码 test','好',at)
 const again=createMemoryStore(file2)
 assert.equal(again.getRecentDialog(at,20).length,16)
 assert.equal(again.getRecentDialog(at,20)[0].text,'聊2')
 assert.equal(again.getRecentDialog(at).at(-1).text.length,200)
 assert(!again.get(at).recentDialog)
 again.setAccount('second',at)
 assert.deepEqual(again.getRecentDialog(at),[])
 again.setAccount('default',at)
 assert.equal(again.getRecentDialog(at).length,8)
 assert.deepEqual(again.getRecentDialog(at+48*3600000),[])
 chat.clearDialog()
 assert.deepEqual(createMemoryStore(file2).getRecentDialog(),[])
 console.log('PASS bounded private dialogue, restart, expiry, isolation and deletion')
 // Verify exact behavior weight table
 assert.equal(BEHAVIOR_WEIGHTS.fav,5)
 assert.equal(BEHAVIOR_WEIGHTS.repeat,4)
 assert.equal(BEHAVIOR_WEIGHTS.request,3)
 assert.equal(BEHAVIOR_WEIGHTS.full,2)
 assert.equal(BEHAVIOR_WEIGHTS.half,1)
 assert.equal(BEHAVIOR_WEIGHTS.skip,-2)
 assert.equal(BEHAVIOR_WEIGHTS.dislike,-5)

 // Add long-term, contextual, and short-term preferences
 const p1=store.addPreference({kind:'longTerm',polarity:'like',text:'喜欢有点慵懒的爵士',tags:['爵士','舒缓','非法标签'],source:'chat'},now)
 assert.equal(p1.kind,'longTerm')
 assert.deepEqual(p1.tags,['爵士','舒缓'])
 const p2=store.addPreference({kind:'longTerm',polarity:'dislike',text:'不太喜欢摇滚',tags:['摇滚'],source:'manual'},now)
 const pCtx=store.addPreference({kind:'contextual',polarity:'dislike',context:'工作',text:'工作时尽量不要放有人声的歌',tags:['人声','专注'],source:'chat'},now)
 assert.equal(pCtx.kind,'contextual')
 assert.equal(pCtx.context,'工作')
 const p3=store.addPreference({kind:'shortTerm',polarity:'mood',text:'今晚有点累想听安静的',tags:['舒缓'],source:'chat',ttlHours:12},now)
 assert(p3.expiresAt===now+12*3600000)

 // Dedup same text updates instead of duplicating
 const p1Dup=store.addPreference({kind:'longTerm',polarity:'like',text:'喜欢有点慵懒的爵士',tags:['钢琴']},now+1000)
 assert.equal(p1Dup.id,p1.id)
 assert(p1Dup.tags.includes('钢琴'))

 // File permissions 0o600
 assert.equal(statSync(file).mode&0o777,0o600)

 // Behavior weights + single-play dedup (half -> full upgrades +1 -> +2 total, not +3)
 const rHalf=store.recordBehavior({type:'half',key:'n:1001',playId:'p1',slot:3,scene:'夜晚',channel:1,tags:['爵士','舒缓']},now)
 assert.equal(rHalf.recorded,true)
 assert.equal(rHalf.delta,1)
 assert.equal(rHalf.trackScore,1)
 const rHalfDup=store.recordBehavior({type:'half',key:'n:1001',playId:'p1',slot:3,scene:'夜晚',channel:1,tags:['爵士']},now+5000)
 assert.equal(rHalfDup.recorded,false)
 const rFull=store.recordBehavior({type:'full',key:'n:1001',playId:'p1',slot:3,scene:'夜晚',channel:1,tags:['爵士','舒缓']},now+30000)
 assert.equal(rFull.recorded,true)
 assert.equal(rFull.delta,1) // Net upgrade from +1 to +2
 assert.equal(rFull.trackScore,2)
 const rFullDup=store.recordBehavior({type:'full',key:'n:1001',playId:'p1',slot:3,scene:'夜晚',channel:1,tags:['爵士']},now+31000)
 assert.equal(rFullDup.recorded,false)

 // Repeat (+4), fav (+5), request (+3), dislike (-5)
 const rRep=store.recordBehavior({type:'repeat',key:'n:1001',playId:'p2',slot:3,scene:'夜晚',channel:1,tags:['爵士']},now+60000)
 assert.equal(rRep.trackScore,6)
 const rFav=store.recordBehavior({type:'fav',key:'n:1001',playId:'p2',slot:3,scene:'夜晚',channel:1,tags:['爵士']},now+61000)
 assert.equal(rFav.trackScore,11)
 const rFavDup=store.recordBehavior({type:'fav',key:'n:1001',playId:'p2',slot:3,scene:'夜晚',channel:1,tags:['爵士']},now+62000)
 assert.equal(rFavDup.recorded,false)
 const rReq=store.recordBehavior({type:'request',key:'n:1003',playId:'p3',slot:1,scene:'白天',channel:0,tags:['流行']},now+63000)
 assert.equal(rReq.trackScore,3)
 const rDislike=store.recordBehavior({type:'dislike',key:'n:1004',playId:'p4',slot:1,scene:'白天',channel:0,tags:['摇滚']},now+64000)
 assert.equal(rDislike.trackScore,-5)

 // Non-manual / failed / auto skips MUST NOT count as dislike
 assert.equal(store.recordBehavior({type:'skip',key:'n:1002',playId:'p5',failed:true},now+100000).recorded,false)
 assert.equal(store.recordBehavior({type:'skip',key:'n:1002',playId:'p6',auto:true},now+101000).recorded,false)
 assert.equal(store.recordBehavior({type:'skip',key:'n:1002',playId:'p7',manual:false},now+102000).recorded,false)
 const rSkip=store.recordBehavior({type:'skip',key:'n:1002',playId:'p8',manual:true,slot:3,scene:'夜晚',channel:1,tags:['轻快']},now+120000)
 assert.equal(rSkip.recorded,true)
 assert.equal(rSkip.delta,-2)
 assert.equal(rSkip.trackScore,-2)

 store.recordRecommendations(['n:1001','n:1003'],'kuro',now+130000)

 // Summary for GPT is sanitized (no raw keys) and includes contextualHabits
 const summary=store.summaryForGpt(now+140000,{slot:3,scene:'夜晚',consecutiveSkips:3})
 assert.deepEqual(summary.longTermLikes,['喜欢有点慵懒的爵士'])
 assert.deepEqual(summary.longTermDislikes,['不太喜欢摇滚'])
 assert.deepEqual(summary.contextualHabits,['[工作] 工作时尽量不要放有人声的歌'])
 assert.deepEqual(summary.shortTermMoods,['今晚有点累想听安静的'])
 assert(summary.slotHabits.includes('爵士'))
 assert.equal(summary.recentBehavior.recentFullCount,1)
 assert.equal(summary.recentBehavior.recentRepeatCount,1)
 assert.equal(summary.recentBehavior.consecutiveSkips,3)
 assert(!JSON.stringify(summary).includes('n:1001'))

 // Conflict resolution: "现在又开始喜欢摇滚了" replaces old "不太喜欢摇滚"
 const conflictRes=store.applyMemoryUpdates([{action:'add',kind:'longTerm',polarity:'like',text:'现在又开始喜欢摇滚了',tags:['摇滚']}],now+145000)
 assert.equal(conflictRes.applied.length,1)
 assert.equal(conflictRes.replaced.length,1)
 assert.equal(conflictRes.replaced[0].id,p2.id)
 assert(!store.get(now+146000).preferences.some(p=>p.id===p2.id))
 assert(store.get(now+146000).preferences.some(p=>p.text==='现在又开始喜欢摇滚了'))

 // Natural deletion: "忘掉之前说的那个偏好" removes latest updated preference
 const delRes=store.applyMemoryUpdates([{action:'delete',target:'之前说的那个偏好'}],now+147000)
 assert.equal(delRes.deleted.length,1)
 assert.equal(delRes.deleted[0].text,'现在又开始喜欢摇滚了')

 // Targeted deletion by keyword
 const delCtx=store.applyMemoryUpdates([{action:'delete',kind:'contextual',target:'工作'}],now+148000)
 assert.equal(delCtx.deleted.length,1)
 assert.equal(delCtx.deleted[0].id,pCtx.id)

 // Short-term TTL expiry after 13 hours; long-term persists
 const later=now+13*3600000
 const afterExpiry=store.summaryForGpt(later,{slot:3,scene:'夜晚'})
 assert.deepEqual(afterExpiry.shortTermMoods,[])
 assert.deepEqual(afterExpiry.longTermLikes,['喜欢有点慵懒的爵士'])

 // Account isolation
 store.setAccount('acct_second',now+150000)
 assert.equal(store.get(now+150000).preferences.length,0)
 store.addPreference({kind:'longTerm',polarity:'like',text:'第二账号偏好电子音乐'},now+151000)
 assert.equal(store.get(now+151000).preferences.length,1)
 store.setAccount('default',now+152000)
 assert(store.get(now+152000).preferences.some(p=>p.text==='喜欢有点慵懒的爵士'))
 assert(!store.get(now+152000).preferences.some(p=>p.text.includes('第二账号')))

 // Restart persistence (p3 expired at later, p1 persists)
 const reloaded=createMemoryStore(file,'default')
 const loadedState=reloaded.get(now+153000)
 assert.equal(loadedState.preferences.length,1)
 assert.equal(loadedState.preferences[0].id,p1.id)
 assert.equal(loadedState.behaviors.repeats[0].count,1)
 assert.equal(loadedState.behaviors.trackScores['n:1001'].score,11)
 assert.equal(loadedState.recentRecommended.length,2)
 reloaded.setAccount('acct_second',now+153000)
 assert.equal(reloaded.get(now+153000).preferences[0].text,'第二账号偏好电子音乐')
 reloaded.setAccount('default',now+153000)

 // Update & delete & clear
 reloaded.addPreference({kind:'shortTerm',polarity:'mood',text:'临时测试情绪'},now+153500)
 assert.equal(reloaded.get(now+153600).preferences.length,2)
 const updated=reloaded.updatePreference(p1.id,{text:'喜欢舒缓爵士与钢琴',polarity:'like'},now+154000)
 assert.equal(updated.text,'喜欢舒缓爵士与钢琴')
 reloaded.clear('shortTerm',now+170000)
 assert.equal(reloaded.get(now+170000).preferences.length,1)
 reloaded.clear('all',now+180000)
 assert.equal(reloaded.get(now+180000).preferences.length,0)
 assert.equal(reloaded.get(now+180000).recentRecommended.length,0)

 console.log('PASS persistent memory store, 7 weights, playId dedup, 3-tier memory, conflict/delete, isolation, restart')
}finally{
 rmSync(dir,{recursive:true,force:true})
}
const failing=createMemoryStore(join(dir,'missing','store.json'))
assert.throws(()=>failing.applyMemoryUpdates([{action:'add',kind:'longTerm',text:'喜欢爵士乐'}]),/Memory write failed/)
assert.equal(failing.get().preferences.length,0)
console.log('PASS failed memory write rollback')
const sandbox=mkdtempSync(join(tmpdir(),'fm-topic-'))
try{
 const path=join(sandbox,'test.json'),store=createMemoryStore(path),start=Date.now()
 store.changeTopic({text:'这周在赶项目'},start)
 store.changeTopic({text:'项目还没结束',previous:'这周在赶项目'},start+100)
 assert.equal(store.get().topics.length,1)
 assert.equal(createMemoryStore(path).get(start+15*86400000).topics.length,0)
 assert(store.changeTopic({forget:'项目'}))
 assert.deepEqual(createMemoryStore(path).get().topics,[])
 for(let i=0;i<22;i++)store.changeTopic({text:'事件'+i})
 assert.equal(store.get().topics.length,20)
}finally{rmSync(sandbox,{recursive:true})}
const questionDir=mkdtempSync(join(tmpdir(),'fm-inquiry-'))
try{
 const path=join(questionDir,'test.json'),s=createMemoryStore(path),now=Date.now()
 const q=s.askStyle(['爵士'],now)
 assert(q.id)
 assert(!s.askStyle(['钢琴'],now+1))
 assert.equal(s.get().preferences.length,0)
 assert(!s.answerStyle('invalid','like',now))
 assert(s.answerStyle(q.id,'like',now))
 assert(!s.answerStyle(q.id,'like',now))
 const reopened=createMemoryStore(path)
 assert.equal(reopened.get().preferences[0].polarity,'like')
 const later=now+4*86400000
 assert(!reopened.askStyle(['爵士'],later))
 const next=reopened.askStyle(['钢琴'],later)
 assert(reopened.answerStyle(next.id,'pass',later))
 assert.equal(reopened.get(later).preferences.length,1)
 assert(!reopened.askStyle(['钢琴'],later+4*86400000))
 const rare=reopened.askStyle(['民谣'],later+4*86400000)
 assert(reopened.answerStyle(rare.id,'sometimes',later+4*86400000+3600000))
 assert.equal(createMemoryStore(path).get().preferences.find(p=>p.kind==='contextual').context,'偶尔听')
 console.log('PASS confirmed style only, cooldown, restart and no repeat')
}finally{rmSync(questionDir,{recursive:true})}
