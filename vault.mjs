import {execFileSync} from 'node:child_process'
import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'

export function vault(binary=fileURLToPath(new URL('./.radio-keychain',import.meta.url))){
 const digest=(tab,prefix)=>createHash('sha256').update(prefix+tab).digest()
 function call(action,tab,value){
 const name=digest(tab,'account/').toString('hex')
 return execFileSync(binary,[action],{input:JSON.stringify({name,value}),encoding:'utf8',timeout:20000,stdio:['pipe','pipe','ignore']})
 }
 function get(tab){
 const encoded=call('get',tab)
 if(!encoded)return null
 const bytes=Buffer.from(encoded,'base64')
 const cipher=createDecipheriv('aes-256-gcm',digest(tab,'session/'),bytes.subarray(0,12))
 cipher.setAuthTag(bytes.subarray(12,28))
 return Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString()
 }
 function put(tab,value){
 const iv=randomBytes(12)
 const cipher=createCipheriv('aes-256-gcm',digest(tab,'session/'),iv)
 const data=Buffer.concat([cipher.update(value,'utf8'),cipher.final()])
 call('put',tab,Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64'))
 if(get(tab)!==value)throw Error('keychain verification failed')
 }
 function remove(tab){
 call('delete',tab)
 if(get(tab)!==null)throw Error('keychain removal failed')
 }
 return {put,get,remove}
}
