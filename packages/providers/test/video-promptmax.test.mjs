import test from 'node:test';
import assert from 'node:assert/strict';
import { profiles, routedModelId, routeNames, compileVideo } from '../src/video-routes.mjs';

// Batas prompt Hubmodel 5000 -> 15000 (26 Nov 2026): batas 5000 BUKAN dari
// Hubmodel (dok Hubmodel tidak menyebut batas prompt sama sekali);
// compileVideo sudah menolak prompt di atas 15000 karakter (INVALID_PROMPT),
// jadi promptMaxChars diselaraskan ke 15000 agar UI tidak memotong prompt
// yang server terima (counter + maxLength textarea, app.js:115).
// Label S: "Seedance 2.5 Full Reference 720p" -> "Seedance 2.5 Full
// Reference S 720p" agar operator bisa membedakan S dari Route 3
// (keduanya Full Reference).

const ROUTE3 = 'Seedance2.5 · 720P（全参考）';
const STABLE = 'Seedance2.5 · 720P稳定（301按秒）';
const S = 'seedance2.5-S（全参考）';
const byId = (id) => profiles.find((m) => m.id === id);

test('Hubmodel: ketiga profil promptMaxChars = 15000', () => {
  const hub = profiles.filter((m) => m.provider === 'hubmodel');
  assert.equal(hub.length, 3);
  for (const m of hub) assert.equal(m.promptMaxChars, 15000, m.id);
});

test('Label S eksplisit "S" dan berbeda dari Route 3; label lain tidak berubah', () => {
  assert.equal(byId(S).label, 'Seedance 2.5 Full Reference S 720p');
  assert.equal(byId(ROUTE3).label, 'Seedance 2.5 Route 3');
  assert.equal(byId(STABLE).label, 'Seedance 2.5 Stable 720p');
  assert.notEqual(byId(S).label, byId(ROUTE3).label);
});

test('Admin routing memakai Route 3 (routedModelId + routeNames)', () => {
  assert.equal(routedModelId('hubmodel'), ROUTE3);
  assert.equal(routeNames.hubmodel, 'Seedance 2.5 Route 3');
});

const promptInput = (n) => ({
  model: S,
  mode: 'text_to_video',
  prompt: 'x'.repeat(n),
  promptLanguage: 'id',
  ratio: '9:16',
  resolution: '720p',
  duration: 5,
  assets: [],
});
const noop = () => undefined;

test('compileVideo: prompt 6000 dan 14000 karakter diterima (model S)', () => {
  assert.equal(compileVideo(promptInput(6000), noop).status, 'prepared_local');
  assert.equal(compileVideo(promptInput(14000), noop).status, 'prepared_local');
});

test('compileVideo: prompt 15000 karakter diterima, 15001 ditolak INVALID_PROMPT', () => {
  assert.equal(compileVideo(promptInput(15000), noop).status, 'prepared_local');
  assert.throws(
    () => compileVideo(promptInput(15001), noop),
    (e) => e.code === 'INVALID_PROMPT',
  );
});
