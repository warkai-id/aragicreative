import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile,access,utimes,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {createLocalConsole} from '../server.mjs';
import {createEncryptedKeyPools} from '../../../packages/security/src/key-pools.mjs';
import {createAiideVideoEngine} from '../aiide-video.mjs';
import {createSeedanceLocalStore} from '../../../packages/media/src/seedance-local-store.mjs';
import {referenceDelivery} from '../reference-delivery.mjs';
import {createProductionStore} from '../production.mjs';

// Auto-reset 72 jam (spec 2 Des 2026, koreksi 09:49 WIB + penyamaan 09:58 WIB).
// Jam palsu disuntikkan lewat expireResults({now}) / expireRenders({now}) —
// uji 72 jam sungguhan tidak ditunggu (spec §5).
const MODEL_S='seedance2.5-S（全参考）';
const fixture=new URL('../../../fixtures/fixture-video.mp4',import.meta.url);
const HOUR=3600000;

// Harness konsol (pola aiide-video-autosettle.test.mjs, Hubmodel saja).
async function harness(){
 const root=await mkdtemp(join(tmpdir(),'aragi-autoreset-'));
 const clip=await readFile(fixture);
 const provider=async(url,opts={})=>{
  const u=new URL(url);
  if(u.pathname.endsWith('/models'))return Response.json({data:[{id:MODEL_S}]});
  if(u.hostname==='cdn.example.test')
   return new Response(clip,{headers:{'content-type':'video/mp4','content-length':String(clip.length)}});
  if(opts.method==='POST')return Response.json({id:'task_hub_1'});
  if(u.pathname.endsWith('/content'))
   return new Response(clip,{headers:{'content-type':'video/mp4','content-length':String(clip.length)}});
  return Response.json({status:'completed',url:'https://cdn.example.test/out.mp4'});
 };
 const app=createLocalConsole({port:44000+Math.floor(Math.random()*9000),managedVideo:true,
  adminToken:'test-autoreset-admin-token-123456',vaultKey:randomBytes(32).toString('base64'),
  vaultFile:join(root,'secret.enc.json'),aiideVideoEnabled:true,aiideVideoCapabilityVerified:true,
  channelFetch:provider,keyTestFetchImpl:provider,channelMediaHosts:{hubmodel:['cdn.example.test']}});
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
 const login=await call('/api/login','POST',{token:'test-autoreset-admin-token-123456'});
 assert.equal(login.status,200);
 const close=async()=>{
  await new Promise(resolve=>app.server.close(resolve));
  await app.aiideVideo.close();
  await rm(root,{recursive:true,force:true});
 };
 return {app,call,close,root};
}

async function hubmodelFunded(h){
 await h.app.keyPools.add({label:'Hubmodel mock',provider:'hubmodel',group:'video',secret:'mock-hubmodel-key'});
 assert.equal((await h.call('/api/credits/lot','POST',{provider:'hubmodel',unit:'CNY',units:30,principal:82260,fee:0,reference:'HUBMODEL-QA-30CNY'})).status,200);
 const lot=(await h.call('/api/credits/lots')).data.lots[0];
 assert.equal((await h.call('/api/credits/request','POST',{id:'req-qa-50000',amount:50000})).status,201);
 assert.equal((await h.call('/api/credits/fund','POST',{owner:'local-admin',kind:'topup',amount:50000,reference:'ACC-qa-50000',related:'req-qa-50000',lot:lot.id})).status,200);
 return lot;
}

async function runJob(h){
 const revision=(await h.call('/api/video-control')).data.revision;
 const res=await h.call('/api/video-control','POST',{provider:'hubmodel',manual:'hubmodel',mode:'manual',priority:1,limit:1,enabled:true,quote:30000,credit:32260,revision});
 assert.equal(res.status,200,res.data?.error||'');
 const submit=await h.call('/api/aiide-video/submit','POST',{input:{model:MODEL_S,mode:'text_to_video',prompt:'Uji auto-reset: satu klip pendek.',ratio:'9:16',resolution:'720p',duration:10,assets:[]},consent:'I_ACCEPT_PROVIDER_CHARGES',expectedQuote:12097});
 assert.equal(submit.status,201,JSON.stringify(submit.data));
 const id=submit.data.job.id;
 await h.app.aiideVideo.pump();
 const job=await h.app.aiideVideo.check(id);
 assert.equal(job.status,'ready');
 return {id,job};
}

