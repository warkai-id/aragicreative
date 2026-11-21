import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openCredits} from '../credit-ledger.mjs';

test('personal top-up, company allocation, concurrent connections, settlement and restart',async t=>{
 const folder=await mkdtemp(join(tmpdir(),'aragi-wallet-')), file=join(folder,'credit.sqlite');
 const a=openCredits(file), b=openCredits(file);
 t.after(async()=>{a.close();b.close();await rm(folder,{recursive:true,force:true});});
 a.request('one',{id:'bank-transfer-request',amount:100000});
 const receipt={owner:'one',kind:'topup',amount:100000,reference:'bank receipt 42',related:'bank-transfer-request'};
 a.fund(receipt);b.fund(receipt);
 assert.equal(a.statement('one').available,100000);
 assert.equal(a.statement('one').requests[0].status,'confirmed');
 const spec={studio:'video',provider:'aiide',model:'vid',videoCap:25000};
 a.hold('v1','one',spec,25000);
 assert.throws(()=>b.hold('v1','one',spec,25000),{code:'CREDIT_DUPLICATE'});
 assert.throws(()=>b.hold('v2','two',spec,25000),{code:'CREDIT_INSUFFICIENT'});
 assert.equal(b.statement('one').available,75000);
 const bill={job:'v1',method:'invoice',evidence:'provider-42',rupiah:21000};
 a.settle(bill);b.settle(bill);
 assert.equal(a.statement('one').available,79000);assert.equal(a.statement('one').held,0);
 a.hold('v2','one',spec,25000);
 assert.throws(()=>a.settle({...bill,job:'v2'}),{code:'CREDIT_DUPLICATE'});
 a.settle({...bill,job:'v2',evidence:'42b',rupiah:32000});
 assert.equal(b.statement('one').held,25000);
 a.settle({...bill,job:'v2',evidence:'42b',rupiah:32000,approveOverrun:true});
 const [reviewed]=b.statement('one').usage;
 assert.equal(reviewed.charged,25000);assert.equal(reviewed.actual,32000);
 a.hold('cancel','one',spec,25000);a.release('cancel');a.release('cancel');
 assert.equal(b.statement('one').available,54000);
 b.fund({owner:'one',kind:'correction',related:'v2',reason:'Provider refund',amount:3000,reference:'refund-1'});
 assert.equal(b.statement('one').available,57000);
 const reopened=openCredits(file);try{assert.equal(reopened.statement('one').available,57000);}finally{reopened.close();}
});

test('verified meter uses purchase principal only, retains tariff snapshot and reviews unverified cost',()=>{
 const l=openCredits(':memory:');
 try{
 l.fund({owner:'u',kind:'allocation',amount:100000,reference:'team-1'});
 l.lot({provider:'aiide',unit:'USD',units:'10',principal:150000,fee:5000,reference:'purchase-1'});
 const lot=l.admin().lots[0].id;
 const spec={studio:'voice',provider:'aiide',model:'voice-test',quantity:80};
 const rate={...spec,basis:'characters',block:100,cap:25000,meter:'characters',meterLot:lot,unitPrice:'0.50',blockSize:100,source:'QA tariff 01'};
 l.rate(rate);l.hold('tts-a','u',spec,25000);
 l.rate({...rate,unitPrice:'0.90'});
 l.observe('tts-a',{requestId:'tts-provider-id',characters:80});
 l.observe('tts-a',{requestId:'tts-provider-id',characters:80});
 assert.equal(l.statement('u').spent,6000);
 l.hold('tts-b','u',spec,25000);l.observe('tts-b',{requestId:'another-request'});
 assert.equal(l.statement('u').held,25000);
 assert.throws(()=>l.settle({job:'tts-b',lot,units:'11',method:'invoice',evidence:'f'}),{code:'CREDIT_LOT_EXHAUSTED'});
 l.settle({job:'tts-b',lot,units:'0.4',method:'invoice',evidence:'final receipt'});
 assert.equal(l.statement('u').spent,12000);assert.equal(l.statement('u').available,88000);
 }finally{l.close();}
});
