import test from 'node:test';
import assert from 'node:assert/strict';
import {researchPrice} from '../operator-view.mjs';

test('researchPrice: harga live Hubmodel (per-detik, estimasi 5 dtk) + harga lama tidak berubah',()=>{
 // Hubmodel — tarif live per-detik, estimasi = klip 5 detik, kurs ¥1=Rp2.742.
 // ID adalah nama persis katalog live /v1/models (Periksa Koneksi 26 Nov 2026).
 assert.equal(researchPrice('Seedance2.5 · 720P（全参考）','720p'),6416); // Full Reference: ¥0,468/dtk x 5 = ¥2,34
 assert.equal(researchPrice('Seedance2.5 · 720P稳定（301按秒）','720p'),5895); // Stable: ¥0,43/dtk x 5 = ¥2,15
 assert.equal(researchPrice('seedance2.5-S（全参考）','720p'),4799); // Full Reference S: ¥0,35/dtk x 5 = ¥1,75
 // ID lama (docs) sudah tidak dipakai profil mana pun.
 assert.equal(researchPrice('seedance-2-5-301010线路3','720p'),null);
 assert.equal(researchPrice('seedance_2.5_720p(稳定)','720p'),null);
 assert.equal(researchPrice('Seedance2.5 · 720P（全参考 ¥9）','720p'),null);
 // Estimasi tidak bergantung resolusi.
 assert.equal(researchPrice('Seedance2.5 · 720P（全参考）','1080p'),6416);
 // ID tak dikenal tetap null.
 assert.equal(researchPrice('tidak-ada','720p'),null);
 // Harga lama tidak berubah.
 assert.equal(researchPrice('wt-seedance-2.5-720','720p'),15152);
 assert.equal(researchPrice('seedance-2.5-g5-v2','480p'),13774);
 assert.equal(researchPrice('seedance-2.5-g5-v2','720p'),19284);
 assert.equal(researchPrice('seedance-2.5-g5-v2','1080p'),null);
});
