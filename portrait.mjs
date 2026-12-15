// Project only music labels, anonymized distributions, and sampled song IDs.
// Never return account objects, raw song titles, or raw activity timestamps.
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,rmSync,writeFileSync} from 'node:fs'

const idOf=value=>/^[1-9]\d{0,15}$/.test(String(value))?String(value):null
const nameOf=value=>typeof value==='string'?value.trim().slice(0,80):''
const STYLE_MAP=[
 ['华语','华语'],['欧美','欧美'],['日语','日语'],['日系','日语'],['韩语','韩语'],['粤语','粤语'],['小语种','小语种'],
 ['流行','流行'],['摇滚','摇滚'],['民谣','民谣'],['电子','电子'],['爵士','爵士'],['古典','古典'],['轻音乐','轻音乐'],
 ['说唱','说唱'],['嘻哈','说唱'],['R&B','R&B'],['灵魂','R&B'],['独立','独立音乐'],['后摇','后摇'],['纯音乐','纯音乐'],
 ['钢琴','钢琴'],['治愈','治愈'],['ACG','ACG'],['影视原声','原声'],['古风','古风'],['蓝调','蓝调'],['朋克','朋克'],
 ['金属','金属'],['乡村','乡村'],['世界音乐','世界音乐'],['拉丁','拉丁'],['英伦','英伦'],['另类','独立音乐']
]
const LANG_TAGS=new Set(['华语','欧美','日语','韩语','粤语','小语种'])
const CORE_FIELDS=['liked','created','saved','all','week','recent','recentLists','artists','albums']

export function hashAccountKey(uid){
 const clean=idOf(uid)
 if(!clean)return null
 return 'acct_'+createHash('sha256').update('raven-fm-account:'+clean).digest('hex').slice(0,12)
}

export function hashTabKey(tab){
 if(typeof tab!=='string'||!tab.trim())return null
 return 'tab_'+createHash('sha256').update('raven-fm-tab:'+tab.trim()).digest('hex').slice(0,12)
}

function names(rows,limit=5){
 return [...new Set(rows.map(r=>nameOf(r?.name)).filter(Boolean))].slice(0,limit)
}

function eraOf(publishTime){
 const ts=Number(publishTime)
 if(!Number.isFinite(ts)||ts<=0)return null
 const year=new Date(ts).getUTCFullYear()
 if(year<1950||year>2035)return null
 if(year<1990)return '80年代及以前'
 if(year<2000)return '90年代'
 if(year<2010)return '00年代'
 if(year<2020)return '10年代'
 return '20年代'
}

function detectScriptLang(text){
 if(!text||typeof text!=='string')return null
 if(/[\u3040-\u30ff]/.test(text))return '日语'
 if(/[\uac00-\ud7af]/.test(text))return '韩语'
 if(/[\u4e00-\u9fff]/.test(text))return '华语'
 if(/[a-zA-Z]{2,}/.test(text))return '欧美'
 return null
}

function normalizeLang(lang){
 if(!lang)return null
 if(lang==='欧美/英文'||lang==='英文')return '欧美'
 return lang
}

function songs(rows){
 const ids=new Set(),hits=new Map(),eras=[],langs=[]
 let dated=0,undated=0
 for(const row of rows.slice(0,100)){
  const song=row?.song??row?.data??row
  const id=idOf(song?.id??row?.resourceId)
  if(!id||ids.has(id))continue
  ids.add(id)
  const artists=song?.ar??song?.artists
  const artistNames=Array.isArray(artists)?[...new Set(artists.map(a=>nameOf(a?.name)).filter(Boolean))]:[]
  for(const name of artistNames)hits.set(name,(hits.get(name)||0)+1)
  const era=eraOf(song?.publishTime??song?.al?.publishTime??song?.album?.publishTime)
  if(era){eras.push(era);dated++}else undated++
  const lang=normalizeLang(detectScriptLang(nameOf(song?.name)+' '+artistNames.join(' ')))
  if(lang)langs.push(lang)
 }
 if(rows.length&&!ids.size)throw Error('No recognizable songs')
 return {
  ids:[...ids],
  hits,
  eras,
  langs,
  dated,
  undated,
  top:[...hits].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([name])=>name)
 }
}

function countMap(items){
 const map=new Map()
 for(const item of items)if(item)map.set(item,(map.get(item)||0)+1)
 return map
}

function topEntries(map,limit=6,total=0){
 const sum=total||[...map.values()].reduce((a,b)=>a+b,0)
 if(!sum)return []
 return [...map.entries()]
  .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
  .slice(0,limit)
  .map(([name,count])=>({name,count,share:Math.round(count*100/sum)}))
}

