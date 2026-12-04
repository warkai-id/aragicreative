import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {copyFile,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLocalConsole} from '../server.mjs';
import {openCredits} from '../credit-ledger.mjs';
import {createEncryptedKeyPools} from '../../../packages/security/src/key-pools.mjs';
import {createAiideVideoEngine} from '../aiide-video.mjs';
import {aragiVideoQuote,classifyUserError} from '../operator-view.mjs';
import {googleFixture} from './support/google.mjs';

const ROUTE3='Seedance2.5 · 720P（全参考）';
const MODEL_S='seedance2.5-S（全参考）';
const CONSENT='I_ACCEPT_PROVIDER_CHARGES';
const RAW_SECRET='sk-hubmodel-super-secret-do-not-leak-987654321';
const RAW_SECRET_2='sk-hubmodel-second-secret-sync-check-123456789';
const PNG_1X1=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAE/wIVQRMJtwAAAABJRU5ErkJggg==','base64');

function makeClient(origin,initialCookie='',initialCsrf=''){
 let cookie=initialCookie,csrf=initialCsrf;
 async function call(path,body,method){
  const m=method||(body!==undefined?'POST':'GET');
  const headers={cookie,origin,'x-dramasaku-csrf':csrf};
  if(body!==undefined)headers['content-type']='application/json';
  const r=await fetch(origin+path,{method:m,headers,body:body!==undefined?JSON.stringify(body):undefined});
  const set=r.headers.getSetCookie?.().find(c=>c.startsWith('aragi_session='))||r.headers.get('set-cookie');
  if(set)cookie=set.split(';')[0];
  const ct=r.headers.get('content-type')||'';
  const data=ct.includes('application/json')?await r.json().catch(()=>({})):await r.text();
  if(data&&typeof data==='object'&&data.csrf)csrf=data.csrf;
  return {status:r.status,headers:r.headers,data};
 }
 async function uploadAsset(name,bytes){
  const r=await fetch(origin+'/api/seedance/assets',{
   method:'POST',
   headers:{cookie,origin,'x-dramasaku-csrf':csrf,'content-type':'application/octet-stream','x-asset-name':encodeURIComponent(name)},
   body:bytes
  });
  return {status:r.status,data:await r.json().catch(()=>({}))};
 }
 async function download(path){
  const r=await fetch(origin+path,{method:'GET',headers:{cookie,origin}});
  const buf=Buffer.from(await r.arrayBuffer());
  return {status:r.status,headers:r.headers,bytes:buf};
 }
 return {call,uploadAsset,download};
}

async function startFixture({root,port,google,vaultKey,adminToken,mock,managedVideo=true}){
 const app=createLocalConsole({
  port,
  managedVideo,
  googleAuth:google.auth,
  adminToken,
  vaultKey,
  vaultFile:join(root,'vault'),
  aiideVideoEnabled:true,
  aiideVideoCapabilityVerified:true,
  channelFetch:mock,
  keyTestFetchImpl:mock,
  channelMediaHosts:{hubmodel:['cdn.example.org']}
 });
 await app.listen();
 const origin='http://127.0.0.1:'+app.server.address().port;
 return {
  app,
  origin,
  async stop(){
   await new Promise(r=>app.server.close(r));
   await app.aiideVideo.close();
  }
 };
}

