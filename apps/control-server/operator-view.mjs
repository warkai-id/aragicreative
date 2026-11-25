import {createHmac} from 'node:crypto';
import {AIIDE_MODELS} from '../../packages/providers/src/aiide-video-plan.mjs';
import {AIIDE_IMAGE_MODELS} from '../../packages/providers/src/aiide-image-plan.mjs';
import {profiles} from '../../packages/providers/src/video-routes.mjs';

const videoModels=[...AIIDE_MODELS,...profiles];
const pick=(value,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(value,k)).map(k=>[k,value[k]]));
const capabilityFields=['modes','minDuration','maxDuration','durationStep','ratioOptions','resolutions','supportsAudio','supportsWatermark','supportsSeed','supportsDraft','maxImages','maxVideos','maxAudios','sizes','maxReferences','maxReferenceBytes','referenceAudioFormats'];
const privateFields=new Set(['provider','sources','sourceUrls','documentationUrls','endpoint','payload','contract','keyId','keyLabel','resultHost','providerTaskId','httpStatus','feedback','availableAccounts','sourceUrl','origin','modelCompatibility','costEstimate','simulatedRequests','catalogModels','activationState','apiKey','policy','requestUrl','resultUrl']);
const videoIds=new Set(videoModels.map(m=>m.id));
const imageIds=new Set(AIIDE_IMAGE_MODELS.map(m=>m.id));
const prefix='format-';
const publicError=code=>{
 if(typeof code!=='string')return null;
 if(/REFERENCE|ASSET/.test(code)&&/AIIDE|PROVIDER|HOST/.test(code))return 'STUDIO_REFERENCE_INVALID';
 if(/CHANGED/.test(code)&&/AIIDE|KEY/.test(code))return 'STUDIO_SETTINGS_CHANGED';
 if(/BALANCE|NO_ACTIVE_KEY|KEY_REQUIRED|MODEL_NOT_AVAILABLE|PROVIDER|AIIDE|SEEDANCE|OPENAI|YUNHUI|GWAY|HUBMODEL|VOLCENGINE|CDN/.test(code))return 'STUDIO_UNAVAILABLE';
 return code;
};
export function operatorView(secret){
 const aliases=new Map();
 function token(value,kind='model'){
  if(!value)return value;
  const id=(kind==='model'?prefix:'selection-')+createHmac('sha256',secret).update(kind+'|'+value).digest('hex').slice(0,20);
  aliases.set(id,value);return id;
 }
 for(const m of [...videoModels,...AIIDE_IMAGE_MODELS])token(m.id);
 function label(id){
  if(imageIds.has(id))return 'Gambar studio';
  if(id==='aragi-seedance-2.5')return 'Otomatis';
  const index=videoModels.findIndex(m=>m.id===id);
  return index<0?'Format studio':'Video '+String(index+1).padStart(2,'0');
 }
 function model(m){
  const external=m.family==='external';
  return {...pick(m,capabilityFields),id:token(m.id),label:label(m.id),...(m.variants?{variants:m.variants.map(model)}:{}),
    family:external?'external':'studio',referenceSeconds:['seedance','sora'].includes(m.family)?15:null};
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
  if(value==='studio'&&field==='qcSource')return 'aiide';
  if(typeof value==='string'&&['model','modelId','expectedKeyId'].includes(field)&&aliases.has(value))return aliases.get(value);
  return value;
 }
 return {serialize,input,token,label};
}

// Internal comparison snapshot, 20 Nov 2026. The active route's booking cap is separate.
export function researchPrice(id,resolution){
 if(id==='wt-seedance-2.5-720'&&resolution==='720p')return 15152;
 if(id==='seedance-2.5-g5-v2')return { '480p':13774,'720p':19284 }[resolution]??null;
 // Harga live Hubmodel per-detik (katalog /v1/models, kurs ¥1=Rp2.742).
 // Estimasi = klip 5 detik (durasi Tes 01); tarif per-detik + biaya 30 detik
 // ada di catatan panel harga (server.mjs: hubmodelDocsPrice).
 if(id==='Seedance2.5 · 720P（全参考）')return 6416; // Full Reference: ¥0,468/dtk x 5 dtk = ¥2,34
 if(id==='Seedance2.5 · 720P稳定（301按秒）')return 5895; // Stable: ¥0,43/dtk x 5 dtk = ¥2,15
 if(id==='seedance2.5-S（全参考）')return 4799; // Full Reference S: ¥0,35/dtk x 5 dtk = ¥1,75
 return null;
}