function extractStylePreference(data){
 const out=[]
 const list=data?.data?.tagPreferenceList??data?.data?.stylePreferenceList??data?.data?.tags??data?.tagPreferenceList
 if(!Array.isArray(list))return out
 for(const item of list.slice(0,20)){
  const raw=nameOf(item?.tagName??item?.name??item?.tag)
  if(!raw)continue
  const ratio=Number(item?.ratio??item?.score??item?.percent)
  out.push({name:raw.slice(0,20),weight:Number.isFinite(ratio)&&ratio>0?ratio:1})
 }
 return out
}

export function buildTasteSummary(data){
 if(!data||typeof data!=='object')return {text:'暂无有效音乐画像数据。',sufficient:false,evidence:[]}
 const availableCore=CORE_FIELDS.filter(k=>data.counts?.[k]!=null).length
 const uniqueSongCount=new Set([...(data.ids?.liked||[]),...(data.ids?.all||[]),...(data.ids?.week||[]),...(data.ids?.recent||[])]).size
 if(availableCore<2&&uniqueSongCount<5){
  return {
   text:'当前可用样本不足（有效接口少于 2 项且采样歌曲不足 5 首），暂不强行归纳音乐品味。',
   sufficient:false,
   evidence:[]
  }
 }
 const sentences=[],evidence=[]
 const styleTop=data.styles?.top||[]
 const styleHits=styleTop.reduce((s,x)=>s+(x.count||0),0)
 if(styleTop.length&&styleHits>=2){
  const namesText=styleTop.slice(0,3).map(s=>s.name).join('、')
  sentences.push(`你长期偏爱${namesText}类音乐`)
  evidence.push(`风格依据：${data.styles.source||'样本'}（共 ${styleHits} 项权重）`)
 }
 const langTop=data.languages?.top||[]
 const langSamples=langTop.reduce((s,x)=>s+(x.count||0),0)
 if(langTop.length&&langSamples>=5){
  const main=langTop[0]
  const second=langTop[1]
  if(second&&second.share>=15){
   sentences.push(`常听语种以${main.name}（${main.share}%）和${second.name}（${second.share}%）为主`)
  }else{
   sentences.push(`常听语种以${main.name}为主（约 ${main.share}%）`)
  }
  evidence.push(`语种依据：${data.languages.method||'样本估算'}（${langSamples} 条样本）`)
 }
 const eraTop=data.eras?.distribution||[]
 if(eraTop.length&&(data.eras?.known||0)>=10){
  const primary=eraTop[0]
  const secondary=eraTop[1]
  const eraPhrase=secondary&&secondary.share>=20?`${primary.name}（${primary.share}%）与${secondary.name}（${secondary.share}%）`:`${primary.name}（${primary.share}%）`
  sentences.push(`曲库发行年代集中在${eraPhrase}`)
  evidence.push(`年代依据：${data.eras.known} 首已知发行时间歌曲`)
 }
 const rising=data.evolution?.recentRisingArtists||[]
 const stable=data.evolution?.stableArtists||[]
 if(rising.length&&stable.length){
  sentences.push(`长期稳定常听 ${stable.slice(0,3).join('、')}，近期则新关注了 ${rising.slice(0,3).join('、')}`)
  evidence.push('变化依据：累计听歌排行与近一周/最近播放对比')
 }else if(rising.length){
  sentences.push(`近期听歌重心偏向 ${rising.slice(0,3).join('、')}`)
  evidence.push('变化依据：近一周/最近播放样本')
 }else if(stable.length){
  sentences.push(`常听歌手较为稳定，集中在 ${stable.slice(0,3).join('、')}`)
  evidence.push('变化依据：累计排行与收藏歌手样本')
 }
 if(data.collection?.likedInAllRate!=null&&(data.counts?.all||0)>=10){
  const rate=data.collection.likedInAllRate
  const habit=rate>=60?'收藏习惯集中，常听歌曲大多已加入红心':rate>=30?'在常听歌单与红心喜欢之间保持平衡':'喜欢广泛试听，红心收藏较为克制'
  sentences.push(habit)
  evidence.push(`收藏依据：累计常听中 ${rate}% 在红心喜欢内`)
 }
 if(!sentences.length){
  return {
   text:'当前已读取部分基础计数，但风格、语种和年代样本仍不足，暂不强行下结论。',
   sufficient:false,
   evidence
  }
 }
 return {
  text:sentences.join('；')+'。',
  sufficient:true,
  evidence
 }
}

