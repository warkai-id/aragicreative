import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {createLocalConsole} from '../server.mjs';

// Item E (auto-settle) — mock transport saja, TIDAK ADA POST ke provider.
// Model S Hubmodel: ¥0,35/dtk (katalog live, terbukti Tes 02). Fixture MP4
// berdurasi 1 detik (FFprobe) -> biaya aktual 1 dtk x ¥0,35 = ¥0,35.
// Lot 30 CNY pokok Rp82.260 (kurs Rp2.742): pro-rata Rp = 960.
// ACC Rp50.000 -> sisa lot 11,765135 CNY (Rp32.260).
const MODEL_S='seedance2.5-S（全参考）';
const MODEL_LITE='seedance2.5-720p-lite';
const fixture=new URL('../../../fixtures/fixture-video.mp4',import.meta.url);

async function harness(){
  const root=await mkdtemp(join(tmpdir(),'aragi-autosettle-'));
  const clip=await readFile(fixture);
  let mode='completed',calls=0;
  const provider=async(url,opts={})=>{
    const u=new URL(url);
    if(u.pathname.endsWith('/models')){
      const id=u.hostname==='huatianli.cc'?MODEL_S:MODEL_LITE;
      return Response.json({data:[{id}]});
    }
    if(u.hostname==='cdn.example.test')
      return new Response(clip,{headers:{'content-type':'video/mp4','content-length':String(clip.length)}});
    if(opts.method==='POST'){
      calls++;
      if(mode==='reject-prompt'||mode==='unknown-400'){
        const {prompt}=JSON.parse(opts.body);
        const message=mode==='reject-prompt'?`当前视频模型提示词最多 10 个字符，完整提示词为 ${[...prompt].length} 个字符。系统不会自动截断，请精简当前输入、连线内容或技能上下文后重试`:'invalid parameter';
        return Response.json({error:{type:'invalid_request_error',code:'upstream_error',message}}, {status:400});
      }
      if(mode==='timeout')throw new Error('fixture transport timeout');
      return Response.json({id:u.hostname==='huatianli.cc'?'task_hub_1':'task_888_1'});
    }
    if(u.pathname.endsWith('/content'))
      return new Response(clip,{headers:{'content-type':'video/mp4','content-length':String(clip.length)}});
    if(mode==='failed')
      return Response.json({status:'failed',error:{message:'mock provider failure'}});
    if(u.hostname==='huatianli.cc')
      return Response.json({status:'completed',url:'https://cdn.example.test/out.mp4'});
    if(u.hostname==='888api.xin')
      return Response.json({status:'completed',result_url:'https://cdn.example.test/out.mp4'});
    return Response.json({status:'completed'});
  };
  const app=createLocalConsole({port:44000+Math.floor(Math.random()*9000),managedVideo:true,
    adminToken:'test-autosettle-admin-token-123456',vaultKey:randomBytes(32).toString('base64'),
    vaultFile:join(root,'secret.enc.json'),aiideVideoEnabled:true,aiideVideoCapabilityVerified:true,
    channelFetch:provider,keyTestFetchImpl:provider,channelMediaHosts:{hubmodel:['cdn.example.test'],'888api':['cdn.example.test']}});
  await app.listen();
  const base=`http://127.0.0.1:${app.server.address().port}`;
  let cookie='',csrf='';
  async function call(path,method='GET',body){
    const r=await fetch(base+path,{method,headers:{...(cookie?{cookie}:{}),origin:base,
      ...(method!=='GET'?{'x-dramasaku-csrf':csrf,'content-type':'application/json'}:{})},
      body:method==='GET'?undefined:JSON.stringify(body||{})});
    const set=r.headers.get('set-cookie');
    if(set?.startsWith('aragi_session='))cookie=set.split(';')[0];
    const data=await r.json().catch(()=>({}));
    if(data.csrf)csrf=data.csrf;
    return {status:r.status,data};
  }
  const login=await call('/api/login','POST',{token:'test-autosettle-admin-token-123456'});
  assert.equal(login.status,200);
  const close=async()=>{
    await new Promise(resolve=>app.server.close(resolve));
    await app.aiideVideo.close();
    await rm(root,{recursive:true,force:true});
  };
  return {app,call,close,setMode:m=>{mode=m},calls:()=>calls};
}

