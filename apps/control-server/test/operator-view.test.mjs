import test from 'node:test';
import assert from 'node:assert/strict';
import {researchPrice} from '../operator-view.mjs';

test('researchPrice: harga live Hubmodel (per-detik + flat Lanchi B, estimasi 5 dtk) + harga lama tidak berubah',()=>{
 // Hubmodel — tarif live per-detik, estimasi = klip 5 detik, kurs ¥1=Rp2.742.
 // ID adalah nama persis katalog live /v1/models (Periksa Koneksi 26 Nov 2026).
 assert.equal(researchPrice('Seedance2.5 · 720P（全参考）','720p'),6416); // Full Reference: ¥0,468/dtk x 5 = ¥2,34
 assert.equal(researchPrice('Seedance2.5 · 720P稳定（301按秒）','720p'),5895); // Stable: ¥0,43/dtk x 5 = ¥2,15
 assert.equal(researchPrice('seedance2.5-S（全参考）','720p'),4799); // Full Reference S: ¥0,35/dtk x 5 = ¥1,75
 assert.equal(researchPrice('seedance-2.5 · 720P · 澜驰B(¥7.5)','720p'),20565); // Lanchi B: flat ¥7,5/request (bukan per detik)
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
test('researchPrice: estimasi mengikuti durasi yang dipilih (30 dtk)',()=>{
 // 30 detik — S TERBUKTI tagihan Tes 02 (¥10,50); Route 3 dari tarif
 // terbukti Tes 01 (¥0,468/dtk); Stable katalog live (belum job live).
 assert.equal(researchPrice('Seedance2.5 · 720P（全参考）','720p',30),38498); // ¥0,468 x 30 = ¥14,04
 assert.equal(researchPrice('Seedance2.5 · 720P稳定（301按秒）','720p',30),35372); // ¥0,43 x 30 = ¥12,90
 assert.equal(researchPrice('seedance2.5-S（全参考）','720p',30),28791); // ¥0,35 x 30 = ¥10,50
 // Lanchi B flat: 5 dtk = 30 dtk = ¥7,50 — JANGAN dikali durasi.
 assert.equal(researchPrice('seedance-2.5 · 720P · 澜驰B(¥7.5)','720p',5),20565);
 assert.equal(researchPrice('seedance-2.5 · 720P · 澜驰B(¥7.5)','720p',30),20565);
 // 5 detik eksplisit = default.
 assert.equal(researchPrice('Seedance2.5 · 720P（全参考）','720p',5),6416);
 assert.equal(researchPrice('seedance2.5-S（全参考）','720p',5),4799);
 // Tarif flat tidak bergantung durasi.
 assert.equal(researchPrice('wt-seedance-2.5-720','720p',30),15152);
 assert.equal(researchPrice('seedance-2.5-g5-v2','720p',30),19284);
 // Durasi di luar rentang: 0 / tidak valid -> default 5; 99 -> clamp 30.
 assert.equal(researchPrice('seedance2.5-S（全参考）','720p',0),4799);
 assert.equal(researchPrice('seedance2.5-S（全参考）','720p',99),28791);
 assert.equal(researchPrice('seedance2.5-S（全参考）','720p','abc'),4799);
 // ID tak dikenal tetap null walau durasi diisi.
 assert.equal(researchPrice('tidak-ada','720p',30),null);
});
test('researchPrice: 888API — lite/max flat, flash per-detik',()=>{
 // Lite flat ¥3,5/request: 5 dtk = 30 dtk = Rp9.597 — JANGAN dikali durasi.
 assert.equal(researchPrice('seedance2.5-720p-lite','720p'),9597);
 assert.equal(researchPrice('seedance2.5-720p-lite','720p',5),9597);
 assert.equal(researchPrice('seedance2.5-720p-lite','720p',30),9597);
 // Max flat ¥5/request: 5 dtk = 30 dtk = Rp13.710.
 assert.equal(researchPrice('seedance2.5-720-max','720p'),13710);
 assert.equal(researchPrice('seedance2.5-720-max','720p',5),13710);
 assert.equal(researchPrice('seedance2.5-720-max','720p',30),13710);
 // Flash per-detik ¥0,20: 5 dtk = ¥1 ≈ Rp2.742; 10 dtk = ¥2 ≈ Rp5.484;
 // 30 dtk = ¥6 ≈ Rp16.452.
 assert.equal(researchPrice('seedance2.5-flash-720p','720p',5),2742);
 assert.equal(researchPrice('seedance2.5-flash-720p','720p',10),5484);
 assert.equal(researchPrice('seedance2.5-flash-720p','720p',30),16452);
});
