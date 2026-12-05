// Harga live di tombol Hasilkan (2 Des 2026): estimasi live ganti plafon
// di tombol + preview + submit + hold; gerbang status pakai estimasi
// minimum route (amendemen audit Dramasaku); sakelar runtime payloadShape
// (D9). Spec: ~/workspace/aragi-live-price-spec.md (§4, §6, D4, D9).
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLocalConsole} from '../server.mjs';
import {researchPrice,researchVideoEstimate,researchRouteMinEstimate} from '../operator-view.mjs';
import {normalizeControl,initialControl,settingsUpdate} from '../video-control.mjs';

const S='seedance2.5-S（全参考）';
const ROUTE3='Seedance2.5 · 720P（全参考）';
const LANCHI='seedance-2.5 · 720P · 澜驰B(¥7.5)';
const LITE='seedance2.5-720p-lite';
const MAX='seedance2.5-720-max';
const FLASH='seedance2.5-flash-720p';
const HUBMODELS=[ROUTE3,LANCHI,S];
const CATALOG=[...HUBMODELS,'gpt-image-2','glm-5.3-flash'];
const CONSENT='I_ACCEPT_PROVIDER_CHARGES';

const clip=(model,duration=10,prompt='Uji harga live: satu klip pendek.')=>({model,mode:'text_to_video',prompt,ratio:'9:16',resolution:'720p',duration,assets:[]});

async function harness(t){
  const root=await mkdtemp(join(tmpdir(),'aragi-live-price-'));
  const port=46000+Math.floor(Math.random()*4000);
  const posts=[];
  const taskPolls=new Map();
  const video=await readFile(new URL('../../../fixtures/fixture-video.mp4',import.meta.url));
  const mock=async(url,opts)=>{
    if(url==='https://cdn.example.org/output.mp4')return new Response(video,{headers:{'content-type':'video/mp4'}});
    if(url==='https://huatianli.cc/v1/models'&&opts.method==='GET')return Response.json({data:CATALOG.map(id=>({id}))});
    if(url==='https://huatianli.cc/v1/video/generations'&&opts.method==='POST'){posts.push(JSON.parse(opts.body));return Response.json({task_id:'task_live_'+posts.length,status:'pending'},{status:202});}
    if(url.startsWith('https://huatianli.cc/v1/video/generations/task_live_')){const n=(taskPolls.get(url)??0)+1;taskPolls.set(url,n);return Response.json(n===1?{status:'processing',progress:40}:{status:'completed',url:'https://cdn.example.org/output.mp4'});}
    throw new Error('mock tidak menangani '+url);
  };
  const app=createLocalConsole({port,managedVideo:true,keyTestFetchImpl:mock,channelFetch:mock,aiideVideoEnabled:true,aiideVideoCapabilityVerified:true,channelMediaHosts:{hubmodel:['cdn.example.org']},adminToken:'live-price-admin-token',vaultKey:randomBytes(32),vaultFile:join(root,'vault')});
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
  await call('/api/login',{token:'live-price-admin-token'});
  await app.keyPools.add({label:'Hubmodel mock',provider:'hubmodel',group:'video',secret:'mock-hubmodel-key'});
  await app.keyPools.add({label:'Hubmodel creative mock',provider:'hubmodel',group:'creative',secret:'mock-hubmodel-creative-key'});
  return {app,call,posts,root};
}

async function fundAdmin(call,amount){
  await call('/api/credits/lot',{provider:'hubmodel',unit:'CNY',units:30,principal:82260,fee:0,reference:'LIVE-PRICE-'+amount});
  const lots=(await call('/api/credits/lots')).data.lots;
  assert.equal(lots.length,1);
  const lot=lots[0];
  assert.equal((await call('/api/credits/request',{id:'req-live-'+amount,amount})).status,201);
  const fund=await call('/api/credits/fund',{owner:'local-admin',kind:'topup',amount,reference:'ACC-live-'+amount,related:'req-live-'+amount,lot:lot.id});
  assert.equal(fund.status,200,JSON.stringify(fund.data));
  return lot;
}

async function configure(call,provider,{quote,credit,payloadShape,limit=1}={}){
  const revision=(await call('/api/video-control')).data.revision;
  const body={provider,manual:provider,mode:'manual',priority:1,limit,enabled:true,quote,credit,revision};
  if(payloadShape!==undefined)body.payloadShape=payloadShape;
  const res=await call('/api/video-control',body);
  assert.equal(res.status,200,JSON.stringify(res.data));
  return res.data;
}

