// Gerbang Generate — item 5a (3 Des 2026): checkGate engine + gate di
// respons preview. Spec: ~/workspace/aragi-github-push/item-audit-fixes/spec.md
// (§ ITEM 5 + "Keputusan desain 5a"). Pola harness: aiide-video.test.mjs
// (engine non-managed) + live-price.test.mjs (server managed).
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createEncryptedKeyPools} from '../../../packages/security/src/key-pools.mjs';
import {createAiideVideoEngine} from '../aiide-video.mjs';
import {researchVideoEstimate} from '../operator-view.mjs';
import {createLocalConsole} from '../server.mjs';

const S='seedance2.5-S（全参考）';
const ROUTE3='Seedance2.5 · 720P（全参考）';
const CONSENT='I_ACCEPT_PROVIDER_CHARGES';
const input={model:S,mode:'text_to_video',prompt:'A smooth aerial orbit around a lighthouse in fog',duration:5,resolution:'720p',ratio:'9:16',assets:[]};
const catalogFetch=async()=>Response.json({data:[{id:S}]});
const emptyCatalog=async()=>Response.json({data:[]});

// ---------- Engine non-managed ----------

const make=async({enabled=true,capabilityVerified=true,channelFetch=async()=>{throw Error('network must not run')},catalog=catalogFetch,resolveAsset=()=>null,withKey=true}={})=>{
 const root=await mkdtemp(join(tmpdir(),'ds-gate-test-'));
 const keys=createEncryptedKeyPools({file:join(root,'pool.enc.json'),key:randomBytes(32).toString('base64')});
 if(withKey)await keys.add({group:'video',provider:'hubmodel',label:'Hubmodel test',secret:'hubmodel-local-fake-key-for-test'});
 const engine=createAiideVideoEngine({root:join(root,'jobs'),keyPool:keys,enabled,capabilityVerified,channelFetch,catalogFetch:catalog,resolveAsset});
 await engine.init();return {root,engine,keys,close:()=>rm(root,{recursive:true,force:true})};
};
const gateFor=async(engine,inp=input,over={})=>{
 const plan=await engine.prepare(inp);
 return engine.checkGate({plan,estimate:researchVideoEstimate(plan.model,plan.input.resolution,plan.input.duration),...over});
};
const check=(gate,id)=>gate.checks.find(c=>c.id===id);

test('checkGate: input valid lolos cek 1–7, cek 8 pending tanpa consent',async()=>{
 const t=await make();try{
  const gate=await gateFor(t.engine);
  assert.equal(gate.checks.length,8);
  for(const id of [1,2,3,4,5,6,7])assert.equal(check(gate,id).status,'pass','cek '+id+' harus pass: '+JSON.stringify(check(gate,id)));
  assert.equal(check(gate,8).status,'pending');
  assert.equal(check(gate,8).code,'AIIDE_COST_CONSENT_REQUIRED');
  assert.equal(gate.pass,true);
  assert.equal(gate.firstFailure,null);
 }finally{await t.close();}
});

test('checkGate: consent diberikan -> cek 8 pass',async()=>{
 const t=await make();try{
  const gate=await gateFor(t.engine,input,{consent:CONSENT});
  assert.equal(check(gate,8).status,'pass');
  assert.equal(gate.pass,true);
 }finally{await t.close();}
});

test('checkGate: tanpa kunci -> cek 2 gagal AIIDE_NO_ACTIVE_KEY; tanpa job, tanpa panggilan provider',async()=>{
 let calls=0;const channelFetch=async()=>{calls++;throw Error('network must not run');};
 const t=await make({withKey:false,channelFetch});try{
  const gate=await gateFor(t.engine);
  assert.equal(check(gate,2).status,'fail');
  assert.equal(check(gate,2).code,'AIIDE_NO_ACTIVE_KEY');
  assert.equal(gate.pass,false);
  assert.deepEqual(gate.firstFailure,{id:2,code:'AIIDE_NO_ACTIVE_KEY'});
  assert.equal(calls,0);
  assert.equal((await t.engine.list()).jobs.length,0);
 }finally{await t.close();}
});

