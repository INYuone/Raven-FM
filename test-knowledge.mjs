import assert from 'node:assert/strict'
import {mkdtempSync,statSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {buildContext} from './context.mjs'
import {createMemoryStore} from './memory.mjs'
import {buildHostPrompt,validateHostBridge} from './dj.mjs'
const root=process.env.RADIO_DATA_DIR=mkdtempSync(join(tmpdir(),'radio-test-'))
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
 const deps={personal:{音乐品味:'爵士',日常与情境:'夜晚'},memory:createMemoryStore(null),cloud:{cachedPortrait:()=>null},knowledge:{...d,visible:k.visible}}
 const body={mode:'bridge',track:{...song,tags:[]},hour:12}
 const ctx=buildContext('/host',body,deps)
 assert(ctx.diary.includes('纸船')&&!ctx.diary.includes('密码')&&!ctx.diary.includes(text))
 assert(ctx.knows.includes('下雨听歌')&&ctx.listener.taste&&ctx.listener.routine)
 assert(buildHostPrompt(ctx).includes(text))
 assert(!validateHostBridge({speak:true,lines:[{text}]},'zh',true,ctx.kuroSaid).speak)
 const disabled=buildContext('/host',{...body,useMemory:false,diary:'fake'},deps)
 for(const key of ['diary','knows','kuroSaid'])assert(!(key in disabled))
 const chat=buildContext('/chat',{q:'你好'},deps)
 assert(chat.knows&&!chat.diary&&!chat.kuroSaid)
 console.log('PASS diary retention, privacy, reflection, context and duplicate suppression')
}finally{rmSync(root,{recursive:true,force:true})}
