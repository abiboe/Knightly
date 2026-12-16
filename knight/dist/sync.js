// Conditional requests are best effort. Some public endpoints do not expose
// ETags or allow the If-None-Match preflight in WebView.
export function createSync({cache}){
 async function get(user,path,current){
  const key=user+path
  const prior=await cache(key,undefined,'sync')
  let conditional=!!prior?.etag
  for(let attempt=0;attempt<3;attempt++){
   if(!current())throw Error('Profile changed')
   const controller=new AbortController()
   const timer=setTimeout(()=>controller.abort(),18000)
   try{
    const response=await fetch('https://api.chess.com/pub/player/'+encodeURIComponent(user)+path,{
     credentials:'omit',signal:controller.signal,headers:conditional?{'If-None-Match':prior.etag}:{}
    })
    if(response.status===304&&prior)return prior.data
    if(!response.ok)throw Error(String(response.status))
    const data=await response.json(),etag=response.headers?.get('ETag')
    if(etag&&current())await cache(key,{etag,data},'sync')
    return data
   }catch(e){
    if(attempt===2||!current())throw e
    if(conditional&&e instanceof TypeError){conditional=false;continue}
    if(!controller.signal.aborted&&e.name!=='AbortError'&&!/^5\d\d$/.test(e.message))throw e
    await new Promise(resolve=>setTimeout(resolve,400*2**attempt))
   }finally{clearTimeout(timer)}
  }
 }
 function cursor(user,month){return cache('cursor:'+user,month,'sync')}
 return {get,cursor}
}
