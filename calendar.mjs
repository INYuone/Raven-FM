const fixed={
 '01-01':['元旦','New Year’s Day'],'02-14':['情人节','Valentine’s Day'],'05-01':['劳动节','Labour Day'],
 '06-01':['儿童节','Children’s Day'],'10-01':['国庆节','National Day'],'10-31':['万圣夜','Halloween'],
 '12-24':['平安夜','Christmas Eve'],'12-25':['圣诞节','Christmas'],'12-31':['跨年夜','New Year’s Eve']
}
const traditional={
 '1-1':['春节','Lunar New Year'],'1-15':['元宵节','the Lantern Festival'],'5-5':['端午节','the Dragon Boat Festival'],
 '7-7':['七夕','the Qixi Festival'],'8-15':['中秋节','the Mid-Autumn Festival'],'9-9':['重阳节','the Double Ninth Festival']
}
const lunar=new Intl.DateTimeFormat('zh-CN-u-ca-chinese',{month:'numeric',day:'numeric'})
function lunarKey(date){
 const parts=lunar.formatToParts(date)
 return ['month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-') // 闰月含“闰”，不会命中
}
const terms=[
 [5.4055,'小寒','Minor Cold'],[20.12,'大寒','Major Cold'],[3.87,'立春','Start of Spring'],[18.73,'雨水','Rain Water'],
 [5.63,'惊蛰','Awakening of Insects'],[20.646,'春分','Spring Equinox'],[4.81,'清明','Clear and Bright'],[20.1,'谷雨','Grain Rain'],
 [5.52,'立夏','Start of Summer'],[21.04,'小满','Grain Buds'],[5.678,'芒种','Grain in Ear'],[21.37,'夏至','Summer Solstice'],
 [7.108,'小暑','Minor Heat'],[22.83,'大暑','Major Heat'],[7.5,'立秋','Start of Autumn'],[23.13,'处暑','End of Heat'],
 [7.646,'白露','White Dew'],[23.042,'秋分','Autumn Equinox'],[8.318,'寒露','Cold Dew'],[23.438,'霜降','Frost’s Descent'],
 [7.438,'立冬','Start of Winter'],[22.36,'小雪','Minor Snow'],[7.18,'大雪','Major Snow'],[21.94,'冬至','Winter Solstice']
]
const corrections={小寒:{2019:-1},大寒:{2082:1},雨水:{2026:-1},春分:{2084:1},小满:{2008:1},小暑:{2016:1},立秋:{2002:1},霜降:{2089:1},立冬:{2089:1},冬至:{2021:-1}}
// 21 世纪 C 常数法，立春、雨水和一月两节气按上一年累计闰日。
export function solarTerms(year){
 if(year<2000||year>2099)return []
 const y=year-2000
 return terms.map(([c,zh,en],i)=>({month:1+(i>>1),zh,en,
  day:Math.floor(y*.2422+c)-Math.floor((y-(i<4?1:0))/4)+(corrections[zh]?.[year]||0)}))
}
const key=d=>[d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')
export function normalizeBirthday(v){
 if(v==='')return ''
 if(typeof v!=='string'||!/^\d\d-\d\d$/.test(v))return null
 const [m,d]=v.split('-').map(Number)
 return key(new Date(2000,m-1,d))===v?v:null
}
export function isBirthday(v,now=new Date()){
 return v===key(now)||(v==='02-29'&&key(now)==='02-28'&&new Date(now.getFullYear(),1,29).getMonth()===2)
}
export function getOccasion(now=new Date(),birthday=''){
 const year=now.getFullYear(),month=now.getMonth(),day=now.getDate()
 const holiday=traditional[lunarKey(now)]||(lunarKey(new Date(year,month,day+1,12))==='1-1'?['除夕','Lunar New Year’s Eve']:null)
 const term=solarTerms(year).find(t=>t.month===month+1&&t.day===day)
 const list=[]
 if(isBirthday(birthday,now))list.push({type:'birthday',zh:'生日',en:'Birthday'})
 for(const pair of [holiday,fixed[key(now)]])if(pair)list.push({type:'holiday',zh:pair[0],en:pair[1]})
 if(term)list.push({type:'solarTerm',zh:term.zh,en:term.en})
 return list.length?{...list[0],...(list[1]?{secondary:list[1].zh}:{})}:null
}

export const RETURN_LINES={
 kuro:[
 ['几天没来，电台差点要挂招租告示了。','A few days away and I nearly put the station up for rent.'],
 ['消失了几天，我还以为你背着我去听别的台了。','You vanished for a few days. I thought you were sneaking off to another station.'],
 ['终于想起暮湾了？位子还给你留着，没让别人坐。','Finally remembered Dusk Bay? I kept your seat free.'],
 ['整整 {days} 天没露面，我差点以为你把电台密码忘了。','Gone for {days} whole days. I thought you’d forgotten the station password.'],
 ['{days} 天没见，我都快把你的歌单听成我的歌单了。','After {days} days without you, your playlist feels like mine.'],
 ['失踪 {days} 天回来连杯咖啡都不带？行吧，先听歌。','Gone for {days} days and you didn’t even bring coffee? Fine, music first.'],
 ['一下子消失这么多天，暮湾里都在传你被外星人绑架了。','You were gone so long everyone in Dusk Bay thought aliens had taken you.'],
 ['隔了这么久才回来，电台都快长苔藓了，好久不见。','The station’s practically covered in moss. Long time no see.'],
 ['我还以为你移民去别的星球听歌了，总算把你等回来。','I thought you’d moved to another planet for the music. Finally, you’re back.']
 ],
 mochi:[
 ['好几天没见啦，今天不许听两首就跑哦。','It’s been days! No running off after two songs today.'],
 ['这几天没见你来，我还天天蹲在门口等开播呢。','I’ve been waiting by the door every day for you to come start the show.'],
 ['可算把你盼回来了！先坐下，今天我给你挑好听的。','You’re finally back! Sit down, I’ll pick some lovely songs for you.'],
 ['整整 {days} 天没见啦，再不回来我真要数不过来了。','It’s been {days} whole days! I was about to lose count.'],
 ['{days} 天没来听歌，你这阵子一定很忙吧？先歇会儿。','It’s been {days} days since you tuned in. Busy lately? Take a breather.'],
 ['都 {days} 天啦，我还以为你把我忘了呢——算了，回来了就不跟你计较。','After {days} days I thought you’d forgotten me. Oh well, you’re back, so you’re forgiven.'],
 ['消失了这么久，我都快以为你去环游世界忘了带我了！欢迎回来。','I thought you’d gone around the world and forgotten to take me! Welcome back.'],
 ['好久好久不见！下次再消失这么久，回来可得多听两首才行。','It’s been ages! Next time you’re away this long, you owe me two extra songs.'],
 ['隔了这么久总算又听见你推门啦，暮湾的位子一直热乎着呢。','Finally, I hear you coming through the door again! We kept your seat warm in Dusk Bay.']
 ]
}
export function pickReturnLine(dj,days,seed=Math.floor(Math.random()*3)){
 if(!Number.isInteger(days)||days<3)return null
 const [zh,en]=RETURN_LINES[dj==='mochi'?'mochi':'kuro'][(days<7?0:days<30?3:6)+Math.abs(Math.trunc(seed)%3)]
 return {zh:zh.replace('{days}',days),en:en.replace('{days}',days)}
}
export function approvedReturn(dj,days,line){
 return line&&[0,1,2].map(i=>pickReturnLine(dj,days,i)).find(p=>p&&p.zh===line.zh&&p.en===line.en)
}

export function occasionLine(dj,o){
 if(!o)return null
 const pairs={
  生日:['生日快乐，第一首歌归你了。','Happy birthday. The first song is yours.','生日快乐！这首歌就当我送你的第一束花。','Happy birthday! Here’s a song for your first bouquet.'],
  春节:['新年好，压岁钱没有，新歌倒是有。','Happy Lunar New Year! No red envelopes, just fresh tunes.','新年好呀！把第一份好运唱给你。','Happy Lunar New Year! Let me sing you a little luck.'],
  中秋节:['中秋快乐，月饼给我留一口。','Happy Mid-Autumn Festival. Save me a bite of mooncake.','中秋快乐！一起听歌等月亮吧。','Happy Mid-Autumn Festival! Let’s wait for the moon together.'],
  冬至:['冬至了，夜再长也够歌放。','Winter solstice. Plenty of songs for the longest night.','冬至啦，陪你把最长的夜听暖。','Let’s warm up the longest night with music.'],
  圣诞节:['圣诞快乐，礼物藏在歌单里了。','Merry Christmas. Your gift is hiding in the playlist.','圣诞快乐！送你一首会发光的歌。','Merry Christmas! Here’s a song that sparkles.'],
  跨年夜:['跨年夜，倒数的时候记得叫我。','New Year’s Eve. Count me in for the countdown.','今晚一起听到新年吧！','Let’s ring in the new year together!']
 }
 const p=pairs[o.zh]||(o.type==='solarTerm'?[o.zh+'了，换首应景的。','It’s '+o.en+'. Time for a change of tune.',o.zh+'到啦，陪你听听季节的声音。','It’s '+o.en+'! Let’s listen to the season together.']:[o.zh+'到了，给你留了首歌。','It’s '+o.en+'. I saved you a song.',o.zh+'啦，今天也一起听歌吧！','It’s '+o.en+'! Let’s share a song today.'])
 const i=dj==='mochi'?2:0
 return {zh:p[i],en:p[i+1]}
}