test('MP4 job: belum terhapus sebelum 72 jam; in-use dilewati; terhapus 72 jam setelah ready; baris hilang, ledger tetap',async t=>{
 const h=await harness();
 t.after(h.close);
 await hubmodelFunded(h);
 const {id,job}=await runJob(h);
 const mp4Path=join(h.root,'aiide-video','mp4',job.mediaSha256+'.mp4');
 await access(mp4Path);
 // Deadline berikutnya = ready + 72 jam (masukan schedule, D2).
 const expiry=h.app.aiideVideo.nextResultExpiry();
 assert.ok(Math.abs(expiry-(Date.now()+72*HOUR))<60000);
 // Belum 72 jam: tidak tersapu, baris tetap ada.
 assert.deepEqual(await h.app.aiideVideo.expireResults({now:Date.now()+71*HOUR}),{deleted:0,ids:[]});
 await access(mp4Path);
 assert.equal((await h.app.aiideVideo.list()).jobs.some(j=>j.id===id),true);
 // Sedang dialirkan: dilewati sapuan ini (D5, penundaan).
 const media=await h.app.aiideVideo.mediaPath(id);
 assert.deepEqual(await h.app.aiideVideo.expireResults({now:Date.now()+73*HOUR}),{deleted:0,ids:[]});
 await access(mp4Path);
 // Stream ditutup + cleanup: sapuan berikutnya menghapus.
 media.stream.destroy();media.cleanup();
 assert.deepEqual(await h.app.aiideVideo.expireResults({now:Date.now()+73*HOUR}),{deleted:1,ids:[id]});
 await assert.rejects(access(mp4Path),{code:'ENOENT'});
 // Baris hilang dari daftar hasil (list + status endpoint), record tetap ada.
 assert.equal((await h.app.aiideVideo.list()).jobs.some(j=>j.id===id),false);
 assert.equal((await h.call('/api/aiide-video/status')).data.jobs.some(j=>j.id===id),false);
 const kept=h.app.aiideVideo.job(id);
 assert.equal(kept.mediaExpired,true);assert.equal(kept.status,'ready');
 // Ledger tetap: baris pemakaian kredit masih ada.
 const admin=(await h.call('/api/credits/admin')).data;
 assert.ok(admin.usage.find(u=>u.job===id));
 // Attach + unduh setelah hapus: error jelas, bukan crash.
 await assert.rejects(h.app.aiideVideo.attach(id,null),{code:'AIIDE_MEDIA_NOT_READY'});
 const mediaRes=await h.call('/api/aiide-video/jobs/'+id+'/media');
 assert.equal(mediaRes.status,404);assert.equal(mediaRes.data.error,'AIIDE_MEDIA_NOT_READY');
});

