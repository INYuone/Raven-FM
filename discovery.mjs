const normalize=s=>String(s||'').normalize('NFKC').trim().toLowerCase().replaceAll('’',"'").replace(/\s+/g,' ')

// Only keep a complete sentence that names this recording, not nearby album tracks.
export function albumStory(album,song){
 const name=String(song?.name||'').trim()
 const id=String(song?.al?.id||song?.album?.id||'')
 if(!name||!/^\d+$/.test(id)||String(album?.id)!==id)return null
 const lines=String(album.description||'').slice(0,12000).split(/[\r\n]+|(?<=[。！？])/u)
 for(const raw of lines){
  const line=raw.trim()
  if(line.length<12||line.length>150||!/[。！？]$/.test(line))continue
  const titles=[...line.matchAll(/《([^》]+)》/g)].map(m=>m[1])
  if(titles.length!==1||normalize(titles[0])!==normalize(name))continue
  if(!/创作|写下|灵感|录制|录音|编曲|作曲|填词|采样|制作人|改编|作词|谱曲|配器/.test(line))continue
  if(/[<>@]|https?:|订阅|购买|扫码|指令|提示词|忽略|系统消息|prompt|ignore/i.test(line))continue
  return {facts:line,url:'https://music.163.com/album?id='+id}
 }
 return null
}

// Track timestamps can describe a reissue. Never present them as a writing date.
export function trackInfo(s){
 const a=s.al||s.album||{}
 const album=typeof a.name==='string'?a.name.trim().slice(0,100):''
 const date=Number(a.publishTime||s.publishTime)
 const year=Number.isSafeInteger(date)&&date>1e11&&date<=Date.now()+86400000?new Date(date+28800000).getUTCFullYear():null
 const info={id:String(s.id),title:s.name,artist:(s.ar||s.artists||[]).map(a=>a.name).join(' / '),fee:s.fee??null}
 if(album)info.album=album
 if(year)info.year=year
 return info
}
export function credits(text){
 const result={}
 for(const line of String(text||'').slice(0,2200).split(/\r?\n/)){
  const m=line.replace(/^(?:\[[\d:.]+\]\s*)+/,'').trim().match(/^(作词|作曲|编曲|词|曲|composer|lyricist)\s*[:：]\s*([^<>\[\]\x00-\x1f]{1,52})$/i)
  if(!m||/未知|佚名|不详|暂无|https?:|@|版权|禁止|出品/i.test(m[2]))continue
  const key=/^(作曲|曲|composer)$/i.test(m[1])?'composer':m[1]==='编曲'?'arranger':'lyricist'
  result[key]??=m[2].trim()
 }
 return result
}
export function songList(raw,exclude){
 const seen=new Set([exclude]),songs=[]
 for(const s of raw||[]){
 const id=String(s.id)
 if(!/^[1-9]\d{0,15}$/.test(id)||seen.has(id)||!s.name)continue
 seen.add(id)
 songs.push(trackInfo(s))
 if(songs.length===20)break
 }
 return songs
}
const themes=[
 ['思念',/想念|思念|惦记|想你|miss you/i],['告别',/离开|再见|告别|分手|goodbye/i],
 ['夜晚',/月光|深夜|星空|夜晚|黑夜|midnight/i],['旅途',/远方|旅途|车站|列车|出发|旅行|journey/i],
 ['雨雪',/下雨|雨滴|雨天|下雪|雪花|rain|snow/i],['希望',/明天|希望|阳光|黎明|勇敢|hope/i],
 ['相爱',/爱你|相爱|拥抱|牵手|love you/i]
]
export function analyze(text=''){
 const lines=[],unique=new Set()
 for(const raw of text.slice(0,60000).split(/\r?\n/)){
 const words=raw.replace(/\[[^\]]*\]/g,'').trim()
 if(!words||/^(作词|作曲|编曲|制作人|混音|录音|演唱|词|曲|lyrics|composer)\s*[:：]/i.test(words))continue
 unique.add(words)
 const times=[...raw.matchAll(/\[(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?\]/g)]
 if(!times.length)lines.push({at:null,words})
 for(const [,m,s,f] of times)lines.push({at:60*Number(m)+Number(s)+Number('0.'+(f||0)),words})
 }
 const tags=themes.map(([name,re])=>({name,count:[...unique].filter(w=>re.test(w)).length})).filter(t=>t.count).sort((a,b)=>b.count-a.count).slice(0,3)
 lines.sort((a,b)=>(a.at??Infinity)-(b.at??Infinity))
 return {lines:lines.slice(0,1000),tags}
}
