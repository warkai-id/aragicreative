import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('download timeout is translated without encouraging a second paid job',()=>{
 for(const file of ['video-control.js','video-control-client.js']){
  const src=read(file);
  const window={AragiLang:{language:'id'}};
  const ctx=vm.createContext({window});
  vm.runInContext(src.slice(0,src.indexOf('\n};')+3),ctx);
  const msg=()=>vm.runInContext('videoText(...feedbackMessages.AIIDE_VIDEO_FETCH_TIMEOUT)',ctx);
  assert.match(msg(),/Jangan klik Hasilkan ulang/);
  window.AragiLang.language='en';
  assert.match(msg(),/Do not generate it again/);
 }
});
test('credit update invalidates a stale preview and refreshes the unchanged draft without submit',async()=>{
 const src=read('app.js');
 const start=src.indexOf("window.addEventListener('aragi-credit-changed'");
 const end=src.indexOf("for(const control of",start);
 let notify,scheduled=0,calls=0;
 const rendered=[], responses=[];
 const ctx=vm.createContext({
  window:{addEventListener:(name,fn)=>{assert.equal(name,'aragi-credit-changed');notify=fn;}},
  location:{hash:'#video-studio'},Date,
  sdGateBusy:false,sdGateAt:0,sdGateInputHash:null,sdGateRevision:0,
  sdLocalGate:()=>({firstFailure:null,source:'local'}),
  sdGateRender:gate=>rendered.push(gate),
  sdInput:()=>({prompt:'unchanged draft'}),
  sdGateSchedule:()=>scheduled++,
  api:(url,opts)=>{assert.equal(url,'/api/video/preview');assert.equal(opts.method,'POST');calls++;return new Promise(r=>responses.push(r));},
 });
 vm.runInContext(src.slice(start,end),ctx);
 const refresh=()=>vm.runInContext('sdGateRefresh()',ctx);
 let pending=refresh();notify();
 responses.shift()({gate:{source:'stale',pass:false}});
 await pending;
 assert(!rendered.some(x=>x.source==='stale'));
 pending=refresh();
 responses.shift()({gate:{source:'fresh',pass:true}});await pending;
 await refresh();
 assert.equal(calls,2);assert.equal(rendered.at(-1).pass,true);assert(scheduled>=2);
 notify();pending=refresh();
 responses.shift()({gate:{source:'after-funding',pass:true}});await pending;
 assert.equal(calls,3);
});