test('Stage 3.1: RBAC 1 Admin + User A + User B isolation, key masking, key save & catalog sync',async t=>{
 const root=await mkdtemp(join(tmpdir(),'aragi-stage3-rbac-'));
 const port=47000+Math.floor(Math.random()*2000);
 const vaultKey=randomBytes(32);
 const adminToken='stage3-admin-token-2026-secure';
 const google=await googleFixture();
 const sampleVideo=await readFile(new URL('../../../fixtures/fixture-video.mp4',import.meta.url));
 let submitCount=0;
 const mock=async(url,opts)=>{
  if(url==='https://cdn.example.org/out.mp4')return new Response(sampleVideo,{headers:{'content-type':'video/mp4'}});
  if(url==='https://huatianli.cc/v1/models'&&opts.method==='GET')return Response.json({data:[{id:ROUTE3},{id:MODEL_S}]});
  if(url==='https://huatianli.cc/v1/video/generations'&&opts.method==='POST'){
   submitCount++;
   return Response.json({task_id:'task_rbac_'+submitCount,status:'pending'},{status:202});
  }
  if(url.startsWith('https://huatianli.cc/v1/video/generations/task_rbac_')){
   return Response.json({status:'completed',url:'https://cdn.example.org/out.mp4'});
  }
  throw new Error('Unhandled mock URL: '+url);
 };
 const srv=await startFixture({root,port,google,vaultKey,adminToken,mock});
 t.after(async()=>{await srv.stop();await rm(root,{recursive:true,force:true});});

 // Login Admin
 const admin=makeClient(srv.origin);
 assert.equal((await admin.call('/api/login',{token:adminToken})).status,200);

 // Admin saves API key + auto-tests catalog sync (must be fast, responsive, and never return raw secret)
 const t0=Date.now();
 const keyAdd=await admin.call('/api/key-pools',{group:'video',provider:'hubmodel',label:'Hubmodel Utama',secret:RAW_SECRET});
 const elapsedAdd=Date.now()-t0;
 assert.equal(keyAdd.status,201,JSON.stringify(keyAdd.data));
 assert.ok(elapsedAdd<5000,'Simpan key + sync katalog harus responsif (<5s)');
 assert.equal(keyAdd.data.connection?.state,'connected');
 assert.ok(keyAdd.data.connection?.matchingVideoModels?.includes(MODEL_S));
 assert.ok(!JSON.stringify(keyAdd.data).includes(RAW_SECRET),'API key utuh dilarang muncul di respons POST /api/key-pools');

 // Admin adds a creative key (not auto-tested on add) and explicitly tests catalog sync via /api/key-pools/test
 const keyAdd2=await admin.call('/api/key-pools',{group:'creative',provider:'hubmodel',label:'Hubmodel Kreatif',secret:RAW_SECRET_2});
 assert.equal(keyAdd2.status,201);
 const keySync=await admin.call('/api/key-pools/test',{keyId:keyAdd2.data.key.id});
 assert.equal(keySync.status,200,JSON.stringify(keySync.data));
 assert.equal(keySync.data.state,'connected');
 assert.ok(!JSON.stringify(keySync.data).includes(RAW_SECRET_2));

 const keyList=await admin.call('/api/key-pools');
 assert.equal(keyList.status,200);
 assert.ok(!JSON.stringify(keyList.data).includes(RAW_SECRET),'API key utuh dilarang muncul di GET /api/key-pools');
 assert.ok(!JSON.stringify(keyList.data).includes(RAW_SECRET_2));

 // Setup provider lot + route (autoApprove OFF)
 assert.equal((await admin.call('/api/credits/lot',{provider:'hubmodel',unit:'CNY',units:50,principal:137100,fee:0,reference:'LOT-RBAC-1'})).status,200);
 const lotId=(await admin.call('/api/credits/lots')).data.lots[0].id;
 const rev=(await admin.call('/api/video-control')).data.revision;
 const cfg=await admin.call('/api/video-control',{provider:'hubmodel',manual:'hubmodel',mode:'manual',priority:1,limit:2,enabled:true,autoApprove:false,quote:50000,credit:137100,revision:rev});
 assert.equal(cfg.status,200);
 assert.equal(cfg.data.routes.find(r=>r.id==='hubmodel').autoApprove,false);

 // Login User A & User B separately via Google fixture
 const loginA=await google.login(srv.origin,'user-a-sub','signup',{name:'User Alpha'});
 const loginB=await google.login(srv.origin,'user-b-sub','signup',{name:'User Beta'});
 const userA=makeClient(srv.origin,loginA.cookie,loginA.session.csrf);
 const userB=makeClient(srv.origin,loginB.cookie,loginB.session.csrf);

 const accounts=(await admin.call('/api/credits/admin')).data.users;
 const accA=accounts.find(u=>u.label==='user-a-sub@example.test');
 const accB=accounts.find(u=>u.label==='user-b-sub@example.test');
 assert.ok(accA&&accB&&accA.id!==accB.id,'Harus menemukan User A & User B: '+JSON.stringify(accounts));

 // User A & User B request top-up (autoApprove is OFF -> stays pending)
 const reqA=await userA.call('/api/credits/request',{id:'req-user-a-1',amount:25000});
 assert.equal(reqA.status,201);
 assert.equal(reqA.data.autoApproved,false);
 const reqB=await userB.call('/api/credits/request',{id:'req-user-b-1',amount:30000});
 assert.equal(reqB.status,201);
 assert.equal(reqB.data.autoApproved,false);

 // Admin approves both allocations separately
 assert.equal((await admin.call('/api/credits/fund',{owner:accA.id,kind:'topup',amount:25000,reference:'ACC-A-1',related:'req-user-a-1',lot:lotId})).status,200);
 assert.equal((await admin.call('/api/credits/fund',{owner:accB.id,kind:'topup',amount:30000,reference:'ACC-B-1',related:'req-user-b-1',lot:lotId})).status,200);

 // Verify balances are isolated
 const meA=(await userA.call('/api/credits/me')).data;
 const meB=(await userB.call('/api/credits/me')).data;
 assert.equal(meA.available,25000);
 assert.equal(meB.available,30000);
 assert.ok(meA.requests.every(r=>r.id==='req-user-a-1'));
 assert.ok(meB.requests.every(r=>r.id==='req-user-b-1'));

 // User A & User B each upload their own asset
 const assetA=(await userA.uploadAsset('alpha-ref.png',PNG_1X1)).data.asset;
 const assetB=(await userB.uploadAsset('beta-ref.png',PNG_1X1)).data.asset;
 assert.ok(assetA?.id&&assetB?.id&&assetA.id!==assetB.id);

 // Asset isolation checks
 const listA=(await userA.call('/api/seedance/assets')).data.assets;
 const listB=(await userB.call('/api/seedance/assets')).data.assets;
 assert.deepEqual(listA.map(a=>a.id),[assetA.id]);
 assert.deepEqual(listB.map(a=>a.id),[assetB.id]);
 assert.equal((await userA.download(`/api/seedance/assets/${assetB.id}/media`)).status,404);
 assert.equal((await userB.download(`/api/seedance/assets/${assetA.id}/media`)).status,404);
 assert.equal((await userA.call(`/api/seedance/assets/${assetB.id}`,undefined,'DELETE')).status,404);

 // User A & User B submit jobs using their own catalog model token
 const catA=(await userA.call('/api/aiide-video/catalog')).data.models;
 const catB=(await userB.call('/api/aiide-video/catalog')).data.models;
 const modelTokenA=catA[0].id;
 const modelTokenB=catB[0].id;
 const prevA=await userA.call('/api/aiide-video/preview',{model:modelTokenA,mode:'text_to_video',prompt:'User A cinematic shot',duration:5,resolution:'720p',ratio:'9:16',assets:[]});
 const prevB=await userB.call('/api/aiide-video/preview',{model:modelTokenB,mode:'text_to_video',prompt:'User B cinematic shot',duration:5,resolution:'720p',ratio:'9:16',assets:[]});
 assert.equal(prevA.status,200);
 assert.equal(prevB.status,200);
 const subA=await userA.call('/api/aiide-video/submit',{input:{model:modelTokenA,mode:'text_to_video',prompt:'User A cinematic shot',duration:5,resolution:'720p',ratio:'9:16',assets:[]},consent:CONSENT,expectedQuote:prevA.data.estimate,expectedRequestHash:prevA.data.requestHash});
 const subB=await userB.call('/api/aiide-video/submit',{input:{model:modelTokenB,mode:'text_to_video',prompt:'User B cinematic shot',duration:5,resolution:'720p',ratio:'9:16',assets:[]},consent:CONSENT,expectedQuote:prevB.data.estimate,expectedRequestHash:prevB.data.requestHash});
 assert.equal(subA.status,201);
 assert.equal(subB.status,201);
 const jobA=subA.data.job.id,jobB=subB.data.job.id;

 // Pump and complete both jobs
 await srv.app.aiideVideo.pump();
 await srv.app.aiideVideo.check(jobA);
 await srv.app.aiideVideo.check(jobB);

 // Job isolation checks: User A cannot see, check, cancel, or download User B's job
 const statusA=(await userA.call('/api/aiide-video/status')).data;
 const statusB=(await userB.call('/api/aiide-video/status')).data;
 assert.deepEqual(statusA.jobs.map(j=>j.id),[jobA]);
 assert.deepEqual(statusB.jobs.map(j=>j.id),[jobB]);
 assert.equal((await userA.download(`/api/aiide-video/jobs/${jobB}/media`)).status,404);
 assert.equal((await userB.download(`/api/aiide-video/jobs/${jobA}/media`)).status,404);
 assert.equal((await userA.call(`/api/aiide-video/jobs/${jobB}/check`,{})).status,404);
 assert.equal((await userA.call(`/api/aiide-video/jobs/${jobB}/cancel`,{})).status,404);

 // Cross-user reference usage blocked
 const stealRef=await userA.call('/api/aiide-video/preview',{model:modelTokenA,mode:'reference',prompt:'Use @image1',duration:5,resolution:'720p',ratio:'9:16',assets:[{assetId:assetB.id,role:'reference_image'}]});
 assert.equal(stealRef.status,404);

 // Users cannot access ANY provider/admin endpoints or admin scripts
 for(const [method,path] of [
  ['GET','/api/key-pools'],
  ['POST','/api/key-pools'],
  ['POST','/api/key-pools/test'],
  ['GET','/api/video-control'],
  ['POST','/api/video-control'],
  ['GET','/api/credits/admin'],
  ['GET','/api/credits/lots'],
  ['POST','/api/credits/fund'],
  ['GET','/admin-keys.js'],
  ['GET','/provider-cards.mjs']
 ]){
  const rA=await userA.call(path,method==='POST'?{}:undefined,method);
  const rB=await userB.call(path,method==='POST'?{}:undefined,method);
  assert.equal(rA.status,403,`User A harus ditolak 403 di ${method} ${path}, dapat ${rA.status}`);
  assert.equal(rB.status,403,`User B harus ditolak 403 di ${method} ${path}, dapat ${rB.status}`);
 }

 // Admin can audit allocations, usage, exceptions per job without seeing raw API keys
 const adminLedger=await admin.call('/api/credits/admin');
 assert.equal(adminLedger.status,200);
 assert.ok(adminLedger.data.usage.some(u=>u.job===jobA&&u.owner===accA.id));
 assert.ok(adminLedger.data.usage.some(u=>u.job===jobB&&u.owner===accB.id));
 assert.ok(Array.isArray(adminLedger.data.adminExceptions));
 assert.ok(!JSON.stringify(adminLedger.data).includes(RAW_SECRET));
});

