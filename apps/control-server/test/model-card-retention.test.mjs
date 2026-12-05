import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import vm from 'node:vm';
import {operatorView,researchPrice} from '../operator-view.mjs';
import {profiles} from '../../../packages/providers/src/video-routes.mjs';
import {createLocalConsole} from '../server.mjs';
const ui=await readFile(new URL('../ui.html',import.meta.url),'utf8');
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
const css=await readFile(new URL('../app.css',import.meta.url),'utf8');
const js=app;

// Teks retensi hasil video + kartu model premium (1 Des 2026, keputusan Mas):
// hasil video tersimpan 3 hari (72 jam); unduh MP4 sebelum terhapus —
// tombol "Simpan ke Aset proyek aktif" TIDAK membuat video permanen
// (attach hanya mengarsip sebagai aset biasa), jadi teks + pesan attach
// memakai wording unduh, bukan permanen.
const RETENTION='Video hasil tersimpan 3 hari (72 jam) sejak selesai. Unduh MP4 sebelum terhapus.';
const ATTACH='Video tersimpan di Aset — unduh MP4 sebelum 72 jam.';

test('retention: teks retensi ada di bawah bagian Hasil Video',()=>{
 assert.ok(ui.includes(RETENTION));
 assert.match(ui,/id="sd-result-retention"/);
 assert.ok(ui.indexOf('Hasil Video')<ui.indexOf('sd-result-retention'),'teks retensi harus di bawah kepala Hasil Video');
 assert.ok(ui.indexOf('sd-result-retention')<ui.indexOf('id="sd-preview-stage"'),'teks retensi di dalam kolom hasil, sebelum panggung video');
});