test('researchPrice: semua model × 5/10/30 dtk = angka §4, estimasi selalu ≤ plafon',()=>{
  const table={
    [S]:[4799,9597,28791],
    [ROUTE3]:[6416,12833,38498],
    [LANCHI]:[20565,20565,20565],
    [LITE]:[9597,9597,9597],
    [MAX]:[13710,13710,13710],
    [FLASH]:[2742,5484,16452],
  };
  for(const [model,[a,b,c]] of Object.entries(table)){
    assert.equal(researchPrice(model,'720p',5),a,model+' 5 dtk');
    assert.equal(researchPrice(model,'720p',10),b,model+' 10 dtk');
    assert.equal(researchPrice(model,'720p',30),c,model+' 30 dtk');
    for(const s of [5,10,30])assert.ok(researchPrice(model,'720p',s)<=50000,model+' '+s+' dtk ≤ plafon');
  }
  assert.equal(researchPrice('model-tidak-ada','720p',10),null);
});

test('researchVideoEstimate: null untuk durasi tidak valid / model tidak dikenal',()=>{
  assert.equal(researchVideoEstimate(S,'720p',10),12097);
  assert.equal(researchVideoEstimate(S,'720p',0),null);
  assert.equal(researchVideoEstimate(S,'720p',31),null);
  assert.equal(researchVideoEstimate(S,'720p',10.5),null);
  assert.equal(researchVideoEstimate('model-tidak-ada','720p',10),null);
});

test('researchRouteMinEstimate: minimum model ON pada durasi minimum; null bila tidak ada tarif',()=>{
  assert.equal(researchRouteMinEstimate('hubmodel',{}),6049);
  assert.equal(researchRouteMinEstimate('888api',{}),3194);
  // S OFF -> termurah berikutnya Route 3 4 dtk (Rp5.133 + margin Rp1.000 = Rp6.133).
  assert.equal(researchRouteMinEstimate('hubmodel',{models:{[S]:{enabled:false}}}),6133);
  assert.equal(researchRouteMinEstimate('provider-tidak-ada',{}),null);
  const allOff={models:{[ROUTE3]:{enabled:false},[LANCHI]:{enabled:false},[S]:{enabled:false}}};
  assert.equal(researchRouteMinEstimate('hubmodel',allOff),null);
});

test('preview mengembalikan estimate + quote; submit terima estimate, tolak lain (409), tolak estimasi > plafon',async t=>{
  const {call}=await harness(t);
  await fundAdmin(call,50000);
  await configure(call,'hubmodel',{quote:50000,credit:50000});
  const preview=await call('/api/aiide-video/preview',clip(S,10));
  assert.equal(preview.status,200,JSON.stringify(preview.data));
  assert.equal(preview.data.estimate,12097);
  assert.equal(preview.data.quoteDetails.providerCostRp,9597);
  assert.equal(preview.data.quoteDetails.marginRp,2500);
  assert.equal(preview.data.quote,50000);
  const wrong=await call('/api/aiide-video/submit',{input:clip(S,10),consent:CONSENT,expectedQuote:50000});
  assert.equal(wrong.status,409);
  assert.equal(wrong.data.error,'VIDEO_QUOTE_CHANGED');
  const ok=await call('/api/aiide-video/submit',{input:clip(S,10),consent:CONSENT,expectedQuote:12097});
  assert.equal(ok.status,201,JSON.stringify(ok.data));
  assert.equal((await call('/api/credits/me')).data.held,12097);
  // Plafon di bawah estimasi: submit ditolak VIDEO_CLIP_BUDGET (prompt
  // beda supaya bukan duplikat job pertama).
  await configure(call,'hubmodel',{quote:5000,credit:50000});
  const over=await call('/api/aiide-video/submit',{input:clip(S,10,'Uji plafon: klip kedua.'),consent:CONSENT,expectedQuote:12097});
  assert.equal(over.status,409);
  assert.equal(over.data.error,'VIDEO_CLIP_BUDGET');
});

test('saldo rendah ala Tes A: kredit route Rp22.260 + saldo user Rp22.260, estimasi Rp12.097 -> submit lolos, hold = estimasi',async t=>{
  const {call}=await harness(t);
  await fundAdmin(call,22260);
  await configure(call,'hubmodel',{quote:50000,credit:22260});
  const submit=await call('/api/aiide-video/submit',{input:clip(S,10),consent:CONSENT,expectedQuote:12097});
  assert.equal(submit.status,201,JSON.stringify(submit.data));
  const me=(await call('/api/credits/me')).data;
  assert.equal(me.held,12097);
  assert.equal(me.available,22260-12097);
  assert.equal((await call('/api/video-control')).data.routes.find(r=>r.id==='hubmodel').credit,22260-12097);
});

