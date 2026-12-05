import {browserVideo} from '../../packages/media/src/browser-video.mjs';
import {openVideoLedger} from './video-ledger.mjs';
import {openVideoResult} from './video-result-transfer.mjs';
/** Local managed video engine (Hubmodel + 888API channels). Manual paid
 * submission with durable intent before dispatch. AIIDE/Dreamina route
 * dihapus 1 Des 2026 (fokus 2 provider); nama file + kode error AIIDE_*
 * dipertahankan sebagai identifier historis engine ini.
 * Real account/model contract cannot be verified until the owner tests the key.
 */
import {mkdir,readFile,writeFile,rename,rm,stat,lstat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {join,resolve} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {isIP} from 'node:net';
import {compileVideo,channelAdapter,origins,videoError,HUBMODEL_HT25_ID} from '../../packages/providers/src/video-routes.mjs';
import {aragiMarginRp,aragiVideoQuote,ARAGI_MARGIN_MAX_RP,ARAGI_MARGIN_PER_SECOND,researchVideoEstimate,researchRouteMinEstimate} from './operator-view.mjs';
import {createProviderConnectionTester} from './provider-connection.mjs';
import {terminal,ownerOf,providerOf,openJob,usesSlot,initialControl,settingsUpdate,routeSummary,queueInfo,modelProvider,normalizeControl,modelEnabled,enabledRouteModels} from './video-control.mjs';
import {createLocalVideoStore} from '../../packages/media/src/local-store.mjs';
const bad=(code,status=422)=>Object.assign(new Error(code),{code,status});
// Auto-reset 72 jam (spec 2 Des 2026, koreksi 09:49 WIB: tanpa pengecualian):
// file MP4 job ready terhapus 72 jam setelah job menjadi ready.
export const RESULT_TTL_MS=72*3600*1000;
const jobId=/^[a-f0-9]{24}$/;
const done=new Set(['ready','failed','expired','cancelled']);
const importedTaskId=/^[a-zA-Z0-9][a-zA-Z0-9._-]{3,180}$/;
const accepted=new Set(['waiting','submission_unknown','submitted','queued','running','download_pending','ready','failed','expired','cancelled']);
export function approvedAiideResultUrl(value,hosts=[]){
 let u;try{u=new URL(value);}catch{throw bad('AIIDE_RESULT_URL_INVALID',502);}
 const known=hosts.filter(h=>/^[a-z0-9.-]+$/i.test(h)&&!h.startsWith('.')&&!h.endsWith('.'));
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||isIP(u.hostname)||u.hostname==='localhost'||u.hostname.endsWith('.local')||u.hostname.endsWith('.internal')||!known.includes(u.hostname.toLowerCase())||!/^\/[\w%/.,~+@!$&'()*;=:-]+$/i.test(u.pathname))throw bad('AIIDE_RESULT_HOST_NOT_APPROVED',409);
 return u;
}
export function createAiideVideoEngine({root,keyPool,creditLedger=null,online=false,enabled=false,capabilityVerified=false,archiveVideo=null,resolveAsset=()=>null,dispatchAsset=null,managed=false,channelFetch=fetch,channelMediaHosts={},catalogFetch=fetch,connectionTester=null,priceVideo=null}={}){
 if(typeof root!=='string'||!root||!keyPool||typeof channelFetch!=='function'||typeof catalogFetch!=='function')throw bad('AIIDE_ENGINE_CONFIG_INVALID');
 if(priceVideo!==null&&typeof priceVideo!=='function')throw bad('AIIDE_ENGINE_CONFIG_INVALID');
 const folder=resolve(root),index=join(folder,'aiide-video-jobs.json');let jobs=[],initialized=false,chain=Promise.resolve();
 const serial=fn=>{const r=chain.then(fn);chain=r.catch(()=>{});return r;};
 const preparePreview=browserVideo();
 const storage=createLocalVideoStore({root:join(folder,'mp4'),maxBytes:120*1024*1024,requireFfprobe:true});
 let ledger=null;let control=initialControl(),revision=0;const sending=new Set(),polling=new Map(),outbound=new Set();let closing=false;
 // Tester koneksi boleh dipakai bersama server (keyConnection) supaya status
 // baca memakai hasil verifikasi terakhir tanpa fetch ulang; kalau tidak
 // diberikan, engine memakai tester sendiri (cooldown 0).
 const tester=connectionTester??createProviderConnectionTester({keyPools:keyPool,fetchImpl:catalogFetch,cooldownMs:0});
 const catalogs=new Map();
 async function channelModels(key,fresh=false){
  const cached=catalogs.get(key.id);
  if(cached?.pending)return cached.pending;
  if(!fresh&&cached&&Date.now()-cached.checked<30000)return cached.models;
  const pending=tester.test({keyId:key.id}).then(result=>result.matchingVideoModels??[],e=>{
   // Dalam jendela cooldown tester bersama: pakai hasil verifikasi terakhir
   // (dari tambah key / Periksa Koneksi) daripada mengembalikan kosong.
   if(e?.code==='KEY_CHECK_COOLDOWN'){const c=tester.cached?.(key.id);if(c)return c.matchingVideoModels??[];}
   return [];
  });
  catalogs.set(key.id,{pending});
  const models=await pending;catalogs.set(key.id,{models,checked:Date.now()});return models;
 }
 const pub=j=>({id:j.id,provider:providerOf(j),ownerId:ownerOf(j),progress:j.progress??null,httpStatus:j.httpStatus??null,feedback:j.feedback??j.pollError??null,sentAt:j.sentAt??null,...queueInfo(j,jobs,control.routes[providerOf(j)]),source:j.source||'local_generation',model:j.model,mode:j.mode||null,createdAt:j.createdAt,updatedAt:j.updatedAt,status:sending.has(j.id)?'sending':j.status,providerTaskId:j.providerTaskId||null,mediaSha256:j.mediaSha256||null,mediaBytes:j.mediaBytes||null,downloadBytes:j.status==='download_pending'?j.downloadBytes??null:null,downloadTotal:j.status==='download_pending'?j.downloadTotal??null:null,mediaDuration:j.mediaDuration||null,mediaExpired:j.mediaExpired===true,assetId:j.assetId&&resolveAsset(j.assetId)?j.assetId:null,assetError:j.assetError||null,previewError:j.previewError??null,errorCode:j.errorCode||null,resultHost:j.resultHost||null,needsSettlement:j.needsSettlement===true,settleError:j.settleError||null,quoteDetails:j.quoteDetails??null});
 // Penjaga in-use (D5): id job yang MP4-nya sedang dialirkan — dilewati
 // sapuan ini, dihapus sapuan berikutnya setelah tidak dipakai.
 const activeMedia=new Set();
 // Jangkar umur hasil = saat job menjadi ready; job lama sebelum patch ini
 // tidak punya readyAt -> fallback updatedAt (tidak pernah berubah setelah
 // ready: check() menolak status terminal, attach/archive tidak menyentuhnya).
 const readyAtOf=j=>Date.parse(j.readyAt||j.updatedAt);
 const ready=()=>{if(!initialized)throw bad('AIIDE_NOT_INITIALIZED',503);};
 const find=id=>{if(!jobId.test(id||''))throw bad('AIIDE_JOB_NOT_FOUND',404);const j=jobs.find(x=>x.id===id);if(!j)throw bad('AIIDE_JOB_NOT_FOUND',404);return j;};
 async function save(){if(ledger){ledger.write(jobs,{control,revision});return;}const tmp=join(folder,`.aiide-${randomBytes(8).toString('hex')}.tmp`);await writeFile(tmp,JSON.stringify({version:1,jobs,control,revision}),{flag:'wx',mode:0o600});await rename(tmp,index);}
 async function adapter(j){const provider=providerOf(j);const secret=await keyPool.getForInternalTask(j.keyId,'video',provider);return channelAdapter(provider,secret,channelFetch);}
 async function accounts(){const pool=await keyPool.list();return pool.pools.find(p=>p.id==='video')?.keys.filter(k=>k.enabled)||[];}
 // Penjaga duplikat (BUKAN batas harian — dipertahankan): submit dengan
 // requestHash yang sama selagi job lama belum selesai ditolak, supaya
 // percobaan ulang / klik ganda tidak menagih dua kali. Semantiknya =
 // cabang cap===null yang lama (tanpa jendela harian): job yang sudah
 // selesai (ready/failed/expired/cancelled) tidak lagi memblokir submit
 // ulang — sama seperti jalur managed.
 function checkDuplicate(hash){
  const duplicate=jobs.some(j=>j.requestHash===hash&&!done.has(j.status));
  if(duplicate)throw bad('AIIDE_DUPLICATE_JOB',409);
 }
 // Kunci komitmen satu klip (dipakai submit + checkGate): owner + proyek +
 // prompt + durasi + lampiran. Rumus yang sama di dua tempat, satu fungsi.
 function clipKeyFor(ownerId,projectId,plan){
  return createHash('sha256').update(JSON.stringify([ownerId,projectId,plan.input.prompt,plan.input.duration,plan.input.assets.map(r=>[r.assetId,r.role])])).digest('hex');
 }
 // Gerbang Generate (item 5, 3 Des 2026): satu fungsi bernama yang memeriksa
 // ulang cek 1–8 sebelum dana bergerak. Read-only: tidak membuat job, tidak
 // hold, tidak memanggil provider submit. Dipakai dua jalur: preview (panel
 // UI, tanpa consent — cek 8 berstatus pending) dan submit() (tepat sebelum
 // hold, dengan consent). `pass` = cek 1–7 semua lolos; cek 8 tidak
 // memengaruhi `pass` karena dialog konfirmasi adalah cek 8 itu sendiri.
 // `fix` = token jalur perbaiki yang dirender client ('' = tanpa jalur):
 // 'reload' | 'credentials' | 'provider-credit' | 'assets' | 'history' |
 // 'wallet'. `detailLevel:'operator'` menyembunyikan angka kredit route
 // (hanya milik admin); saldo operator sendiri + plafon tetap tampil.
 async function checkGate({plan,estimate=null,ownerId='local-admin',projectId=null,source='local_generation',consent=null,expectedQuote=null,detailLevel='admin'}={}){
  const provider=plan.provider,route=control.routes[provider];
  const amount=estimate??route.quote;
  const operatorBalance=creditLedger&&typeof creditLedger.balance==='function'?creditLedger.balance(ownerId).available:null;
  const checks=[];
  const push=(id,label,status,code,reason,fix,extra={})=>checks.push({id,label,status,code,reason,fix,...extra});
  // 1 — Sesi & mode.
  if(!enabled&&!online)push(1,'Sesi & mode','fail','AIIDE_VIDEO_DISABLED','Pembuatan video berbayar sedang nonaktif.','');
  else if(!online&&!capabilityVerified)push(1,'Sesi & mode','fail','AIIDE_MODEL_PROFILE_UNVERIFIED','Profil model belum dikonfirmasi. Periksa kunci dan model di Kunci API.','credentials');
  else push(1,'Sesi & mode','pass',null,'Sesi aktif, mode live siap.','');
  // 2 — Kunci & katalog (key aktif + model ada di katalog live key; syarat
  // kedua hari ini baru ditegakkan di preflight claim() saat dispatch —
  // gerbang memindahkannya ke sebelum hold, kode sama).
  const {selected}=await keyPool.preview('video',provider);
  if(!selected)push(2,'Kunci & katalog','fail','AIIDE_NO_ACTIVE_KEY','Tidak ada kunci video aktif untuk provider ini.','credentials');
  else{
   const live=await channelModels(selected);
   if(!live.includes(plan.model))push(2,'Kunci & katalog','fail','AIIDE_MODEL_NOT_AVAILABLE','Model ini tidak ada di katalog live kunci yang dipilih.','credentials');
   else push(2,'Kunci & katalog','pass',null,'Kunci aktif, model ada di katalog live.','');
  }
  // 3 — Route & slot (hanya mode managed; non-managed tanpa batas slot).
  if(!managed)push(3,'Route & slot','pass',null,'Mode non-managed: tanpa batas slot.','');
  else if(!route.enabled||(control.mode==='manual'&&provider!==control.manual))push(3,'Route & slot','fail','VIDEO_ROUTE_DISABLED','Jalur ini belum diaktifkan admin.','provider-credit');
  else{
   const occupied=jobs.filter(j=>ownerOf(j)===ownerId&&openJob(j)).length;
   if(occupied>=2)push(3,'Route & slot','fail','VIDEO_ACCOUNT_FULL','Dua slot akun sedang dipakai. Tunggu satu job selesai.','history',{detail:{occupied}});
   else push(3,'Route & slot','pass',null,'Jalur aktif, slot tersedia ('+occupied+'/2).','',{detail:{occupied}});
  }
  // 4 — Input valid: prepare() ADALAH validasinya; plan yang sampai di sini
  // sudah lolos prepare.
  push(4,'Input valid','pass',null,'Prompt, format, dan durasi sesuai kontrak model.','');
  // 5 — Referensi lengkap.
  if(plan.missingReferences?.length)push(5,'Referensi lengkap','fail','AIIDE_LOCAL_ASSETS_NEED_PUBLIC_REFERENCE','Ada lampiran yang belum punya URL publik.','assets',{detail:{missing:plan.missingReferences}});
  else push(5,'Referensi lengkap','pass',null,plan.input.assets?.length?'Semua lampiran siap dikirim.':'Tanpa lampiran referensi.','');
  // 6 — Harga & saldo dua kantong (urutan sub-cek mengikuti submit()).
  const moneyDetail={estimate,quote:route.quote,amount};
  if(detailLevel==='admin')moneyDetail.routeCredit=route.credit;
  if(operatorBalance!==null)moneyDetail.operatorBalance=operatorBalance;
  const expected=amount;
  if(expected!==null&&expectedQuote!=null&&expectedQuote!==expected)push(6,'Harga & saldo','fail','VIDEO_QUOTE_CHANGED','Estimasi biaya berubah. Tinjau ulang sebelum mengirim.','provider-credit',{detail:moneyDetail});
  else if(managed&&(estimate===null||(typeof priceVideo==='function'&&!snapshotPrice(provider,plan.model))))push(6,'Harga & saldo','fail','VIDEO_PRICE_UNAVAILABLE','Tarif resmi model ini belum terverifikasi. Generate diblokir sampai tarif pasti tercatat.','provider-credit',{detail:moneyDetail});
  else if(managed&&(!Number.isFinite(route.credit)||route.credit<=0))push(6,'Harga & saldo','fail','VIDEO_BUDGET_REQUIRED','Saldo provider belum terbaca atau kosong. Verifikasi saldo/lot provider terlebih dahulu sebelum Generate.','provider-credit',{detail:moneyDetail});
  else if(managed&&(!route.quote||route.credit<(estimate??route.quote)))push(6,'Harga & saldo','fail','VIDEO_BUDGET_REQUIRED','Kredit route tidak cukup untuk klip ini. Periksa Provider & Kredit.','provider-credit',{detail:moneyDetail});
  else if(managed&&estimate!==null&&estimate>route.quote)push(6,'Harga & saldo','fail','VIDEO_CLIP_BUDGET','Estimasi klip melebihi plafon route Rp'+Number(route.quote).toLocaleString('id-ID')+'.','provider-credit',{detail:moneyDetail});
  else if(managed&&(()=>{const committed=jobs.filter(j=>j.clipKey===clipKeyFor(ownerId,projectId,plan)&&!j.released).reduce((sum,j)=>sum+j.quote,0);return committed+route.quote>50000;})())push(6,'Harga & saldo','fail','VIDEO_CLIP_BUDGET','Total komitmen biaya klip melebihi Rp50.000.','provider-credit',{detail:moneyDetail});
  else if(operatorBalance!==null&&expected!==null&&operatorBalance<expected)push(6,'Harga & saldo','fail','CREDIT_INSUFFICIENT','Saldo operator tidak cukup untuk klip ini.','wallet',{detail:moneyDetail});
  else push(6,'Harga & saldo','pass',null,expected===null?'Estimasi belum ada di tabel; memakai plafon route.':'Estimasi Rp'+expected.toLocaleString('id-ID')+' tercakup dua kantong.','',{detail:moneyDetail});
  // 7 — Duplikat & job ambigu (managed: owner+proyek+hash terbuka, plus
  // blokir Generate baru bila masih ada job submission_unknown yang belum
  // direkonsiliasi; non-managed: hash belum selesai apa pun).
  const dup=managed
   ?jobs.find(j=>ownerOf(j)===ownerId&&j.projectId===projectId&&j.requestHash===plan.requestHash&&openJob(j))
   :jobs.find(j=>j.requestHash===plan.requestHash&&!done.has(j.status));
  const ambiguous=managed
   ?jobs.find(j=>j.status==='submission_unknown'&&!sending.has(j.id)&&(ownerOf(j)===ownerId||providerOf(j)===provider))
   :null;
  if(dup)push(7,'Duplikat','fail','AIIDE_DUPLICATE_JOB','Task yang sama masih aktif. Periksa riwayat sebelum mengulang.','history',{detail:{existingJobId:dup.id}});
  else if(ambiguous)push(7,'Duplikat','fail','VIDEO_AMBIGUOUS_JOB_PENDING','Masih ada job dengan status pengiriman belum pasti (ambigu). Tunggu pengecekan/rekonsiliasi selesai sebelum mengirim job baru.','history',{detail:{ambiguousJobId:ambiguous.id}});
  else push(7,'Duplikat','pass',null,'Tidak ada task aktif yang sama atau status ambigu.','');
  // 8 — Konfirmasi manusia (pending sampai dialog confirm diterima).
  if(consent==='I_ACCEPT_PROVIDER_CHARGES')push(8,'Konfirmasi biaya','pass',null,'Biaya dikonfirmasi.','');
  else push(8,'Konfirmasi biaya','pending','AIIDE_COST_CONSENT_REQUIRED','Menunggu konfirmasi biaya dari kamu.','');
  const firstFailure=checks.find(c=>c.id<8&&c.status==='fail')??null;
  return {checks,pass:firstFailure===null,firstFailure:firstFailure?{id:firstFailure.id,code:firstFailure.code}:null,source};
 }
 async function archive(j){
  if(!archiveVideo||j.assetId)return;
  try{
   const path=join(folder,'mp4',j.mediaSha256+'.mp4');
   const asset=await archiveVideo(path,j.id,j.projectId??null);
   j.assetId=asset.id;j.assetError=null;
  }catch(e){j.assetError=e.code==='LOCAL_STORAGE_QUOTA'?e.code:'AIIDE_ASSET_SAVE_FAILED';}
  await save();
 }
 function snapshotPrice(provider,model){
  // Snapshot tarif yang dipakai saat hold: dicatat di job agar settle memakai
  // versi harga yang sama, bukan harga katalog yang mungkin sudah berubah.
  // Resolver yang rusak/tidak ada -> null (bukan gagal submit).
  if(typeof priceVideo!=='function')return null;
  try{
   const price=priceVideo({provider,model});
   if(!price||typeof price!=='object')return null;
   const unitPrice=String(price.unitPrice||'');
   if(!/^\d{1,9}(\.\d{1,6})?$/.test(unitPrice))return null;
   if(!Number.isSafeInteger(price.blockSize)||price.blockSize<1)return null;
   if(!['per-second','per-submit'].includes(price.basis))return null;
   return {unitPrice,blockSize:price.blockSize,basis:price.basis,source:String(price.source||'provider-catalog')};
  }catch{return null;}
 }
 async function autoSettle(j){
  // Auto-settle hanya untuk job yang masih menahan dana user (usage 'pending').
  // Job impor tidak pernah hold; baris settled/overrun/released adalah
  // wilayah admin. MP4 yang sudah terverifikasi TIDAK PERNAH hilang hanya
  // karena settle gagal: hold ditandai needs_settlement untuk settle manual.
  if(!creditLedger?.settle)return;
  if(typeof creditLedger.canSend==='function'&&!creditLedger.canSend(j.id))return;
  // Catalog price is an estimate. On the HT pilot, do not claim measured
  // provider debit until supplied through the existing evidence flow.
  if(j.model===HUBMODEL_HT25_ID){
   j.needsSettlement=true;j.settleError='VIDEO_HT_ACTUAL_COST_UNVERIFIED';
   await save();return;
  }
  const price=j.price||null;
  const lot=typeof creditLedger.lotForOwner==='function'?creditLedger.lotForOwner(ownerOf(j),providerOf(j)):null;
  const seconds=Number.isFinite(j.mediaDuration)?Math.max(0,Math.round(j.mediaDuration)):null;
  const quantity=price?.basis==='per-submit'?1:seconds;
  if(!price||!lot||quantity===null||!j.providerTaskId){
   j.needsSettlement=true;
   j.settleError=!price?'VIDEO_PRICE_UNAVAILABLE':!lot?'VIDEO_LOT_UNAVAILABLE':!j.providerTaskId?'VIDEO_TASK_ID_MISSING':'VIDEO_DURATION_UNKNOWN';
   await save();return;
  }
  try{
   // evidence = providerTaskId (unik per provider): settle idempotent,
   // pemanggilan kedua dengan bukti yang sama adalah no-op di ledger.
   // Keputusan resmi: margin Aragi Rp250 x detik output (maks Rp7.500),
   // dan bila biaya aktual > quote yang disetujui user, selisih ditanggung Admin.
   const marginRp=aragiMarginRp(seconds,j.quoteDetails?.marginPerSecond??ARAGI_MARGIN_PER_SECOND,j.quoteDetails?.maxMarginRp??ARAGI_MARGIN_MAX_RP);
   creditLedger.settle({job:j.id,method:'measured',evidence:j.providerTaskId,lot,quantity,unitPrice:price.unitPrice,blockSize:price.blockSize,marginRp,absorbOverrun:true});
   j.needsSettlement=false;j.settleError=null;j.settledAt=new Date().toISOString();
  }catch(e){
   j.needsSettlement=true;j.settleError=e.code||'VIDEO_AUTO_SETTLE_FAILED';
  }
  await save();
 }
 async function download(j,url){
  try{
   const rawHost=new URL(url).hostname.toLowerCase();j.resultHost=rawHost;
   const provider=providerOf(j);
   // Host hasil yang diizinkan: origin provider channel + host tambahan
   // per provider (channelMediaHosts). Job AIIDE lama tidak bisa lagi
   // diunduh (tidak ada adapter) — lihat check().
   const hosts=[new URL(origins[provider]).hostname,...(channelMediaHosts[provider]??[])];
   j.downloadBytes=0;j.downloadTotal=null;
   const transfer=await openVideoResult({
    url,approve:value=>approvedAiideResultUrl(value,hosts),fetchResponse:channelFetch,
    ...(provider==='hubmodel'?{}:{headersTimeoutMs:120000,idleTimeoutMs:120000,overallTimeoutMs:120000}),
    onProgress:(received,total)=>{j.downloadBytes=received;j.downloadTotal=total;},
   });
   let media;
   try{media=await storage.ingest({stream:transfer.stream,length:transfer.length});}
   finally{transfer.close();}
   delete j.downloadBytes;delete j.downloadTotal;
   if(managed){try{await preparePreview(join(folder,'mp4',media.sha256+'.mp4'));j.previewError=null;}
   catch{j.previewError='VIDEO_PREVIEW_CONVERSION_FAILED';}}
   j.status='ready';j.mediaSha256=media.sha256;j.mediaBytes=media.bytes;j.mediaDuration=media.durationSeconds;j.errorCode=null;
  }catch(e){j.status='download_pending';j.errorCode=typeof e.code==='string'?e.code:'AIIDE_DOWNLOAD_FAILED';j.retryAt=Date.now()+(j.errorCode==='AIIDE_RESULT_HOST_NOT_APPROVED'?300000:60000);}
  j.updatedAt=new Date().toISOString();if(j.status==='ready'&&!j.readyAt)j.readyAt=j.updatedAt;await save();if(j.status==='ready'){await archive(j);await autoSettle(j);}return pub(j);
 }
 function releaseWaiting(j){
  // Refund = jumlah yang dicadangkan saat submit (estimasi live; job lama
  // sebelum patch ini tidak punya field reserved -> fallback plafon yang
  // dicadangkan saat itu). Harus sama dengan pengurang di submit supaya
  // pembukuan kredit route seimbang.
  if(j.quote&&!j.released){control.routes[providerOf(j)].credit+=(j.reserved??j.quote);j.released=true;revision++;}
  delete j.input;
 }
 // Bentuk payload referensi untuk satu route (D9, 2 Des 2026): setting
 // runtime di route control, default 'content'. Hanya Hubmodel yang memakai
 // nilai ini — compileVideo memaksa 'legacy' untuk provider lain. Nilai
 // tersimpan yang tidak dikenal dinormalisasi ke 'content'.
 function payloadShapeFor(provider){
  return control.routes[provider]?.payloadShape==='legacy'?'legacy':'content';
 }
 async function claim(j){
  const provider=providerOf(j);
  let plan,reserved;
  try{
   if(creditLedger&&!creditLedger.canSend(j.id))throw bad('CREDIT_APPROVAL_REQUIRED',409);
   // Bentuk payload dipakai dari job (diputuskan saat submit) — bukan dari
   // setting live — supaya job yang menunggu tidak gagal bila admin mengubah
   // sakelar di tengah jalan. Job lama (sebelum patch ini) tidak punya
   // field ini: fallback 'content', bentuk satu-satunya sebelum patch.
   const shape=j.payloadShape??'content';
   plan=compileVideo(j.input,resolveAsset,{forDispatch:true,payloadShape:shape});
   if(plan.requestHash!==j.requestHash)throw bad('AIIDE_REQUEST_CHANGED',409);
   if(dispatchAsset)plan=compileVideo(j.input,dispatchAsset,{forDispatch:true,payloadShape:shape});
   reserved=await keyPool.reserveForInternalDispatch('video',provider,{authorize:async key=>{
    // Model yang sakelar admin-nya OFF tidak dipakai dispatch (§5.3).
    if(!modelEnabled(control.routes[provider],j.model))throw bad('AIIDE_MODEL_NOT_AVAILABLE',409);
    const verified=await channelModels(key,true);
    if(!verified.includes(j.model))throw bad('AIIDE_MODEL_NOT_AVAILABLE',409);
   }});
  }catch(e){releaseWaiting(j);if(!managed)jobs.splice(jobs.indexOf(j),1);j.status='failed';j.errorCode=e.code??'VIDEO_PREFLIGHT_FAILED';await save();creditLedger?.release(j.id);if(!managed)throw e;return;}
  j.sentAt=new Date().toISOString();j.keyId=reserved.keyId;j.status='submission_unknown';delete j.input;
  await save();
  sending.add(j.id);
  return async()=>{
  try{
   const a=channelAdapter(provider,reserved.secret,channelFetch);
   const r=await a.submit(plan);j.providerTaskId=r.providerTaskId;j.status='submitted';j.errorCode=null;
  }catch(e){
   j.errorCode='AIIDE_SUBMISSION_UNKNOWN';j.feedback=e.feedback??null;
   j.httpStatus=Number.isInteger(e.status)&&e.status>=400&&e.status<=599?e.status:null;
   if(e.definitelyNotAccepted===true&&j.feedback==='VIDEO_PROVIDER_PROMPT_REJECTED'&&!j.providerTaskId){
    j.status='failed';j.errorCode='VIDEO_PROVIDER_PROMPT_REJECTED';releaseWaiting(j);
   }
  }finally{sending.delete(j.id);}
  j.updatedAt=new Date().toISOString();await save();
  // Persist the terminal decision first. Credit release is idempotent;
  // startup completes it if interrupted between the two SQLite writes.
  if(j.status==='failed'&&j.errorCode==='VIDEO_PROVIDER_PROMPT_REJECTED'&&j.released)creditLedger?.release(j.id);
  };
 }
 return Object.freeze({
  async init(){
   await mkdir(folder,{recursive:true,mode:0o700});
   if(managed)ledger=await openVideoLedger(folder);
   const stored=ledger?.read();
   if(stored){jobs=stored.jobs;control=normalizeControl(stored.control);revision=stored.revision;}
   else try{
    const s=await lstat(index);if(!s.isFile()||s.isSymbolicLink()||s.size>64000000)throw bad('AIIDE_HISTORY_CORRUPT');
    const d=JSON.parse(await readFile(index,'utf8'));
    if(d.version!==1||!Array.isArray(d.jobs)||d.jobs.length>500||d.jobs.some(j=>!j||!jobId.test(j.id)||(!accepted.has(j.status)&&j.status!=='succeeded')))throw bad('AIIDE_HISTORY_CORRUPT');
    control=normalizeControl(d.control??initialControl());revision=d.revision??0;
    // Older imports could stop between provider success and download_pending.
    // Recover by polling/downloading the SAME task; never send a new paid POST.
    const recovered=d.jobs.some(j=>j.status==='succeeded');
    jobs=d.jobs.map(j=>j.status==='succeeded'?{...j,status:'download_pending',errorCode:null}:j);
    if(recovered||managed)await save();
   }catch(e){if(e.code!=='ENOENT')throw e;await save();}
   for(const j of jobs)if(j.status==='failed'&&j.errorCode==='VIDEO_PROVIDER_PROMPT_REJECTED'&&j.released&&!j.providerTaskId)creditLedger?.release(j.id);
   for(const j of jobs.filter(j=>j.status==='ready'&&!j.mediaExpired&&!j.assetId&&!j.assetError&&Date.now()-Date.parse(j.updatedAt)<72*3600000))await archive(j);
   initialized=true;
  },
  // Only known provider task IDs are polled. A restart must never resubmit a job.
  async close(){closing=true;await chain;await Promise.allSettled([...outbound,...polling.values()]);ledger?.close();ledger=null;},
  usesAsset(id){return jobs.some(j=>j.status==='waiting'&&j.input?.assets?.some(ref=>ref.assetId===id));},
  removeKey(id){return serial(async()=>{
   const blocker=jobs.find(j=>j.keyId===id&&!terminal.has(j.status));
   if(blocker)return {deleted:false,reason:'KEY_IN_USE_BY_JOB',jobId:blocker.id};
   try{await keyPool.remove(id);}catch(e){return {deleted:false,reason:e?.code==='KEY_NOT_FOUND'||e?.code==='INVALID_KEY_ID'?'KEY_NOT_FOUND':'VAULT_WRITE_FAILED'};}
   const after=await keyPool.list();
   if(after.pools.some(p=>p.keys.some(k=>k.id===id)))return {deleted:false,reason:'VAULT_WRITE_FAILED'};
   return {deleted:true,id};
  });},
  job(id){ready();return pub(find(id));},
  byAction(actionId,projectId){const j=jobs.find(x=>x.actionId===actionId&&x.projectId===projectId&&x.source==='workflow');return j?pub(j):null;},
  async channelModelIds(provider){
   const {selected}=await keyPool.preview('video',provider);
   if(!selected)return [];
   // Routing per-key (§5.4): hanya model katalog live key yang sakelar
   // admin-nya ON yang tampil di dropdown / availableModels.
   const live=await channelModels(selected);
   return live.filter((id)=>modelEnabled(control.routes[provider],id));
  },
  async prepare(input,resolver=resolveAsset,options={}){
   if(input?.model!=='aragi-seedance-2.5'){
    // Model yang sakelar admin-nya OFF tidak bisa dipakai (§5.3) — sama
    // seperti model yang tidak ada di katalog live key.
    if(!modelEnabled(control.routes[modelProvider(input.model)],input.model))throw bad('AIIDE_MODEL_NOT_AVAILABLE',409);
    // Bentuk payload ikut di plan supaya submit menyimpannya di job dan
    // claim memakai bentuk yang sama (requestHash harus cocok).
    const shape=['content','legacy'].includes(options.payloadShape)?options.payloadShape:payloadShapeFor(modelProvider(input.model));
    const plan=compileVideo(input,resolver,{...options,payloadShape:shape});
    plan.payloadShape=shape;
    return plan;
   }
   // Gerbang status di prepare() sama seperti videoStatus (D4 amendemen):
   // route kandidat bila kredit cukup untuk klip termurahnya, bukan untuk
   // plafon; bila tidak ada estimasi, route tetap kandidat.
   const eligible=routeSummary(control,jobs).filter(r=>{
    if(!r.enabled||!r.contractReady||(control.mode!=='auto'&&r.id!==control.manual))return false;
    const minEstimate=researchRouteMinEstimate(r.id,r);
    return minEstimate===null||r.credit>=minEstimate;
   })
    .sort((a,b)=>Number(a.running>=a.limit)-Number(b.running>=b.limit)||a.priority-b.priority);
   let last;
   for(const r of eligible){
    const key=await keyPool.preview('video',r.id);if(!key.selected)continue;
    const live=await channelModels(key.selected);
    const candidates=enabledRouteModels(r.id,r).filter((id)=>live.includes(id)&&id!==HUBMODEL_HT25_ID);
    for(const model of candidates){
     try{
      const shape=['content','legacy'].includes(options.payloadShape)?options.payloadShape:payloadShapeFor(r.id);
      const plan=compileVideo({...input,model},resolver,{...options,payloadShape:shape});
      plan.payloadShape=shape;
      return plan;
     }catch(e){last=e;}
    }
   }
   throw last??bad('VIDEO_NO_ROUTE',409);
  },
  control(){return {mode:control.mode,manual:control.manual,revision,routes:routeSummary(control,jobs),managed,unknown:jobs.filter(j=>j.status==='submission_unknown'&&!sending.has(j.id)).map(pub)};},
  async configure(input){return serial(async()=>{
   if(input.revision!==revision)throw bad('VIDEO_CONTROL_CHANGED',409);
   const next=settingsUpdate(control,input);
   if(next.routes[input.provider].enabled){
    const key=(await keyPool.preview('video',input.provider)).selected;
    if(!key)throw bad('AIIDE_NO_ACTIVE_KEY',409);
    if(!(await channelModels(key,true)).length)throw bad('AIIDE_MODEL_NOT_AVAILABLE',409);
   }
   control=next;revision++;await save();return this.control();
  });},
  async reconcile({id,providerTaskId,outcome}){
   return serial(async()=>{
    const j=find(id);if(j.status!=='submission_unknown'||sending.has(id))throw bad('VIDEO_RECONCILE_INVALID',409);
    if(outcome==='confirmed_not_created'){
     j.status='failed';j.errorCode='VIDEO_NOT_CREATED';releaseWaiting(j);
    }else{
     if(!importedTaskId.test(providerTaskId??'')||jobs.some(x=>providerOf(x)===providerOf(j)&&x.providerTaskId===providerTaskId))throw bad('VIDEO_TASK_ID_INVALID');
     await (await adapter(j)).getStatus(providerTaskId);
     j.providerTaskId=providerTaskId;j.status='submitted';j.errorCode=null;j.feedback=null;
    }
    j.updatedAt=new Date().toISOString();await save();if(j.released)creditLedger?.release(j.id);return pub(j);
   });
  },
  async cancel(id,owner){return serial(async()=>{const j=find(id);if(ownerOf(j)!==owner)throw bad('AIIDE_JOB_NOT_FOUND',404);
   if(j.status!=='waiting')throw bad('VIDEO_ALREADY_SENT',409);
   releaseWaiting(j);j.status='cancelled';j.updatedAt=new Date().toISOString();await save();creditLedger?.release(j.id);return pub(j);
  });},
  async pump(){
   if(!managed||closing||(!enabled&&!online))return;
   const active=[];
   for(const id of jobs.filter(x=>x.status==='waiting').map(j=>j.id)){
    await serial(async()=>{
     if(closing)return;
     const j=find(id),route=control.routes[providerOf(j)];
     if(j.status!=='waiting'||!route.enabled||jobs.filter(x=>providerOf(x)===providerOf(j)&&usesSlot(x)).length>=route.limit)return;
     const send=await claim(j);if(!send)return;
     const work=send().finally(()=>outbound.delete(work));outbound.add(work);active.push(work);
    });
   }
   await Promise.all(active);
  },
  creditJob(id){const job=jobs.find(j=>j.id===id);return job?{released:job.released===true,state:sending.has(id)?'sending':job.status,taskId:job.providerTaskId}:null;},
  pendingIds(){return jobs.filter(j=>j.providerTaskId&&['submitted','queued','running','download_pending'].includes(j.status)&&Date.now()>=(j.retryAt??0)).map(j=>j.id);},
  motionJobs(projectId){ready();return jobs.filter(j=>j.projectId===projectId&&!j.mediaExpired&&['motion_camera','motion_reference'].includes(j.source)).slice(-30).reverse().map(pub);},
  async list(owner=null){ready();const keys=await accounts();
   // Model yang tersedia = gabungan katalog live semua key video aktif
   // (cache 30 dtk di channelModels). Tanpa key -> tidak ada model.
   const catalogs=await Promise.all(keys.map(k=>channelModels(k)));
   const availableModels=[...new Set(catalogs.flat())];
   const activationState=!keys.length?'no_available_key':!availableModels.length?'catalog_not_supported':'manual';
   return {provider:'video',enabled:enabled||(online&&availableModels.length>0),capabilityVerified,credentialVerified:availableModels.length>0,activationState,availableModels,autoActivation:false,configured:keys.length>0,autoRetry:false,costEstimate:'provider_quote_required',modelCompatibility:'Managed channel contracts (Hubmodel, 888API); live account unverified',availableAccounts:keys.map(k=>({id:k.id,label:k.label})),managed,occupied:jobs.filter(j=>ownerOf(j)===(owner??'local-admin')&&openJob(j)).length,jobs:[...new Set([...jobs.filter(j=>(!owner||ownerOf(j)===owner)&&openJob(j)),...jobs.filter(j=>!owner||ownerOf(j)===owner).slice(-30)])].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).filter(j=>!j.mediaExpired).map(pub)};},
  // Gerbang Generate (item 5): pemeriksaan read-only cek 1–8; dipakai
  // handler preview (panel UI) dan submit() (tepat sebelum hold).
  checkGate,
  async submit({input,consent,expectedRequestHash,expectedQuote,actionId}={},projectId=null,source='local_generation',ownerId='local-admin'){
   ready();if(!['local_generation','motion_camera','motion_reference','workflow'].includes(source))throw bad('AIIDE_SOURCE_INVALID');
   if(!enabled&&!online)throw bad('AIIDE_VIDEO_DISABLED',403);
   if(!online&&!capabilityVerified)throw bad('AIIDE_MODEL_PROFILE_UNVERIFIED',403);
   if(consent!=='I_ACCEPT_PROVIDER_CHARGES')throw bad('AIIDE_COST_CONSENT_REQUIRED',403);
   if(actionId!=null&&!/^[a-zA-Z0-9_-]{16,80}$/.test(actionId))throw bad('VIDEO_ACTION_INVALID');
   const intentHash=createHash('sha256').update(JSON.stringify([input?.model,input?.mode,input?.prompt,input?.promptLanguage??'id',input?.resolution,input?.ratio,input?.duration,input?.generateAudio,input?.watermark,input?.draft,input?.seed,input?.assets?.map(r=>[r.assetId,r.role])])).digest('hex');
   const replay=actionId&&jobs.find(j=>ownerOf(j)===ownerId&&j.actionId===actionId);
   if(replay?.intentHash){
    if(replay.intentHash!==intentHash||replay.projectId!==projectId)throw bad('AIIDE_REQUEST_CHANGED',409);
    return pub(replay);
   }
   const plan=await this.prepare(input,resolveAsset,{forDispatch:true});
   // Estimasi live klip ini (modal provider + margin Aragi Rp250/dtk, maks Rp7.500).
   const quoteDetails=aragiVideoQuote({provider:plan.provider,model:plan.model,resolution:plan.input.resolution,duration:plan.input.duration});
   const estimate=quoteDetails?.totalRp??null;
   if(expectedRequestHash!==undefined&&expectedRequestHash!==plan.requestHash)throw bad('AIIDE_REQUEST_CHANGED',409);
   return serial(async()=>{
    const prior=actionId&&jobs.find(j=>ownerOf(j)===ownerId&&j.actionId===actionId);
    if(prior){if(prior.requestHash!==plan.requestHash||prior.projectId!==projectId)throw bad('AIIDE_REQUEST_CHANGED',409);return pub(prior);}
    if(!managed&&jobs.length>=500)throw bad('AIIDE_HISTORY_FULL',409);
    const provider=plan.provider,route=control.routes[provider];
    const clipKey=clipKeyFor(ownerId,projectId,plan);
    // Hold = estimasi live (2 Des 2026): klien harus mengirim estimasi
    // server, bukan plafon route. Bila estimasi tidak diketahui (tarif
    // belum ada di tabel), bandingkan dengan plafon route seperti
    // sebelumnya (fallback D6). expectedQuote null/undefined dilewati di
    // sini — mode managed tetap menolaknya di hold (CREDIT_QUOTE_CHANGED);
    // konsol non-managed tanpa plafon tetap lolos.
    const expected=estimate??route.quote;
    if(expected!==null&&expectedQuote!=null&&expectedQuote!==expected)throw bad('VIDEO_QUOTE_CHANGED',409);
    // Jumlah yang dicadangkan dari kredit route untuk klip ini = estimasi
    // live (fallback plafon bila estimasi tidak diketahui). Disimpan di
    // job.reserved supaya refund saat job gagal/batal memakai angka yang
    // sama dengan pengurang di bawah. j.quote tetap plafon (penjaga
    // komitmen + kompatibilitas) — lihat §5 spec.
    const reserved=estimate??route.quote;
    if(managed&&(!route.enabled||(control.mode==='manual'&&provider!==control.manual)))throw bad('VIDEO_ROUTE_DISABLED',409);
    const {selected}=await keyPool.preview('video',provider);if(!selected)throw bad('AIIDE_NO_ACTIVE_KEY',409);
    if(!managed)checkDuplicate(plan.requestHash);
    if(managed){
     const dup=jobs.find(j=>ownerOf(j)===ownerId&&j.projectId===projectId&&j.requestHash===plan.requestHash&&openJob(j));
     if(dup)return pub(dup);
     if(jobs.filter(j=>ownerOf(j)===ownerId&&openJob(j)).length>=2)throw bad('VIDEO_ACCOUNT_FULL',429);
     if(estimate===null||(typeof priceVideo==='function'&&!snapshotPrice(provider,plan.model)))throw bad('VIDEO_PRICE_UNAVAILABLE',409);
     if(jobs.some(j=>j.status==='submission_unknown'&&!sending.has(j.id)&&(ownerOf(j)===ownerId||providerOf(j)===provider)))throw bad('VIDEO_AMBIGUOUS_JOB_PENDING',409);
     // Gerbang kredit route memakai estimasi live (D4 amendemen): submit
     // lolos selama kredit route cukup untuk klip ini, bukan untuk plafon.
     if(!route.quote||!Number.isFinite(route.credit)||route.credit<=0||route.credit<(estimate??route.quote))throw bad('VIDEO_BUDGET_REQUIRED',409);
     // Plafon tetap langit-langit (D4): estimasi di atas plafon route
     // ditolak, berapa pun sisa kredit route-nya.
     if(estimate!==null&&estimate>route.quote)throw bad('VIDEO_CLIP_BUDGET',409);
     const committed=jobs.filter(j=>j.clipKey===clipKey&&!j.released).reduce((sum,j)=>sum+j.quote,0);
     if(committed+route.quote>50000)throw bad('VIDEO_CLIP_BUDGET',409);

    }
    const now=new Date().toISOString();
    const j={id:randomBytes(12).toString('hex'),ownerId,projectId,source,clipKey,intentHash,provider,model:plan.model,mode:plan.mode,actionId,requestHash:plan.requestHash,input:plan.input,quote:managed?route.quote:0,reserved:managed?reserved:0,quoteDetails:quoteDetails?{...quoteDetails,at:now}:null,payloadShape:plan.payloadShape??payloadShapeFor(provider),createdAt:now,updatedAt:now,status:'waiting'};
    // Gerbang Generate (item 5): pemeriksaan ulang cek 1–8 tepat sebelum
    // dana ditahan. Cek inline di atas tetap pertahanan pertama; gerbang
    // menutup celah (saldo operator + katalog live) sebelum ada hold yang
    // diambil. Di jalur ini gerbang hanya bisa menggagalkan dua hal yang
    // belum diperiksa inline — model tidak ada di katalog live, dan saldo
    // operator kurang — keduanya dengan status 409 seperti yang akan
    // dilempar claim()/hold() bila dibiarkan lewat.
    const gate=await checkGate({plan,estimate,ownerId,projectId,source,consent,expectedQuote,detailLevel:'admin'});
    if(gate.firstFailure)throw bad(gate.firstFailure.code,409);
    // videoCap di sini = JUMLAH YANG DITAHAN (estimasi live; plafon tetap
    // di route.quote untuk akuntansi kredit route). Ledger menyimpan jumlah
    // ini di usage.cap: kolom "Ditahan", saldo tertahan, dan ambang overrun
    // (actual > estimasi) semuanya mengikuti estimasi. Bila estimasi tidak
    // diketahui, tahan plafon seperti sebelumnya.
    creditLedger?.hold(j.id,ownerId,{studio:source.startsWith('motion_')?'motion':'video',provider,model:j.model,videoCap:estimate??route.quote},expectedQuote);
    const price=snapshotPrice(provider,j.model);
    if(price)j.price={...price,at:now};
    if(managed){route.credit-=reserved;revision++;}
    jobs.push(j);
    try{await save();}catch(error){jobs.pop();releaseWaiting(j);creditLedger?.release(j.id);throw error;}
    if(!managed){const send=await claim(j);if(send)await send();}
    return pub(j);
   });
  },
  async check(id){ready();if(closing||(!enabled&&!online))throw bad('AIIDE_STATUS_CHECK_DISABLED',403);
   if(polling.has(id))return polling.get(id);
   const poll=async()=>{
   const j=find(id);if(j.status==='submission_unknown')throw bad('AIIDE_MANUAL_RECONCILIATION_REQUIRED',409);
   if(done.has(j.status)&&!(j.status==='failed'&&!j.errorCode))throw bad('AIIDE_JOB_NOT_POLLABLE',409);
   if(!j.providerTaskId)throw bad('AIIDE_TASK_ID_MISSING',409);
   let result;
   try{const a=await adapter(j);result=await a.getStatus(j.providerTaskId);j.pollError=null;j.retryAt=0;j.pollFailures=0;}
   catch(e){j.pollError=e.code??'AIIDE_POLL_UNAVAILABLE';j.pollFailures=(j.pollFailures??0)+1;j.retryAt=Date.now()+Math.max(e.retryMs||0,Math.min(300000,10000*2**Math.min(j.pollFailures,5)));await save();throw e;}
   j.updatedAt=new Date().toISOString();
   if(result.state==='succeeded'){
     j.status='download_pending';await save();
     if(!result.videoUrl){j.errorCode='AIIDE_NO_VIDEO_URL';j.retryAt=Date.now()+60000;await save();return pub(j);}
     return download(j,result.videoUrl);
   }
   j.status=result.state;if(result.progress!=null)j.progress=result.progress;j.errorCode=result.errorCode||null;
   if(result.state==='failed'){releaseWaiting(j);creditLedger?.release(j.id);}
   await save();return pub(j);
   };
   const work=(managed?poll():serial(poll)).finally(()=>polling.delete(id));polling.set(id,work);return work;
  },
  async attach(id,projectId){ready();return serial(async()=>{
   const j=find(id);
   if(!archiveVideo||j.status!=='ready')throw bad('AIIDE_MEDIA_NOT_READY',404);
   const media=await this.mediaPath(id);try{media.stream.destroy();}finally{media.cleanup?.();}
   const asset=await archiveVideo(media.path,id,projectId);
   if(projectId===(j.projectId??null)){j.assetId=asset.id;j.assetError=null;await save();}
   return asset;
  });},
  async mediaPath(id,{preview=false}={}){ready();const j=find(id);if(j.status!=='ready'||!/^[a-f0-9]{64}$/.test(j.mediaSha256||''))throw bad('AIIDE_MEDIA_NOT_READY',404);
   if(j.mediaExpired)throw bad('AIIDE_MEDIA_NOT_READY',404);
   const path=join(folder,'mp4',j.mediaSha256+'.mp4');let s;try{s=await stat(path);}catch{throw bad('AIIDE_MEDIA_NOT_READY',404);}
   if(!s.isFile()||s.size!==j.mediaBytes)throw bad('AIIDE_MEDIA_INVALID',409);
   // Penjaga in-use (D5): tandai selama file dipakai; route media + attach
   // memanggil cleanup() saat selesai supaya sapuan tidak menghapus file
   // yang sedang dialirkan/diunduh.
   activeMedia.add(j.id);
   try{
    if(managed&&preview){
     let playable;try{playable=await preparePreview(path);}catch{throw bad('VIDEO_PREVIEW_CONVERSION_FAILED',503);}
     if(playable!==path)return {path:playable,size:(await stat(playable)).size,stream:createReadStream(playable),cleanup:()=>activeMedia.delete(j.id)};
    }
    return {path,size:s.size,stream:createReadStream(path),cleanup:()=>activeMedia.delete(j.id)};
   }catch(e){activeMedia.delete(j.id);throw e;}
  },
  // Auto-reset 72 jam (D1): hapus file MP4 job ready yang berumur >72 jam
  // sejak readyAt. Baris job + ledger TIDAK dihapus (D4) — job ditandai
  // mediaExpired dan disaring dari list()/motionJobs() (D4 penyamaan
  // 09:58 WIB: baris kedaluwarsa HILANG dari daftar hasil).
  async expireResults({now=Date.now()}={}){
   return serial(async()=>{
    const expired=jobs.filter(j=>j.status==='ready'&&j.mediaSha256&&!j.mediaExpired&&readyAtOf(j)+RESULT_TTL_MS<=now&&!activeMedia.has(j.id));
    if(!expired.length)return {deleted:0,ids:[]};
    for(const j of expired){
     try{await rm(join(folder,'mp4',j.mediaSha256+'.mp4'),{force:true});}catch{/* file sudah tidak ada: tetap tandai */}
     j.mediaExpired=true;j.mediaExpiredAt=new Date(now).toISOString();
    }
    await save();
    return {deleted:expired.length,ids:expired.map(j=>j.id)};
   });
  },
  // Deadline MP4 berikutnya untuk schedule() (D2): paling dekat di antara
  // job ready yang belum kedaluwarsa dan tidak sedang dipakai; null bila
  // tidak ada.
  nextResultExpiry(){
   const deadlines=jobs.filter(j=>j.status==='ready'&&j.mediaSha256&&!j.mediaExpired&&!activeMedia.has(j.id)).map(j=>readyAtOf(j)+RESULT_TTL_MS);
   return deadlines.length?Math.min(...deadlines):null;
  },
 });
}
