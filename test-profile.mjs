import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {interview,readProfile,listenerSummary} from './profile.mjs'
const dir=mkdtempSync(join(tmpdir(),'fm-test-')),p=join(dir,'profile.md')
try{
 const ask=interview(p)
 assert.equal(ask({survey:'start'}).step,0)
 assert.deepEqual(interview(p)({survey:'start'}),{})
 ;['叫我阿星','成都','安静，不聊工作'].forEach((q,survey)=>ask({survey,q}))
 assert.deepEqual(listenerSummary(readProfile(p)),{name:'阿星',city:'成都',style:'安静，',avoid:'工作'})
}finally{rmSync(dir,{recursive:true})}
import {readFileSync} from 'node:fs'
for(const file of ['dj.mjs','dj-persona.md','index.html'])assert.doesNotMatch(readFileSync(file,'utf8'),/[，,] ?Raven[。. ]|叫 Raven|是 Raven 的/)
