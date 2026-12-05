import test from 'node:test';
import assert from 'node:assert/strict';
import {openVideoResult} from '../video-result-transfer.mjs';

const url='https://provider.example/video.mp4';
const approve=value=>{
 const u=new URL(value);
 if(u.origin!=='https://provider.example')throw Object.assign(new Error('host not approved'),{code:'AIIDE_RESULT_HOST_NOT_APPROVED'});
 return u;
};
const params={url,approve,headersTimeoutMs:80,idleTimeoutMs:90,overallTimeoutMs:1200};
const response=(stream,bytes)=>new Response(stream,{headers:{'content-type':'video/mp4','content-length':String(bytes)}});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const bytes=async transfer=>{try{return new Uint8Array(await new Response(transfer.stream).arrayBuffer());}finally{transfer.close();}};
test('slow chunks keep the download alive past a single idle window',async()=>{
 let step=0, calls=0;const logs=[];
 const t=await openVideoResult({...params,idleTimeoutMs:200,headersTimeoutMs:200,fetchResponse:async(_,o)=>{
  calls++;assert.equal(o.method,'GET');assert.equal(o.redirect,'manual');
  return response(new ReadableStream({async pull(c){if(step===4)return c.close();await delay(65);c.enqueue(Uint8Array.of(++step));}}),4);
 },onProgress:(n,total)=>logs.push([n,total])});
 assert.deepEqual(await bytes(t),Uint8Array.of(1,2,3,4));
 assert.deepEqual(logs,[[0,4],[1,4],[2,4],[3,4],[4,4]]);assert.equal(calls,1);
});
test('a socket that stops transferring fails with the idle error and cancels the source',async()=>{
 let canceled=false;
 const t=await openVideoResult({...params,idleTimeoutMs:30,fetchResponse:async()=>response(new ReadableStream({
  start(c){c.enqueue(Uint8Array.of(1));},cancel(){canceled=true;},
 }),2)});
 await assert.rejects(bytes(t),{code:'AIIDE_VIDEO_FETCH_TIMEOUT'});assert.equal(canceled,true);
});
test('the overall deadline still caps a connection sending bytes continuously',async()=>{
 let canceled=false;
 const t=await openVideoResult({...params,idleTimeoutMs:150,overallTimeoutMs:80,fetchResponse:async()=>response(new ReadableStream({
  pull(c){return delay(12).then(()=>{if(!canceled)c.enqueue(Uint8Array.of(1));});},cancel(){canceled=true;},
 }),800)});
 await assert.rejects(bytes(t),{code:'AIIDE_VIDEO_FETCH_DEADLINE'});assert.equal(canceled,true);
});
test('drops short responses, oversized declarations and unapproved redirect targets',async()=>{
 const t=await openVideoResult({...params,fetchResponse:async()=>response(Uint8Array.of(1,2),3)});
 await assert.rejects(bytes(t),{code:'AIIDE_VIDEO_INCOMPLETE'});
 await assert.rejects(openVideoResult({...params,fetchResponse:async()=>response(Uint8Array.of(1),200_000_000)}),{code:'AIIDE_VIDEO_FETCH_FAILED'});
 let calls=0;
 await assert.rejects(openVideoResult({...params,fetchResponse:async()=>{calls++;return Response.redirect('https://not-approved.example/other',302);}}),{code:'AIIDE_RESULT_HOST_NOT_APPROVED'});
 assert.equal(calls,1);
});

