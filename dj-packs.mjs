import fs from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'

export const directory=join(homedir(),process.platform==='darwin'?'Library/Application Support':'.config','Raven FM','DJs')
export const packId=id=>typeof id==='string'&&/^local-[a-z0-9-]{1,32}$/.test(id)
export function parsePack(raw){
 function check(ok){if(!ok)throw Error('无效的 DJ 扩展包')}
 check(Buffer.byteLength(raw)<=1048576)
 const {version,id,name,greeting,zh,en,voice='kuro',palette,frames,motion,quips,recordings}=JSON.parse(raw)
 check(version===1&&packId(id)&&['kuro','mochi','vivian','edge-female'].includes(voice))
 check(typeof name==='string'&&/^[\p{L}\p{N}_-]{1,12}$/u.test(name)&&!/^(kuro|mochi)$/i.test(name))
 for(const s of [zh,en,greeting])check(typeof s==='string'&&s.trim()&&s.length<= (s===greeting?80:1200)&&!/[<>\x00-\x1f]/.test(s))
 check(palette&&Object.entries(palette).every(([k,v])=>/^[a-zA-Z0-9]$/.test(k)&&typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)))
 function grid(rows){
  check(Array.isArray(rows)&&rows.length>=4&&rows.length<=57)
  check(rows.every(s=>typeof s==='string'&&s.length===rows[0].length&&s.length>=4&&s.length<=57&&[...s].every(c=>c==='.'||Object.hasOwn(palette,c))))
  check(/[^.]/.test(rows.join('')))
  return rows
 }
 const sprites={sit:grid(frames.sit)}
 for(const k of ['blink','happy','open','sleep','space','dj','chair','icon'])sprites[k]=grid(frames[k]??sprites.sit)
 sprites.walk=frames.walk??Array(4).fill(sprites.sit)
 check(Array.isArray(sprites.walk)&&sprites.walk.length===4)
 sprites.walk.forEach(grid)
 const extra={}
 if(motion!==undefined){
  extra.motion={}
  for(const k of ['sit','walk','loaf','flat','curl','sleep','belly','stretch','yawn','side','held','peek','happy','dj']){
   const sequence=motion[k]
   check(Array.isArray(sequence)&&sequence.length>0&&sequence.length<=32)
   extra.motion[k]=sequence.map(grid)
  }
 }
 if(quips!==undefined){
  check(Array.isArray(quips)&&quips.length>=2&&quips.length<=10)
  extra.quips=quips.map(pair=>{
   check(Array.isArray(pair)&&pair.length===2&&pair.every(s=>typeof s==='string'&&s.trim()&&s.length<=100&&!/[<>]/.test(s)))
   return {zh:pair[0],en:pair[1]}
  })
 }
 if(recordings!==undefined){
  check(Array.isArray(recordings)&&recordings.length===extra.quips?.length)
  extra.recordings=recordings.map((pair,i)=>{
   check(Array.isArray(pair)&&pair.length===2)
   return pair.map((audio,j)=>{
    check(typeof audio==='string'&&audio.length<=131072)
    const bytes=Buffer.from(audio,'base64')
    check(bytes.length>=128&&bytes.toString('base64')===audio)
    check(bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224))
    const path='/dj-clips/'+id+'/'+i+'-'+j+'.mp3'
    extra.quips[i][j?'enFile':'zhFile']=path
    return {path,bytes}
   })
  })
 }
 return {version,id,name,greeting,zh,en,voice,palette,frames:sprites,...extra}
}
export function loadPacks(root){
 const result=new Map()
 try{
  for(const file of fs.readdirSync(root).sort()){
   if(!file.endsWith('.json')||!packId(file.slice(0,-5)))continue
   try{
    const path=join(root,file),stat=fs.lstatSync(path)
    if(!stat.isFile()||stat.size>1048576)continue
    const p=parsePack(fs.readFileSync(path,'utf8'))
    if(file===p.id+'.json')result.set(p.id,p)
   }catch{console.warn('已跳过损坏的 DJ 包',file)}
  }
 }catch(e){if(e.code!=='ENOENT')console.warn('无法读取本地 DJ 目录')}
 return result
}
export const packs=loadPacks(directory)
export const allowedDJ=id=>id==='kuro'||id==='mochi'||packs.has(id)
export const publicPacks=()=>JSON.stringify([...packs.values()].map(({zh,en,recordings,...view})=>view)).replaceAll('<','\\u003c')