async function hubmodelFunded(h){
  await h.app.keyPools.add({label:'Hubmodel mock',provider:'hubmodel',group:'video',secret:'mock-hubmodel-key'});
  assert.equal((await h.call('/api/credits/lot','POST',{provider:'hubmodel',unit:'CNY',units:30,principal:82260,fee:0,reference:'HUBMODEL-QA-30CNY'})).status,200);
  const lots=(await h.call('/api/credits/lots')).data.lots;
  assert.equal(lots.length,1);
  const lot=lots[0];
  assert.equal(lot.remainingCny,30);
  assert.equal((await h.call('/api/credits/request','POST',{id:'req-qa-50000',amount:50000})).status,201);
  assert.equal((await h.call('/api/credits/fund','POST',{owner:'local-admin',kind:'topup',amount:50000,reference:'ACC-qa-50000',related:'req-qa-50000',lot:lot.id})).status,200);
  const after=(await h.call('/api/credits/lots')).data.lots[0];
  assert.equal(after.remainingRp,32260);
  return lot;
}

async function configure(h,provider,quote,credit){
  const revision=(await h.call('/api/video-control')).data.revision;
  const res=await h.call('/api/video-control','POST',{provider,manual:provider,mode:'manual',priority:1,limit:1,enabled:true,quote,credit,revision});
  assert.equal(res.status,200,res.data?.error||'');
  return res.data;
}

function submitInput(model,duration=10,resolution='720p'){
  return {model,mode:'text_to_video',prompt:'Uji auto-settle: satu klip pendek.',ratio:'9:16',resolution,duration,assets:[]};
}

async function runJob(h,input,expectedQuote){
  const submit=await h.call('/api/aiide-video/submit','POST',{input,consent:'I_ACCEPT_PROVIDER_CHARGES',expectedQuote});
  assert.equal(submit.status,201,JSON.stringify(submit.data));
  const id=submit.data.job.id;
  await h.app.aiideVideo.pump();
  const job=await h.app.aiideVideo.check(id);
  return {id,job};
}

test('auto-settle: sukses + MP4 terverifikasi -> settle measured + margin Aragi, sisa hold dilepas',async t=>{
  const h=await harness();
  t.after(h.close);
  const lot=await hubmodelFunded(h);
  await configure(h,'hubmodel',30000,32260);
  assert.equal((await h.call('/api/credits/me')).data.available,50000);
  // S 10 dtk: provider Rp9.597 + margin Rp2.500 = Rp12.097
  const {id,job}=await runJob(h,submitInput(MODEL_S),12097);
  assert.equal(job.status,'ready');
  assert.equal(Math.round(job.mediaDuration),2);
  assert.equal(job.needsSettlement,false);
  assert.equal(job.settleError,null);
  assert.equal(job.quoteDetails.providerCostRp,9597);
  assert.equal(job.quoteDetails.marginRp,2500);
  assert.equal(job.quoteDetails.totalRp,12097);
  // Aktual 2 dtk: provider 0,70 CNY = Rp1.919 + margin 2x250 Rp500 = Rp2.419
  const me=(await h.call('/api/credits/me')).data;
  assert.equal(me.held,0);
  assert.equal(me.spent,2419);
  assert.equal(me.available,47581);
  const admin=(await h.call('/api/credits/admin')).data;
  const row=admin.usage.find(u=>u.job===id);
  assert.equal(row.state,'settled');
  assert.equal(row.method,'measured');
  assert.equal(row.evidence,'task_hub_1');
  assert.equal(row.lot,lot.id);
  assert.equal(row.units,700000);
  assert.equal(row.actual,2419);
  assert.equal(row.charged,2419);
  assert.equal(row.measurement,JSON.stringify({quantity:2,unitPrice:'0.35',blockSize:1,marginRp:500}));
  assert.equal(row.needsSettlement,false);
  const lots=(await h.call('/api/credits/lots')).data.lots[0];
  // Saldo dana induk belum dialokasikan tetap Rp32.260; saldo provider berkurang Rp1.919 (80.341)
  assert.equal(lots.unallocatedRp,32260);
  assert.equal(lots.providerRemainingRp,80341);
  // Idempotensi: settle ulang dengan bukti yang sama = no-op, saldo tetap.
  const again=await h.call('/api/credits/settle','POST',{job:id,method:'measured',evidence:'task_hub_1',lot:lot.id,quantity:2,unitPrice:'0.35',blockSize:1,marginRp:500});
  assert.equal(again.status,200);
  assert.equal(again.data.balance.available,47581);
  assert.equal((await h.call('/api/credits/me')).data.spent,2419);
});