test('gerbang status: kredit route Rp22.260 (< plafon Rp50.000) tetap menampilkan route; kredit di bawah estimasi minimum menyembunyikannya',async t=>{
  const {call}=await harness(t);
  await configure(call,'hubmodel',{quote:50000,credit:22260});
  const status=await call('/api/video/status');
  assert.equal(status.status,200,JSON.stringify(status.data));
  assert.ok(status.data.availableModels.includes(S),'S harus tampil dengan kredit 22260 (regresi: dulu terkunci karena 22260 < 50000)');
  assert.equal(status.data.enabled,true);
  // Kredit Rp4.000 < estimasi minimum route (S 5 dtk Rp4.799) -> route hilang.
  await configure(call,'hubmodel',{quote:50000,credit:4000});
  const hidden=await call('/api/video/status');
  assert.ok(!hidden.data.availableModels.includes(S),'S harus hilang dengan kredit 4000');
  assert.equal(hidden.data.availableModels.length,0);
});

test('konsistensi klien-server: rumus estimasi klien dari offer = researchVideoEstimate untuk semua model × durasi 4–30 dtk',async t=>{
  const {call}=await harness(t);
  await configure(call,'hubmodel',{quote:50000,credit:50000});
  const prices=await call('/api/credits/prices');
  assert.equal(prices.status,200,JSON.stringify(prices.data));
  const offers=prices.data.offers.filter(o=>o.studio==='video');
  assert.equal(offers.length,3);
  assert.deepEqual(offers.map(o=>o.model).sort(),[...HUBMODELS].sort());
  for(const o of offers){
    assert.equal(o.estimate,researchVideoEstimate(o.model,o.resolution,5));
    for(let s=4;s<=30;s++){
      const providerCost=o.priceBasis==='per-second'?Math.round(o.estimateCny*s*o.idrPerCny):o.providerCostRp;
      const client=providerCost+Math.min(o.marginPerSecond*s,o.maxMarginRp);
      assert.equal(client,researchVideoEstimate(o.model,o.resolution,s),`${o.model} ${s} dtk`);
    }
  }
});

test('/api/credits/estimate mengembalikan estimate = cap untuk gambar + workflow (LLM)',async t=>{
  const {call}=await harness(t);
  const imageRate=await call('/api/credits/rate',{studio:'image',provider:'hubmodel',model:'gpt-image-2',basis:'request',block:1,cap:548});
  assert.equal(imageRate.status,200,JSON.stringify(imageRate.data));
  const image=await call('/api/credits/estimate',{studio:'image',model:'gpt-image-2'});
  assert.equal(image.status,200,JSON.stringify(image.data));
  assert.equal(image.data.cap,548);
  assert.equal(image.data.estimate,548);
  // Workflow memakai layanan LLM (HANYA Hubmodel): tanpa pemetaan ini
  // status() service 'workflow' selalu gagal CREDIT_RATE_MISSING.
  const llmRate=await call('/api/credits/rate',{studio:'workflow',provider:'hubmodel',model:'glm-5.3-flash',basis:'request',block:1,cap:4});
  assert.equal(llmRate.status,200,JSON.stringify(llmRate.data));
  const llm=await call('/api/credits/estimate',{studio:'workflow',model:'glm-5.3-flash'});
  assert.equal(llm.status,200,JSON.stringify(llm.data));
  assert.equal(llm.data.cap,4);
  assert.equal(llm.data.estimate,4);
});

