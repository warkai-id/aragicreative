// Result retrieval only: no API credentials or paid submission are passed here.
export const VIDEO_MEDIA_MAX_BYTES = 120 * 1024 * 1024;

function fail(code) {
 return Object.assign(new Error(code), {code, status: 502});
}

export async function openVideoResult({
 url, approve, fetchResponse, onProgress=()=>{},
 headersTimeoutMs=30_000, idleTimeoutMs=30_000, overallTimeoutMs=15*60_000,
}) {
 const controller=new AbortController();
 const signal=controller.signal;
 let bytes=0, total=null, reader;
 const stop=code=>{if(!signal.aborted)controller.abort(fail(code));};
 const totalTimer=setTimeout(()=>stop('AIIDE_VIDEO_FETCH_DEADLINE'),overallTimeoutMs);
 const close=()=>{
  clearTimeout(totalTimer);
  if(!signal.aborted)controller.abort();
  if(reader){const active=reader;reader=null;void active.cancel().catch(()=>{}).finally(()=>active.releaseLock());}
 };
 async function bounded(run,ms,code) {
  signal.throwIfAborted();
  const timer=setTimeout(()=>stop(code),ms);
  let abort;
  try {
   const cancelled=new Promise((_,reject)=>{
    abort=()=>reject(signal.reason);
    signal.addEventListener('abort',abort,{once:true});
   });
   return await Promise.race([cancelled,run()]);
  } finally {
   clearTimeout(timer);
   signal.removeEventListener('abort',abort);
  }
 }
 try {
  let target=approve(url), response;
  for(let hops=0;;hops++){
   response=await bounded(()=>fetchResponse(target.href,{
    method:'GET',headers:{accept:'video/mp4','accept-encoding':'identity'},redirect:'manual',signal,
   }),headersTimeoutMs,'AIIDE_VIDEO_FETCH_TIMEOUT');
   if(response.status<300||response.status>=400)break;
   const location=response.headers.get('location');
   void response.body?.cancel().catch(()=>{});
   if(!location||hops>=3)throw fail('AIIDE_VIDEO_FETCH_FAILED');
   target=approve(new URL(location,target).href);
  }
  const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  const length=response.headers.get('content-length');
  const encoding=response.headers.get('content-encoding');
  total=length===null?null:/^[0-9]+$/.test(length)?Number(length):NaN;
  if(response.status!==200||!response.body||!['video/mp4','application/octet-stream'].includes(type)||
      (encoding&&encoding.toLowerCase()!=='identity')||
      (total!==null&&(!Number.isSafeInteger(total)||total<1||total>VIDEO_MEDIA_MAX_BYTES))) {
   void response.body?.cancel().catch(()=>{});
   throw fail('AIIDE_VIDEO_FETCH_FAILED');
  }
  reader=response.body.getReader();
  onProgress(0,total);
  const stream=new ReadableStream({
   async pull(out) {
    try {
      const {done,value}=await bounded(()=>reader.read(),idleTimeoutMs,'AIIDE_VIDEO_FETCH_TIMEOUT');
      if(done){
       if(bytes===0||(total!==null&&bytes!==total))throw fail('AIIDE_VIDEO_INCOMPLETE');
       reader.releaseLock();reader=null;clearTimeout(totalTimer);out.close();return;
      }
      if(!(value instanceof Uint8Array))throw fail('AIIDE_VIDEO_FETCH_FAILED');
      if(value.byteLength===0)throw fail('AIIDE_VIDEO_INCOMPLETE');
      bytes+=value.byteLength;
      if(bytes>VIDEO_MEDIA_MAX_BYTES||(total!==null&&bytes>total))throw fail('AIIDE_VIDEO_INCOMPLETE');
      onProgress(bytes,total);out.enqueue(value);
    } catch(e){close();out.error(e);}
   },
   cancel(){close();},
  });
  return {stream,length:total,close};
 } catch(e) {close();throw e;}
}