test('Stage 3.2: End-to-end team flow + Studio restart mid-job -> result appears automatically, no resubmit, charged once',async t=>{
 const root=await mkdtemp(join(tmpdir(),'aragi-stage3-restart-'));
 const port=47200+Math.floor(Math.random()*2000);
 const vaultKey=randomBytes(32);
 const adminToken='stage3-restart-admin-token-2026';
 const google=await googleFixture();
 const sampleVideo=await readFile(new URL('../../../fixtures/fixture-video.mp4',import.meta.url));
 let submitCalls=0;
 let providerDone=false;
 const mock=async(url,opts)=>{
  if(url==='https://cdn.example.org/restart-out.mp4')return new Response(sampleVideo,{headers:{'content-type':'video/mp4'}});
  if(url==='https://huatianli.cc/v1/models'&&opts.method==='GET')return Response.json({data:[{id:MODEL_S}]});
  if(url==='https://huatianli.cc/v1/video/generations'&&opts.method==='POST'){
   submitCalls++;
   return Response.json({task_id:'task_restart_001',status:'pending'},{status:202});
  }
  if(url==='https://huatianli.cc/v1/video/generations/task_restart_001'){
   if(!providerDone)return Response.json({status:'processing',progress:55});
   return Response.json({status:'completed',url:'https://cdn.example.org/restart-out.mp4'});
  }
  throw new Error('Unhandled mock URL: '+url);
 };

 // Phase 1: Start Studio, setup admin + user, submit job while provider is still processing
 let srv=await startFixture({root,port,google,vaultKey,adminToken,mock});
 t.after(async()=>{try{await srv.stop();}catch{} await rm(root,{recursive:true,force:true});});

 const admin1=makeClient(srv.origin);
 assert.equal((await admin1.call('/api/login',{token:adminToken})).status,200);
 assert.equal((await admin1.call('/api/key-pools',{group:'video',provider:'hubmodel',label:'Hubmodel Mock',secret:RAW_SECRET})).status,201);
 assert.equal((await admin1.call('/api/credits/lot',{provider:'hubmodel',unit:'CNY',units:20,principal:54840,fee:0,reference:'LOT-RESTART-1'})).status,200);
 const lotId=(await admin1.call('/api/credits/lots')).data.lots[0].id;
 const rev=(await admin1.call('/api/video-control')).data.revision;
 assert.equal((await admin1.call('/api/video-control',{provider:'hubmodel',manual:'hubmodel',mode:'manual',priority:1,limit:1,enabled:true,autoApprove:false,quote:50000,credit:54840,revision:rev})).status,200);

 // User logs in, requests top-up, admin ACCs once
 const loginU=await google.login(srv.origin,'user-restart-sub','signup',{name:'User Restart'});
 const user1=makeClient(srv.origin,loginU.cookie,loginU.session.csrf);
 const userAcc=(await admin1.call('/api/credits/admin')).data.users.find(u=>u.label==='user-restart-sub@example.test');
 assert.ok(userAcc,'User Restart harus tercatat di daftar akun');
 assert.equal((await user1.call('/api/credits/request',{id:'req-restart-1',amount:20000})).data.autoApproved,false);
 assert.equal((await admin1.call('/api/credits/fund',{owner:userAcc.id,kind:'topup',amount:20000,reference:'ACC-RESTART-1',related:'req-restart-1',lot:lotId})).status,200);
 // Repeat ACC with same reference is idempotent (no double allocation); new reference on same request is 409
 assert.equal((await admin1.call('/api/credits/fund',{owner:userAcc.id,kind:'topup',amount:20000,reference:'ACC-RESTART-1',related:'req-restart-1',lot:lotId})).status,200);
 assert.equal((await admin1.call('/api/credits/fund',{owner:userAcc.id,kind:'topup',amount:20000,reference:'ACC-RESTART-DUP',related:'req-restart-1',lot:lotId})).status,409);

 // User sees available balance immediately (exactly 20000, never 40000), checks quote, clicks once
 assert.equal((await user1.call('/api/credits/me')).data.available,20000);
 const modelToken=(await user1.call('/api/aiide-video/catalog')).data.models[0].id;
 const expectedQuote=aragiVideoQuote({provider:'hubmodel',model:MODEL_S,resolution:'720p',duration:5}).totalRp;
 const prev=await user1.call('/api/aiide-video/preview',{model:modelToken,mode:'text_to_video',prompt:'Restart recovery test clip',duration:5,resolution:'720p',ratio:'9:16',assets:[]});
 assert.equal(prev.status,200);
 assert.equal(prev.data.estimate,expectedQuote);
 assert.equal(prev.data.gate.pass,true);

 const sub=await user1.call('/api/aiide-video/submit',{
  input:{model:modelToken,mode:'text_to_video',prompt:'Restart recovery test clip',duration:5,resolution:'720p',ratio:'9:16',assets:[]},
  consent:CONSENT,expectedQuote,expectedRequestHash:prev.data.requestHash,actionId:'action-restart-recovery-001'
 });
 assert.equal(sub.status,201);
 const jobId=sub.data.job.id;

 // Pump submits once to provider, status becomes submitted/running
 await srv.app.aiideVideo.pump();
 await srv.app.aiideVideo.check(jobId);
 assert.equal(submitCalls,1);
 assert.equal(srv.app.aiideVideo.job(jobId).status,'running');

 // Phase 2: Simulate Studio restart mid-job!
 await srv.stop();
 providerDone=true;
 srv=await startFixture({root,port,google,vaultKey,adminToken,mock});

 // Pump + poll after restart: MUST NOT resubmit, MUST download & archive & settle once
 await srv.app.aiideVideo.pump();
 assert.equal(submitCalls,1,'Restart Studio dilarang mengirim ulang job ke provider');
 await srv.app.aiideVideo.check(jobId);
 assert.equal(submitCalls,1,'Poll setelah restart tetap tepat 1 kali submit');

 const recovered=srv.app.aiideVideo.job(jobId);
 assert.equal(recovered.status,'ready');
 assert.ok(recovered.assetId,'Hasil harus otomatis tersimpan di galeri aset setelah restart');

 // User logs back in after restart -> sees result in gallery, downloads MP4, charged exactly once
 const loginU2=await google.login(srv.origin,'user-restart-sub','signin');
 const user2=makeClient(srv.origin,loginU2.cookie,loginU2.session.csrf);
 const st2=(await user2.call('/api/aiide-video/status')).data;
 assert.equal(st2.jobs.find(j=>j.id===jobId)?.status,'ready');
 const dl=await user2.download(`/api/aiide-video/jobs/${jobId}/media?download=1`);
 assert.equal(dl.status,200);
 assert.equal(dl.headers.get('content-type'),'video/mp4');
 assert.equal(dl.bytes.length,sampleVideo.length);

 const actualDur=Math.max(1,Math.round(recovered.mediaDuration));
 const expectedCharged=aragiVideoQuote({provider:'hubmodel',model:MODEL_S,resolution:'720p',duration:actualDur}).totalRp;
 const meAfter=(await user2.call('/api/credits/me')).data;
 assert.equal(meAfter.held,0);
 assert.equal(meAfter.usage.length,1,'Tepat satu transaksi tagihan untuk job tersebut');
 assert.equal(meAfter.spent,expectedCharged,'Saldo ditagih tepat sekali sesuai durasi aktual hasil');
 assert.ok(meAfter.spent<=expectedQuote,'Tagihan aktual tidak boleh melebihi quote');
 assert.equal(meAfter.available,20000-expectedCharged);
});

