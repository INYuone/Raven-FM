// One pending or active session, bound to the browser that started the scan.
export function account(store){
 let current=null,timer
 function clear(){
 clearTimeout(timer)
 if(current){current.key=null;current.cookie=null}
 current=null
 }
 function expire(ms){clearTimeout(timer);timer=setTimeout(clear,ms);timer.unref()}
 function own(tab){return !!tab&&current?.tab===tab}
 function credentials(tab){return own(tab)?current.cookie:null}
 async function run(action,tab,api,send){
 if(!/^[0-9a-f-]{36}$/.test(tab||''))return send(400,{message:'请刷新电台后重新连接。'})
 if(action==='restore'){
 if(current&&!own(tab))return send(200,{state:'off'})
 if(!current){
 try{
 const value=store?.get(tab)
 if(value)current={tab,cookie:{MUSIC_U:value},saved:true}
 }catch{return send(503,{message:'钥匙串暂不可用，请允许访问后重试。'})}
 }
 return send(200,{state:credentials(tab)?'connected':'off',saved:!!current?.saved})
 }
 if(action==='disconnect'||action==='cancel'){
 if(action==='cancel'&&credentials(tab))return send(200,{state:'connected',saved:!!current.saved})
 if(own(tab))clear()
 if(action==='disconnect'){
 try{store?.remove(tab)}catch{return send(503,{message:'未确认清除钥匙串，请再次断开。'})}
 }
 return send(200,{state:'off'})
 }
 const options={timeout:10000,randomCNIP:false}
 if(action==='qr'){
 if(current?.cookie||current&&!own(tab))return send(409,{message:'另一页面已发起连接。请在原页面断开，或重启本机服务。'})
 clear()
 const attempt=current={tab}
 expire(120000)
 try{
 const res=await api.login_qr_key(options)
 const data=res.body?.data
 if(data?.code!==200||!data.unikey)throw {code:data?.code??res.body?.code}
 if(current!==attempt)return send(200,{state:'expired'})
 attempt.key=data.unikey
 const qr=await api.login_qr_create({key:attempt.key,qrimg:true})
 const image=qr.body?.data?.qrimg
 if(!image?.startsWith('data:image/png;base64,'))throw Error()
 if(current!==attempt)return send(200,{state:'expired'})
 return send(200,{state:'waiting',image})
 }catch(e){if(current===attempt)clear();throw e}
 }
 if(!own(tab))return send(200,{state:'expired'})
 if(current.cookie)return send(200,{state:'connected',saved:!!current.saved})
 const attempt=current
 if(!attempt.key)return send(200,{state:'expired'})
 const result=await api.login_qr_check({...options,key:attempt.key})
 if(current!==attempt)return send(200,{state:'expired'})
 const code=Number(result.body?.code)
 if(code===801||code===802)return send(200,{state:code===801?'waiting':'confirm'})
 if(code===803){
 const value=(result.cookie||[]).find(v=>v.startsWith('MUSIC_U='))?.split(';')[0].slice(8)
 if(value&&!/[\s;\r\n]/.test(value)){
 attempt.cookie={MUSIC_U:value}
 attempt.key=null
 clearTimeout(timer)
 try{if(store){store.put(tab,value);attempt.saved=true}}catch{attempt.saved=false}
 return send(200,{state:'connected',saved:!!attempt.saved})
 }
 }
 clear()
 if(code===800)return send(200,{state:'expired'})
 throw {code}
 }
 function expireLogin(tab){
 if(!own(tab))return
 clear()
 try{store?.remove(tab)}catch{}
 }
 return {run,credentials,clear,expireLogin}
}
