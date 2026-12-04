// Tanpa batas harian (keputusan Mas Ardi, 3 Des 2026 08:54 WIB): untuk live
// TIDAK ADA batasan request job per hari — yang membatasi hanyalah saldo
// user; kalau saldo tidak cukup, itu stop-nya, lalu top-up lagi.
// Dua regresi di konsol managed (jalur live yang sebenarnya):
//  (1) saldo cukup -> job ke-2 di hari yang sama tetap diizinkan tombol +
//      server, dan status tidak lagi mengandung field maxDaily;
//  (2) saldo tidak cukup -> submit tetap DITOLAK (gate saldo jalan).
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLocalConsole} from '../server.mjs';

const S='seedance2.5-S（全参考）';
const CATALOG=[S,'gpt-image-2'];
const CONSENT='I_ACCEPT_PROVIDER_CHARGES';
const clip=(model,duration=10,prompt='Uji tanpa batas harian: satu klip pendek.')=>({model,mode:'text_to_video',prompt,ratio:'9:16',resolution:'720p',duration,assets:[]});

async function harness(t){
  const root=await mkdtemp(join(tmpdir(),'aragi-no-daily-limit-'));
  const port=47000+Math.floor(Math.random()*3000);
  const posts=[];
  const taskPolls=new Map();
  const video=await readFile(new URL('../../../fixtures/fixture-video.mp4',import.meta.url));
  const mock=async(url,opts)=>{
    if(url==='https://cdn.example.org/output.mp4')return new Response(video,{headers:{'content-type':'video/mp4'}});
    if(url==='https://huatianli.cc/v1/models'&&opts.method==='GET')return Response.json({data:CATALOG.map(id=>({id}))});
    if(url==='https://huatianli.cc/v1/video/generations'&&opts.method==='POST'){posts.push(JSON.parse(opts.body));return Response.json({task_id:'task_nodaily_'+posts.length,status:'pending'},{status:202});}
    if(url.startsWith('https://huatianli.cc/v1/video/generations/task_nodaily_')){const n=(taskPolls.get(url)??0)+1;taskPolls.set(url,n);return Response.json(n===1?{status:'processing',progress:40}:{status:'completed',url:'https://cdn.example.org/output.mp4'});}
    throw new Error('mock tidak menangani '+url);
  };
  const app=createLocalConsole({port,managedVideo:true,keyTestFetchImpl:mock,channelFetch:mock,aiideVideoEnabled:true,aiideVideoCapabilityVerified:true,channelMediaHosts:{hubmodel:['cdn.example.org']},adminToken:'no-daily-limit-admin-token',vaultKey:randomBytes(32),vaultFile:join(root,'vault')});
  await app.listen();
  const origin='http://127.0.0.1:'+app.server.address().port;
  let cookie='',csrf='';
  async function call(path,body){
    const r=await fetch(origin+path,{method:body?'POST':'GET',headers:{cookie,origin,'content-type':'application/json','x-dramasaku-csrf':csrf},body:body?JSON.stringify(body):undefined});
    const set=r.headers.get('set-cookie');
    if(set)cookie=set.split(';')[0];
    const data=await r.json().catch(()=>({}));
    if(data.csrf)csrf=data.csrf;
    return {status:r.status,data};
  }
  t.after(async()=>{await new Promise(r=>app.server.close(r));await app.aiideVideo.close();await rm(root,{recursive:true,force:true});});
  await call('/api/login',{token:'no-daily-limit-admin-token'});
  await app.keyPools.add({label:'Hubmodel mock',provider:'hubmodel',group:'video',secret:'mock-hubmodel-key'});
  return {app,call,posts,root};
}

async function fundAdmin(call,amount){
  await call('/api/credits/lot',{provider:'hubmodel',unit:'CNY',units:30,principal:82260,fee:0,reference:'NO-DAILY-'+amount});
  const lots=(await call('/api/credits/lots')).data.lots;
  assert.equal(lots.length,1);
  const lot=lots[0];
  assert.equal((await call('/api/credits/request',{id:'req-nodaily-'+amount,amount})).status,201);
  const fund=await call('/api/credits/fund',{owner:'local-admin',kind:'topup',amount,reference:'ACC-nodaily-'+amount,related:'req-nodaily-'+amount,lot:lot.id});
  assert.equal(fund.status,200,JSON.stringify(fund.data));
  return lot;
}

async function configure(call,provider,{quote,credit,limit=1}={}){
  const revision=(await call('/api/video-control')).data.revision;
  const body={provider,manual:provider,mode:'manual',priority:1,limit,enabled:true,quote,credit,revision};
  const res=await call('/api/video-control',body);
  assert.equal(res.status,200,JSON.stringify(res.data));
  return res.data;
}

test('saldo cukup: job ke-2 di hari yang sama diizinkan server; status tanpa maxDaily',async t=>{
  const {call}=await harness(t);
  await fundAdmin(call,50000);
  await configure(call,'hubmodel',{quote:50000,credit:50000});
  // S 10 dtk: provider Rp9.597 + margin Rp2.500 = Rp12.097 (estimasi live Aragi).
  const first=await call('/api/aiide-video/submit',{input:clip(S,10),consent:CONSENT,expectedQuote:12097});
  assert.equal(first.status,201,JSON.stringify(first.data));
  assert.equal(first.data.job.status,'waiting');
  const second=await call('/api/aiide-video/submit',{input:clip(S,10,'Uji tanpa batas harian: klip kedua di hari yang sama.'),consent:CONSENT,expectedQuote:12097});
  assert.equal(second.status,201,JSON.stringify(second.data));
  assert.equal(second.data.job.status,'waiting');
  assert.notEqual(second.data.job.id,first.data.job.id);
  const status=(await call('/api/video/status')).data;
  assert.equal(status.maxDaily,undefined);
  assert.equal(status.usedToday,undefined);
});

test('saldo tidak cukup: submit tetap ditolak CREDIT_INSUFFICIENT (gate saldo = satu-satunya stop)',async t=>{
  const {call}=await harness(t);
  // TIDAK ada fund: saldo user Rp0. Kredit route cukup (Rp50.000) supaya
  // yang diuji murni gate saldo user, bukan gate kredit route.
  await configure(call,'hubmodel',{quote:50000,credit:50000});
  const submit=await call('/api/aiide-video/submit',{input:clip(S,10),consent:CONSENT,expectedQuote:12097});
  assert.equal(submit.status,409,JSON.stringify(submit.data));
  assert.equal(submit.data.error,'CREDIT_INSUFFICIENT');
});
