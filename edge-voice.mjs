import {randomBytes} from 'node:crypto'
import tls from 'node:tls'

const HOST='speech.platform.bing.com'
const PATH='/consumer/speech/synthesize/readaloud/edge/v1'
const TOKEN='6A5AA1D4EAFF4E9FB37E23D68491D6F4'
const CHROMIUM='143.0.3650.75'
const MAJOR='143'
const SEC_VER='2-'+CHROMIUM
export const EDGE_MOCHI_EN_VOICE='en-US-AndrewNeural'
export const EDGE_EN_VOICE='en-US-BrianNeural'

const WIN_EPOCH=11644473600
const U32=x=>x>>>0
const rotr=(x,n)=>(x>>>n)|(x<<(32-n))
const rol16=x=>((x<<16)|(x>>>16))>>>0
const sigma0=x=>(rotr(x,7)^rotr(x,18)^(x>>>3))>>>0
const sigma1=x=>(rotr(x,17)^rotr(x,19)^(x>>>10))>>>0

const SHA_INIT=[0x6A09E667,0xBB67AE85,0x3C6EF372,0xA54FF53A,0x510E527F,0x9B05688C,0x1F83D9AB,0x5BE0CD19]
const SHA_STATE=[0xFD9FBEA2,0x91243CE7,0xBE499094,0xCD2E1E0A,0x6C006F49,0x04BD35AB,0xFEB0A7E4,0x03EFFBD2]
const SHA_SCHED=[0xEB24BF9E,0x1558691F,0xA0C09EE2,0x0CFA32BA,0xA622EE8C,0xD1DD9491,0xC0DD25A0,0xF9E70AB6,0xF0C31573,0x7058CE4E,0x7188E606,0x00E5AB33,0xD258B060,0x72766564]
const SHA_K=[
 0x428A2F98,0x71374491,0xB5C0FBCF,0xE9B5DBA5,0x3956C25B,0x59F111F1,0x923F82A4,0xAB1C5ED5,
 0xD807AA98,0x12835B01,0x243185BE,0x550C7DC3,0x72BE5D74,0x80DEB1FE,0x9BDC06A7,0xC19BF174,
 0xE49B69C1,0xEFBE4786,0x0FC19DC6,0x240CA1CC,0x2DE92C6F,0x4A7484AA,0x5CB0A9DC,0x76F988DA,
 0x983E5152,0xA831C66D,0xB00327C8,0xBF597FC7,0xC6E00BF3,0xD5A79147,0x06CA6351,0x14292967,
 0x27B70A85,0x2E1B2138,0x4D2C6DFC,0x53380D13,0x650A7354,0x766A0ABB,0x81C2C92E,0x92722C85,
 0xA2BFE8A1,0xA81A664B,0xC24B8B70,0xC76C51A3,0xD192E819,0xD6990624,0xF40E3585,0x106AA070,
 0x19A4C116,0x1E376C08,0x2748774C,0x34B0BCB5,0x391C0CB3,0x4ED8AA4A,0x5B9CCA4F,0x682E6FF3,
 0x748F82EE,0x78A5636F,0x84C87814,0x8CC70208,0x90BEFFFA,0xA4506CEB,0xBEF9A3F7,0xC67178F2
]
const SHA_ADJ=0xC9DC06A7
const SHA_K_BLK=[...SHA_K.slice(0,14),SHA_ADJ,...SHA_K.slice(15)]
const CS_COEF=[
 [0xE82E91B1,0xB32700D0],[0x44DE24C6,0x88DFF51D],[0x3BEB65BC,0x29514038],[0xC89C5933,0xB328CBDF],
 [0x8D1EC211,0xD405B4D5],[0x314EF5D5,0x26E55F3C],[0xE92491B1,0x607801C6],[0xF0A5B9D5,0x82B2C1FB],
 [0x06064CF3,0xFA51A3DA],[0xDA79FA60,0x207CC464],[0xBED20560,0x3C3C74F3],[0x89F9C9F8,0xD2D14B61],
 [0x35FA38C6,0xBB04A2C1],[0xCB49E3C6,0xC5626167]
]

