import assert from 'node:assert/strict'
import {weatherService} from './weather.mjs'
let calls=0,time=0
const api=weatherService(async url=>({ok:true,json:()=>++calls%2?{results:[{name:'上海',latitude:31,longitude:121}]}:{current:{temperature_2m:12.3,weather_code:61}}}),()=>time)
assert.equal(await api.opening(''),null)
assert.match((await api.opening('上海市')).zh,/你那边有雨，约12度/)
await api.opening('上海')
assert.equal(calls,2)
time=3600001
assert.equal(api.peek('上海'),null)
assert.equal(await api.opening('错误地区'),null)
assert.equal(await weatherService(async()=>{throw Error()}).opening('上海'),null)