test('retention: pesan attach tidak lagi menyiratkan permanen',()=>{
 assert.ok(app.includes(`'${ATTACH}'`));
 assert.doesNotMatch(app,/Video tersimpan di Aset\.'\)/);
 assert.doesNotMatch(app,/Video tersimpan di Aset\."/);
});

test('model card: elemen info adalah satu div kartu, bukan baris hint menumpuk',()=>{
 assert.match(ui,/<div class="model-card" id="sd-model-info" hidden><\/div>/);
 assert.doesNotMatch(ui,/<p class="hint" id="sd-model-info"/);
 assert.ok(app.includes('function sdRenderModelCard()'));
 assert.ok(app.includes('sdRenderModelCard();'),'kartu dirender saat format disinkronkan');
 assert.ok(app.includes('function sdRevise(){sdRenderModelCard();'),'kartu ikut berganti saat pilihan berubah');
 assert.doesNotMatch(app,/lines\.length<2/);
});

test('model card: gaya tema Aragi (biru langit), bukan merah Dramasaku',()=>{
 assert.match(css,/\.model-card\{[^}]*border-left:3px solid var\(--aragi-sky/);
 assert.match(css,/\.model-card-head\{display:flex/);
 assert.match(css,/\.model-card-support\{[^}]*color:var\(--muted\)/);
 assert.doesNotMatch(css,/#fc7982/);
});

// Harga 30 detik (Rp, kurs ¥1=Rp2.742) — pill kartu; researchPrice sudah
// diuji di operator-view.test.mjs, di sini diuji lewat serialisasi yang
// benar-benar sampai ke client (field price30s).
const EXPECTED_30S={
 'Seedance2.5 · 720P（全参考）':38498,
 'seedance2.5-S（全参考）':28791,
 'seedance-2.5 · 720P · 澜驰B(¥7.5)':20565,
 'seedance2.5-720p-lite':9597,
 'seedance2.5-720-max':13710,
 'seedance2.5-flash-720p':16452,
};
test('model card: server mengirim harga 30 dtk (price30s) untuk semua model aktif',()=>{
 const view=operatorView('model-card-retention-secret');
 for(const [id,rp] of Object.entries(EXPECTED_30S)){
  const profile=profiles.find(m=>m.id===id);
  assert.ok(profile,id);
  assert.equal(researchPrice(id,'720p',30),rp);
  assert.equal(view.serialize(profile).price30s,rp);
  assert.equal(typeof view.serialize(profile).shortInfo,'string');
 }
 // ID tak dikenal / format otomatis: tidak ada harga 30 dtk.
 assert.equal(view.serialize({id:'tidak-ada',modes:['text_to_video'],maxDuration:30}).price30s,undefined);
 assert.equal(view.serialize({id:'aragi-seedance-2.5',modes:['text_to_video'],maxDuration:30}).price30s,undefined);
});

// Harness client (pola seedance-controls.test.mjs): potongan app.js yang sama
// (sdText..sdRoles + sdCanGenerate..videoLiveHelp) dijalankan di vm dengan
// stub DOM; katalog dibuat dari serialisasi operatorView ASLI supaya data
// yang diuji sama dengan yang sampai ke browser.
const source=js.slice(js.indexOf('function sdText('),js.indexOf('const sdRoles='));
function select(value=''){return {value,options:[],disabled:false,checked:false,replaceChildren(){this.options=[];this.value='';},append(o){this.options.push(o);if(this.options.length===1)this.value=o.value;}};}
function infoNode(){return {hidden:true,children:[],replaceChildren(...c){this.children=c;}};}
function el(tag){return {tagName:(tag||'div').toUpperCase(),children:[],className:'',textContent:'',append(...c){this.children.push(...c);},replaceChildren(...c){this.children=c;}};}
function cardParts(info){
 const [head,support]=info.children;
 const [title,pill]=head?head.children:[];
 return {title:title?.textContent??'',pill:pill?.textContent??'',support:support?.textContent??'',headClass:head?.className??'',supportClass:support?.className??''};
}
function serializedCatalog(){
 const view=operatorView('model-card-retention-secret');
 return profiles.map(m=>view.serialize(m));
}
function setup(models,selectedId){
 const catalog={provider:'video',status:'managed',promptMaxChars:20000,models:[...models],modes:[{id:'text_to_video',label:'Text → Video'},{id:'reference',label:'Multimodal Reference'}]};
 const nodes=Object.fromEntries(['sd-live','sd-prompt','sd-model','sd-mode','sd-ratio','sd-duration','sd-duration-value','sd-resolution','sd-draft','sd-seed','sd-audio','sd-watermark','sd-ratio-hint','sd-duration-hint','sd-modelhint','sd-reference-section'].map(id=>[id,select()]));
 nodes['sd-model-info']=infoNode();
 nodes['sd-model'].value=selectedId;nodes['sd-mode'].value='text_to_video';nodes['sd-duration'].value='5';nodes['sd-audio'].checked=true;
 const ctx=vm.createContext({$:id=>{assert(nodes[id],id);return nodes[id];},document:{createElement:(tag)=>el(tag)},sdCatalog:catalog,sdChosen:[],sdAssets:[],sdLiveConfiguration:null,sdRenderAssets(){},updatePromptCount(){},videoText:(id)=>id});
 vm.runInContext(source+js.slice(js.indexOf('function sdCanGenerate('),js.indexOf('function videoLiveHelp('))+';this.revise=sdRevise;this.sync=sdSyncFormats;',ctx);
 ctx.sdInvalidate=()=>{};
 return {nodes,revise:ctx.revise,sync:ctx.sync,ctx};
}
function modelId(models,shortPrefix){
 const m=models.find(x=>(x.shortInfo||'').startsWith(shortPrefix));
 assert.ok(m,shortPrefix);
 return m.id;
}

test('model card: tampil untuk model terpilih — judul + pill 30 dtk + dukungan',()=>{
 const models=serializedCatalog();
 const {nodes,revise}=setup(models,modelId(models,'Full Reference S'));
 revise();
 const info=nodes['sd-model-info'];
 assert.equal(info.hidden,false);
 const parts=cardParts(info);
 assert.equal(parts.title,'Full Reference S 720p');
 assert.equal(parts.pill,'30 dtk ≈ Rp28.791');
 assert.equal(parts.headClass,'model-card-head');
 assert.equal(parts.supportClass,'model-card-support');
 assert.equal(parts.support,'720p · 5–30 detik · rasio 9:16/16:9/1:1/4:3/3:4/21:9 · ref 30 gambar/10 video/10 audio');
});

test('model card: pill harga 30 dtk benar untuk semua model aktif',()=>{
 const models=serializedCatalog();
 const cases=[
  ['Route 3','30 dtk ≈ Rp38.498','720p · 4–30 detik · rasio 9:16/16:9/1:1 · ref 30 gambar/10 video/10 audio'],
  ['Lanchi B 720p','30 dtk ≈ Rp20.565','720p · 5–30 detik · rasio 9:16/16:9/1:1 · ref 30 gambar/10 video/10 audio'],
  ['Lite 720p','30 dtk ≈ Rp9.597','720p · 4–30 detik · rasio 9:16/16:9/1:1 · ref 30 gambar/10 video/10 audio'],
  ['Max 720p','30 dtk ≈ Rp13.710','720p · 4–30 detik · rasio 9:16/16:9/1:1 · ref 30 gambar/10 video/10 audio'],
  ['Flash 720p','30 dtk ≈ Rp16.452','720p · 4–30 detik · rasio 9:16/16:9/1:1 · ref 10 gambar/5 audio'],
 ];
 for(const [prefix,pill,support] of cases){
  const {nodes,revise}=setup(models,modelId(models,prefix));
  revise();
  const parts=cardParts(nodes['sd-model-info']);
  assert.equal(parts.title,prefix);
  assert.equal(parts.pill,pill);
  assert.equal(parts.support,support);
  // Flash tidak punya video ref: kata "video" tidak boleh muncul di baris
  // dukungan (bukan sekadar "0 video" — "10 video" juga mengandung "0 video").
  if(prefix==='Flash 720p')assert.ok(!parts.support.includes('video'));
 }
});

test('model card: berganti saat pilihan dropdown berubah',()=>{
 const models=serializedCatalog();
 const {nodes,revise}=setup(models,modelId(models,'Full Reference S'));
 revise();
 assert.equal(cardParts(nodes['sd-model-info']).pill,'30 dtk ≈ Rp28.791');
 nodes['sd-model'].value=modelId(models,'Lite 720p');
 revise();
 const parts=cardParts(nodes['sd-model-info']);
 assert.equal(parts.title,'Lite 720p');
 assert.equal(parts.pill,'30 dtk ≈ Rp9.597');
 assert.equal(parts.support,'720p · 4–30 detik · rasio 9:16/16:9/1:1 · ref 30 gambar/10 video/10 audio');
});

test('model card: kosong saat tidak ada model terpilih (belum ada key)',()=>{
 const models=serializedCatalog();
 const {nodes,revise}=setup(models,'');
 revise();
 assert.equal(nodes['sd-model-info'].hidden,true);
 assert.deepEqual(nodes['sd-model-info'].children,[]);
});

test('model card: tampil lewat sdSyncFormats saat katalog tiba',()=>{
 const models=serializedCatalog();
 const {nodes,sync}=setup(models,'');
 sync({availableModels:models.map(m=>m.id)});
 const parts=cardParts(nodes['sd-model-info']);
 assert.equal(nodes['sd-model-info'].hidden,false);
 assert.equal(parts.title,'Route 3');
 assert.equal(parts.pill,'30 dtk ≈ Rp38.498');
});

test('model card: format Otomatis tampil tanpa pill harga',()=>{
 const auto={id:'format-auto',label:'Otomatis',shortInfo:'Otomatis — durasi mengikuti sumber, ref 0/0/0',minDuration:-1,maxDuration:-1,resolutions:['720p'],ratioOptions:['16:9'],maxImages:0,maxVideos:0,maxAudios:0,modes:['text_to_video','reference'],family:'external'};
 const {nodes,revise}=setup([auto],'format-auto');
 revise();
 const info=nodes['sd-model-info'];
 assert.equal(info.hidden,false);
 const parts=cardParts(info);
 assert.equal(parts.title,'Otomatis');
 assert.equal(parts.pill,'');
 assert.equal(parts.support,'720p · durasi mengikuti sumber · rasio 16:9');
});

test('model card + retention: console serves the new UI',async()=>{
 const root=await mkdtemp(join(tmpdir(),'model-card-retention-'));
 const port=41000+Math.floor(Math.random()*10000);
 const app=createLocalConsole({port,adminToken:'model-card-retention-valid-operator-12345',vaultKey:randomBytes(32).toString('base64'),vaultFile:join(root,'vault.enc.json')});
 try{
  await app.listen();
  const base=`http://127.0.0.1:${port}`;
  const page=await (await fetch(base+'/')).text();
  assert.ok(page.includes(RETENTION));
  assert.match(page,/id="sd-result-retention"/);
  assert.match(page,/class="model-card" id="sd-model-info"/);
  const served=await (await fetch(base+'/app.js')).text();
  assert.match(served,/sdRenderModelCard/);
  assert.ok(served.includes(ATTACH));
  const styles=await (await fetch(base+'/app.css')).text();
  assert.match(styles,/\.model-card\{/);
 }finally{await new Promise(resolve=>app.server.close(resolve));await rm(root,{recursive:true,force:true});}
});

test('specifications follow model and mode without inventing a Route 3 audio limit',()=>{
 const models=serializedCatalog();
 const {nodes,revise}=setup(models,modelId(models,'Route 3'));
 const pairs=()=>nodes['sd-model-info'].children[2].children[1].children.map(x=>x.textContent);
 revise();
 assert.ok(pairs().some(x=>x.startsWith('Tanpa lampiran.')));
 assert.ok(!pairs().includes('Audio'));
 nodes['sd-mode'].value='reference';revise();
 assert.ok(pairs().includes('Maks. 10 video · 10 MB total · batas Aragi · 30 detik total · batas Aragi · Total durasi ≤ durasi hasil'));
 assert.ok(pairs().some(x=>x.includes('Maks. 10 audio · MP3 · 30 detik total · standar Aragi')));
 assert.ok(!pairs().some(x=>x.includes('30 detik total · batas provider')));
 assert.ok(pairs().some(x=>x.includes('20.000 karakter · batas Aragi')));
 nodes['sd-model'].value=modelId(models,'Full Reference S');revise();
 assert.ok(pairs().some(x=>x.includes('8.000 karakter · batas provider')));
 assert.ok(pairs().some(x=>x.includes('30 detik total · standar Aragi')));
 nodes['sd-model'].value=modelId(models,'Flash 720p');revise();
 const detail=pairs();
 assert.equal(detail[detail.indexOf('Video')+1],'Tidak didukung');
 assert.ok(detail.some(x=>x.includes('Maks. 5 audio · MP3 · 30 detik total · batas provider')));
});

test('automatic model does not show one provider’s reference limits as universal',()=>{
 const [variant]=serializedCatalog();
 const auto={...variant,id:'aragi-seedance-2.5',label:'Otomatis',variants:[variant]};
 const {nodes,revise}=setup([auto],auto.id);
 nodes['sd-mode'].value='reference';revise();
 const lines=nodes['sd-model-info'].children[2].children[1].children.map(x=>x.textContent);
 assert.ok(lines.some(x=>x.includes('rute yang dipilih otomatis')));
 assert.ok(!lines.includes('Audio'));
});