test('overrun: biaya aktual > cap -> status overrun + approve admin via settle + catat admin_exceptions',async t=>{
  const h=await harness();
  t.after(h.close);
  const lot=await hubmodelFunded(h);
  await configure(h,'hubmodel',30000,32260);
  const submit=await h.call('/api/aiide-video/submit','POST',{input:submitInput(MODEL_S),consent:'I_ACCEPT_PROVIDER_CHARGES',expectedQuote:12097});
  assert.equal(submit.status,201);
  const id=submit.data.job.id;
  assert.equal((await h.call('/api/credits/me')).data.held,12097);
  await h.app.aiideVideo.pump();
  assert.equal(h.app.aiideVideo.job(id).status,'submitted');
  const over=await h.call('/api/credits/settle','POST',{job:id,method:'measured',evidence:'task_hub_1',lot:lot.id,quantity:30,unitPrice:'0.35',blockSize:1});
  assert.equal(over.status,200);
  assert.equal(over.data.state,'overrun');
  assert.equal(over.data.actual,28791);
  assert.equal(over.data.charged,null);
  const me=(await h.call('/api/credits/me')).data;
  assert.equal(me.held,12097);
  assert.equal(me.available,37903);
  const keep=await h.call('/api/credits/settle','POST',{job:id,method:'measured',evidence:'task_hub_1',lot:lot.id,quantity:30,unitPrice:'0.35',blockSize:1});
  assert.equal(keep.status,200);
  assert.equal(keep.data.state,'overrun');
  assert.equal(keep.data.balance.available,37903);
  const approved=await h.call('/api/credits/settle','POST',{job:id,method:'measured',evidence:'task_hub_1',lot:lot.id,quantity:30,unitPrice:'0.35',blockSize:1,approveOverrun:true});
  assert.equal(approved.status,200);
  assert.equal(approved.data.state,'settled');
  assert.equal(approved.data.charged,12097);
  assert.equal(approved.data.balance.available,37903);
  assert.equal(approved.data.balance.held,0);
  assert.equal(approved.data.balance.spent,12097);
  const admin=(await h.call('/api/credits/admin')).data;
  assert.equal(admin.adminExceptions.length,1);
  assert.equal(admin.adminExceptions[0].absorbed,28791-12097);
});

test('provider gagal -> release() terpanggil, saldo kembali penuh',async t=>{
  const h=await harness();
  t.after(h.close);
  await hubmodelFunded(h);
  await configure(h,'hubmodel',30000,32260);
  const submit=await h.call('/api/aiide-video/submit','POST',{input:submitInput(MODEL_S),consent:'I_ACCEPT_PROVIDER_CHARGES',expectedQuote:12097});
  assert.equal(submit.status,201);
  const id=submit.data.job.id;
  assert.equal((await h.call('/api/credits/me')).data.held,12097);
  assert.equal((await h.call('/api/video-control')).data.routes.find(r=>r.id==='hubmodel').credit,20163);
  h.setMode('failed');
  await h.app.aiideVideo.pump();
  const job=await h.app.aiideVideo.check(id);
  assert.equal(job.status,'failed');
  const me=(await h.call('/api/credits/me')).data;
  assert.equal(me.held,0);
  assert.equal(me.spent,0);
  assert.equal(me.available,50000);
  const admin=(await h.call('/api/credits/admin')).data;
  assert.equal(admin.usage.find(u=>u.job===id).state,'released');
  assert.equal((await h.call('/api/video-control')).data.routes.find(r=>r.id==='hubmodel').credit,32260);
});

