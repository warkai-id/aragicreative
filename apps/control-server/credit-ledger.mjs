import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';

const fail = (code,status=422) => { throw Object.assign(Error(code),{code,status}); };
const money = (v,min=1) => {
  if(!Number.isSafeInteger(v)||v<min||v>1e12)fail('CREDIT_AMOUNT');
  return v;
};
const label = (v,max=160) => {
  if(typeof v!=='string'||!v.trim()||v.trim().length>max)fail('CREDIT_REFERENCE');
  return v.trim();
};
const tools=['video','motion','image','voice','workflow'];
const providers=['openai','888api','hubmodel'];
const bounded = (value,list) => {if(!list.includes(value))fail('CREDIT_INVALID');return value;};
const micros = v => {
  if(!/^\d{1,9}(\.\d{1,6})?$/.test(String(v)))fail('CREDIT_UNITS');
  const [a,b='']=String(v).split('.');
  return Number(a)*1000000+Number(b.padEnd(6,'0'));
};
export function openCredits(file) {
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS funds(id TEXT PRIMARY KEY,owner TEXT NOT NULL,kind TEXT NOT NULL,amount INTEGER NOT NULL,reference TEXT UNIQUE,related TEXT,reason TEXT,at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,owner TEXT NOT NULL,amount INTEGER NOT NULL,status TEXT NOT NULL,at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS usage(job TEXT PRIMARY KEY,owner TEXT NOT NULL,studio TEXT NOT NULL,provider TEXT NOT NULL,model TEXT NOT NULL,cap INTEGER NOT NULL,state TEXT NOT NULL,actual INTEGER,charged INTEGER,method TEXT,evidence TEXT,lot TEXT,units INTEGER,measurement TEXT,observed TEXT,contract TEXT,policy TEXT NOT NULL,at TEXT NOT NULL, UNIQUE(provider,evidence));
    CREATE TABLE IF NOT EXISTS lots(id TEXT PRIMARY KEY,provider TEXT NOT NULL,unit TEXT NOT NULL,units INTEGER NOT NULL,principal INTEGER NOT NULL,fee INTEGER NOT NULL,reference TEXT UNIQUE NOT NULL);
    CREATE TABLE IF NOT EXISTS lot_draws(id TEXT PRIMARY KEY,lot TEXT NOT NULL,request TEXT NOT NULL UNIQUE,owner TEXT NOT NULL,cny INTEGER NOT NULL,rupiah INTEGER NOT NULL,rate INTEGER NOT NULL,at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS rates(studio TEXT NOT NULL,provider TEXT NOT NULL,model TEXT NOT NULL,basis TEXT NOT NULL,block INTEGER NOT NULL,cap INTEGER NOT NULL,contract TEXT,PRIMARY KEY(studio,provider,model));
    CREATE TABLE IF NOT EXISTS admin_exceptions(job TEXT PRIMARY KEY,owner TEXT NOT NULL,studio TEXT NOT NULL,provider TEXT NOT NULL,model TEXT NOT NULL,cap INTEGER NOT NULL,actual INTEGER NOT NULL,absorbed INTEGER NOT NULL,method TEXT NOT NULL,evidence TEXT NOT NULL,lot TEXT,units INTEGER,measurement TEXT,reason TEXT NOT NULL,at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS usage_owner ON usage(owner);CREATE INDEX IF NOT EXISTS funds_owner ON funds(owner);`);
  const all=(sql,...args)=>db.prepare(sql).all(...args), one=(sql,...args)=>db.prepare(sql).get(...args), run=(sql,...args)=>db.prepare(sql).run(...args);
  function transaction(fn){
    db.exec('BEGIN IMMEDIATE');
    try{const value=fn();db.exec('COMMIT');return value;}catch(e){db.exec('ROLLBACK');throw e;}
  }
  const now=()=>new Date().toISOString();
  function balance(owner){
    const {net}=one('SELECT COALESCE(SUM(amount),0) net FROM funds WHERE owner=?',owner);
    const {held,spent}=one("SELECT COALESCE(SUM(CASE WHEN state IN ('pending','overrun') THEN cap ELSE 0 END),0) held, COALESCE(SUM(charged),0) spent FROM usage WHERE owner=?",owner);
    return {available:net-held-spent,held,spent};
  }
  function statement(owner){
    return {...balance(owner),funds:all('SELECT id,kind,amount,at,related,reason FROM funds WHERE owner=? ORDER BY rowid DESC',owner),
      usage:all('SELECT job,studio,model,cap,state,actual,charged,method,at FROM usage WHERE owner=? ORDER BY rowid DESC',owner),
      requests:all('SELECT * FROM requests WHERE owner=? ORDER BY rowid DESC',owner)};
  }
  function estimate({studio,provider,model,quantity=1,videoCap}){
    if(videoCap!==undefined)return money(videoCap);
    const rate=one('SELECT * FROM rates WHERE studio=? AND provider=? AND model=?',studio,provider,model);
    if(!rate)fail('CREDIT_RATE_MISSING',409);
    return money((rate.basis==='request'?1:Math.ceil(money(quantity)/rate.block))*rate.cap);
  }
  function checkHold(job,owner,spec,approved){
    const cap=estimate(spec);
    if(cap!==approved)fail('CREDIT_QUOTE_CHANGED',409);
    if(one('SELECT job FROM usage WHERE job=?',job))fail('CREDIT_DUPLICATE',409);
    if(balance(owner).available<cap)fail('CREDIT_INSUFFICIENT',409);
    return cap;
  }
  function lotRemaining(lotId){
    const lot=one('SELECT * FROM lots WHERE id=?',lotId);
    if(!lot)return null;
    const usedVideo=one('SELECT COALESCE(SUM(units),0) n FROM usage WHERE lot=?',lotId).n;
    const usedDraws=one('SELECT COALESCE(SUM(cny),0) n FROM lot_draws WHERE lot=?',lotId).n;
    // Pisahkan saldo CNY provider (hanya berkurang oleh usage aktual) dari
    // saldo dana induk Aragi yang belum dialokasikan (hanya berkurang oleh
    // lot_draws). Alokasi user BUKAN biaya provider — hindari pengurangan ganda.
    const providerRemaining=Math.max(0,lot.units-usedVideo);
    const unallocated=Math.max(0,lot.units-usedDraws);
    const rate=Math.round(lot.principal*1000000/lot.units);
    const toRp=n=>Math.round(n*lot.principal/lot.units);
    return {
      lot,
      used:usedVideo,
      usedProvider:usedVideo,
      allocated:usedDraws,
      providerRemaining,
      providerRemainingCny:providerRemaining/1000000,
      providerRemainingRp:toRp(providerRemaining),
      unallocated,
      unallocatedCny:unallocated/1000000,
      unallocatedRp:toRp(unallocated),
      allocatedCny:usedDraws/1000000,
      allocatedRp:toRp(usedDraws),
      usedProviderCny:usedVideo/1000000,
      usedProviderRp:toRp(usedVideo),
      // Kompatibilitas: remaining = sisa dana induk yang bisa dialokasikan ke user.
      remaining:unallocated,
      remainingCny:unallocated/1000000,
      remainingRp:toRp(unallocated),
      rate
    };
  }
  function lotForOwner(owner,provider){
    // Lot yang mendanai user ini (ACC top-up) didahulukan: pemakaian video
    // harus mengurangi saldo CNY provider di lot sumber dananya, meskipun
    // seluruh lot sudah dialokasikan ke user (unallocated === 0).
    const funded=one('SELECT lot FROM lot_draws WHERE owner=? AND lot IN (SELECT id FROM lots WHERE provider=?) ORDER BY rowid DESC LIMIT 1',owner,provider);
    const candidates=funded?[funded.lot]:[];
    for(const row of all('SELECT id FROM lots WHERE provider=? ORDER BY rowid DESC',provider)){
      if(!candidates.includes(row.id))candidates.push(row.id);
    }
    for(const id of candidates){const bal=lotRemaining(id);if(bal&&bal.providerRemaining>0)return id;}
    return null;
  }
  function lotBalances(){
    return all('SELECT * FROM lots ORDER BY rowid DESC').map(l=>{
      const b=lotRemaining(l.id);
      return {
        id:l.id,provider:l.provider,unit:l.unit,reference:l.reference,units:l.units,principal:l.principal,fee:l.fee,
        remainingCny:b.remainingCny,remainingRp:b.remainingRp,
        providerRemainingCny:b.providerRemainingCny,providerRemainingRp:b.providerRemainingRp,
        unallocatedCny:b.unallocatedCny,unallocatedRp:b.unallocatedRp,
        allocatedCny:b.allocatedCny,allocatedRp:b.allocatedRp,
        usedProviderCny:b.usedProviderCny,usedProviderRp:b.usedProviderRp,
        rate:b.rate
      };
    });
  }
  function fund({owner,kind,amount,reference,related,reason,lot}){
    bounded(kind,['topup','allocation','correction']);reference=label(reference);
    if(kind==='correction'){money(Math.abs(amount));reason=label(reason);related=label(related);
      if(!one('SELECT id FROM funds WHERE id=? AND owner=? UNION ALL SELECT job FROM usage WHERE job=? AND owner=?',related,owner,related,owner))fail('CREDIT_UNKNOWN',404);
    }else money(amount);
    const prior=one('SELECT * FROM funds WHERE reference=?',reference);
    if(prior){
      if(prior.owner!==owner||prior.amount!==amount||prior.kind!==kind||prior.related!==(related||null)||prior.reason!==(reason||null))fail('CREDIT_DUPLICATE',409);
      return;
    }
    if(kind==='topup'&&related){
      const req=one('SELECT * FROM requests WHERE id=? AND owner=?',related,owner);
      if(!req||req.status!=='requested'||req.amount!==amount)fail('CREDIT_REQUEST_CHANGED',409);
      if(lot){
        const bal=lotRemaining(lot);
        if(!bal)fail('CREDIT_LOT');
        if(bal.lot.unit!=='CNY')fail('CREDIT_LOT');
        const cny=Number((BigInt(amount)*BigInt(bal.lot.units)+BigInt(bal.lot.principal)/2n)/BigInt(bal.lot.principal));
        if(!Number.isSafeInteger(cny)||cny<=0)fail('CREDIT_UNITS');
        if(cny>bal.remaining)fail('CREDIT_INSUFFICIENT',409);
        if(one('SELECT id FROM lot_draws WHERE request=?',related))fail('CREDIT_DUPLICATE',409);
        run('INSERT INTO lot_draws VALUES(?,?,?,?,?,?,?,?)',randomUUID(),lot,related,owner,cny,amount,bal.rate,now());
      }
      run("UPDATE requests SET status='confirmed' WHERE id=?",related);
    }
    const available=balance(owner).available+amount;
    if(!Number.isSafeInteger(available)||available<0)fail('CREDIT_INSUFFICIENT',409);
    run('INSERT INTO funds VALUES(?,?,?,?,?,?,?,?)',randomUUID(),owner,kind,amount,reference,related||null,reason||null,now());
  }
  function settle({job,method,evidence,rupiah,lot,units,quantity,unitPrice,blockSize,approveOverrun=false,absorbOverrun=false,marginRp=0}){
    const u=one('SELECT * FROM usage WHERE job=?',label(job));
    if(!u)fail('CREDIT_UNKNOWN',404);
    bounded(method,['invoice','measured']);evidence=label(evidence);
    const purchase=lot?one('SELECT * FROM lots WHERE id=?',lot):null;
    let providerActual,actual,native=null,measurement=null;
    if(typeof approveOverrun!=='boolean'||typeof absorbOverrun!=='boolean')fail('CREDIT_INVALID');
    const margin=money(marginRp,0);
    if(method==='measured'){
      money(quantity,0);money(blockSize);const price=micros(unitPrice);
      const numerator=BigInt(quantity)*BigInt(price), denominator=BigInt(blockSize);
      native=Number((numerator+denominator/2n)/denominator);
      if(!Number.isSafeInteger(native))fail('CREDIT_UNITS');
      measurement=JSON.stringify({quantity,unitPrice:String(unitPrice),blockSize,...(margin?{marginRp:margin}:{})});
    }
    if(lot){
      if(!purchase||purchase.provider!==u.provider)fail('CREDIT_LOT');
      if(method==='invoice')native=micros(units);
      const used=one('SELECT COALESCE(SUM(units),0) n FROM usage WHERE lot=? AND job!=?',lot,job).n;
      if(native>purchase.units-used)fail('CREDIT_LOT_EXHAUSTED');
      const rounded=n=>(BigInt(n)*BigInt(purchase.principal)+BigInt(purchase.units)/2n)/BigInt(purchase.units);
      providerActual=Number(rounded(used+native)-rounded(used));
      actual=u.evidence?u.actual:providerActual+margin;
    }else actual=money(rupiah,0)+margin;
    if(method==='measured'&&!purchase)fail('CREDIT_LOT');
    if(u.evidence&&(u.evidence!==evidence||u.actual!==actual||u.lot!==(lot||null)||u.units!==native||u.method!==method||u.measurement!==measurement))fail('CREDIT_ALREADY_RECORDED',409);
    if(u.state==='settled')return;
    if(u.state==='released')fail('CREDIT_ALREADY_RECORDED',409);
    if(one('SELECT job FROM usage WHERE provider=? AND evidence=? AND job!=?',u.provider,evidence,job))fail('CREDIT_DUPLICATE',409);
    const over=actual>u.cap;
    const absorb=over&&(absorbOverrun||(approveOverrun&&u.state==='overrun'));
    const state=over&&!absorb?'overrun':'settled';
    // Excess above the user's approved quote is absorbed by Admin (never charged to user).
    run('UPDATE usage SET state=?,actual=?,charged=?,method=?,evidence=?,lot=?,units=?,measurement=? WHERE job=?',state,actual,state==='settled'?Math.min(actual,u.cap):null,method,evidence,lot||null,native,measurement,job);
    if(absorb){
      run('INSERT OR IGNORE INTO admin_exceptions VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        job,u.owner,u.studio,u.provider,u.model,u.cap,actual,actual-u.cap,method,evidence,lot||null,native,measurement,'actual_exceeded_quote_admin_absorbed',now());
    }
  }
  return {
    rates:()=>all('SELECT studio,provider,model,basis,block,cap FROM rates'),
    close:()=>db.close(), balance, statement, estimate, checkHold,
    canSend:job=>one('SELECT state FROM usage WHERE job=?',job)?.state==='pending',
    pendingVideo:()=>all("SELECT job FROM usage WHERE studio IN ('video','motion') AND state='pending'"),
    overruns:()=>all("SELECT job,owner,studio,provider,model,cap,actual,(actual-cap) AS diff,method,evidence,lot,units,measurement,at FROM usage WHERE state='overrun' ORDER BY rowid DESC"),
    adminExceptions:()=>all('SELECT * FROM admin_exceptions ORDER BY rowid DESC'),
    admin:()=>({funds:all('SELECT * FROM funds ORDER BY rowid DESC'),usage:all('SELECT * FROM usage ORDER BY rowid DESC'),requests:all('SELECT * FROM requests ORDER BY rowid DESC'),rates:all('SELECT * FROM rates'),draws:all('SELECT * FROM lot_draws ORDER BY rowid DESC'),lots:all('SELECT * FROM lots ORDER BY rowid DESC'),adminExceptions:all('SELECT * FROM admin_exceptions ORDER BY rowid DESC')}),
    request(owner,{id,amount}){
      label(id,80);money(amount);
      transaction(()=>{const row=one('SELECT * FROM requests WHERE id=?',id);
        if(row){if(row.owner!==owner||row.amount!==amount)fail('CREDIT_DUPLICATE',409);return;}
        run('INSERT INTO requests VALUES(?,?,?,?,?)',id,owner,amount,'requested',now());});
    },
    fund:input=>transaction(()=>fund(input)), settle:input=>transaction(()=>settle(input)),
    rate({studio,provider,model,basis,block,cap,meter,meterLot,unitPrice,blockSize,source}){
      bounded(studio,['image','voice','workflow']);bounded(provider,providers);label(model);
      bounded(basis,studio==='voice'?['request','characters']:['request']);money(block);money(cap);
      let contract=null;
      if(meter){
        bounded(meter,studio==='voice'?['characters']:studio==='image'?['images','total_tokens']:['total_tokens']);
        if(one('SELECT provider FROM lots WHERE id=?',meterLot)?.provider!==provider)fail('CREDIT_LOT');
        micros(unitPrice);money(blockSize);label(source);
        contract=JSON.stringify({meter,meterLot,unitPrice:String(unitPrice),blockSize,source});
      }
      run('INSERT OR REPLACE INTO rates VALUES(?,?,?,?,?,?,?)',studio,provider,model,basis,block,cap,contract);
    },
    lot({provider,unit,units,principal,fee=0,reference}){
      bounded(provider,providers);bounded(unit,['USD','CNY','CREDIT','IDR']);const n=micros(units);if(!n)fail('CREDIT_UNITS');
      money(principal);money(fee,0);reference=label(reference);
      if(one('SELECT id FROM lots WHERE reference=?',reference))fail('CREDIT_DUPLICATE',409);
      run('INSERT INTO lots VALUES(?,?,?,?,?,?,?)',randomUUID(),provider,unit,n,principal,fee,reference);
    },
    lotBalances,lotForOwner,
    hold(job,owner,spec,approved){
      transaction(()=>{
        const cap=checkHold(job,owner,spec,approved);
        const contract=one('SELECT contract FROM rates WHERE studio=? AND provider=? AND model=?',spec.studio,spec.provider,spec.model)?.contract??null;
        run("INSERT INTO usage(job,owner,studio,provider,model,cap,contract,state,policy,at) VALUES(?,?,?,?,?,?,?,'pending','internal-cost-v1',?)",job,owner,bounded(spec.studio,tools),spec.provider,spec.model,cap,contract,now());
      });
    },
    observe(job,{requestId,images,characters,total_tokens}){
      const counters={};
      for(const [k,v] of Object.entries({images,characters,total_tokens}))if(Number.isSafeInteger(v)&&v>=0&&v<=1e12)counters[k]=v;
      const receipt=typeof requestId==='string'&&requestId.length<=150?requestId:null;
      const row=one('SELECT * FROM usage WHERE job=?',job);
      if(!row||row.state!=='pending')return;
      run('UPDATE usage SET observed=? WHERE job=?',JSON.stringify({requestId:receipt,...counters}),job);
      if(!row.contract)return;
      const cfg=JSON.parse(row.contract),quantity=counters[cfg.meter];
      if(quantity===undefined)return;
      try{
        transaction(()=>settle({job,method:'measured',evidence:receipt||job,lot:cfg.meterLot,unitPrice:cfg.unitPrice,blockSize:cfg.blockSize,quantity}));
      }catch(e){
        // Preserve valid production output when the chosen purchase is exhausted or a statement needs review.
        if(!['CREDIT_LOT_EXHAUSTED','CREDIT_DUPLICATE','CREDIT_UNITS','CREDIT_AMOUNT'].includes(e.code))throw e;
      }
    },
    release(job){run("UPDATE usage SET state='released',actual=0,charged=0,method='not_sent' WHERE job=? AND state='pending' AND evidence IS NULL",job);},
    backupTo(destFile){
      if(typeof destFile!=='string'||!destFile.trim()||destFile.includes('\0'))fail('CREDIT_BACKUP_PATH');
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      const escaped=destFile.replaceAll("'","''");
      db.exec(`VACUUM INTO '${escaped}'`);
      return destFile;
    }
  };
}