export function buildGptSummary(data){
 if(!data||typeof data!=='object')return null
 const styles=(data.styles?.top||[]).slice(0,5).map(x=>x.name)
 const languages=(data.languages?.top||[]).slice(0,3).map(x=>`${x.name}(${x.share}%)`)
 const eras=(data.eras?.distribution||[]).slice(0,3).map(x=>`${x.name}(${x.share}%)`)
 const stable=(data.evolution?.stableArtists||[]).slice(0,8)
 const recent=(data.evolution?.recentRisingArtists||[]).slice(0,5)
 const topArtistSet=new Set()
 for(const list of [data.evolution?.stableArtists,data.top?.artists,data.top?.likedArtists,data.top?.allArtists,data.collection?.artists]){
  for(const item of list||[]){
   const name=typeof item==='string'?item.trim():(typeof item?.name==='string'?item.name.trim():'')
   if(name&&name!=='未知歌手'&&topArtistSet.size<15)topArtistSet.add(name)
  }
 }
 const recentArtistSet=new Set()
 for(const list of [data.evolution?.recentRisingArtists,data.top?.weekArtists]){
  for(const item of list||[]){
   const name=typeof item==='string'?item.trim():(typeof item?.name==='string'?item.name.trim():'')
   if(name&&name!=='未知歌手'&&recentArtistSet.size<5)recentArtistSet.add(name)
  }
 }
 const gaps=(data.gaps||[]).slice(0,5).map(g=>g.label)
 return {
  updatedAt:data.time||Date.now(),
  styles,
  languages,
  eras,
  topArtists:[...topArtistSet],
  recentArtists:[...recentArtistSet],
  tasteSummary:data.tasteSummary?.sufficient?data.tasteSummary.text:'',
  stableTendency:data.evolution?.stableSummary||'',
  recentShift:data.evolution?.recentSummary||'',
  collectionNote:data.collection?.summary||'',
  stableArtistCount:stable.length,
  recentRisingCount:recent.length,
  completenessPercent:data.completeness?.percent??null,
  gaps
 }
}

