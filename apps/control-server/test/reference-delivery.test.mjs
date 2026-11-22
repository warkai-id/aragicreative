import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {referenceDelivery} from '../reference-delivery.mjs';
import {createLocalConsole} from '../server.mjs';
import {openCredits} from '../credit-ledger.mjs';
import {teamPassword} from '../team-password.mjs';

test('production media handoff serves only the signed asset until expiry or removal',async t=>{
 const root=await mkdtemp(join(tmpdir(),'aragi-ref-')),key=randomBytes(32),origin='https://studio.example.org';
 const port=41000+Math.floor(Math.random()*4000);
 await teamPassword(join(root,'team-password.json')).replace('Test-only9!');
 const posted=[];
 const mock=async(url,opts)=>{
  if(opts.method==='GET'&&url.endsWith('/models'))return Response.json({data:[{id:'wt-seedance-2.5-720'}]});
  assert.equal(opts.method,'POST');posted.push(JSON.parse(opts.body));return Response.json({id:'mock_task'});
 };
 const app=createLocalConsole({port,managedVideo:true,keyTestFetchImpl:mock,channelFetch:mock,aiideVideoEnabled:true,aiideVideoCapabilityVerified:true,teamLogin:true,vaultKey:key,vaultFile:join(root,'vault'),adminToken:'test-local-admin-token-only',publicOrigin:origin});
 await app.listen();
 t.after(async()=>{await new Promise(r=>app.server.close(r));await app.aiideVideo.close();await rm(root,{recursive:true,force:true});});
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAE/wIVQRMJtwAAAABJRU5ErkJggg==','base64');
 const a=await app.seedance.addAsset(bytes,'frame.png'),b=await app.seedance.addAsset(bytes,'other.png');
 const now=Date.now(),delivery=referenceDelivery(origin,key,app.seedance,()=>now);
 const url=delivery.resolve(a,true).providerReference,path=new URL(url).pathname;
 const input={model:'wt-seedance-2.5-720',resolution:'720p',mode:'reference',ratio:'9:16',duration:10,prompt:'Frame @image1',assets:[{assetId:a.id,role:'reference_image'}]};
 const plan=await app.aiideVideo.prepare(input);
 assert.deepEqual(plan.missingReferences,[]);assert.equal(plan.payload.prompt,'Frame @Image 1');assert.equal(plan.payload.images[0],delivery.resolve(a).providerReference);
 function get(path,method='GET'){return new Promise((resolve,reject)=>{
  request({hostname:'127.0.0.1',port,path,method,headers:{host:new URL(origin).host}},res=>{
   const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,data:Buffer.concat(chunks)}));
  }).on('error',reject).end();
 });}
 assert.deepEqual((await get(path)).data,bytes);
 assert.deepEqual(await get(path,'HEAD'),{status:200,data:Buffer.alloc(0)});
 assert.equal((await get(path.replace(a.id,b.id))).status,404);
 assert.equal((await get(new URL(plan.payload.images[0]).pathname)).status,404);
 const expired=referenceDelivery(origin,key,app.seedance,()=>now-7200000).resolve(a,true);
 assert.equal((await get(new URL(expired.providerReference).pathname)).status,404);
 const nearEnd=referenceDelivery(origin,key,app.seedance,()=>Date.parse(a.createdAt)+72*3600000-100).resolve(a,true);
 assert.equal(Number(new URL(nearEnd.providerReference).pathname.split('/').at(-2)),Date.parse(a.createdAt)+72*3600000);
 await app.keyPools.add({label:'Test key',group:'video',provider:'yunhui',secret:'test-only-credential'});
 await app.aiideVideo.configure({provider:'yunhui',mode:'manual',manual:'yunhui',limit:1,priority:1,enabled:true,quote:1000,credit:5000,revision:0});
 const ledger=openCredits(join(root,'internal-credit.sqlite'));
 try{ledger.fund({kind:'allocation',owner:'operator',amount:1000,reference:'test allocation'});}finally{ledger.close();}
 await app.aiideVideo.submit({input,consent:'I_ACCEPT_PROVIDER_CHARGES',expectedRequestHash:plan.requestHash,expectedQuote:1000},null,'local_generation','operator');
 await app.aiideVideo.pump();assert.equal(posted.length,1);assert.equal(posted[0].prompt,'Frame @Image 1');
 assert.deepEqual((await get(new URL(posted[0].images[0]).pathname)).data,bytes);
 await app.seedance.removeAsset(a.id,null);assert.equal((await get(path)).status,404);
});
