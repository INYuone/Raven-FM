import assert from 'node:assert/strict'
import {getOccasion,normalizeBirthday,isBirthday,solarTerms,pickReturnLine,occasionLine} from './calendar.mjs'
const date=s=>new Date(s+'T12:00:00')
for(const [day,name] of Object.entries({
 '01-01':'元旦','02-14':'情人节','05-01':'劳动节','06-01':'儿童节','10-01':'国庆节','10-31':'万圣夜','12-24':'平安夜','12-25':'圣诞节','12-31':'跨年夜',
 '02-16':'除夕','02-17':'春节','03-03':'元宵节','06-19':'端午节','08-19':'七夕','09-25':'中秋节','10-18':'重阳节'
})){
 const o=getOccasion(date('2026-'+day))
 assert.equal(o?.zh,name,day)
 assert.ok(o.en&&occasionLine('kuro',o).zh!==occasionLine('mochi',o).zh)
}
assert.equal(getOccasion(date('2026-12-23')),null)
assert.notEqual(getOccasion(date('2009-06-27'))?.zh,'端午节')
console.log('PASS holidays')
const days=[5,20,4,18,5,20,5,20,5,21,5,21,7,23,7,23,7,23,8,23,7,22,7,22]
const names='小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至'.split(' ')
assert.equal(solarTerms(2026).length,24)
days.forEach((d,i)=>assert.equal(getOccasion(new Date(2026,i>>1,d,12))?.zh,names[i]))
for(const [d,name] of Object.entries({'2008-06-05':'芒种','2021-12-21':'冬至','2027-09-08':'白露','2089-10-23':'霜降'})){
 assert.equal(getOccasion(date(d))?.zh,name)
}
console.log('PASS 24 solar terms')
for(const v of [null,undefined,4,'2026-02-01','2-01','13-01','00-01','02-30','04-31','01-00','01-01 '])assert.equal(normalizeBirthday(v),null)
for(const v of ['','01-01','02-29','12-31'])assert.equal(normalizeBirthday(v),v)
assert.ok(isBirthday('02-29',date('2026-02-28')))
assert.ok(!isBirthday('02-29',date('2024-02-28')))
assert.ok(isBirthday('02-29',date('2024-02-29')))
for(const day of ['12-25','02-17','12-22']){
 const o=getOccasion(date('2026-'+day),day)
 assert.equal(o.type,'birthday')
 assert.ok(o.secondary)
}
console.log('PASS birthday')
const expected=[
 '几天没来，电台差点要挂招租告示了。',
 '消失了几天，我还以为你背着我去听别的台了。',
 '终于想起暮湾了？位子还给你留着，没让别人坐。',
 '整整 17 天没露面，我差点以为你把电台密码忘了。',
 '17 天没见，我都快把你的歌单听成我的歌单了。',
 '失踪 17 天回来连杯咖啡都不带？行吧，先听歌。',
 '一下子消失这么多天，暮湾里都在传你被外星人绑架了。',
 '隔了这么久才回来，电台都快长苔藓了，好久不见。',
 '我还以为你移民去别的星球听歌了，总算把你等回来。',
 '好几天没见啦，今天不许听两首就跑哦。',
 '这几天没见你来，我还天天蹲在门口等开播呢。',
 '可算把你盼回来了！先坐下，今天我给你挑好听的。',
 '整整 17 天没见啦，再不回来我真要数不过来了。',
 '17 天没来听歌，你这阵子一定很忙吧？先歇会儿。',
 '都 17 天啦，我还以为你把我忘了呢——算了，回来了就不跟你计较。',
 '消失了这么久，我都快以为你去环游世界忘了带我了！欢迎回来。',
 '好久好久不见！下次再消失这么久，回来可得多听两首才行。',
 '隔了这么久总算又听见你推门啦，暮湾的位子一直热乎着呢。',
]
for(const dj of ['kuro','mochi']){
 assert.equal(pickReturnLine(dj,2),null)
 for(const d of [3,6,7,17,29,30,3650])for(let i=0;i<3;i++){
  const p=pickReturnLine(dj,d,i)
  assert.equal(p.zh,expected[(dj==='kuro'?0:9)+(d<7?0:d<30?3:6)+i].replace('17',d))
  assert.ok(p.en&&!p.en.includes('{days}'))
 }
}
console.log('PASS 18 return lines')
