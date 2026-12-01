import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {createLocalConsole} from '../server.mjs';
const ui=await readFile(new URL('../ui.html',import.meta.url),'utf8');
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
const css=await readFile(new URL('../app.css',import.meta.url),'utf8');

// Tombol mata show password (1 Des 2026): setiap input[type=password] di
// konsol mendapat tombol toggle mata saat load — Ganti Password (3),
// login admin (1), kode operator lama (1), Kunci API (1).
test('show password: all six password inputs exist in the console UI',()=>{
 assert.equal((ui.match(/type="password"/g)||[]).length,6);
 for(const id of ['legacy-code','adminpass','old-password','new-password','repeat-password','pool-secret']){
  assert.match(ui,new RegExp(`id="${id}"`),`missing password input #${id}`);
 }
 assert.match(ui,/id="change-password"/);
 assert.match(ui,/id="login"/);
});

test('show password: app.js binds an eye toggle to every password input',()=>{
 assert.match(app,/querySelectorAll\('input\[type="password"\]'\)/);
 assert.match(app,/className='password-wrap'/);
 assert.match(app,/className='password-toggle'/);
 assert.match(app,/button\.type='button'/);
 assert.match(app,/input\.type=input\.type==='password'\?'text':'password'/);
 assert.match(app,/Tampilkan password/);
 assert.match(app,/Sembunyikan password/);
 assert.match(app,/aria-pressed/);
 // Inline SVG mata (eye) + mata-tercoret (eye-off), tanpa emoji.
 assert.match(app,/M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z/);
 assert.match(app,/M17\.94 17\.94A10\.07 10\.07/);
 // Tombol bukan submit: tidak memicu submit form.
 assert.doesNotMatch(app,/password-toggle[^]*type='submit'/);
});

test('show password: toggling hides the value again on form reset',()=>{
 const block=app.slice(app.indexOf('function passwordTogglePaint'),app.indexOf('function transferVideoPrompt'));
 assert.match(block,/addEventListener\('reset'/);
 assert.match(block,/input\.type='password'/);
 assert.match(block,/input\.focus\(\)/);
});

test('show password: toggle sits inside the input, styled for the dark theme',()=>{
 assert.match(css,/\.password-wrap\{position:relative;display:block\}/);
 assert.match(css,/\.password-wrap>input\{padding-right:44px\}/);
 assert.match(css,/\.password-wrap \.password-toggle\{position:absolute;right:6px;top:50%/);
 assert.match(css,/\.password-wrap \.password-toggle svg\{width:20px;height:20px/);
});

test('show password: console serves the toggle wiring',async()=>{
 const root=await mkdtemp(join(tmpdir(),'show-password-'));
 const port=41000+Math.floor(Math.random()*10000);
 const app=createLocalConsole({port,adminToken:'show-password-smoke-valid-operator-12345',vaultKey:randomBytes(32).toString('base64'),vaultFile:join(root,'vault.enc.json')});
 try{
  await app.listen();
  const base=`http://127.0.0.1:${port}`;
  const served=await (await fetch(base+'/app.js')).text();
  assert.match(served,/password-toggle/);
  const styles=await (await fetch(base+'/app.css')).text();
  assert.match(styles,/\.password-wrap/);
  const page=await (await fetch(base+'/')).text();
  assert.match(page,/id="change-password"/);
  assert.match(page,/id="adminpass"/);
 }finally{await new Promise(resolve=>app.server.close(resolve));await rm(root,{recursive:true,force:true});}
});
