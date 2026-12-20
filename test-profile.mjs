import assert from 'node:assert/strict'
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {readProfile,listenerSummary} from './profile.mjs'
const dir=mkdtempSync(join(tmpdir(),'fm-test-')),p=join(dir,'profile.md')
try{
 assert.equal(readProfile(p).称呼,'')
 writeFileSync(p,'称呼：阿星\n城市：上海\n音乐记忆：《星光》，第一次旅行时听的')
 assert.equal(readProfile(p).称呼,'阿星')
 assert.equal(listenerSummary(readProfile(p)).musicMemory,'《星光》，第一次旅行时听的')
 assert.equal(readProfile(p).城市,'上海')
 assert.match(readProfile(p).音乐记忆,/星光/)
 writeFileSync(p,'称呼：小云\n音乐品味：爵士\n钢琴\n日常与情境：'+'夜'.repeat(330))
 const summary=listenerSummary(readProfile(p))
 assert.equal(summary.taste,'爵士 钢琴')
 assert.equal(summary.routine.length,300)
}finally{rmSync(dir,{recursive:true})}
import {readFileSync} from 'node:fs'
for(const file of ['dj.mjs','dj-persona.md','index.html'])assert.doesNotMatch(readFileSync(file,'utf8'),/[，,] ?Raven[。. ]|叫 Raven|是 Raven 的/)