test('checkGate: model tidak ada di katalog live -> cek 2 gagal AIIDE_MODEL_NOT_AVAILABLE',async()=>{
 const t=await make({catalog:emptyCatalog});try{
  const gate=await gateFor(t.engine);
  assert.equal(check(gate,2).status,'fail');
  assert.equal(check(gate,2).code,'AIIDE_MODEL_NOT_AVAILABLE');
  assert.equal(gate.pass,false);
 }finally{await t.close();}
});

test('checkGate: referensi tanpa URL publik -> cek 5 gagal AIIDE_LOCAL_ASSETS_NEED_PUBLIC_REFERENCE',async()=>{
 const assetId='a1b2c3d4e5f6a7b8c9d0e1f2';
 const resolveAsset=()=>({id:assetId,kind:'image',sha256:'b'.repeat(64),providerReference:null});
 const refInput={model:S,mode:'reference',prompt:'A lighthouse keeper holds @image1 in the fog',duration:5,resolution:'720p',ratio:'9:16',assets:[{assetId,role:'reference_image'}]};
 const t=await make({resolveAsset});try{
  const plan=await t.engine.prepare(refInput);
  assert.deepEqual(plan.missingReferences,[assetId]);
  const gate=await t.engine.checkGate({plan,estimate:researchVideoEstimate(plan.model,plan.input.resolution,plan.input.duration)});
  assert.equal(check(gate,5).status,'fail');
  assert.equal(check(gate,5).code,'AIIDE_LOCAL_ASSETS_NEED_PUBLIC_REFERENCE');
  assert.deepEqual(check(gate,5).detail.missing,[assetId]);
  assert.equal(gate.pass,false);
 }finally{await t.close();}
});

test('checkGate: duplikat setelah submit -> cek 7 gagal AIIDE_DUPLICATE_JOB + existingJobId',async()=>{
 const t=await make();try{
  const job=await t.engine.submit({input,consent:CONSENT});
  assert.equal(job.status,'submission_unknown');
  const gate=await gateFor(t.engine);
  assert.equal(check(gate,7).status,'fail');
  assert.equal(check(gate,7).code,'AIIDE_DUPLICATE_JOB');
  assert.equal(check(gate,7).detail.existingJobId,job.id);
  assert.equal(gate.pass,false);
  assert.deepEqual(gate.firstFailure,{id:7,code:'AIIDE_DUPLICATE_JOB'});
 }finally{await t.close();}
});

test('submit menolak model yang tidak ada di katalog SEBELUM hold: tanpa job tercatat',async()=>{
 const t=await make({catalog:emptyCatalog});try{
  await assert.rejects(t.engine.submit({input,consent:CONSENT}),{code:'AIIDE_MODEL_NOT_AVAILABLE'});
  assert.equal((await t.engine.list()).jobs.length,0);
 }finally{await t.close();}
});

test('checkGate tidak memanggil provider submit',async()=>{
 let calls=0;const channelFetch=async()=>{calls++;return Response.json({data:{task_id:'x'}});};
 const t=await make({channelFetch});try{
  await gateFor(t.engine);
  assert.equal(calls,0);
 }finally{await t.close();}
});

// ---------- Server managed (preview gate) ----------

const CATALOG=[ROUTE3,S,'gpt-image-2','glm-5.3-flash'];
const clip=(model,duration=10,prompt='Uji gerbang: satu klip pendek.')=>({model,mode:'text_to_video',prompt,ratio:'9:16',resolution:'720p',duration,assets:[]});

