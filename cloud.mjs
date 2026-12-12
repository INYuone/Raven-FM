export function gateway(load,record=()=>{}){
 let busy=false,blocked=false
 const events=[]
 function note(stage,result){
 const event={time:new Date().toISOString(),stage,result}
 events.push(event);if(events.length>30)events.shift()
 try{record(event)}catch{}
 }
 function handleStatus(){return blocked}
 async function handle(path,send){
 const match=/^\/music\/(sync|play\/\d{1,16})$/.exec(path)
 const fail=(code,message)=>send(code,{message})
 if(!match)return fail(404,'未知操作')
 if(blocked){note('local','paused');return send(429,{source:'local',message:'本机已暂停，本次没有请求网易云。'})}
 if(busy)return fail(409,'有请求正在进行，请稍后再点。')
 busy=true
 let stage="module"
 try{
 const api=await load()
 async function call(method,params){
 stage=method
 const response=await api[method](params)
 if(response.body?.code!==200)throw response
 if(method!=='song_url_v1')note(stage,'ok')
 return response.body
 }
 if(match[1]==='sync'){
 const {playlist:p}=await call('playlist_detail',{id:70679657})
 const map=new Map(),ids=[...new Set((p.trackIds?.length?p.trackIds:p.tracks||[]).map(s=>String(s.id)).filter(id=>/^\d{1,16}$/.test(id)))]
 function add(s){if(s.name)map.set(String(s.id),{id:String(s.id),title:s.name,artist:(s.ar||s.artists||[]).map(x=>x.name).join(' / ')})}
 for(const song of p.tracks||[])add(song)
 const missing=ids.filter(id=>!map.has(id))
 for(let n=0;n<missing.length;n+=100){
 const {songs}=await call('song_detail',{ids:missing.slice(n,n+100).join(',')})
 for(const s of songs||[])add(s)
 }
 const songs=ids.map(id=>map.get(id)).filter(Boolean)
 if(!songs.length)return fail(422,'未读到曲名，原歌单仍保留。')
 return send(200,{songs,total:p.trackCount??ids.length})
 }
 const id=match[1].slice(5)
 const {data}=await call('song_url_v1',{id,level:'standard'})
 const item=data?.[0]
 if(Number(item?.code)===-460)throw {code:-460}
 if(!item?.url||item.freeTrialInfo||String(item.id)!==id){note(stage,item?.freeTrialInfo?'trial':'no_url');return fail(403,'此曲无匿名完整播放地址或仅支持试听。请换歌或在网易云打开。')}
 stage='audio_host';const u=new URL(item.url)
 if(!/^https?:$/.test(u.protocol)||!u.hostname.endsWith('.music.126.net')||u.port||u.username||u.password){note(stage,'invalid');return fail(422,'未识别音频来源。')}
 u.protocol='https:'
 note('song_url_v1','url_ready');return send(200,{url:u.href})
 }catch(e){
 const code=e?.body?.code??e?.response?.data?.code??e?.code
 if(Number(code)===-460){blocked=true;note(stage,'-460');return send(429,{source:'upstream',stage,message:'网易云在 '+stage+' 返回 -460。本次服务已暂停在线访问。'})}
 note(stage,['ENOTFOUND','ECONNREFUSED','ETIMEDOUT','EPERM'].includes(code)?code:'failed');return fail(502,'网易云请求失败，已保留原歌单。请检查网络和安装状态。')
 }finally{busy=false}
 }
 handle.events=()=>events.slice()
 handle.blocked=handleStatus
 return handle
}