test('888API lite flat: sukses -> settle measured per-submit ¥3,5 (Rp9.597) + margin output 2 dtk Rp500 = Rp10.097',async t=>{
  const h=await harness();
  t.after(h.close);
  await h.app.keyPools.add({label:'888API mock',provider:'888api',group:'video',secret:'mock-888api-key'});
  assert.equal((await h.call('/api/credits/lot','POST',{provider:'888api',unit:'CNY',units:30,principal:82260,fee:0,reference:'888API-QA-30CNY'})).status,200);
  const lots=(await h.call('/api/credits/lots')).data.lots;
  assert.equal(lots.length,1);
  const lot=lots[0];
  assert.equal((await h.call('/api/credits/request','POST',{id:'req-qa-50000-888',amount:50000})).status,201);
  assert.equal((await h.call('/api/credits/fund','POST',{owner:'local-admin',kind:'topup',amount:50000,reference:'ACC-qa-50000-888',related:'req-qa-50000-888',lot:lot.id})).status,200);
  await configure(h,'888api',30000,32260);
  const {id,job}=await runJob(h,submitInput(MODEL_LITE),12097);
  assert.equal(job.status,'ready');
  assert.equal(job.needsSettlement,false);
  assert.equal(job.settleError,null);
  const me=(await h.call('/api/credits/me')).data;
  assert.equal(me.held,0);
  assert.equal(me.spent,10097);
  assert.equal(me.available,39903);
  const admin=(await h.call('/api/credits/admin')).data;
  const row=admin.usage.find(u=>u.job===id);
  assert.equal(row.state,'settled');
  assert.equal(row.method,'measured');
  assert.equal(row.evidence,'task_888_1');
  assert.equal(row.lot,lot.id);
  assert.equal(row.units,3500000);
  assert.equal(row.actual,10097);
  assert.equal(row.charged,10097);
  assert.equal(row.measurement,JSON.stringify({quantity:1,unitPrice:'3.5',blockSize:1,marginRp:500}));
  assert.equal(row.needsSettlement,false);
  const after=(await h.call('/api/credits/lots')).data.lots[0];
  assert.equal(after.unallocatedRp,32260);
  assert.equal(after.providerRemainingRp,72663);
});

test('confirmed provider prompt rejection restores the entire hold once without another POST',async t=>{
 const h=await harness();t.after(h.close);
 await hubmodelFunded(h);await configure(h,'hubmodel',30000,32260);
 h.setMode('reject-prompt');
 const quote=12097,input=submitInput(MODEL_S);
 const submit=await h.call('/api/aiide-video/submit','POST',{input,consent:'I_ACCEPT_PROVIDER_CHARGES',expectedQuote:quote});
 assert.equal(submit.status,201,JSON.stringify(submit.data));
 const id=submit.data.job.id;
 assert.equal((await h.call('/api/credits/me')).data.held,quote);
 await h.app.aiideVideo.pump();await h.app.aiideVideo.pump();
 const j=h.app.aiideVideo.job(id);
 assert.equal(j.status,'failed');assert.equal(j.errorCode,'VIDEO_PROVIDER_PROMPT_REJECTED');assert.equal(j.providerTaskId,null);
 const me=(await h.call('/api/credits/me')).data;
 assert.equal(me.held,0);assert.equal(me.available,50000);assert.equal(me.spent,0);
 const row=(await h.call('/api/credits/admin')).data.usage.find(u=>u.job===id);
 assert.equal(row.state,'released');assert.equal(row.charged,0);assert.equal(h.calls(),1);
 await assert.rejects(h.app.aiideVideo.reconcile({id,outcome:'confirmed_not_created'}),{code:'VIDEO_RECONCILE_INVALID'});
 assert.equal(h.calls(),1);
});
test('generic 400 and transport timeout retain the hold and are never automatically resent',async t=>{
 for(const mode of ['unknown-400','timeout']){
  const h=await harness();t.after(h.close);
  await hubmodelFunded(h);await configure(h,'hubmodel',30000,32260);h.setMode(mode);
  const submit=await h.call('/api/aiide-video/submit','POST',{input:submitInput(MODEL_S),consent:'I_ACCEPT_PROVIDER_CHARGES',expectedQuote:12097});
  assert.equal(submit.status,201);
  await h.app.aiideVideo.pump();await h.app.aiideVideo.pump();
  assert.equal(h.app.aiideVideo.job(submit.data.job.id).status,'submission_unknown');
  assert.equal((await h.call('/api/credits/me')).data.held,12097);
  assert.equal(h.calls(),1);
 }
});