async function harness(t){
 const root=await mkdtemp(join(tmpdir(),'aragi-gate-'));
 const port=46000+Math.floor(Math.random()*4000);
 const posts=[];
 const video=await readFile(new URL('../../../fixtures/fixture-video.mp4',import.meta.url));
 const mock=async(url,opts)=>{
  if(url==='https://cdn.example.org/output.mp4')return new Response(video,{headers:{'content-type':'video/mp4'}});
  if(url==='https://huatianli.cc/v1/models'&&opts.method==='GET')return Response.json({data:CATALOG.map(id=>({id}))});
  if(url==='https://huatianli.cc/v1/video/generations'&&opts.method==='POST'){posts.push(JSON.parse(opts.body));return Response.json({task_id:'task_gate_'+posts.length,status:'pending'},{status:202});}
  if(url.startsWith('https://huatianli.cc/v1/video/generations/task_gate_'))return Response.json({status:'completed',url:'https://cdn.example.org/output.mp4'});
  throw new Error('mock tidak menangani '+url);
 };
 const app=createLocalConsole({port,managedVideo:true,keyTestFetchImpl:mock,channelFetch:mock,aiideVideoEnabled:true,aiideVideoCapabilityVerified:true,channelMediaHosts:{hubmodel:['cdn.example.org']},adminToken:'gate-admin-token-2026',vaultKey:randomBytes(32),vaultFile:join(root,'vault')});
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
 await call('/api/login',{token:'gate-admin-token-2026'});
 await app.keyPools.add({label:'Hubmodel mock',provider:'hubmodel',group:'video',secret:'mock-hubmodel-key'});
 return {app,call,posts,root};
}
async function fundAdmin(call,amount){
 await call('/api/credits/lot',{provider:'hubmodel',unit:'CNY',units:30,principal:82260,fee:0,reference:'GATE-'+amount});
 const lots=(await call('/api/credits/lots')).data.lots;
 assert.equal(lots.length,1);
 const lot=lots[0];
 assert.equal((await call('/api/credits/request',{id:'req-gate-'+amount,amount})).status,201);
 const fund=await call('/api/credits/fund',{owner:'local-admin',kind:'topup',amount,reference:'ACC-gate-'+amount,related:'req-gate-'+amount,lot:lot.id});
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
const gateCheck=(preview,id)=>preview.data.gate.checks.find(c=>c.id===id);

test('preview gate: dua kantong penuh -> cek 6 pass, gate.pass true, cek 8 pending; operator disembunyikan routeCredit',async t=>{
 const {app,call}=await harness(t);
 await fundAdmin(call,50000);
 await configure(call,'hubmodel',{quote:50000,credit:50000});
 const preview=await call('/api/aiide-video/preview',clip(S,10));
 assert.equal(preview.status,200,JSON.stringify(preview.data));
 assert.equal(preview.data.estimate,12097);
 assert.equal(gateCheck(preview,6).status,'pass');
 assert.equal(gateCheck(preview,6).detail.routeCredit,50000);
 assert.equal(gateCheck(preview,6).detail.operatorBalance,50000);
 assert.equal(gateCheck(preview,8).status,'pending');
 assert.equal(preview.data.gate.pass,true);
 assert.equal(preview.data.gate.firstFailure,null);
 // Redaksi operator: angka kredit route hilang, saldo operator tetap ada.
 const plan=await app.aiideVideo.prepare(clip(S,10));
 const gateOp=await app.aiideVideo.checkGate({plan,estimate:12097,ownerId:'local-admin',projectId:null,detailLevel:'operator'});
 assert.equal(gateOp.checks.find(c=>c.id===6).detail.routeCredit,undefined);
 assert.equal(gateOp.checks.find(c=>c.id===6).detail.operatorBalance,50000);
 assert.equal(gateOp.checks.find(c=>c.id===6).status,'pass');
});

test('preview gate: kredit route kurang -> cek 6 VIDEO_BUDGET_REQUIRED',async t=>{
 const {call}=await harness(t);
 await fundAdmin(call,50000);
 await configure(call,'hubmodel',{quote:50000,credit:1000});
 const preview=await call('/api/aiide-video/preview',clip(S,10));
 assert.equal(preview.status,200,JSON.stringify(preview.data));
 assert.equal(gateCheck(preview,6).status,'fail');
 assert.equal(gateCheck(preview,6).code,'VIDEO_BUDGET_REQUIRED');
 assert.equal(preview.data.gate.pass,false);
 assert.deepEqual(preview.data.gate.firstFailure,{id:6,code:'VIDEO_BUDGET_REQUIRED'});
});

test('preview gate: saldo operator kosong -> cek 6 CREDIT_INSUFFICIENT (dua kantong!)',async t=>{
 const {call}=await harness(t);
 // Sengaja TANPA fundAdmin: route penuh (50000) tapi kantong operator Rp0.
 await configure(call,'hubmodel',{quote:50000,credit:50000});
 const preview=await call('/api/aiide-video/preview',clip(S,10));
 assert.equal(preview.status,200,JSON.stringify(preview.data));
 assert.equal(gateCheck(preview,6).status,'fail');
 assert.equal(gateCheck(preview,6).code,'CREDIT_INSUFFICIENT');
 assert.equal(gateCheck(preview,6).detail.operatorBalance,0);
 assert.equal(preview.data.gate.pass,false);
});

test('preview gate: estimasi di atas plafon -> cek 6 VIDEO_CLIP_BUDGET',async t=>{
 const {call}=await harness(t);
 await fundAdmin(call,50000);
 await configure(call,'hubmodel',{quote:5000,credit:50000});
 const preview=await call('/api/aiide-video/preview',clip(S,10));
 assert.equal(preview.status,200,JSON.stringify(preview.data));
 assert.equal(gateCheck(preview,6).status,'fail');
 assert.equal(gateCheck(preview,6).code,'VIDEO_CLIP_BUDGET');
 assert.equal(preview.data.gate.pass,false);
});

test('preview gate: duplikat setelah submit -> cek 7 AIIDE_DUPLICATE_JOB + existingJobId',async t=>{
 const {call}=await harness(t);
 await fundAdmin(call,50000);
 await configure(call,'hubmodel',{quote:50000,credit:50000});
 const submitted=await call('/api/aiide-video/submit',{input:clip(S,10),consent:CONSENT,expectedQuote:12097});
 assert.equal(submitted.status,201,JSON.stringify(submitted.data));
 const preview=await call('/api/aiide-video/preview',clip(S,10));
 assert.equal(preview.status,200,JSON.stringify(preview.data));
 assert.equal(gateCheck(preview,7).status,'fail');
 assert.equal(gateCheck(preview,7).code,'AIIDE_DUPLICATE_JOB');
 assert.equal(gateCheck(preview,7).detail.existingJobId,submitted.data.job.id);
 assert.equal(preview.data.gate.pass,false);
});

test('motion preview gate: referensi lengkap + dua kantong penuh -> gate.pass true',async t=>{
 const {app,call}=await harness(t);
 await fundAdmin(call,50000);
 await configure(call,'hubmodel',{quote:50000,credit:50000});
 const frame=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAE/wIVQRMJtwAAAABJRU5ErkJggg==','base64');
 const asset=await app.seedance.addAsset(frame,'frame.png');
 await app.seedance.bindReference(asset.id,'https://media.example.org/frame.png');
 const motion={expectedProjectId:null,prompt:'She turns gently toward the window.',motionSpec:{mode:'camera',imageId:asset.id,cameraMove:'Slow push-in'},settings:{model:S,duration:5,resolution:'720p',ratio:'16:9',generateAudio:false}};
 const preview=await call('/api/motion/preview',motion);
 assert.equal(preview.status,200,JSON.stringify(preview.data));
 assert.equal(preview.data.estimate,6049);
 assert.equal(preview.data.gate.pass,true);
 assert.equal(gateCheck(preview,5).status,'pass');
 assert.equal(gateCheck(preview,8).status,'pending');
});

test('motion preview gate: referensi tanpa URL publik -> cek 5 gagal, gate.pass false',async t=>{
 const {app,call}=await harness(t);
 await fundAdmin(call,50000);
 await configure(call,'hubmodel',{quote:50000,credit:50000});
 const frame=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAE/wIVQRMJtwAAAABJRU5ErkJggg==','base64');
 const asset=await app.seedance.addAsset(frame,'frame.png');
 const motion={expectedProjectId:null,prompt:'She turns gently toward the window.',motionSpec:{mode:'camera',imageId:asset.id,cameraMove:'Slow push-in'},settings:{model:S,duration:5,resolution:'720p',ratio:'16:9',generateAudio:false}};
 const preview=await call('/api/motion/preview',motion);
 assert.equal(preview.status,200,JSON.stringify(preview.data));
 assert.equal(gateCheck(preview,5).status,'fail');
 assert.equal(gateCheck(preview,5).code,'AIIDE_LOCAL_ASSETS_NEED_PUBLIC_REFERENCE');
 assert.equal(preview.data.gate.firstFailure.id,5);
 assert.equal(preview.data.gate.pass,false);
});
