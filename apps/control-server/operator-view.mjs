import {createHmac} from 'node:crypto';
import {modelEnabled} from './video-control.mjs';
import {EIGHT_API_IMAGE_MODELS} from '../../packages/providers/src/888api-image-plan.mjs';
import {profiles,HUBMODEL_HT25_ID,HUBMODEL_HT25_CNY_720P} from '../../packages/providers/src/video-routes.mjs';

const videoModels=[...profiles];
const pick=(value,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(value,k)).map(k=>[k,value[k]]));
const capabilityFields=['modes','minDuration','maxDuration','durationStep','ratioOptions','resolutions','supportsAudio','supportsWatermark','supportsSeed','supportsDraft','maxImages','maxVideos','maxAudios','sizes','maxReferences','maxReferenceBytes','maxVideoTotalBytes','videoDurationMustFitOutput','promptMaxChars','promptLimitSource','referenceAudioFormats','audioDurationEvidence','maxAudioTotalSeconds','audioDurationLimitSource','maxVideoTotalSeconds','maxReferenceAssetBytes','providerStatusHint'];
const privateFields=new Set(['provider','sources','sourceUrls','documentationUrls','endpoint','payload','contract','keyId','keyLabel','resultHost','providerTaskId','httpStatus','feedback','availableAccounts','sourceUrl','origin','modelCompatibility','costEstimate','simulatedRequests','catalogModels','activationState','apiKey','policy','requestUrl','resultUrl']);
const videoIds=new Set(videoModels.map(m=>m.id));
const imageIds=new Set(EIGHT_API_IMAGE_MODELS.map(m=>m.id));
const prefix='format-';
const secretLeakPattern=/(https?:\/\/|\/reference-media\/|\bBearer\s|\bsk-[A-Za-z0-9_-]{8,}|api[_-]?key|signature=|sig=)/i;
export const publicError=code=>{
 if(typeof code!=='string')return null;
 if(secretLeakPattern.test(code))return /REFERENCE|ASSET/i.test(code)?'STUDIO_REFERENCE_INVALID':'STUDIO_UNAVAILABLE';
 if(/REFERENCE|ASSET/.test(code)&&/AIIDE|PROVIDER|HOST/.test(code))return 'STUDIO_REFERENCE_INVALID';
 if(/CHANGED/.test(code)&&/AIIDE|KEY/.test(code))return 'STUDIO_SETTINGS_CHANGED';
 if(code==='VIDEO_PROVIDER_AUDIO_DURATION_REJECTED')return 'STUDIO_AUDIO_DURATION_REJECTED';
 if(code==='VIDEO_PROVIDER_RENDER_TIMEOUT')return 'STUDIO_RENDER_TIMEOUT';
 if(code==='VIDEO_PROVIDER_FAILED'||code==='AIIDE_PROVIDER_FAILED'||code==='AIIDE_INVALID_PARAMETER')return 'STUDIO_PROVIDER_REJECTED';
 if(/BALANCE|NO_ACTIVE_KEY|KEY_REQUIRED|MODEL_NOT_AVAILABLE|PROVIDER|AIIDE|SEEDANCE|OPENAI|HUBMODEL|VOLCENGINE|CDN/.test(code))return 'STUDIO_UNAVAILABLE';
 return code;
};
const ASSET_INVALID_CODES=new Set([
 'STUDIO_REFERENCE_INVALID','VIDEO_REFERENCE_SIZE_EXCEEDED','VIDEO_REFERENCE_DURATION','VIDEO_REFERENCE_FILE_SIZE_EXCEEDED','VIDEO_REFERENCE_AUDIO_DURATION','VIDEO_REFERENCE_VIDEO_DURATION_MAX',
 'REFERENCE_AUDIO_MP3_REQUIRED','MEDIA_TOO_SMALL','UNSUPPORTED_MEDIA_SIGNATURE',
 'ASSET_TOO_LARGE','ASSET_SIZE_INVALID','MEDIA_UNREADABLE_OR_FFPROBE_MISSING',
 'REF_LIMIT','VIDEO_TAG_UNBOUND','ASSET_ROLE_MISMATCH','INVALID_ASSETS',
 'INVALID_PROMPT','VIDEO_SETTINGS_UNSUPPORTED','INVALID_ASSET_NAME'
]);
const PROVIDER_REJECTED_CODES=new Set([
 'STUDIO_PROVIDER_REJECTED','VIDEO_CONTENT_POLICY','VIDEO_RATE_LIMIT',
 'VIDEO_REFERENCE_UNAVAILABLE','VIDEO_PROVIDER_FAILED','AIIDE_PROVIDER_FAILED','AIIDE_INVALID_PARAMETER'
]);
export function classifyUserError(rawCode,lang='id'){
 const code=publicError(rawCode)||'STUDIO_UNAVAILABLE';
 const en=lang==='en';
 if(ASSET_INVALID_CODES.has(code)){
  return {
   category:'asset_invalid',
   code,
   label:en?'Invalid attachment or input':'Aset atau input tidak valid',
   action:code==='VIDEO_REFERENCE_SIZE_EXCEEDED'
    ?(en?'Reduce total reference video size to at most 10 MB (10,000,000 bytes) without auto-cropping.':'Kurangi total ukuran video referensi maksimal 10 MB (10.000.000 byte).')
    :code==='VIDEO_REFERENCE_AUDIO_DURATION'
    ?(en?'Reduce the total length of the reference audio for this model.':'Kurangi total durasi audio referensi sesuai spesifikasi model.')
    :code==='VIDEO_REFERENCE_FILE_SIZE_EXCEEDED'
    ?(en?'Reduce the file size or select another attachment.':'Kurangi ukuran per file atau pilih lampiran lain.')
    :code==='VIDEO_REFERENCE_VIDEO_DURATION_MAX'
    ?(en?'Reduce the total length of the reference videos for this model.':'Kurangi total durasi video referensi sesuai spesifikasi model.')
    :code==='VIDEO_REFERENCE_DURATION'
    ?(en?'Ensure total reference video duration does not exceed the selected output duration.':'Pastikan total durasi video referensi tidak melebihi durasi output yang dipilih.')
    :(en?'Check the attachment format, duration, size, and prompt tags, then try again.':'Periksa format, durasi, ukuran lampiran, dan tag prompt lalu coba lagi.'),
   fundStatus:en?'No balance was deducted (validated before submission).':'Dana tidak dipotong (divalidasi sebelum pengiriman).',
  };
 }
 if(code==='STUDIO_AUDIO_DURATION_REJECTED'){
  return {
   category:'provider_rejected',
   code,
   label:en?'Total reference audio is too long':'Total durasi audio referensi terlalu panjang',
   action:en?'Use shorter reference audio clips. The provider did not report its exact limit.':'Gunakan cuplikan audio lebih pendek. Provider belum memberikan angka batas pastinya.',
   fundStatus:en?'Check credit history for the confirmed refund.':'Cek riwayat kredit untuk memastikan pengembalian dana.',
  };
 }
 if(code==='STUDIO_RENDER_TIMEOUT'){
  return {
   category:'provider_rejected',
   code,
   label:en?'The video provider timed out while rendering':'Layanan video kehabisan waktu saat render',
   action:en?'Check the final job status before trying again.':'Cek status akhir job sebelum mencoba lagi.',
   fundStatus:en?'Check the credit history for the confirmed outcome.':'Cek riwayat kredit untuk memastikan dana sudah dilepas.',
  };
 }
 if(PROVIDER_REJECTED_CODES.has(code)){
  return {
   category:'provider_rejected',
   code,
   label:en?'Rejected by video engine':'Ditolak oleh layanan pembuat video',
   action:code==='VIDEO_CONTENT_POLICY'
    ?(en?'Adjust your prompt or reference media to comply with content guidelines, then submit a new clip.':'Sesuaikan prompt atau media referensi agar sesuai kebijakan konten, lalu kirim ulang.')
    :code==='VIDEO_RATE_LIMIT'
    ?(en?'Wait a moment and try again later.':'Tunggu sebentar lalu coba lagi.')
    :(en?'Review your prompt, settings, and attachments before retrying.':'Tinjau kembali prompt, pengaturan, dan lampiran sebelum mencoba lagi.'),
   fundStatus:en?'Any held funds are released back to your balance once the failure is confirmed.':'Dana tertahan dilepas penuh kembali ke saldo setelah status gagal terkonfirmasi.',
  };
 }
 const pendingCheck=code==='AIIDE_SUBMISSION_UNKNOWN'||code==='AIIDE_POLL_UNAVAILABLE'||code==='AIIDE_VIDEO_FETCH_FAILED'||code==='VIDEO_AMBIGUOUS_JOB_PENDING';
 const priceUnavailable=code==='VIDEO_PRICE_UNAVAILABLE';
 const budgetUnavailable=code==='VIDEO_BUDGET_REQUIRED';
 return {
  category:'studio_issue',
  code,
  label:en?'Aragi is temporarily unavailable':'Aragi sedang bermasalah',
  action:pendingCheck
   ?(en?'A previous job has an uncertain submission status. Wait until status verification finishes before sending a new job.':'Masih ada job sebelumnya dengan status pengiriman belum pasti. Tunggu pengecekan selesai sebelum mengirim job baru.')
   :priceUnavailable
   ?(en?'Official pricing for this model is not yet verified. Contact your admin before generating.':'Tarif resmi untuk model ini belum terverifikasi. Hubungi admin sebelum Generate.')
   :budgetUnavailable
   ?(en?'Studio video budget is not ready or unreadable. Contact your admin to verify studio balance.':'Saldo layanan video belum terbaca atau belum mencukupi. Hubungi admin untuk verifikasi saldo.')
   :(en?'Try again shortly or contact your admin if the issue persists.':'Coba lagi beberapa saat atau hubungi admin jika kendala berlanjut.'),
  fundStatus:pendingCheck
   ?(en?'Held funds remain protected while status is verified; you will not be charged twice.':'Dana tertahan tetap aman saat status dicek; tidak akan ditagih dua kali.')
   :(en?'No funds were charged, or held funds are released if the job was not sent.':'Dana tidak ditagih, atau dana tertahan dilepas bila job tidak terkirim.'),
 };
}
export function operatorView(secret){
 const aliases=new Map();
 function token(value,kind='model'){
  if(!value)return value;
  const id=(kind==='model'?prefix:'selection-')+createHmac('sha256',secret).update(kind+'|'+value).digest('hex').slice(0,20);
  aliases.set(id,value);return id;
 }
 for(const m of [...videoModels,...EIGHT_API_IMAGE_MODELS])token(m.id);
 function label(id){
  if(imageIds.has(id))return 'Gambar studio';
  if(id==='aragi-seedance-2.5')return 'Otomatis';
  const index=videoModels.findIndex(m=>m.id===id);
  return index<0?'Format studio':'Video '+String(index+1).padStart(2,'0');
 }
 function model(m){
  const external=m.family==='external';
  const shortInfo=modelShortInfo(m);
  const price30s=researchPrice(m.id,null,30);
  return {...pick(m,capabilityFields),id:token(m.id),label:label(m.id),...(m.variants?{variants:m.variants.map(model)}:{}),
    ...(shortInfo?{shortInfo}:{}),
    ...(price30s!=null?{price30s}:{}),
    family:external?'external':'studio'};
 }
 function serialize(obj,field=''){
  if(Array.isArray(obj))return obj.map(x=>serialize(x,field));
  if(!obj||typeof obj!=='object'){
   if(typeof obj!=='string')return obj;
   if(['model','modelId','availableModels','llmModels'].includes(field))return token(obj);
   if(field==='error'||field==='errorCode'||field==='assetError'||field==='previewError')return publicError(obj);
   if(field==='note'&&['Mapping AIIDE','Review QC AIIDE'].includes(obj))return obj.replace('AIIDE','studio');
   if(field==='qcSource'&&obj==='aiide')return 'studio';
   if(field==='name'&&/^aiide-[a-f0-9]{24}\.mp4$/.test(obj))return obj.replace('aiide-','aragi-');
   return obj;
  }
  if((obj.id&&Array.isArray(obj.modes)&&obj.maxDuration!==undefined)||imageIds.has(obj.id))return model(obj);
  if(obj.id&&videoIds.has(obj.id)&&obj.maxSeconds!==undefined)return {...pick(obj,['minSeconds','maxSeconds','maxVideoReferences','referenceSeconds','ratios','resolutions']),id:token(obj.id),label:label(obj.id)};
  const out=Object.create(null);
  for(const [k,v] of Object.entries(obj)){
   if(privateFields.has(k))continue;
   if(k==='models'&&Array.isArray(v)){out.models=v.map(m=>typeof m==='string'?token(m):model(m));continue;}
   if(k==='modes'&&Array.isArray(v)&&v.some(x=>x?.id==='extend')){out.modes=v.map(x=>x.id==='extend'?{...x,label:'Video Extend'}:x);continue;}
   if(k==='unsupportedReason'||k==='warnings'||k==='quotaType'||k==='verifiedAsOf')continue;
   if(k==='checks'&&Array.isArray(v)){out.checks=v.map(x=>typeof x==='string'?x.replace(/AIIDE/gi,'video'):x);continue;}
   out[k]=serialize(v,k);
  }
  if(obj.providerTaskId)out.canCheck=true;
  if(obj.keyId&&Array.isArray(obj.availableModels))out.selection=token(obj.keyId,'selection');
  return out;
 }
 function input(value,field=''){
  if(Array.isArray(value))return value.map(v=>input(v,field));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,input(v,k)]));
  if(typeof value==='string'&&['model','modelId','expectedKeyId'].includes(field)&&aliases.has(value))return aliases.get(value);
  return value;
 }
 return {serialize,input,token,label};
}