export async function portrait(call,options={}){
 const delayMs=Number.isFinite(options.delayMs)&&options.delayMs>0?options.delayMs:0
 const pause=()=>delayMs?new Promise(r=>setTimeout(r,delayMs)):Promise.resolve()
 const account=await call('user_account',{})
 const uid=idOf(account.account?.id??account.profile?.userId)
 if(!uid)throw {code:301}
 const accountKey=hashAccountKey(uid)
 const prev=options.incremental&&options.previous&&options.previous.accountKey===accountKey?options.previous:null
 const reused=[]
 const counts={},top={},ids={},failed=[],gaps=[]
 const artistMaps={},allEras=[],allLangs=[],playlistTags=[],playlistLangTags=[]
 let datedTotal=0,undatedTotal=0
 let apiStyles=[],stylePrefFailed=false
 const prevCache=prev?._cache||{}

 async function sample(keys,method,params,read,optional=false){
  await pause()
  try{
   const data=await call(method,params)
   read(data)
  }catch(e){
   const code=Number(e?.body?.code??e?.response?.data?.code??e?.code)
   if([-460,301,302,401].includes(code))throw e
   if(optional)return false
   for(const key of keys){
    failed.push(key);counts[key]=null
    if(key!=='liked')top[key]=[]
    if(['all','week','recent','liked'].includes(key))ids[key]=[]
   }
  }
  return true
 }

 // Always fetch high-frequency liked list
 await sample(['liked'],'likelist',{uid},data=>{
  if(!Array.isArray(data.ids))throw Error()
  ids.liked=[...new Set(data.ids.slice(0,1000).map(idOf).filter(Boolean))]
  counts.liked=ids.liked.length
 })

 // Playlists: reuse in incremental mode when previously available
 if(prev&&prev.counts?.created!=null&&prev.counts?.saved!=null){
  counts.created=prev.counts.created
  counts.saved=prev.counts.saved
  top.created=[...(prev.top?.created||[])]
  top.saved=[...(prev.top?.saved||[])]
  if(Array.isArray(prevCache.playlistTags))playlistTags.push(...prevCache.playlistTags)
  if(Array.isArray(prevCache.playlistLangTags))playlistLangTags.push(...prevCache.playlistLangTags)
  reused.push('user_playlist')
 }else{
  await sample(['created','saved'],'user_playlist',{uid,limit:100,offset:0},data=>{
   if(!Array.isArray(data.playlist))throw Error()
   const groups={created:[],saved:[]}
   for(const p of data.playlist.slice(0,100)){
    const owner=idOf(p?.userId??p?.creator?.userId)
    if(owner===uid||(!owner&&p?.subscribed===false))groups.created.push(p)
    else if(owner||p?.subscribed===true)groups.saved.push(p)
    if(Array.isArray(p?.tags)){
     for(const rawTag of p.tags){
      const tag=nameOf(rawTag)
      if(!tag)continue
      if(LANG_TAGS.has(tag))playlistLangTags.push(normalizeLang(tag))
      else playlistTags.push(tag)
     }
    }
   }
   for(const [k,rows] of Object.entries(groups)){
    counts[k]=rows.length
    top[k]=names(rows.filter(p=>p.specialType!==5))
   }
  })
 }

 // All-time record: reuse in incremental mode; week & recent always refreshed
 let allErasOwn=[],allLangsOwn=[],allDatedOwn=0,allUndatedOwn=0
 for(const [key,type] of [['all',0],['week',1],['recent',null]]){
  if(key==='all'&&prev&&prev.counts?.all!=null){
   counts.all=prev.counts.all
   top.all=[...(prev.top?.all||[])]
   ids.all=[...(prev.ids?.all||[])]
   if(Array.isArray(prevCache.allEras)){allErasOwn=prevCache.allEras.slice();allEras.push(...allErasOwn)}
   if(Array.isArray(prevCache.allLangs)){allLangsOwn=prevCache.allLangs.slice();allLangs.push(...allLangsOwn)}
   allDatedOwn=Number(prevCache.allDated)||0
   allUndatedOwn=Number(prevCache.allUndated)||0
   datedTotal+=allDatedOwn
   undatedTotal+=allUndatedOwn
   reused.push('user_record_all')
   continue
  }
  const recent=type===null
  await sample([key],recent?'record_recent_song':'user_record',recent?{limit:100}:{uid,type},data=>{
   const rows=recent?data.data?.list:type?data.weekData:data.allData
   if(!Array.isArray(rows))throw Error()
   const result=songs(rows)
   ids[key]=result.ids;top[key]=result.top;counts[key]=result.ids.length
   artistMaps[key]=result.hits
   allEras.push(...result.eras)
   allLangs.push(...result.langs)
   datedTotal+=result.dated
   undatedTotal+=result.undated
   if(key==='all'){
    allErasOwn=result.eras;allLangsOwn=result.langs;allDatedOwn=result.dated;allUndatedOwn=result.undated
   }
  })
 }

 // Low-frequency subscriptions & recent playlists: reuse in incremental mode
 for(const [key,method] of [['recentLists','record_recent_playlist'],['artists','artist_sublist'],['albums','album_sublist']]){
  if(prev&&prev.counts?.[key]!=null){
   counts[key]=prev.counts[key]
   top[key]=[...(prev.top?.[key]||[])]
   reused.push(method)
   continue
  }
  await sample([key],method,{limit:50},data=>{
   const rows=key==='recentLists'?data.data?.list:data.data
   if(!Array.isArray(rows))throw Error()
   const limited=rows.slice(0,50)
   counts[key]=limited.length
   top[key]=names(limited.map(r=>r?.data??r))
  })
 }

 if(!Object.values(counts).some(n=>n!==null))throw Error()

 // Optional enrichment: style_preference (reuse in incremental mode if available)
 if(prev&&Array.isArray(prevCache.apiStyles)&&prevCache.apiStyles.length){
  apiStyles=prevCache.apiStyles.slice()
  reused.push('style_preference')
 }else{
  const styleOk=await sample([],'style_preference',{},data=>{
   apiStyles=extractStylePreference(data)
  },true)
  if(!styleOk)stylePrefFailed=true
 }

 // Optional enrichment: at most 1 batch song_detail call (<=100 IDs) when era data is scarce
 const enrichPool=[...new Set([...(ids.liked||[]).slice(0,60),...(ids.all||[]).slice(0,25),...(ids.recent||[]).slice(0,15)])].slice(0,100)
 let detailUsed=false
 if(datedTotal<15&&enrichPool.length&&options.enrichDetails!==false){
  const ok=await sample([],'song_detail',{ids:enrichPool.join(',')},data=>{
   if(!Array.isArray(data.songs))throw Error()
   const res=songs(data.songs)
   allEras.push(...res.eras)
   allLangs.push(...res.langs)
   datedTotal+=res.dated
   undatedTotal+=res.undated
   if(!artistMaps.liked)artistMaps.liked=res.hits
   detailUsed=true
  },true)
  if(!ok)gaps.push({field:'song_detail',label:'歌曲发行年代补齐',reason:'song_detail 接口未返回，年代统计仅基于排行/最近播放样本'})
 }

 // 1. Style analysis
 const styleScore=new Map()
 for(const item of apiStyles){
  const mapped=STYLE_MAP.find(([k])=>item.name.includes(k))?.[1]||item.name
  styleScore.set(mapped,(styleScore.get(mapped)||0)+Math.max(1,Math.round(item.weight)))
 }
 for(const tag of playlistTags){
  const mapped=STYLE_MAP.find(([k])=>tag.includes(k))?.[1]||tag
  styleScore.set(mapped,(styleScore.get(mapped)||0)+1)
 }
 const styleSource=apiStyles.length&&playlistTags.length?'网易云曲风偏好 + 歌单标签':apiStyles.length?'网易云曲风偏好':playlistTags.length?'自建与收藏歌单标签':null
 const styles={
  top:topEntries(styleScore,6),
  source:styleSource,
  acquisition:apiStyles.length?'real':playlistTags.length?'inferred':'unavailable'
 }
 if(!styles.top.length){
  gaps.push({field:'styles',label:'音乐风格',reason:stylePrefFailed?'曲风偏好接口暂不可用，且歌单未提供风格标签':'账号曲风接口与歌单均未返回风格标签'})
 }

 // 2. Language analysis (normalized)
 const langMap=countMap(playlistLangTags.map(normalizeLang))
 let langMethod=playlistLangTags.length?'歌单语种标签':null
 let langAcquisition=playlistLangTags.length?'real':'unavailable'
 if(allLangs.length){
  for(const l of allLangs){
   const norm=normalizeLang(l)
   if(norm)langMap.set(norm,(langMap.get(norm)||0)+1)
  }
  langMethod=playlistLangTags.length?'歌单标签 + 样本曲名字符估算':'样本曲名字符估算（接口未直接提供语种字段）'
  langAcquisition='inferred'
 }
 const languages={top:topEntries(langMap,4),method:langMethod,acquisition:langAcquisition}
 if(!languages.top.length){
  gaps.push({field:'languages',label:'语言偏好',reason:'歌单标签与歌曲样本均不足以判断语言分布'})
 }

 // 3. Era distribution
 const eraMap=countMap(allEras)
 const eras={
  distribution:topEntries(eraMap,5,allEras.length),
  known:allEras.length,
  unknown:undatedTotal,
  source:detailUsed?'排行/最近播放 + 喜欢样本详情':'排行/最近播放样本',
  acquisition:allEras.length?'real':'unavailable'
 }
 if(!eras.distribution.length){
  gaps.push({field:'eras',label:'年代分布',reason:'接口未返回歌曲发行时间（publishTime），无法统计年代'})
 }

 // 4. Collection tendency
 const likedSet=new Set(ids.liked||[])
 const allSet=new Set(ids.all||[])
 const allInLiked=ids.all?.length?ids.all.filter(id=>likedSet.has(id)).length:null
 const recentInLiked=ids.recent?.length?ids.recent.filter(id=>likedSet.has(id)).length:null
 const weekInAll=ids.week?.length&&ids.all?.length?ids.week.filter(id=>allSet.has(id)).length:null
 const collectionNotes=[]
 if(counts.created!=null&&counts.saved!=null){
  collectionNotes.push(`自建歌单 ${counts.created} 张、收藏歌单 ${counts.saved} 张`)
 }
 if(allInLiked!=null&&ids.all.length){
  collectionNotes.push(`累计常听样本中 ${Math.round(allInLiked*100/ids.all.length)}% 已加入红心喜欢`)
 }
 if(recentInLiked!=null&&ids.recent.length){
  collectionNotes.push(`最近播放样本中有 ${recentInLiked}/${ids.recent.length} 首在红心喜欢里`)
 }
 if(counts.artists!=null||counts.albums!=null){
  collectionNotes.push(`收藏歌手 ${counts.artists??'不可用'} 位、专辑 ${counts.albums??'不可用'} 张`)
 }
 const collection={
  likedInAllRate:allInLiked!=null&&ids.all.length?Math.round(allInLiked*100/ids.all.length):null,
  recentInLikedCount:recentInLiked,
  createdCount:counts.created,
  savedCount:counts.saved,
  summary:collectionNotes.join('；')
 }

 // 5. Long-term stable vs recent shift
 const longTermArtists=new Set([...(top.all||[]),...(top.artists||[])])
 const recentArtists=[...new Set([...(top.week||[]),...(top.recent||[])])]
 const stableArtists=recentArtists.filter(name=>longTermArtists.has(name))
 const recentRisingArtists=recentArtists.filter(name=>!longTermArtists.has(name)).slice(0,5)
 const stableParts=[]
 if(stableArtists.length)stableParts.push(`长期与近期重合常听歌手：${stableArtists.slice(0,4).join('、')}`)
 else if(top.all?.length)stableParts.push(`累计排行常听歌手：${top.all.slice(0,4).join('、')}`)
 if(styles.top.length)stableParts.push(`核心风格偏向 ${styles.top.slice(0,3).map(s=>s.name).join('、')}`)
 const recentParts=[]
 if(recentRisingArtists.length)recentParts.push(`近期新活跃歌手：${recentRisingArtists.slice(0,4).join('、')}`)
 if(weekInAll!=null&&ids.week.length){
  const ratio=Math.round(weekInAll*100/ids.week.length)
  recentParts.push(`周榜样本与累计榜重合 ${weekInAll}/${ids.week.length} 首（${ratio}%）`)
 }
 if(!recentParts.length&&counts.week===0&&counts.recent===0){
  gaps.push({field:'evolution',label:'近期兴趣变化',reason:'周榜与最近播放样本为空，暂无法对比近期变化'})
 }
 const evolution={
  stableArtists:stableArtists.length?stableArtists:(top.all||[]).slice(0,5),
  recentRisingArtists,
  weekInAllOverlap:weekInAll,
  stableSummary:stableParts.join('；'),
  recentSummary:recentParts.join('；'),
  acquisition:(stableParts.length||recentParts.length)?'inferred':'unavailable'
 }

 // Explicit gaps for failed upstream endpoints
 const failLabels={liked:'红心喜欢列表',created:'自建歌单',saved:'收藏歌单',all:'累计听歌排行',week:'最近一周排行',recent:'最近播放歌曲',recentLists:'最近播放歌单',artists:'收藏歌手',albums:'收藏专辑'}
 for(const key of failed){
  gaps.push({field:key,label:failLabels[key]||key,reason:'接口未返回或当前账号未开放权限'})
 }

 // Structured acquisition provenance per dimension (real / inferred / unavailable)
 const dimensions=[
  {key:'liked',label:'我喜欢的音乐',status:counts.liked!=null?'real':'unavailable',samples:counts.liked??0,detail:counts.liked!=null?`已获取 ${counts.liked} 首 ID`:'接口不可用'},
  {key:'playlists',label:'自建及收藏歌单',status:(counts.created!=null||counts.saved!=null)?'real':'unavailable',samples:(counts.created||0)+(counts.saved||0),detail:(counts.created!=null||counts.saved!=null)?`自建 ${counts.created??0} 张 · 收藏 ${counts.saved??0} 张`:'接口不可用'},
  {key:'recent',label:'最近播放记录',status:counts.recent!=null?'real':'unavailable',samples:counts.recent??0,detail:counts.recent!=null?`已采样 ${counts.recent} 首`:'接口不可用'},
  {key:'records',label:'听歌排行榜',status:(counts.all!=null||counts.week!=null)?'real':'unavailable',samples:(counts.all||0)+(counts.week||0),detail:(counts.all!=null||counts.week!=null)?`累计 ${counts.all??'不可用'} 首 · 近一周 ${counts.week??'不可用'} 首`:'接口不可用'},
  {key:'artists',label:'常听与收藏歌手',status:(counts.artists!=null||top.all?.length||top.recent?.length)?'real':'unavailable',samples:(counts.artists||0)+new Set([...(top.all||[]),...(top.recent||[])]).size,detail:counts.artists!=null?`收藏 ${counts.artists} 位 + 排行统计`:(top.all?.length?'来自听歌排行统计':'接口不可用')},
  {key:'styles',label:'音乐风格',status:styles.acquisition,samples:styles.top.reduce((s,x)=>s+x.count,0),detail:styles.source||'接口与歌单均未返回'},
  {key:'languages',label:'语言偏好',status:languages.acquisition,samples:languages.top.reduce((s,x)=>s+x.count,0),detail:languages.method||'样本不足'},
  {key:'eras',label:'发行年代',status:eras.acquisition,samples:eras.known,detail:eras.known?`${eras.known} 首已知 / ${eras.unknown} 首未知（${eras.source}）`:'无发行时间字段'},
  {key:'evolution',label:'长期偏好与近期变化',status:evolution.acquisition,samples:(counts.all||0)+(counts.week||0)+(counts.recent||0),detail:evolution.acquisition==='inferred'?'由累计排行、收藏与近期播放对比推断':'样本不足，无法对比'}
 ]

 const availableCore=CORE_FIELDS.filter(k=>counts[k]!=null).length
 const uniqueSongs=new Set([...(ids.liked||[]),...(ids.all||[]),...(ids.week||[]),...(ids.recent||[])]).size
 const completeness={
  availableCore,
  totalCore:CORE_FIELDS.length,
  percent:Math.round(availableCore*100/CORE_FIELDS.length),
  uniqueSongs,
  playlists:(counts.created||0)+(counts.saved||0)
 }

 const result={
  version:3,
  accountKey,
  time:Date.now(),
  updateMode:prev?'incremental':'full',
  reused,
  counts,
  top,
  ids,
  failed,
  styles,
  languages,
  eras,
  collection,
  evolution,
  dimensions,
  completeness,
  gaps,
  _cache:{
   playlistTags:playlistTags.slice(0,200),
   playlistLangTags:playlistLangTags.slice(0,100),
   apiStyles:apiStyles.slice(0,20),
   allEras:allErasOwn.slice(0,100),
   allLangs:allLangsOwn.slice(0,100),
   allDated:allDatedOwn,
   allUndated:allUndatedOwn
  }
 }
 result.tasteSummary=buildTasteSummary(result)
 result.gptSummary=buildGptSummary(result)
 return result
}