test('Stage 3.3: Pre-submit release gates block Generate on unreadable provider balance, unverified tariff, and ambiguous job',async t=>{
 const root=await mkdtemp(join(tmpdir(),'aragi-stage3-gates-'));
 const port=47400+Math.floor(Math.random()*2000);
 const vaultKey=randomBytes(32);
 const adminToken='stage3-gates-admin-token-2026';
 const google=await googleFixture();
 let failSubmitNetwork=false;
 let submitCalls=0;
 const mock=async(url,opts)=>{
  if(url==='https://huatianli.cc/v1/models'&&opts.method==='GET')return Response.json({data:[{id:MODEL_S}]});
  if(url==='https://huatianli.cc/v1/video/generations'&&opts.method==='POST'){
   submitCalls++;
   if(failSubmitNetwork)throw new Error('ECONNRESET');
   return Response.json({task_id:'task_gate_ok_'+submitCalls,status:'pending'},{status:202});
  }
  if(url.startsWith('https://huatianli.cc/v1/video/generations/task_reconciled_'))return Response.json({status:'processing',progress:20});
  throw new Error('Unhandled mock URL: '+url);
 };
 const srv=await startFixture({root,port,google,vaultKey,adminToken,mock});
 t.after(async()=>{await srv.stop();await rm(root,{recursive:true,force:true});});

 const admin=makeClient(srv.origin);
 assert.equal((await admin.call('/api/login',{token:adminToken})).status,200);
 assert.equal((await admin.call('/api/key-pools',{group:'video',provider:'hubmodel',label:'Hubmodel Gate',secret:RAW_SECRET})).status,201);
 assert.equal((await admin.call('/api/credits/lot',{provider:'hubmodel',unit:'CNY',units:20,principal:54840,fee:0,reference:'LOT-GATE-1'})).status,200);
 const lotId=(await admin.call('/api/credits/lots')).data.lots[0].id;
 assert.equal((await admin.call('/api/credits/request',{id:'req-admin-gate',amount:30000})).status,201);
 assert.equal((await admin.call('/api/credits/fund',{owner:'local-admin',kind:'topup',amount:30000,reference:'ACC-ADMIN-GATE',related:'req-admin-gate',lot:lotId})).status,200);

 // 1) Saldo provider belum terbaca / kosong (credit: 0) -> blocks preview & submit
 let rev=(await admin.call('/api/video-control')).data.revision;
 // Note: enabling route with credit 0 is blocked at configure; set route enabled with credit 54840 then test 0 via disabled/unreadable
 assert.equal((await admin.call('/api/video-control',{provider:'hubmodel',manual:'hubmodel',mode:'manual',priority:1,limit:1,enabled:true,autoApprove:false,quote:50000,credit:54840,revision:rev})).status,200);
 // Configure route credit to 0 (unreadable/empty) via non-enabled or insufficient balance check
 const expectedQuote=aragiVideoQuote({provider:'hubmodel',model:MODEL_S,resolution:'720p',duration:5}).totalRp;
 rev=(await admin.call('/api/video-control')).data.revision;
 assert.equal((await admin.call('/api/video-control',{provider:'hubmodel',manual:'hubmodel',mode:'manual',priority:1,limit:1,enabled:true,autoApprove:false,quote:50000,credit:100,revision:rev})).status,200);
 const prevLow=await admin.call('/api/aiide-video/preview',{model:MODEL_S,mode:'text_to_video',prompt:'Gate test low provider balance',duration:5,resolution:'720p',ratio:'9:16',assets:[]});
 assert.equal(prevLow.data.gate.pass,false);
 assert.equal(prevLow.data.gate.firstFailure.code,'VIDEO_BUDGET_REQUIRED');
 const subLow=await admin.call('/api/aiide-video/submit',{input:{model:MODEL_S,mode:'text_to_video',prompt:'Gate test low provider balance',duration:5,resolution:'720p',ratio:'9:16',assets:[]},consent:CONSENT,expectedQuote});
 assert.equal(subLow.status,409);
 assert.equal(subLow.data.error,'VIDEO_BUDGET_REQUIRED');
 assert.ok(subLow.data.userError.action.includes('saldo'));
 assert.equal(submitCalls,0);

 // 2) Unverified tariff (priceVideo returns null) -> blocks checkGate & submit in managed mode
 const priceRoot=await mkdtemp(join(tmpdir(),'aragi-stage3-noprice-'));
 t.after(()=>rm(priceRoot,{recursive:true,force:true}));
 const kp=createEncryptedKeyPools({file:join(priceRoot,'kp.enc.json'),key:vaultKey});
 await kp.add({group:'video',provider:'hubmodel',label:'NoPrice Key',secret:RAW_SECRET});
 const noPriceEngine=createAiideVideoEngine({
  root:join(priceRoot,'jobs'),keyPool:kp,managed:true,enabled:true,capabilityVerified:true,
  catalogFetch:mock,channelFetch:mock,priceVideo:()=>null
 });
 await noPriceEngine.init();
 const npRev=noPriceEngine.control().revision;
 await noPriceEngine.configure({provider:'hubmodel',manual:'hubmodel',mode:'manual',priority:1,limit:1,enabled:true,quote:50000,credit:50000,revision:npRev});
 const plan=await noPriceEngine.prepare({model:MODEL_S,mode:'text_to_video',prompt:'Tariff check',duration:5,resolution:'720p',ratio:'9:16',assets:[]});
 const npGate=await noPriceEngine.checkGate({plan,estimate:expectedQuote,ownerId:'local-admin'});
 assert.equal(npGate.pass,false);
 assert.equal(npGate.firstFailure.code,'VIDEO_PRICE_UNAVAILABLE');
 await assert.rejects(
  noPriceEngine.submit({input:{model:MODEL_S,mode:'text_to_video',prompt:'Tariff check',duration:5,resolution:'720p',ratio:'9:16',assets:[]},consent:CONSENT,expectedQuote}),
  {code:'VIDEO_PRICE_UNAVAILABLE'}
 );
 assert.ok(classifyUserError('VIDEO_PRICE_UNAVAILABLE').action.includes('Tarif resmi'));
 await noPriceEngine.close();

 // 3) Ambiguous job (submission_unknown) -> blocks new Generate until reconciled
 rev=(await admin.call('/api/video-control')).data.revision;
 assert.equal((await admin.call('/api/video-control',{provider:'hubmodel',manual:'hubmodel',mode:'manual',priority:1,limit:2,enabled:true,autoApprove:false,quote:50000,credit:54840,revision:rev})).status,200);
 failSubmitNetwork=true;
 const subAmb=await admin.call('/api/aiide-video/submit',{input:{model:MODEL_S,mode:'text_to_video',prompt:'First job goes ambiguous',duration:5,resolution:'720p',ratio:'9:16',assets:[]},consent:CONSENT,expectedQuote});
 assert.equal(subAmb.status,201);
 await srv.app.aiideVideo.pump();
 assert.equal(srv.app.aiideVideo.job(subAmb.data.job.id).status,'submission_unknown');

 // Attempting a brand-new job while ambiguous job exists MUST be blocked
 const prevBlocked=await admin.call('/api/aiide-video/preview',{model:MODEL_S,mode:'text_to_video',prompt:'Second different job while first is ambiguous',duration:5,resolution:'720p',ratio:'9:16',assets:[]});
 assert.equal(prevBlocked.status,200);
 assert.equal(prevBlocked.data.gate.pass,false);
 assert.equal(prevBlocked.data.gate.firstFailure.code,'VIDEO_AMBIGUOUS_JOB_PENDING');
 const subBlocked=await admin.call('/api/aiide-video/submit',{input:{model:MODEL_S,mode:'text_to_video',prompt:'Second different job while first is ambiguous',duration:5,resolution:'720p',ratio:'9:16',assets:[]},consent:CONSENT,expectedQuote});
 assert.equal(subBlocked.status,409);
 assert.equal(subBlocked.data.error,'VIDEO_AMBIGUOUS_JOB_PENDING');
 assert.ok(subBlocked.data.userError.action.includes('belum pasti'));

 // Reconcile ambiguous job -> gate unblocks for new Generate
 const rec=await admin.call('/api/video-control/reconcile',{id:subAmb.data.job.id,outcome:'confirmed_not_created'});
 assert.equal(rec.status,200,JSON.stringify(rec.data));
 const prevUnblocked=await admin.call('/api/aiide-video/preview',{model:MODEL_S,mode:'text_to_video',prompt:'Second different job after reconcile',duration:5,resolution:'720p',ratio:'9:16',assets:[]});
 assert.equal(prevUnblocked.data.gate.pass,true);
});

