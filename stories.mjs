// Download one public catalogue, never send the listener's queries or library.
import {parseStringPromise} from 'xml2js'
const normalize=s=>String(s||'').normalize('NFKC').trim().toLowerCase().replaceAll('’',"'").replace(/\s+/g,' ')
const key=(artist,title)=>JSON.stringify([normalize(artist),normalize(title)])
export async function readStories(xml){
 if(xml.length>4000000||/<!DOCTYPE/i.test(xml))throw Error('Unexpected feed')
 const entries=(await parseStringPromise(xml)).rss.channel[0].item
 const index=new Map()
 for(const entry of entries){
  const parts=entry.title?.[0]?.split(' - ')
  const html=entry.description?.[0]||''
  const slug=html.match(/https?:\/\/(?:www\.)?songexploder\.net\/([a-z0-9-]+)\/?(?=["'\s<])/i)?.[1]
  if(parts?.length!==2||!slug)continue
  const plain=html.replace(/<[^>]+>/g,' ').replaceAll('&amp;','&').replaceAll('&#39;',"'").replace(/\s+/g,' ').trim()
  const facts=plain.slice(0,350).match(/^.{20,350}[.!?](?=\s|$)/)?.[0]
  if(!facts||/https?:|sponsor|subscribe|advertis/i.test(facts))continue
  const id=key(...parts)
  if(!index.has(id))index.set(id,{facts,url:'https://songexploder.net/'+slug})
 }
 return index
}
let loading,expires=0,catalogue=new Map()
async function refresh(){
 const response=await fetch('https://feed.songexploder.net/SongExploder',{signal:AbortSignal.timeout(10000),redirect:'error'})
 if(!response.ok)throw Error('Feed unavailable')
 const chunks=[]
 let size=0
 for await(const chunk of response.body){
  size+=chunk.length
  if(size>4000000)throw Error('Large feed')
  chunks.push(chunk)
 }
 const index=await readStories(Buffer.concat(chunks).toString())
 if(index.size)catalogue=index
 expires=Date.now()+86400000
}
export function matchStories(tracks,index){
 const sources=[]
 for(const track of tracks){
  if(!track?.title||!track.artist||track.verifiedStory||track.skipStory)continue
  const hit=index.get(key(track.artist,track.title))
  if(!hit)continue
  track.verifiedStory=hit.facts
  sources.push({title:track.title,artist:track.artist,url:hit.url})
 }
 return sources
}
export async function research(data){
 const tracks=data.mode==='show'?data.candidates:[data.track]
 if(!Array.isArray(tracks)||tracks.length>16||!tracks.some(t=>t?.artist&&t.title&&!t.verifiedStory&&!t.skipStory))return []
 if(Date.now()>expires){
  loading??=refresh().catch(()=>{expires=Date.now()+300000}).finally(()=>{loading=null})
 }
 return matchStories(tracks,catalogue)
}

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
export function interviewStory(track){
 return catalogue.get(key(track.artist,track.title))||null
}