function hydratePortrait(parsed){
 if(!parsed||typeof parsed!=='object'||!parsed.time||!parsed.counts)return null
 // Normalize legacy language splits if present
 if(Array.isArray(parsed.languages?.top)){
  const merged=new Map()
  for(const item of parsed.languages.top){
   const k=normalizeLang(item?.name)
   if(!k)continue
   merged.set(k,(merged.get(k)||0)+(Number(item.count)||0))
  }
  const sum=[...merged.values()].reduce((a,b)=>a+b,0)
  if(sum>0){
   parsed.languages.top=[...merged.entries()]
    .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
    .slice(0,4)
    .map(([name,count])=>({name,count,share:Math.round(count*100/sum)}))
  }
 }
 if(!parsed.completeness){
  const availableCore=CORE_FIELDS.filter(k=>parsed.counts?.[k]!=null).length
  const uniqueSongs=new Set([...(parsed.ids?.liked||[]),...(parsed.ids?.all||[]),...(parsed.ids?.week||[]),...(parsed.ids?.recent||[])]).size
  parsed.completeness={availableCore,totalCore:CORE_FIELDS.length,percent:Math.round(availableCore*100/CORE_FIELDS.length),uniqueSongs,playlists:(parsed.counts?.created||0)+(parsed.counts?.saved||0)}
 }
 if(!parsed.dimensions){
  const c=parsed.counts||{}
  parsed.dimensions=[
   {key:'liked',label:'我喜欢的音乐',status:c.liked!=null?'real':'unavailable',samples:c.liked??0,detail:c.liked!=null?`已获取 ${c.liked} 首 ID`:'接口不可用'},
   {key:'playlists',label:'自建及收藏歌单',status:(c.created!=null||c.saved!=null)?'real':'unavailable',samples:(c.created||0)+(c.saved||0),detail:`自建 ${c.created??0} 张 · 收藏 ${c.saved??0} 张`},
   {key:'recent',label:'最近播放记录',status:c.recent!=null?'real':'unavailable',samples:c.recent??0,detail:c.recent!=null?`已采样 ${c.recent} 首`:'接口不可用'},
   {key:'records',label:'听歌排行榜',status:(c.all!=null||c.week!=null)?'real':'unavailable',samples:(c.all||0)+(c.week||0),detail:`累计 ${c.all??'不可用'} 首 · 近一周 ${c.week??'不可用'} 首`},
   {key:'artists',label:'常听与收藏歌手',status:(c.artists!=null||parsed.top?.all?.length)?'real':'unavailable',samples:c.artists||0,detail:c.artists!=null?`收藏 ${c.artists} 位 + 排行统计`:'排行统计'},
   {key:'styles',label:'音乐风格',status:parsed.styles?.top?.length?(parsed.styles.source?.includes('曲风偏好')?'real':'inferred'):'unavailable',samples:(parsed.styles?.top||[]).reduce((s,x)=>s+(x.count||0),0),detail:parsed.styles?.source||'不可用'},
   {key:'languages',label:'语言偏好',status:parsed.languages?.top?.length?'inferred':'unavailable',samples:(parsed.languages?.top||[]).reduce((s,x)=>s+(x.count||0),0),detail:parsed.languages?.method||'估算'},
   {key:'eras',label:'发行年代',status:parsed.eras?.known?'real':'unavailable',samples:parsed.eras?.known||0,detail:parsed.eras?.known?`${parsed.eras.known} 首已知`:'不可用'},
   {key:'evolution',label:'长期偏好与近期变化',status:(parsed.evolution?.stableSummary||parsed.evolution?.recentSummary)?'inferred':'unavailable',samples:(c.all||0)+(c.week||0)+(c.recent||0),detail:'由累计排行与近期播放对比推断'}
  ]
 }
 if(!parsed.tasteSummary)parsed.tasteSummary=buildTasteSummary(parsed)
 parsed.gptSummary=buildGptSummary(parsed)
 return parsed
}

