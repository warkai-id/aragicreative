import test from 'node:test';
import assert from 'node:assert/strict';
import { compileVideo } from '../src/video-routes.mjs';
import { compileAiideRequest } from '../src/aiide-video-plan.mjs';

// Token referensi yang dikirim ke provider HARUS @image1/@audio1
// (huruf kecil, tanpa spasi, sesuai urutan array) mengikuti konvensi
// aggregator Seedance (APIMart/HiAPI) — BUKAN "@Image 1".
// Regresi: Tes 02 membuktikan "@Image 1" tidak mengikat referensi
// (identitas Kinan meleset); format ini yang diperbaiki 26 Nov 2026.

const S = 'seedance2.5-S（全参考）';
const assets = [
  { id: 'img1', kind: 'image', mime: 'image/jpeg', sha256: 'aa01', providerReference: 'https://example.com/ref/dapur.jpg' },
  { id: 'img2', kind: 'image', mime: 'image/jpeg', sha256: 'aa02', providerReference: 'https://example.com/ref/ibu.jpg' },
  { id: 'img3', kind: 'image', mime: 'image/jpeg', sha256: 'aa03', providerReference: 'https://example.com/ref/kinan.jpg' },
  { id: 'img4', kind: 'image', mime: 'image/jpeg', sha256: 'aa04', providerReference: 'https://example.com/ref/hob.jpg' },
  { id: 'img5', kind: 'image', mime: 'image/jpeg', sha256: 'aa05', providerReference: 'https://example.com/ref/kertas.jpg' },
  { id: 'aud1', kind: 'audio', mime: 'audio/mpeg', sha256: 'bb01', providerReference: 'https://example.com/ref/kinan.mp3' },
];
const resolve = (id) => assets.find((a) => a.id === id);
const baseInput = {
  model: S,
  mode: 'reference',
  promptLanguage: 'id',
  ratio: '9:16',
  resolution: '720p',
  duration: 30,
  assets: [
    { assetId: 'img1', role: 'reference_image' },
    { assetId: 'img2', role: 'reference_image' },
    { assetId: 'img3', role: 'reference_image' },
    { assetId: 'img4', role: 'reference_image' },
    { assetId: 'img5', role: 'reference_image' },
    { assetId: 'aud1', role: 'reference_audio' },
  ],
};

test('Hubmodel: prompt terkirim memakai @image1/@audio1, bukan "@Image 1"', () => {
  const plan = compileVideo(
    { ...baseInput, prompt: 'Kinan @image3, Ibu @image2, suara @audio1.' },
    resolve,
    { forDispatch: true },
  );
  assert.match(plan.payload.prompt, /@image3/);
  assert.match(plan.payload.prompt, /@image2/);
  assert.match(plan.payload.prompt, /@audio1/);
  assert.doesNotMatch(plan.payload.prompt, /@Image/);
  assert.equal(plan.payload.image_refs.length, 5);
  assert.equal(plan.payload.audio_refs.length, 1);
});

test('Hubmodel: varian kapital/spasi (@Image 1, @IMAGE 2, @audio 1) dinormalisasi', () => {
  const plan = compileVideo(
    { ...baseInput, prompt: 'Lihat @Image 1 lalu @IMAGE 2 dan dengar @audio 1.' },
    resolve,
    { forDispatch: true },
  );
  assert.equal(plan.payload.prompt, 'Lihat @image1 lalu @image2 dan dengar @audio1.');
});

test('AIIDE: prompt terkirim memakai @image1/@audio1, bukan "@Image 1"', () => {
  const aiideAssets = [
    { id: 'image', kind: 'image', mime: 'image/png', bytes: 1000, sha256: 'a', url: 'https://example.com/ref/img1.jpg' },
    { id: 'a', kind: 'audio', mime: 'audio/mpeg', durationSeconds: 10, bytes: 1000, sha256: 'a', url: 'https://example.com/ref/a.mp3' },
  ];
  const plan = compileAiideRequest(
    {
      model: 'dreamina-seedance-2-0-mini-hc',
      mode: 'reference',
      prompt: '@image1 moves to @audio1',
      ratio: '16:9',
      resolution: '480p',
      duration: 5,
      assets: aiideAssets.map((a) => ({ assetId: a.id, role: 'reference_' + a.kind })),
    },
    (id) => aiideAssets.find((a) => a.id === id),
    { mockReferences: true },
  );
  assert.equal(plan.payload.prompt, '@image1 moves to @audio1');
});