// Harga live Hubmodel per-detik (katalog /v1/models, kurs ¥1=Rp2.742).
// Estimasi = tarif per-detik x durasi yang dipilih (default 5 detik,
// durasi Tes 01). Total 30 detik:
// - S: 30 dtk = ¥10,50 ≈ Rp28.791 — TERBUKTI tagihan Tes 02 (Hubmodel
//   Common Logs, 26 Nov 2026 14:06:59; Task Logs Success 1134 dtk).
// - Route 3: 30 dtk = ¥14,04 ≈ Rp38.498 — tarif per-detik TERBUKTI Tes 01
//   (5 dtk = ¥2,34); total 30 dtk = tarif x 30.
// Lanchi B: flat ¥7,5/request (katalog live, 30 Nov 2026) — estimasi sama
// untuk semua durasi (5 dtk = 30 dtk = ¥7,50 ≈ Rp20.565).
// 888API (888api.xin, kartu harga resmi + live pricing GET /api/pricing
// dibaca ulang 2 Des 2026: max ¥5 KEMBALI di harga live; lite TIDAK ADA
// di harga live — profil lite tetap ada di kode, tapi jangan diaktifkan
// sampai Periksa Koneksi membuktikan lite ada di katalog live key):
// lite flat ¥3,5/request (4–30 dtk) ≈ Rp9.597; max flat ¥5/request
// ≈ Rp13.710; flash per-detik ¥0,20 (30 dtk = ¥6 ≈ Rp16.452).
// The active route's booking cap is separate (clipLimit, video-control.mjs).
export const IDR_PER_CNY=2742;
const hubmodelPerSecond={
 [HUBMODEL_HT25_ID]:HUBMODEL_HT25_CNY_720P,
 'Seedance2.5 · 720P（全参考）':0.468,
 'seedance2.5-S（全参考）':0.35,
};
// Info singkat per model untuk UI user (§5.5 spec routing per-key): satu
// baris per model aktif di bawah dropdown — nama pendek model + tarif +
// durasi + batas referensi, TANPA nama provider.
const flatCnyPerVideo={
 'seedance-2.5 · 720P · 澜驰B(¥7.5)':7.5,
 'seedance2.5-720p-lite':3.5,
 'seedance2.5-720-max':5,
};
function priceShort(id){
 if(hubmodelPerSecond[id]!=null)return '¥'+String(hubmodelPerSecond[id]).replace('.',',')+'/dtk';
 if(id==='seedance2.5-flash-720p')return '¥0,20/dtk';
 if(flatCnyPerVideo[id]!=null)return 'flat ¥'+String(flatCnyPerVideo[id]).replace('.',',')+'/video';
 return null;
}
function modelShortInfo(m){
 if(!videoIds.has(m.id)&&m.id!=='aragi-seedance-2.5')return null;
 const short=m.id==='aragi-seedance-2.5'?'Otomatis':((m.label||'').replace(/^(Dreamina |Doubao )?Seedance 2\.5\s*/,'')||m.label);
 const price=priceShort(m.id);
 const dur=m.minDuration===-1||m.maxDuration===-1?'durasi mengikuti sumber':`${m.minDuration??4}–${m.maxDuration??30} detik`;
 return `${short} — ${price?price+', ':''}${dur}, ref ${m.maxImages??0}/${m.maxVideos??0}/${m.maxAudios??0}`;
}
export function researchPrice(id,resolution,seconds=5){
 if(id===HUBMODEL_HT25_ID && ((resolution&&resolution!=='720p')||seconds<4||seconds>30))return null;
 if(id==='seedance-2.5 · 720P · 澜驰B(¥7.5)')return Math.round(7.5*IDR_PER_CNY);
 if(id==='seedance2.5-720p-lite')return Math.round(3.5*IDR_PER_CNY);
 if(id==='seedance2.5-720-max')return Math.round(5*IDR_PER_CNY);
 if(id==='seedance2.5-flash-720p'){const s=Math.min(30,Math.max(1,Math.floor(Number(seconds)||5)));return Math.round(0.20*s*IDR_PER_CNY);}
 const rate=hubmodelPerSecond[id];
 if(rate==null)return null;
 const s=Math.min(30,Math.max(1,Math.floor(Number(seconds)||5)));
 return Math.round(rate*s*IDR_PER_CNY);
}
// Estimasi live satu klip video untuk preview/submit (harga modal provider +
// margin Aragi Rp250 x detik output, maks Rp7.500 per klip 30 detik):
// null bila durasi tidak valid atau tarif model belum ada di tabel harga.
// Cost-only pilots leave the product pricing formula available for later rollout.
const costOnly=process.env.ARAGI_VIDEO_PRICING==='provider-cost';
export const ARAGI_MARGIN_PER_SECOND=costOnly?0:250;
export const ARAGI_MARGIN_MAX_RP=costOnly?0:7500;
export const ARAGI_RATE_VERSION=costOnly?'aragi-rate-2026-12-v2-cost':'aragi-rate-2026-12-v2';
export function aragiMarginRp(duration,marginPerSecond=ARAGI_MARGIN_PER_SECOND,maxMarginRp=ARAGI_MARGIN_MAX_RP){
 if(!Number.isFinite(duration)||duration<=0)return 0;
 return Math.min(Math.round(marginPerSecond*duration),maxMarginRp);
}
export function aragiVideoQuote({provider,model,resolution='720p',duration,idrPerCny=IDR_PER_CNY,marginPerSecond=ARAGI_MARGIN_PER_SECOND,maxMarginRp=ARAGI_MARGIN_MAX_RP}={}){
 if(!Number.isInteger(duration)||duration<1||duration>30)return null;
 if(model===HUBMODEL_HT25_ID && ((provider&&provider!=='hubmodel')||resolution!=='720p'||duration<4))return null;
 if(!Number.isFinite(idrPerCny)||idrPerCny<=0)return null;
 const perSec=hubmodelPerSecond[model]??(model==='seedance2.5-flash-720p'?0.20:null);
 const flat=flatCnyPerVideo[model]??null;
 if(perSec==null&&flat==null)return null;
 const basis=perSec!=null?'per-second':'per-submit';
 const unitPriceCny=perSec!=null?perSec:flat;
 const providerCny=perSec!=null?Number((perSec*duration).toFixed(6)):flat;
 const providerCostRp=Math.round(providerCny*idrPerCny);
 const marginRp=Math.min(marginPerSecond*duration,maxMarginRp);
 return {
  provider:provider??null,
  model,
  resolution,
  duration,
  basis,
  unitPriceCny,
  providerCny,
  idrPerCny,
  rounding:'Math.round',
  rateVersion:ARAGI_RATE_VERSION,
  providerCostRp,
  marginPerSecond,
  maxMarginRp,
  marginRp,
  totalRp:providerCostRp+marginRp,
 };
}
export function researchVideoEstimate(model,resolution,seconds){
 if(!Number.isInteger(seconds)||seconds<1||seconds>30)return null;
 return aragiVideoQuote({model,resolution,duration:seconds})?.totalRp??null;
}
// Estimasi minimum satu route: tarif termurah di antara model-model route
// yang sakelarnya ON, pada durasi minimum masing-masing (sudah termasuk margin).
export function researchRouteMinEstimate(provider,route){
 let min=null;
 for(const p of profiles.filter(p=>p.provider===provider)){
  if(!modelEnabled(route,p.id))continue;
  const est=researchVideoEstimate(p.id,null,p.minDuration);
  if(est!=null&&(min===null||est<min))min=est;
 }
 return min;
}