export function stripInternalCache(data){
 if(!data||typeof data!=='object')return null
 const {_cache,...publicView}=data
 return publicView
}

export function createPortraitStore(filePath){
 function readContainer(){
  if(!filePath||!existsSync(filePath))return {version:3,activeAccount:null,accounts:{},tabBindings:{}}
  try{
   const parsed=JSON.parse(readFileSync(filePath,'utf8'))
   if(!parsed||typeof parsed!=='object')return {version:3,activeAccount:null,accounts:{},tabBindings:{}}
   if(parsed.version===3&&parsed.accounts&&typeof parsed.accounts==='object'){
    return {
     version:3,
     activeAccount:parsed.activeAccount||null,
     accounts:parsed.accounts,
     tabBindings:parsed.tabBindings&&typeof parsed.tabBindings==='object'?parsed.tabBindings:{}
    }
   }
   // Migrate legacy single-portrait v2 format (do not auto-expose as active until authenticated)
   const hydrated=hydratePortrait(parsed)
   if(!hydrated)return {version:3,activeAccount:null,accounts:{},tabBindings:{}}
   const key=hydrated.accountKey||'legacy'
   return {version:3,activeAccount:null,accounts:{[key]:hydrated},tabBindings:{}}
  }catch{
   return {version:3,activeAccount:null,accounts:{},tabBindings:{}}
  }
 }
 function writeContainer(container){
  if(!filePath)return false
  try{
   writeFileSync(filePath,JSON.stringify(container,null,2),{mode:0o600})
   return true
  }catch{return false}
 }
 return {
  load(accountKey){
   const c=readContainer()
   const key=accountKey??c.activeAccount
   if(!key||!c.accounts[key])return null
   return hydratePortrait(c.accounts[key])
  },
  activeAccount(){
   return readContainer().activeAccount||null
  },
  setActiveAccount(accountKey){
   const c=readContainer()
   c.activeAccount=accountKey||null
   return writeContainer(c)
  },
  accountForTab(tab){
   const tk=hashTabKey(tab)
   if(!tk)return null
   const c=readContainer()
   const acct=c.tabBindings[tk]||null
   return acct&&c.accounts[acct]?acct:null
  },
  bindTab(tab,accountKey){
   const tk=hashTabKey(tab)
   if(!tk||!accountKey)return false
   const c=readContainer()
   c.tabBindings[tk]=accountKey
   c.activeAccount=accountKey
   return writeContainer(c)
  },
  unbindTab(tab){
   const c=readContainer()
   const tk=hashTabKey(tab)
   if(tk)delete c.tabBindings[tk]
   c.activeAccount=null
   return writeContainer(c)
  },
  listAccounts(){
   return Object.keys(readContainer().accounts)
  },
  save(data,accountKey){
   if(!filePath||!data)return false
   const c=readContainer()
   const key=accountKey||data.accountKey||'legacy'
   c.accounts[key]=data
   c.activeAccount=key
   return writeContainer(c)
  },
  clear(accountKey){
   if(!filePath)return true
   const c=readContainer()
   const key=accountKey||c.activeAccount
   if(!key){
    try{rmSync(filePath,{force:true});return true}catch{return false}
   }
   delete c.accounts[key]
   for(const [tk,ak] of Object.entries(c.tabBindings))if(ak===key)delete c.tabBindings[tk]
   if(c.activeAccount===key)c.activeAccount=null
   if(!Object.keys(c.accounts).length){
    try{rmSync(filePath,{force:true});return true}catch{return false}
   }
   return writeContainer(c)
  }
 }
}