test('payloadShape: default content (content array + role); legacy (image_refs/video_refs/audio_refs); setting tersimpan di route control',async t=>{
  const {app,call,posts}=await harness(t);
  await fundAdmin(call,50000);
  // Limit 2 supaya job legacy bisa di-dispatch selagi job pertama masih
  // berjalan (limit 1 menahan job kedua di antrean).
  await configure(call,'hubmodel',{quote:50000,credit:50000,limit:2});
  const frame=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAE/wIVQRMJtwAAAABJRU5ErkJggg==','base64');
  const audio=execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','anullsrc','-t','1','-f','mp3','pipe:1']);
  const video=await readFile(new URL('../../../fixtures/fixture-video.mp4',import.meta.url));
  const assets=await Promise.all([
    app.seedance.addAsset(frame,'frame.png'),
    app.seedance.addAsset(audio,'dialogue.mp3'),
    app.seedance.addAsset(video,'movement.mp4'),
  ]);
  const links=assets.map(a=>'https://media.example.org/'+a.name);
  for(const [i,a] of assets.entries())await app.seedance.bindReference(a.id,links[i]);
  const refs=assets.map(a=>({assetId:a.id,role:'reference_'+a.kind}));
  const input={model:S,resolution:'720p',mode:'reference',ratio:'9:16',duration:10,prompt:'Karakter @image1 bergerak @video1 dan bicara @audio1.',assets:refs};
  // Default (content): plan + body yang dikirim memakai content array.
  const plan=await app.aiideVideo.prepare(input);
  assert.deepEqual(plan.missingReferences,[]);
  assert.equal(plan.payloadShape,'content');
  assert.ok(Array.isArray(plan.payload.content));
  assert.equal(plan.payload.image_refs,undefined);
  const job=await call('/api/aiide-video/submit',{input,consent:CONSENT,expectedRequestHash:plan.requestHash,expectedQuote:12097});
  assert.equal(job.status,201,JSON.stringify(job.data));
  await app.aiideVideo.pump();
  assert.equal(posts.length,1);
  assert.deepEqual(posts[0].content,[
    {type:'image_url',role:'reference_image',image_url:{url:links[0]}},
    {type:'video_url',role:'reference_video',video_url:{url:links[2]}},
    {type:'audio_url',role:'reference_audio',audio_url:{url:links[1]}},
  ]);
  // Legacy: ubah setting route, submit ulang (prompt beda supaya bukan duplikat).
  await configure(call,'hubmodel',{quote:50000,credit:50000,limit:2,payloadShape:'legacy'});
  const legacyInput={...input,prompt:'Karakter @image1 bergerak @video1 dan bicara @audio1. (legacy)'};
  const legacyPlan=await app.aiideVideo.prepare(legacyInput);
  assert.equal(legacyPlan.payloadShape,'legacy');
  assert.equal(legacyPlan.payload.content,undefined);
  assert.deepEqual(legacyPlan.payload.image_refs,[links[0]]);
  assert.deepEqual(legacyPlan.payload.video_refs,[links[2]]);
  assert.deepEqual(legacyPlan.payload.audio_refs,[links[1]]);
  const legacyJob=await call('/api/aiide-video/submit',{input:legacyInput,consent:CONSENT,expectedRequestHash:legacyPlan.requestHash,expectedQuote:12097});
  assert.equal(legacyJob.status,201,JSON.stringify(legacyJob.data));
  await app.aiideVideo.pump();
  assert.equal(posts.length,2);
  assert.deepEqual(posts[1].image_refs,[links[0]]);
  assert.deepEqual(posts[1].video_refs,[links[2]]);
  assert.deepEqual(posts[1].audio_refs,[links[1]]);
  assert.equal(posts[1].content,undefined);
  // Setting tersimpan di route control + nilai tidak dikenal ditolak.
  const control=(await call('/api/video-control')).data;
  assert.equal(control.routes.find(r=>r.id==='hubmodel').payloadShape,'legacy');
  const bad=await call('/api/video-control',{provider:'hubmodel',manual:'hubmodel',mode:'manual',priority:1,limit:1,enabled:true,quote:50000,credit:50000,payloadShape:'bogus',revision:control.revision});
  assert.equal(bad.status,422);
  assert.equal(bad.data.error,'VIDEO_ROUTE_INVALID');
});

test('motion preview mengembalikan estimate = researchVideoEstimate(model, res, durasi); generate terima expectedQuote = estimate',async t=>{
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
  assert.equal(preview.data.quote,50000);
  const submitted=await call('/api/motion/generate',{...motion,expectedRequestHash:preview.data.requestHash,expectedQuote:6049,consent:CONSENT});
  assert.equal(submitted.status,202,JSON.stringify(submitted.data));
  assert.equal(submitted.data.job.source,'motion_camera');
});

test('payloadShape: default content di control baru; settingsUpdate mempertahankan bila tidak dikirim',()=>{
  const fresh=initialControl();
  assert.equal(fresh.routes.hubmodel.payloadShape,'content');
  assert.equal(fresh.routes['888api'].payloadShape,'content');
  const base={provider:'hubmodel',mode:'manual',manual:'hubmodel',enabled:true,limit:1,priority:1,quote:50000,credit:50000,revision:fresh.revision};
  const legacy=settingsUpdate(fresh,{...base,payloadShape:'legacy'});
  assert.equal(legacy.routes.hubmodel.payloadShape,'legacy');
  // Klien lama yang tidak mengirim payloadShape tidak boleh mengubahnya.
  const kept=settingsUpdate(legacy,{...base,revision:legacy.revision});
  assert.equal(kept.routes.hubmodel.payloadShape,'legacy');
  assert.throws(()=>settingsUpdate(fresh,{...base,payloadShape:'bogus'}),e=>e.code==='VIDEO_ROUTE_INVALID');
  // Control lama tanpa field ini dimigrasikan ke 'content'.
  assert.equal(normalizeControl({mode:'manual',manual:'hubmodel',routes:{hubmodel:{enabled:true,quote:50000,credit:50000}}}).routes.hubmodel.payloadShape,'content');
});