test('job lama tanpa readyAt tetap tersapu memakai updatedAt sebagai jangkar',async t=>{
 const root=await mkdtemp(join(tmpdir(),'aragi-reset-legacy-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const clip=await readFile(fixture);
 const sha=createHash('sha256').update(clip).digest('hex');
 const keys=createEncryptedKeyPools({file:join(root,'pool.enc.json'),key:randomBytes(32).toString('base64')});
 await keys.add({group:'video',provider:'hubmodel',label:'Hubmodel test',secret:'hubmodel-local-fake-key-for-test'});
 const jobsRoot=join(root,'jobs');
 await mkdir(join(jobsRoot,'mp4'),{recursive:true});
 await writeFile(join(jobsRoot,'mp4',sha+'.mp4'),clip);
 const old=new Date(Date.now()-73*HOUR).toISOString();
 const job={id:randomBytes(12).toString('hex'),ownerId:'local-admin',projectId:null,source:'local_generation',provider:'hubmodel',model:MODEL_S,mode:'text_to_video',createdAt:old,updatedAt:old,status:'ready',mediaSha256:sha,mediaBytes:clip.length,mediaDuration:2,quote:0,reserved:0};
 await writeFile(join(jobsRoot,'aiide-video-jobs.json'),JSON.stringify({version:1,jobs:[job],revision:0}));
 const engine=createAiideVideoEngine({root:jobsRoot,keyPool:keys,enabled:true,capabilityVerified:true,channelFetch:async()=>{throw Error('network must not run');},catalogFetch:async()=>Response.json({data:[{id:MODEL_S}]})});
 await engine.init();
 assert.deepEqual(await engine.expireResults(),{deleted:1,ids:[job.id]});
 await assert.rejects(access(join(jobsRoot,'mp4',sha+'.mp4')),{code:'ENOENT'});
 assert.equal(engine.job(job.id).mediaExpired,true);
 assert.equal((await engine.list()).jobs.length,0);
 await engine.close();
});

test('URL referensi master kedaluwarsa 72 jam, bukan tak terbatas',async t=>{
 const root=await mkdtemp(join(tmpdir(),'aragi-reset-ref-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const now=Date.now();
 const store=createSeedanceLocalStore({root,clock:()=>now});
 await store.init();
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAE/wIVQRMJtwAAAABJRU5ErkJggg==','base64');
 const a=await store.addAsset(bytes,'master.png',{projectId:'p'});
 await store.pinMaster(a.id,'p');
 const key=randomBytes(32),origin='https://studio.example.org';
 const end=Date.parse(a.createdAt)+72*HOUR;
 const nearEnd=referenceDelivery(origin,key,store,()=>end-100).resolve(a,true);
 assert.equal(Number(new URL(nearEnd.providerReference).pathname.split('/').at(-2)),end);
 const signed=referenceDelivery(origin,key,store,()=>Date.parse(a.createdAt)).resolve(a,true);
 const path=new URL(signed.providerReference).pathname;
 assert.equal(referenceDelivery(origin,key,store,()=>end+1000).authorize(path),null);
 assert.equal(referenceDelivery(origin,key,store,()=>end+1000).resolve(a,true).providerReference,undefined);
});

test('render film lokal: ready >72 jam terhapus (entri+file); muda, rendering, yatim, dan in-use ditangani',async t=>{
 const root=await mkdtemp(join(tmpdir(),'aragi-render-reset-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const prodRoot=join(root,'production');
 await mkdir(prodRoot,{recursive:true});
 const workspace={read:async()=>({workspace:{input:{projectName:'Tes'},plan:{shots:[]}},projectId:'p1'})};
 const store=createProductionStore({root:prodRoot,workspace,assets:{resolveAsset:()=>null}});
 const mp4=Buffer.from('fake-mp4');
 const now=Date.now();
 const oldId=randomBytes(12).toString('hex'),youngId=randomBytes(12).toString('hex'),
  busyId=randomBytes(12).toString('hex'),inUseId=randomBytes(12).toString('hex');
 const render=(id,status,finishedAt)=>({id,status,signature:'s',projectHash:'h',createdAt:new Date(now-74*HOUR).toISOString(),finishedAt,source:'local_edit',paidCalls:0,bytes:mp4.length,sha256:'x',duration:3});
 await writeFile(join(prodRoot,'production.json'),JSON.stringify({schema:1,projects:{p1:{revision:1,briefs:[],reviews:[],timeline:{clips:[],audioAssetId:null},events:[],renders:[
  render(oldId,'ready',new Date(now-73*HOUR).toISOString()),
  render(youngId,'ready',new Date(now-1*HOUR).toISOString()),
  render(busyId,'rendering',null),
  // In-use: baru jatuh tempo 1 jam lagi, supaya sapuan pertama melewatinya.
  render(inUseId,'ready',new Date(now-71*HOUR).toISOString()),
 ]}}}));
 for(const id of [oldId,youngId,busyId,inUseId])await writeFile(join(prodRoot,id+'.mp4'),mp4);
 // Yatim: file tanpa entri — satu tua, satu baru.
 const orphanOld=randomBytes(12).toString('hex'),orphanYoung=randomBytes(12).toString('hex');
 await writeFile(join(prodRoot,orphanOld+'.mp4'),mp4);
 await writeFile(join(prodRoot,orphanYoung+'.mp4'),mp4);
 await utimes(join(prodRoot,orphanOld+'.mp4'),new Date(now-73*HOUR),new Date(now-73*HOUR));
 await store.init();
 // Deadline berikutnya = kedaluwarsa render tua (masukan schedule, D2).
 assert.equal(store.nextRenderExpiry(),Date.parse(new Date(now-73*HOUR).toISOString())+72*HOUR);
 // Render tua + yatim tua terhapus; muda, rendering, yatim muda tetap.
 assert.deepEqual(await store.expireRenders({now}),{deleted:2,renders:1,orphans:1});
 await assert.rejects(access(join(prodRoot,oldId+'.mp4')),{code:'ENOENT'});
 await assert.rejects(access(join(prodRoot,orphanOld+'.mp4')),{code:'ENOENT'});
 await access(join(prodRoot,youngId+'.mp4'));
 await access(join(prodRoot,busyId+'.mp4'));
 await access(join(prodRoot,orphanYoung+'.mp4'));
 // In-use: render yang jatuh tempo (jam +2) tapi sedang dialirkan dilewati,
 // lalu terhapus setelah stream ditutup.
 const media=await store.media(inUseId);
 assert.deepEqual(await store.expireRenders({now:now+2*HOUR}),{deleted:0,renders:0,orphans:0});
 await access(join(prodRoot,inUseId+'.mp4'));
 media.stream.destroy();media.cleanup();
 assert.deepEqual(await store.expireRenders({now:now+2*HOUR}),{deleted:1,renders:1,orphans:0});
 await assert.rejects(access(join(prodRoot,inUseId+'.mp4')),{code:'ENOENT'});
 // Baris kedaluwarsa hilang dari daftar; rendering (ditandai interrupted
 // saat init) tetap tercatat.
 const state=await store.state();
 assert.deepEqual(state.renders.map(r=>r.id).sort(),[youngId,busyId].sort());
 assert.equal(state.renders.find(r=>r.id===busyId).status,'interrupted');
 // Media render yang sudah terhapus: 404 jelas.
 await assert.rejects(store.media(oldId),{code:'RENDER_NOT_FOUND'});
});
