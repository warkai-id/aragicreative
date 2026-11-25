import test from 'node:test';
import assert from 'node:assert/strict';
import {researchPrice} from '../operator-view.mjs';

test('researchPrice: harga docs Hubmodel + harga lama tidak berubah',()=>{
 // Hubmodel — flat per-submit dari docs (https://huatianli.cc/docs/), kurs ¥1=Rp2.742.
 assert.equal(researchPrice('seedance-2-5-301010线路3','720p'),16452); // Route 3 Full Reference: 6 CNY
 assert.equal(researchPrice('seedance_2.5_720p(稳定)','720p'),21936); // Stable: 8 CNY
 assert.equal(researchPrice('Seedance2.5 · 720P（全参考 ¥9）','720p'),16452); // Full Reference: docs 6 CNY
 // Harga flat: resolusi tidak mengubah angka.
 assert.equal(researchPrice('seedance-2-5-301010线路3','1080p'),16452);
 // ID tak dikenal tetap null.
 assert.equal(researchPrice('tidak-ada','720p'),null);
 // Harga lama tidak berubah.
 assert.equal(researchPrice('wt-seedance-2.5-720','720p'),15152);
 assert.equal(researchPrice('seedance-2.5-g5-v2','480p'),13774);
 assert.equal(researchPrice('seedance-2.5-g5-v2','720p'),19284);
 assert.equal(researchPrice('seedance-2.5-g5-v2','1080p'),null);
});
