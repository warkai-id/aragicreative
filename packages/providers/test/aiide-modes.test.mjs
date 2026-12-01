import test from 'node:test';
import assert from 'node:assert/strict';
import {validateProviderReference} from '../src/video-routes.mjs';
// Dipangkas 1 Des 2026 (cleanup AIIDE): hanya tes validasi alamat referensi
// yang bertahan — validateProviderReference kini tinggal di video-routes.mjs
// dan dipakai compileVideo. Semua kontrak model AIIDE (seedance/happyhorse/
// sora/veo) + adapter AIIDE dihapus bersama route AIIDE.
test('reference addresses cannot target local files, localhost, private IPs or credentials',()=>{
 for(const value of ['file:///tmp/a.png','http://cdn.example.com/a.png','https://127.0.0.1/a.png','https://10.0.0.1/a.png','https://[::1]/a.png','https://localhost/a.png','https://a.local/a.png','https://user:pass@cdn.example.com/a.png','https://cdn.example.com:8443/a.png'])assert.throws(()=>validateProviderReference(value));
 assert.equal(validateProviderReference('https://cdn.example.com/a.png'),'https://cdn.example.com/a.png');
 assert.equal(validateProviderReference('mat_12345678'),'asset://mat_12345678');
 assert.throws(()=>validateProviderReference('mat_12345678',{allowAsset:false}));
});
