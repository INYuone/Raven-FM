import assert from 'node:assert/strict'
import {mkdtempSync,statSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
const root=process.env.RADIO_DATA_DIR=mkdtempSync(join(tmpdir(),'radio-test-'))
const {buildContext}=await import('./context.mjs')
const {createMemoryStore}=await import('./memory.mjs')
const {buildHostPrompt,validateHost}=await import('./dj.mjs')
const d=await import('./diary.mjs'),k=await import('./knows.mjs')
const path=join(root,'.radio-diary.jsonl')
try{
 const song={title:'纸船',artist:'小河'}
 for(const bad of [{type:'half'},{type:'skip',auto:true,manual:true},{type:'skip',failed:true,manual:true},{type:'skip'},{type:'open',useMemory:false},{type:'chat',text:'密码'},{type:'fav',artist:'token'}])assert(!d.append({...song,...bad}))
 const at=Date.now()
 d.save(path,Array.from({length:3002},(_,i)=>JSON.stringify({type:'open',at:i?at:at-31*86400000})).join('\n'))
 assert(!d.recent({limit:4000}).some(r=>r.at<at))
 assert(d.append({...song,type:'skip',manual:true,sec:7}))
 assert.equal(d.load(path).trim().split('\n').length,3000)
 assert.equal(statSync(path).mode&0o777,0o600)
 const text='昨天那首纸船，你又找出来了。'
 d.append({type:'kuro',text})
 d.append({type:'chat',text:'很忙'.repeat(100)})
 assert.equal(d.recent({limit:1})[0].text.length,120)
 assert(k.shouldReflect())
 const manual='# 私人\n## Raven 亲手写的（Kuro 不改）\n  下雨听歌  \n\n'
 d.save(join(root,'kuro-knows.md'),manual)
 const opts={seed:{taste:'民谣'},generate:async prompt=>{
  assert(prompt.includes('民谣'))
  return {auto:'- 12月17日听了《纸船》。'}
 }}
 await Promise.all([k.reflect(null,opts),k.reflect(null,opts)])
 assert.equal(k.read().manual,manual)
 assert.equal(d.load(join(root,'.kuro-knows.prev.md')),manual)
 const before=k.raw()
 for(const generate of [async()=>({auto:'长'.repeat(601)}),async()=>{throw Error()}]){
  await assert.rejects(k.reflect(null,{generate}))
  assert.equal(k.raw(),before)
 }
 const updated=k.read().updatedAt
 assert(!k.shouldReflect(updated+72000001))
 d.save(path,d.load(path)+Array(15).fill(JSON.stringify({type:'open',at:updated+1})).join('\n')+'\n'+JSON.stringify({type:'chat',text:'密码',at:updated+2}))
 assert(!k.shouldReflect(updated+72000000))
 assert(k.shouldReflect(updated+72000001))
 const deps={personal:{音乐品味:'爵士',日常与情境:'夜晚'},memory:createMemoryStore(null),knowledge:{...d,visible:k.visible}}
 const body={track:{...song,tags:[]},hour:12}
 const ctx=buildContext('/host',body,deps)
 assert(ctx.diary.includes('纸船')&&!ctx.diary.includes('密码')&&!ctx.diary.includes(text))
 assert(ctx.knows.includes('下雨听歌')&&ctx.listener.taste&&ctx.listener.routine)
 assert(buildHostPrompt({...ctx,event:'change'}).includes(text))
 assert(!validateHost({speak:true,lines:[{text,pauseMs:0}]},'zh',ctx.kuroSaid).speak)
 const disabled=buildContext('/host',{...body,useMemory:false,diary:'fake'},deps)
 for(const key of ['diary','knows','kuroSaid'])assert(!(key in disabled))
 const chat=buildContext('/chat',{q:'你好'},deps)
 assert(chat.knows&&chat.diary===ctx.diary&&chat.kuroSaid.includes(text))
 // Diary signals for local ranking: fav/full/repeat boost, early-skip penalty, unfav cancel
 assert(d.append({type:'fav',title:'夜曲',artist:'陈粒'}))
 assert(d.append({type:'full',title:'夜曲',artist:'陈粒'}))
 assert(d.append({type:'repeat',title:'夜曲',artist:'陈粒'}))
 assert(d.append({type:'skip',title:'吵歌',artist:'噪音乐队',manual:true,sec:8}))
 assert(d.append({type:'skip',title:'吵歌',artist:'噪音乐队',manual:true,sec:6}))
 const sig=d.signals()
 assert(sig.tracks['夜曲|陈粒'].score>5&&sig.tracks['夜曲|陈粒'].lastAt>0)
 assert(sig.artists['陈粒']>0)
 assert(sig.tracks['吵歌|噪音乐队'].score<=-4&&sig.artists['噪音乐队']<0)
 assert(d.append({type:'unfav',title:'夜曲',artist:'陈粒'}))
 assert(d.signals().tracks['夜曲|陈粒'].score<sig.tracks['夜曲|陈粒'].score)
 // Todo ticket diary integration: normal completion recorded, sensitive/memory-off rejected, shared to chat & host
 assert(!d.append({type:'todo',text:'密码123'}))
 assert(!d.append({type:'todo',text:'整理歌单',useMemory:false}))
 assert(d.append({type:'todo',text:'把新歌单整理完'}))
 const todoCtx=buildContext('/host',body,deps)
 const todoChat=buildContext('/chat',{q:'今天怎么样'},deps)
 assert(todoCtx.diary.includes('完成待办：把新歌单整理完')&&todoChat.diary.includes('完成待办：把新歌单整理完'))
 assert(!('diary' in buildContext('/host',{...body,shareDiary:false},deps)))
 console.log('PASS diary retention, privacy, reflection, signals, context and duplicate suppression')
}finally{rmSync(root,{recursive:true,force:true})}
