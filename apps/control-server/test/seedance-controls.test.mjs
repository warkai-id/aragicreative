import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {profiles} from '../../../packages/providers/src/video-routes.mjs';
const js=await readFile(new URL('../app.js',import.meta.url),'utf8');
const source=js.slice(js.indexOf('function sdText('),js.indexOf('const sdRoles='));
function select(value=''){return {value,options:[],disabled:false,checked:false,replaceChildren(){this.options=[];this.value='';},append(o){this.options.push(o);if(this.options.length===1)this.value=o.value;}};}
// Katalog video channel saat ini (server.mjs videoCatalog()): model dari
// profiles (Hubmodel + 888API), mode channel saja text_to_video + reference.
// Menggantikan aiideVideoCatalog() — kontrak AIIDE dihapus 1 Des 2026;
// semua profil kini 720p saja, tanpa model edit/Veo/Happyhorse.
const S='seedance2.5-S（全参考）';
const LITE='seedance2.5-720p-lite';
function setup(id){
 const catalog={provider:'video',status:'managed',promptMaxChars:20000,models:[...profiles],modes:[{id:'text_to_video',label:'Text → Video'},{id:'reference',label:'Multimodal Reference'}]};
 const nodes=Object.fromEntries(['sd-live','sd-prompt','sd-model','sd-mode','sd-ratio','sd-duration','sd-duration-value','sd-resolution','sd-draft','sd-seed','sd-audio','sd-watermark','sd-ratio-hint','sd-duration-hint','sd-modelhint','sd-reference-section'].map(id=>[id,select()]));nodes['sd-model'].value=id;nodes['sd-mode'].value='text_to_video';nodes['sd-duration'].value='5';nodes['sd-audio'].checked=true;
 const ctx=vm.createContext({$:id=>{assert(nodes[id],id);return nodes[id];},document:{createElement:()=>({})},sdCatalog:catalog,sdChosen:[],sdAssets:[],sdLiveConfiguration:null,sdRenderAssets(){},updatePromptCount(){},videoText:(id)=>id});vm.runInContext(source+js.slice(js.indexOf('function sdCanGenerate('),js.indexOf('function videoLiveHelp('))+';this.revise=sdRevise;',ctx);return {nodes,revise:ctx.revise,ctx};
}
test('Channel UI enables only text_to_video + reference, 720p, duration from profile',()=>{const {nodes,revise,ctx}=setup(S);revise();assert.deepEqual(nodes['sd-mode'].options.filter(x=>!x.disabled).map(x=>x.value),['text_to_video','reference']);assert.deepEqual(nodes['sd-resolution'].options.map(x=>x.value),['720p']);assert.equal(nodes['sd-duration'].min,5);assert.equal(nodes['sd-duration'].max,30);assert.equal(vm.runInContext('sdPromptLimit().max',ctx),8000);assert.equal(nodes['sd-audio'].disabled,true);assert.equal(nodes['sd-audio'].checked,false);assert.equal(nodes['sd-seed'].disabled,true);assert.equal(nodes['sd-draft'].disabled,true);});
test('Prompt cap and duration floor follow the selected profile (S vs lite vs Route 3)',()=>{const a=setup(S);a.revise();assert.equal(vm.runInContext('sdPromptLimit().max',a.ctx),8000);assert.equal(a.nodes['sd-duration'].min,5);const b=setup(LITE);b.revise();assert.equal(vm.runInContext('sdPromptLimit().max',b.ctx),10000);assert.equal(b.nodes['sd-duration'].min,4);const c=setup(profiles[0].id);c.revise();assert.equal(vm.runInContext('sdPromptLimit().max',c.ctx),20000);assert.equal(c.nodes['sd-duration'].min,4);});
test('switching modes adapts reference roles and preserves chosen references',()=>{const {nodes,revise,ctx}=setup(S);ctx.sdAssets=[{id:'first',kind:'image'},{id:'last',kind:'image'},{id:'clip',kind:'video'}];ctx.sdChosen=[{assetId:'last',role:'reference_image'},{assetId:'first',role:'reference_image'}];nodes['sd-mode'].value='reference';revise();assert.ok(ctx.sdChosen.every(r=>r.role==='reference_image'));assert.equal(nodes['sd-reference-section'].hidden,false);nodes['sd-mode'].value='text_to_video';revise();assert.equal(ctx.sdChosen.length,2);assert.equal(nodes['sd-reference-section'].hidden,false);});
test('reference section hides in text_to_video when nothing is chosen',()=>{const {nodes,revise}=setup(S);revise();assert.equal(nodes['sd-reference-section'].hidden,true);});
test('live button follows selected model readiness and turns off when readiness is lost',()=>{const {nodes,revise,ctx}=setup(S);ctx.sdLiveConfiguration={enabled:true,credentialVerified:true,configured:true,autoActivation:true,availableModels:[S]};revise();assert.equal(nodes['sd-live'].disabled,false);nodes['sd-model'].value=LITE;revise();assert.equal(nodes['sd-live'].disabled,true);ctx.sdLiveConfiguration.enabled=false;nodes['sd-model'].value=S;revise();assert.equal(nodes['sd-live'].disabled,true);});
test('live button ignores daily usage: job ke-2 di hari yang sama tetap diizinkan (tanpa batas harian, keputusan Mas 3 Des 2026)',()=>{const {nodes,revise,ctx}=setup(S);ctx.sdLiveConfiguration={enabled:true,credentialVerified:true,configured:true,usedToday:5,autoActivation:true,availableModels:[S]};revise();assert.equal(nodes['sd-live'].disabled,false);});
test('routed format refreshes available resolutions and adjusts duration to the selected variant',()=>{
 const {nodes,ctx,revise}=setup(profiles[0].id);
 ctx.sdCatalog.models=[...profiles];
 ctx.sdInvalidate=()=>{};
 // Format otomatis kini hanya 720p (semua profil video-routes 720p saja —
 // varian 480p dari rute AIIDE sudah dihapus 1 Des 2026).
 const alias={...profiles[0],id:'auto',label:'Otomatis',resolutions:['720p'],variants:[...profiles]};
 ctx.sdSyncFormats({availableModels:[...profiles.map(m=>m.id),'auto'],automaticFormat:alias});
 nodes['sd-model'].value='auto';revise();
 assert.deepEqual(nodes['sd-resolution'].options.map(o=>o.value),['720p']);
 assert.equal(nodes['sd-duration'].min,4);
 ctx.sdSyncFormats({availableModels:[profiles[0].id,'auto'],automaticFormat:{...alias,resolutions:['720p'],variants:[profiles.find(m=>m.id===S)]}});
 assert.equal(nodes['sd-model'].value,'auto');
 assert.equal(nodes['sd-resolution'].value,'720p');
 assert.equal(nodes['sd-resolution'].disabled,true);
 assert.equal(nodes['sd-duration'].min,5);
});

test('switching to S preserves oversize prompt but disables Generate; Unicode matches server count',()=>{
 const {nodes,revise,ctx}=setup(LITE);
 ctx.sdLiveConfiguration={enabled:true,credentialVerified:true,configured:true,autoActivation:true,availableModels:[LITE,S]};
 const text='😀'.repeat(8000)+'x';
 nodes['sd-prompt'].value=text;revise();
 assert.equal(nodes['sd-live'].disabled,false);
 nodes['sd-model'].value=S;revise();
 assert.equal(nodes['sd-live'].disabled,true);
 assert.equal(nodes['sd-prompt'].value,text);
 nodes['sd-prompt'].value='😀'.repeat(8000);revise();
 assert.equal(nodes['sd-live'].disabled,false);
});