test('Stage 3.4: SQLite staging backup & restore preserves ledger, allocations, usage, and admin_exceptions intact',async t=>{
 const root=await mkdtemp(join(tmpdir(),'aragi-stage3-backup-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const dbFile=join(root,'internal-credit.sqlite');
 const backupFile=join(root,'backup-staging.sqlite');

 const c1=openCredits(dbFile);
 // Populate lots, requests, allocations, normal settled usage, and overrun admin_exception
 c1.lot({provider:'hubmodel',unit:'CNY',units:100,principal:274200,fee:1500,reference:'LOT-BACKUP-1'});
 const lotId=c1.lotBalances()[0].id;
 c1.request('user-a',{id:'req-b-a',amount:50000});
 c1.request('user-b',{id:'req-b-b',amount:40000});
 c1.fund({owner:'user-a',kind:'topup',amount:50000,reference:'ACC-B-A',related:'req-b-a',lot:lotId});
 c1.fund({owner:'user-b',kind:'topup',amount:40000,reference:'ACC-B-B',related:'req-b-b',lot:lotId});

 // Normal settled job for user-a
 c1.hold('job-norm-1','user-a',{studio:'video',provider:'hubmodel',model:MODEL_S,videoCap:6049},6049);
 c1.settle({job:'job-norm-1',method:'measured',evidence:'task-norm-1',lot:lotId,quantity:5,unitPrice:'0.35',blockSize:1,marginRp:1250,absorbOverrun:true});

 // Overrun job (Rp6416 quote vs Rp6417 actual) for user-b -> admin_exceptions
 c1.hold('job-over-1','user-b',{studio:'video',provider:'hubmodel',model:ROUTE3,videoCap:6416},6416);
 c1.settle({job:'job-over-1',method:'measured',evidence:'task-over-1',lot:lotId,quantity:5,unitPrice:'0.46807',blockSize:1,marginRp:0,absorbOverrun:true});

 const beforeAdmin=c1.admin();
 const beforeBalA=c1.balance('user-a');
 const beforeBalB=c1.balance('user-b');
 const beforeLots=c1.lotBalances();
 assert.equal(beforeAdmin.adminExceptions.length,1);
 assert.equal(beforeAdmin.adminExceptions[0].job,'job-over-1');

 // 1) Backup atomically using backupTo()
 c1.backupTo(backupFile);
 c1.close();

 // 2) Simulate database corruption / accidental wipe (including WAL/SHM sidecars)
 await writeFile(dbFile,'CORRUPTED-STAGING-DB-SIMULATION');
 await rm(dbFile+'-wal',{force:true});
 await rm(dbFile+'-shm',{force:true});

 // 3) Restore from backup
 await copyFile(backupFile,dbFile);
 const c2=openCredits(dbFile);
 try{
  const afterAdmin=c2.admin();
  const afterBalA=c2.balance('user-a');
  const afterBalB=c2.balance('user-b');
  const afterLots=c2.lotBalances();

  assert.deepEqual(afterBalA,beforeBalA,'Saldo User A harus pulih 100%');
  assert.deepEqual(afterBalB,beforeBalB,'Saldo User B harus pulih 100%');
  assert.deepEqual(afterLots,beforeLots,'Saldo lot CNY & alokasi harus pulih 100%');
  assert.equal(afterAdmin.funds.length,beforeAdmin.funds.length);
  assert.equal(afterAdmin.requests.length,beforeAdmin.requests.length);
  assert.equal(afterAdmin.usage.length,beforeAdmin.usage.length);
  assert.deepEqual(afterAdmin.adminExceptions,beforeAdmin.adminExceptions,'Tabel admin_exceptions harus pulih 100%');
 }finally{
  c2.close();
 }
});

test('Stage 3.5: i18n.js pairs array integrity (no missing-comma undefined hole that breaks language persistence)',async()=>{
 const src=await readFile(new URL('../i18n.js',import.meta.url),'utf8');
 const m=src.match(/const pairs=\[([\s\S]*?)\];\n const translations/);
 assert.ok(m,'Harus menemukan array pairs di i18n.js');
 const pairs=new Function('return ['+m[1]+']')();
 assert.ok(pairs.length>100);
 for(let i=0;i<pairs.length;i++){
  assert.ok(Array.isArray(pairs[i])&&pairs[i].length===2&&typeof pairs[i][0]==='string'&&typeof pairs[i][1]==='string',`Entri i18n.js indeks ${i} tidak valid: ${JSON.stringify(pairs[i])}`);
 }
});

