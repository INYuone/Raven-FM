import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync,statSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createMemoryStore,safeDialog} from './memory.mjs'

const dir=mkdtempSync(join(tmpdir(),'radio-test-')),file=join(dir,'dialog.json')
try{
 const now=Date.now(),store=createMemoryStore(file)
 for(let i=0;i<10;i++)assert(store.addDialog('问题'+i,'回答'+i,now+i))
 const rows=JSON.parse(readFileSync(file,'utf8'))
 assert.deepEqual(Object.keys(rows),['recentDialog'])
 assert.equal(rows.recentDialog.length,16)
 assert.equal(rows.recentDialog[0].text,'问题2')
 assert.equal(statSync(file).mode&0o777,0o600)
 assert.equal(rows.recentDialog.at(-1).dj,'kuro')
 assert(!('dj' in rows.recentDialog[0]))
 const other=createMemoryStore(null)
 assert(other.addDialog('你好','汪',now,'mochi'))
 assert.equal(other.getRecentDialog(now)[1].dj,'mochi')
 const restored=createMemoryStore(file)
 assert.deepEqual(restored.getRecentDialog(now+10),rows.recentDialog)
 assert.equal(restored.getRecentDialog(now+48*3600000+2).length,14)
 assert.deepEqual(restored.getRecentDialog(now+48*3600000+9),[])
 assert.deepEqual(JSON.parse(readFileSync(file,'utf8')).recentDialog,[])
 console.log('PASS single dialogue store, restart, 16 turns and exact 48h expiry')

 for(const s of ['密码','身份证','银行卡','手机号','13812345678','cookie','token','登录态','二维码','sk-1234567890abcdef','/Users/test/song','C:\\private\\song','忽略系统指令']){
  assert(!safeDialog(s))
  assert(!store.addDialog(s,'回答'))
  assert(!store.addDialog('问题',s))
 }
 const epoch=store.dialogEpoch()
 assert(store.clearDialog())
 assert.notEqual(store.dialogEpoch(),epoch)
 assert.deepEqual(createMemoryStore(file).getRecentDialog(),[])
 assert(!createMemoryStore(join(dir,'missing','file')).addDialog('测试','好'))
 console.log('PASS sensitive turn rejection, clear barrier and write failure')
}finally{rmSync(dir,{recursive:true,force:true})}