function expandSchedule(w,start=16){
 for(let i=start;i<64;i++)w[i]=U32(sigma1(w[i-2])+w[i-7]+sigma0(w[i-15])+w[i-16])
}
function shaRounds(st,w,first=0){
 let [a,b,c,d,e,f,g,h]=st
 const K=first===14?SHA_K_BLK:SHA_K
 for(let i=first;i<64;i++){
  const s1=(rotr(e,6)^rotr(e,11)^rotr(e,25))>>>0
  const ch=(g^(e&(f^g)))>>>0
  const t1=U32(h+s1+ch+K[i]+w[i])
  const s0=(rotr(a,2)^rotr(a,13)^rotr(a,22))>>>0
  const maj=((a&b)|(c&(a|b)))>>>0
  const t2=U32(s0+maj)
  h=g;g=f;f=e;e=U32(d+t1);d=c;c=b;b=a;a=U32(t1+t2)
 }
 return [a,b,c,d,e,f,g,h]
}
function shaInit(prefix){
 const w=new Array(64).fill(0)
 w[14]=((prefix[0]<<16)|(prefix[1]<<8)|prefix[2])>>>0
 w[15]=((prefix[3]<<24)|(prefix[4]<<16)|(prefix[5]<<8)|prefix[6])>>>0
 for(let i=16;i<30;i++){
  let v=SHA_SCHED[i-16]
  if(i-2>=14)v=U32(v+(i===16?(sigma1(w[i-2])^0x000B92C0)>>>0:sigma1(w[i-2])))
  if(i-7>=14)v=U32(v+w[i-7])
  if(i-15>=14)v=U32(v+(i===29?(sigma0(w[i-15])^0x059C0B80)>>>0:sigma0(w[i-15])))
  w[i]=v
 }
 w[30]=U32(sigma1(w[28])+w[23]+sigma0(w[15])+w[14]+SHA_ADJ-SHA_K[14])
 expandSchedule(w,31)
 const wk=shaRounds(SHA_STATE,w,14)
 return SHA_INIT.map((x,i)=>U32(x+wk[i]))
}
function shaDigest(data){
 const len=57+data.length
 const padZero=(55-(len%64)+64)%64
 const rest=data.subarray(7)
 const padded=Buffer.alloc(rest.length+1+padZero+8)
 rest.copy(padded,0)
 padded[rest.length]=0x80
 padded.writeBigUInt64BE(BigInt(len)*8n,padded.length-8)
 let st=shaInit(data.subarray(0,7))
 for(let off=0;off<padded.length;off+=64){
  const w=new Array(64)
  for(let i=0;i<16;i++)w[i]=padded.readUInt32BE(off+i*4)
  expandSchedule(w,16)
  const wk=shaRounds(st,w,0)
  st=st.map((x,i)=>U32(x+wk[i]))
 }
 const out=Buffer.alloc(32)
 st.forEach((x,i)=>out.writeUInt32BE(x,i*4))
 return out
}
function cs64Digest(data,digest){
 const keyA=(digest.readUInt32LE(0)|1)>>>0
 const keyB=(digest.readUInt32LE(4)|1)>>>0
 const fA=Math.imul(keyA,0x82893933)>>>0
 const fB=Math.imul(keyB,0x82893933)>>>0
 const terms=[],offsets=[]
 CS_COEF.forEach(([c,o],i)=>{terms.push(Math.imul(c,i%2?fB:fA)>>>0);offsets.push(o)})
 const raw=Buffer.concat([Buffer.from([0]),data])
 const pad=(4-(raw.length%4))%4
 const buf=pad?Buffer.concat([raw,Buffer.alloc(pad)]):raw
 const words=[]
 for(let i=0;i<buf.length;i+=4)words.push(buf.readUInt32LE(i))
 if(words.length%2)words.push(0)
 words.forEach((w,i)=>{
  let t=Math.imul(w,i%2?keyB:keyA)>>>0
  let o=Math.imul(rol16(w),i%2?0xC31713DB:0xEF0569FB)>>>0
  if(i===0){t=U32(t+(Math.imul(0xF2F90B1A,fA)>>>0));o=U32(o+0x0B1A0000)}
  terms.push(t);offsets.push(o)
 })
 let swapAcc=0,swapLast=0,state=0,acc=0
 for(let i=0;i<terms.length;i+=2){
  const x=terms[i],y=terms[i+1]
  let t=rol16(U32(offsets[i]+x))
  let q=Math.imul(t,0x76F50F34)>>>0
  swapAcc=U32(swapAcc+U32(Math.imul(rol16(q),0xC3EFEA97)+q))
  t=rol16(U32(offsets[i+1]+y))
  q=Math.imul(t,0x1881CE3C)>>>0
  swapLast=U32(Math.imul(rol16(q),0x35BD1EC9)+q)
  swapAcc=U32(swapAcc+swapLast)

  state=U32(Math.imul(state,keyA)+x)
  state=Math.imul(rol16(state),0xCF98B111)>>>0
  state=Math.imul(rol16(state),0x87085B9F)>>>0
  state=Math.imul(rol16(state),0x12CEB96D)>>>0
  state=Math.imul(rol16(state),0x257E1D83)>>>0
  acc=U32(acc+state)
  t=U32(Math.imul(state,keyB)+y)
  t=Math.imul(rol16(t),0xA27416F5)>>>0
  t=Math.imul(rol16(t),0xD38396FF)>>>0
  state=Math.imul(rol16(Math.imul(rol16(t),0x7C932B89)>>>0),0xBFA49F69)>>>0
  acc=U32(acc+state)
 }
 const out=Buffer.alloc(8)
 out.writeUInt32LE((swapLast^state)>>>0,0)
 out.writeUInt32LE((swapAcc^acc)>>>0,4)
 return out.toString('hex').toUpperCase()
}

