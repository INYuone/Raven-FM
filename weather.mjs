// Only the city query and public city coordinates go to Open-Meteo.
export function weatherService(request=fetch,clock=Date.now){
 let cache,pending
 const peek=city=>cache?.city===city&&cache.until>clock()?cache.value:null
 async function load(city){
  const signal=AbortSignal.timeout(2000)
  async function get(url){
   const res=await request(url,{signal,redirect:'error'})
   if(!res.ok)throw Error()
   return res.json()
  }
  const geo=await get('https://geocoding-api.open-meteo.com/v1/search?language=zh&count=5&name='+encodeURIComponent(city))
  const match=geo.results?.find(r=>r.name?.replace(/市$/,'').toLowerCase()===city.toLowerCase())
  if(!match||![match.latitude,match.longitude].every(Number.isFinite))return null
  const data=await get('https://api.open-meteo.com/v1/forecast?latitude='+match.latitude+'&longitude='+match.longitude+'&current=temperature_2m,weather_code')
  const {temperature_2m:t,weather_code:c}=data.current||{}
  if(!Number.isFinite(t)||!Number.isInteger(c)||c<0||c>99)return null
  const [zh,en]=c===0?['晴天','clear']:c<=3?['有云','cloudy']:c<=48?['有雾','foggy']:c>=95?['有雷雨','stormy']:c>=71&&c<=77||c>=85?['有雪','snowy']:['有雨','rainy']
  const value={zh:'你那边'+zh+'，约'+Math.round(t)+'度。',en:'It’s '+en+' where you are, around '+Math.round(t)+' degrees Celsius.'}
  cache={city,value,until:clock()+3600000}
  return value
 }
 return {peek,async opening(input){
  const city=input?.trim().replace(/市$/,'')
  if(!city||!/^[\p{L} .'-]{2,40}$/u.test(city))return null
  if(peek(city))return peek(city)
  if(!pending)pending=load(city).catch(()=>null).finally(()=>{pending=null})
  await pending
  return peek(city)
 }}
}
