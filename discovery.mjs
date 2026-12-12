export function songList(raw,exclude){
 const seen=new Set([exclude]),songs=[]
 for(const s of raw||[]){
 const id=String(s.id)
 if(!/^[1-9]\d{0,15}$/.test(id)||seen.has(id)||!s.name)continue
 seen.add(id)
 songs.push({id,title:s.name,artist:(s.ar||s.artists||[]).map(a=>a.name).join(' / '),fee:s.fee??null})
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