let clockSkew=0
export function generateSecMsGec(unixSec=Date.now()/1000+clockSkew){
 let ticks=Math.floor(unixSec)+WIN_EPOCH
 ticks-=ticks%300
 const data=Buffer.from((BigInt(ticks)*10000000n).toString()+TOKEN,'ascii')
 const dig=shaDigest(data)
 return cs64Digest(data,dig)+'-'+dig.toString('hex').toUpperCase()
}

function escapeXml(s){
 return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')
}
function wsFrame(text){
 const payload=Buffer.from(text,'utf8')
 const mask=randomBytes(4)
 const hdr=payload.length<126
  ?Buffer.from([0x81,0x80|payload.length])
  :Buffer.from([0x81,0x80|126,(payload.length>>8)&255,payload.length&255])
 const masked=Buffer.alloc(payload.length)
 for(let i=0;i<payload.length;i++)masked[i]=payload[i]^mask[i&3]
 return Buffer.concat([hdr,mask,masked])
}

function connectOnce(text,voice,signal,timeoutMs){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(Object.assign(new Error('aborted'),{name:'AbortError',code:'ABORT_ERR'}))
  const reqId=randomBytes(16).toString('hex')
  const muid=randomBytes(16).toString('hex').toUpperCase()
  const wsKey=randomBytes(16).toString('base64')
  const query=`TrustedClientToken=${TOKEN}&ConnectionId=${reqId}&Sec-MS-GEC=${generateSecMsGec()}&Sec-MS-GEC-Version=${SEC_VER}`
  const sock=tls.connect({host:HOST,port:443,servername:HOST})
  let done=false,upgraded=false,buf=Buffer.alloc(0)
  const audio=[]
  const finish=(err,val)=>{
   if(done)return
   done=true
   clearTimeout(timer)
   signal?.removeEventListener('abort',onAbort)
   sock.destroy()
   err?reject(err):resolve(val)
  }
  const onAbort=()=>finish(Object.assign(new Error('aborted'),{name:'AbortError',code:'ABORT_ERR'}))
  signal?.addEventListener('abort',onAbort,{once:true})
  const timer=setTimeout(()=>finish(new Error('edge tts timeout')),timeoutMs)
  timer.unref?.()

  sock.on('error',err=>finish(err))
  sock.on('secureConnect',()=>{
   const req=[
    `GET ${PATH}?${query} HTTP/1.1`,
    `Host: ${HOST}`,
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Key: ${wsKey}`,
    'Sec-WebSocket-Version: 13',
    'Pragma: no-cache',
    'Cache-Control: no-cache',
    'Origin: chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
    `User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${MAJOR}.0.0.0 Safari/537.36 Edg/${MAJOR}.0.0.0`,
    `Cookie: muid=${muid};`,
    '\r\n'
   ].join('\r\n')
   sock.write(req)
  })
  sock.on('data',chunk=>{
   buf=Buffer.concat([buf,chunk])
   if(!upgraded){
    const idx=buf.indexOf('\r\n\r\n')
    if(idx<0)return
    const head=buf.subarray(0,idx).toString('latin1')
    buf=buf.subarray(idx+4)
    if(!head.startsWith('HTTP/1.1 101')){
     const dm=head.match(/\r\nDate:\s*([^\r\n]+)/i)
     return finish(Object.assign(new Error('edge handshake failed: '+head.split('\r\n')[0]),{serverDate:dm?.[1]}))
    }
    upgraded=true
    const ts=new Date().toUTCString()
    sock.write(wsFrame(`X-Timestamp:${ts}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`))
    const ssml=`<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${voice.startsWith("zh-")?"zh-CN":"en-US"}'><voice name='${voice}'><prosody pitch='+0Hz' rate='+0%' volume='+0%'>${escapeXml(text)}</prosody></voice></speak>`
    sock.write(wsFrame(`X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${ts}Z\r\nPath:ssml\r\n\r\n${ssml}`))
   }
   while(buf.length>=2){
    const op=buf[0]&0x0f
    let len=buf[1]&0x7f,off=2
    if(len===126){if(buf.length<4)return;len=buf.readUInt16BE(2);off=4}
    else if(len===127){if(buf.length<10)return;len=Number(buf.readBigUInt64BE(2));off=10}
    if(buf.length<off+len)return
    const body=buf.subarray(off,off+len)
    buf=buf.subarray(off+len)
    if(op===0x8)return finish(audio.length?null:new Error('edge closed empty'),Buffer.concat(audio))
    if(op===0x2&&body.length>2){
     const hlen=body.readUInt16BE(0)
     if(hlen+2<body.length)audio.push(body.subarray(hlen+2))
    }else if(op===0x1){
     if(body.toString('utf8').includes('Path:turn.end')){
      const out=Buffer.concat(audio)
      return finish(out.length<128?new Error('empty edge audio'):null,out)
     }
    }
   }
  })
  sock.on('close',()=>{if(!done)finish(audio.length>=128?null:new Error('edge socket closed'),Buffer.concat(audio))})
 })
}

export async function synthesizeEdgeEnglish(text,signal,{voice=EDGE_EN_VOICE,timeoutMs=15000}={}){
 try{
  return await connectOnce(text,voice,signal,timeoutMs)
 }catch(err){
  if(err?.serverDate&&!signal?.aborted){
   const srv=Date.parse(err.serverDate)
   if(Number.isFinite(srv)){
    clockSkew=(srv-Date.now())/1000
    return await connectOnce(text,voice,signal,timeoutMs)
   }
  }
  throw err
 }
}
