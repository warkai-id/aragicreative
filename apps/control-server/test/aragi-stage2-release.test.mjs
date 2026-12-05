import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { modelEnabled } from '../video-control.mjs';
import { openCredits } from '../credit-ledger.mjs';
import { feedbackCode } from '../../../packages/providers/src/video-feedback.mjs';
import { createLocalConsole } from '../server.mjs';
import { teamPassword } from '../team-password.mjs';
import {
  ARAGI_MARGIN_PER_SECOND,
  ARAGI_MARGIN_MAX_RP,
  IDR_PER_CNY,
  aragiMarginRp,
  aragiVideoQuote,
  classifyUserError,
  operatorView,
  publicError,
  researchVideoEstimate,
} from '../operator-view.mjs';
import {
  STUDIO_MAX_VIDEO_REF_BYTES,
  canActivatePlazaModel,
  compileVideo,
  plazaCatalog,
  profiles,
  HUBMODEL_HT25_ID,
} from '../../../packages/providers/src/video-routes.mjs';

const ROUTE3 = 'Seedance2.5 · 720P（全参考）';
const MODEL_S = 'seedance2.5-S（全参考）';
const LITE_888 = 'seedance2.5-720p-lite';
const FLASH_888 = 'seedance2.5-flash-720p';
const CONSENT = 'I_ACCEPT_PROVIDER_CHARGES';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAE/wIVQRMJtwAAAABJRU5ErkJggg==',
  'base64',
);

// Generate a real MP4 via ffmpeg and pad with a standard ISO BMFF `free` box to exact byte size.
function makeRealMp4(durationSeconds, targetBytes = null) {
  const raw = execFileSync('ffmpeg', [
    '-v', 'error',
    '-f', 'lavfi', '-i', `color=c=black:s=160x90:r=10:d=${durationSeconds}`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
    '-movflags', 'frag_keyframe+empty_moov',
    '-f', 'mp4', 'pipe:1',
  ]);
  if (targetBytes == null) return raw;
  assert.ok(targetBytes >= raw.length + 8, `targetBytes ${targetBytes} must exceed raw ${raw.length}`);
  const padLen = targetBytes - raw.length;
  const freeBox = Buffer.alloc(padLen);
  freeBox.writeUInt32BE(padLen, 0);
  freeBox.write('free', 4, 'ascii');
  return Buffer.concat([raw, freeBox]);
}

test('Tahap 2.1 (Keputusan Resmi #1): Selisih aktual > quote (Rp6.416 vs Rp6.417 & dengan margin Rp7.666 vs Rp7.667) ditanggung Admin secara idempoten', () => {
  // Kasus A: murni Rp6.416 vs Rp6.417 (¥2,34) dengan absorbOverrun = true
  const l1 = openCredits(':memory:');
  try {
    l1.lot({ provider: 'hubmodel', unit: 'CNY', units: 100, principal: 274220, fee: 0, reference: 'LOT-ADMIN-ABSORB-1' });
    const lotId = l1.lotBalances()[0].id;
    l1.fund({ owner: 'u1', kind: 'allocation', amount: 20000, reference: 'alloc-u1' });
    l1.hold('job-rp1-pure', 'u1', { studio: 'video', provider: 'hubmodel', model: ROUTE3, videoCap: 6416 }, 6416);

    l1.settle({
      job: 'job-rp1-pure',
      method: 'measured',
      evidence: 'task-rp1-pure',
      lot: lotId,
      quantity: 5,
      unitPrice: '0.468',
      blockSize: 1,
      absorbOverrun: true,
    });
    // Settle ulang dengan bukti sama -> idempoten (tidak menagih ganda & tidak menggandakan admin_exceptions)
    l1.settle({
      job: 'job-rp1-pure',
      method: 'measured',
      evidence: 'task-rp1-pure',
      lot: lotId,
      quantity: 5,
      unitPrice: '0.468',
      blockSize: 1,
      absorbOverrun: true,
    });

    const bal = l1.balance('u1');
    assert.equal(bal.held, 0);
    assert.equal(bal.spent, 6416); // User hanya ditagih maksimal sebesar quote yang disetujui
    assert.equal(bal.available, 20000 - 6416);
    assert.equal(l1.overruns().length, 0); // Tidak ada rekonsiliasi manual untuk user

    const exceptions = l1.adminExceptions();
    assert.equal(exceptions.length, 1);
    assert.equal(exceptions[0].job, 'job-rp1-pure');
    assert.equal(exceptions[0].cap, 6416);
    assert.equal(exceptions[0].actual, 6417);
    assert.equal(exceptions[0].absorbed, 1);
    assert.equal(exceptions[0].evidence, 'task-rp1-pure');
    assert.equal(exceptions[0].units, 2340000);
    assert.equal(exceptions[0].reason, 'actual_exceeded_quote_admin_absorbed');
  } finally {
    l1.close();
  }

  // Kasus B: dengan Margin Aragi Rp250 x 5 dtk = Rp1.250 (quote Rp7.666 vs aktual Rp7.667)
  const l2 = openCredits(':memory:');
  try {
    l2.lot({ provider: 'hubmodel', unit: 'CNY', units: 100, principal: 274220, fee: 0, reference: 'LOT-ADMIN-ABSORB-2' });
    const lotId = l2.lotBalances()[0].id;
    l2.fund({ owner: 'u2', kind: 'allocation', amount: 20000, reference: 'alloc-u2' });
    const q = aragiVideoQuote({ provider: 'hubmodel', model: ROUTE3, resolution: '720p', duration: 5 });
    assert.equal(q.providerCostRp, 6416);
    assert.equal(q.marginRp, 1250);
    assert.equal(q.totalRp, 7666);

    l2.hold('job-rp1-margin', 'u2', { studio: 'video', provider: 'hubmodel', model: ROUTE3, videoCap: q.totalRp }, q.totalRp);
    l2.settle({
      job: 'job-rp1-margin',
      method: 'measured',
      evidence: 'task-rp1-margin',
      lot: lotId,
      quantity: 5,
      unitPrice: '0.468',
      blockSize: 1,
      marginRp: q.marginRp,
      absorbOverrun: true,
    });

    const bal = l2.balance('u2');
    assert.equal(bal.held, 0);
    assert.equal(bal.spent, 7666);
    const [exc] = l2.adminExceptions();
    assert.equal(exc.cap, 7666);
    assert.equal(exc.actual, 7667);
    assert.equal(exc.absorbed, 1);
    assert.equal(exc.units, 2340000); // Saldo CNY provider tetap murni 2.34 CNY
  } finally {
    l2.close();
  }
});

test('Tahap 2.2 (Keputusan Resmi #2): Margin Aragi Math.min(250 * s, 7500) konsisten di aragiVideoQuote, preview, dan submit', () => {
  assert.equal(ARAGI_MARGIN_PER_SECOND, 250);
  assert.equal(ARAGI_MARGIN_MAX_RP, 7500);
  assert.equal(aragiMarginRp(5), 1250);
  assert.equal(aragiMarginRp(10), 2500);
  assert.equal(aragiMarginRp(30), 7500);
  assert.equal(aragiMarginRp(45), 7500); // Batas maksimal Rp7.500 per klip

  const q5 = aragiVideoQuote({ provider: 'hubmodel', model: ROUTE3, resolution: '720p', duration: 5 });
  assert.equal(q5.providerCostRp, 6416);
  assert.equal(q5.marginRp, 1250);
  assert.equal(q5.maxMarginRp, 7500);
  assert.equal(q5.totalRp, 7666);
  assert.equal(q5.idrPerCny, IDR_PER_CNY);
  assert.equal(q5.rounding, 'Math.round');
  assert.ok(q5.rateVersion);
  assert.equal(researchVideoEstimate(ROUTE3, '720p', 5), 7666);

  const q30 = aragiVideoQuote({ provider: 'hubmodel', model: MODEL_S, resolution: '720p', duration: 30 });
  assert.equal(q30.providerCostRp, 28791);
  assert.equal(q30.marginRp, 7500);
  assert.equal(q30.totalRp, 36291);
  assert.equal(researchVideoEstimate(MODEL_S, '720p', 30), 36291);
});

test('Tahap 2.3 (Referensi Seedance Route 3 & S): ffprobe metadata aktual, 1x10MB & 6+4MB lolos, >10MB & durasi>output ditolak tanpa auto-crop, URL aset sementara tanpa login', async (t) => {
  assert.equal(STUDIO_MAX_VIDEO_REF_BYTES, 10_000_000);
  const root = await mkdtemp(join(tmpdir(), 'aragi-stage2-media-'));
  await teamPassword(join(root, 'team-password.json')).replace('Stage2-pass9!');
  const port = 45000 + Math.floor(Math.random() * 4000);
  const origin = 'https://studio.stage2.org';
  const postedPayloads = [];
  const mockFetch = async (url, opts = {}) => {
    const u = new URL(url);
    if (u.pathname.endsWith('/models')) return Response.json({ data: [{ id: ROUTE3 }, { id: MODEL_S }] });
    if (opts.method === 'POST') {
      postedPayloads.push(JSON.parse(opts.body));
      return Response.json({ task_id: 'task_stage2_ref_1', status: 'pending' }, { status: 202 });
    }
    return Response.json({ status: 'processing', progress: 20 });
  };

  const app = createLocalConsole({
    port,
    publicOrigin: origin,
    teamLogin: true,
    managedVideo: true,
    aiideVideoEnabled: true,
    aiideVideoCapabilityVerified: true,
    vaultKey: randomBytes(32),
    vaultFile: join(root, 'vault.enc.json'),
    adminToken: 'stage2-admin-secret-token-1234',
    channelFetch: mockFetch,
    keyTestFetchImpl: mockFetch,
  });
  await app.listen();
  t.after(async () => {
    await new Promise((resolve) => app.server.close(resolve));
    await app.aiideVideo.close();
    await rm(root, { recursive: true, force: true });
  });

  const base = `http://127.0.0.1:${port}`;
  let cookie = '';
  let csrf = '';
  async function apiCall(path, method = 'GET', body) {
    const res = await fetch(base + path, {
      method,
      headers: {
        ...(cookie ? { cookie } : {}),
        origin: base,
        ...(method !== 'GET' ? { 'x-dramasaku-csrf': csrf, 'content-type': 'application/json' } : {}),
      },
      body: method === 'GET' ? undefined : JSON.stringify(body || {}),
    });
    const set = res.headers.get('set-cookie');
    if (set?.startsWith('aragi_session=')) cookie = set.split(';')[0];
    const data = await res.json().catch(() => ({}));
    if (data.csrf) csrf = data.csrf;
    return { status: res.status, data };
  }

  assert.equal((await apiCall('/api/login', 'POST', { token: 'Stage2-pass9!' })).status, 200);
  await app.keyPools.add({ label: 'Hubmodel Mock', provider: 'hubmodel', group: 'video', secret: 'mock-hub-secret' });
  const rev = (await apiCall('/api/video-control')).data.revision;
  assert.equal(
    (await apiCall('/api/video-control', 'POST', {
      provider: 'hubmodel', manual: 'hubmodel', mode: 'manual',
      priority: 1, limit: 2, enabled: true, quote: 50000, credit: 50000, revision: rev,
    })).status,
    200,
  );
  assert.equal((await apiCall('/api/credits/fund', 'POST', { owner: 'local-admin', kind: 'allocation', amount: 50000, reference: 'stage2-alloc' })).status, 200);

  // Buat fixture MP4 real dengan ffmpeg + ukuran tepat 10.000.000, 6.000.000, 4.000.000 byte
  const mp4_10mb_3s = makeRealMp4(3, 10_000_000);
  const mp4_6mb_2s = makeRealMp4(2, 6_000_000);
  const mp4_4mb_2s = makeRealMp4(2, 4_000_000);
  const mp4_small_4s = makeRealMp4(4, 1_000_000);

  const a10 = await app.seedance.addAsset(mp4_10mb_3s, 'single-10mb.mp4');
  const a6 = await app.seedance.addAsset(mp4_6mb_2s, 'part-6mb.mp4');
  const a4 = await app.seedance.addAsset(mp4_4mb_2s, 'part-4mb.mp4');
  const a4s = await app.seedance.addAsset(mp4_small_4s, 'clip-4s.mp4');

  // Inspect server dengan ffprobe membuktikan durasi & bytes aktual terbaca
  const i10 = await app.seedance.inspectAsset(a10.id);
  const i6 = await app.seedance.inspectAsset(a6.id);
  const i4 = await app.seedance.inspectAsset(a4.id);
  const i4s = await app.seedance.inspectAsset(a4s.id);
  assert.equal(i10.bytes, 10_000_000);
  assert.ok(i10.durationSeconds >= 2.9 && i10.durationSeconds <= 3.1);
  assert.equal(i6.bytes, 6_000_000);
  assert.equal(i4.bytes, 4_000_000);
  assert.ok(i4s.durationSeconds >= 3.9 && i4s.durationSeconds <= 4.1);

  // 1) Satu file 10 MB (3 dtk <= output 5 dtk) -> DITERIMA di Route 3 & S
  for (const model of [ROUTE3, MODEL_S]) {
    const prev = await apiCall('/api/aiide-video/preview', 'POST', {
      model, mode: 'reference', resolution: '720p', ratio: '16:9', duration: 5,
      prompt: 'Ikuti gerakan @video1 dengan transisi halus.',
      assets: [{ assetId: a10.id, role: 'reference_video' }],
    });
    assert.equal(prev.status, 200, `${model} 10MB should pass: ${JSON.stringify(prev.data)}`);
  }

  // 2) Dua file 6+4 MB = 10.000.000 byte (2+2 = 4 dtk <= output 5 dtk) -> DITERIMA di Route 3 & S
  for (const model of [ROUTE3, MODEL_S]) {
    const prev = await apiCall('/api/aiide-video/preview', 'POST', {
      model, mode: 'reference', resolution: '720p', ratio: '16:9', duration: 5,
      prompt: 'Gabungkan gaya @video1 dan @video2.',
      assets: [
        { assetId: a6.id, role: 'reference_video' },
        { assetId: a4.id, role: 'reference_video' },
      ],
    });
    assert.equal(prev.status, 200, `${model} 6+4MB should pass: ${JSON.stringify(prev.data)}`);
  }

  // 3) Total ukuran video > 10.000.000 byte (6 MB + 4 MB + 1 MB = 11 MB) -> DITOLAK VIDEO_REFERENCE_SIZE_EXCEEDED
  const overSize = await apiCall('/api/aiide-video/preview', 'POST', {
    model: ROUTE3, mode: 'reference', resolution: '720p', ratio: '16:9', duration: 10,
    prompt: 'Gabungkan @video1 @video2 @video3.',
    assets: [
      { assetId: a6.id, role: 'reference_video' },
      { assetId: a4.id, role: 'reference_video' },
      { assetId: a4s.id, role: 'reference_video' },
    ],
  });
  assert.equal(overSize.status, 422);
  assert.equal(overSize.data.error, 'VIDEO_REFERENCE_SIZE_EXCEEDED');
  assert.equal(overSize.data.userError.category, 'asset_invalid');

  // 4) Total durasi video > durasi output (4 dtk + 2 dtk = 6 dtk > output 5 dtk, ukuran 7 MB <= 10 MB) -> DITOLAK VIDEO_REFERENCE_DURATION
  const overDur = await apiCall('/api/aiide-video/preview', 'POST', {
    model: MODEL_S, mode: 'reference', resolution: '720p', ratio: '16:9', duration: 5,
    prompt: 'Gabungkan @video1 dan @video2.',
    assets: [
      { assetId: a4s.id, role: 'reference_video' },
      { assetId: a6.id, role: 'reference_video' },
    ],
  });
  assert.equal(overDur.status, 422);
  assert.equal(overDur.data.error, 'VIDEO_REFERENCE_DURATION');
  assert.equal(overDur.data.userError.category, 'asset_invalid');

  // 5) Provider mengambil file dari URL aset sementara (/reference-media/.../<until>/<sig>), BUKAN dashboard terkunci login
  const submitInput = {
    model: ROUTE3, mode: 'reference', resolution: '720p', ratio: '16:9', duration: 5,
    prompt: 'Gunakan @video1 sebagai referensi gerak.',
    assets: [{ assetId: a4.id, role: 'reference_video' }],
  };
  const prevSigned = await apiCall('/api/aiide-video/preview', 'POST', submitInput);
  assert.equal(prevSigned.status, 200);
  const sub = await apiCall('/api/aiide-video/submit', 'POST', {
    input: submitInput,
    consent: CONSENT,
    expectedRequestHash: prevSigned.data.requestHash,
    expectedQuote: prevSigned.data.estimate,
  });
  assert.equal(sub.status, 201, JSON.stringify(sub.data));
  await app.aiideVideo.pump();
  assert.equal(postedPayloads.length, 1);
  const sentUrl = postedPayloads[0].content[0].video_url.url;
  assert.match(sentUrl, /^https:\/\/studio\.stage2\.org\/reference-media\/[a-f0-9]{24}\/\d{13}\/[a-f0-9]{64}$/);

  // Verifikasi URL aset sementara dapat diakses tanpa cookie login (via Host: studio.stage2.org)
  const fetchPublic = (path) =>
    new Promise((resolve, reject) => {
      const req = httpRequest(
        { host: '127.0.0.1', port, path, headers: { host: 'studio.stage2.org' } },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => resolve({ status: res.statusCode, bytes: Buffer.concat(chunks) }));
        },
      );
      req.on('error', reject);
      req.end();
    });
  const publicRes = await fetchPublic(new URL(sentUrl).pathname);
  assert.equal(publicRes.status, 200);
  assert.equal(publicRes.bytes.length, 4_000_000);

  // Sedangkan URL media dashboard (/api/seedance/assets/:id/media) tetap terkunci login (401 tanpa cookie)
  const lockedRes = await fetchPublic(`/api/seedance/assets/${a4.id}/media`);
  assert.equal(lockedRes.status, 401);
});

test('Tahap 2.4 (Regresi 2 gambar + prompt 15.000 karakter & aturan per-model)', () => {
  const img1 = { id: 'aaaaaaaaaaaaaaaaaaaaaaaa', kind: 'image', mime: 'image/png', bytes: PNG_1X1.length, sha256: '1'.repeat(64), providerReference: 'https://cdn.example.org/img1.png' };
  const img2 = { id: 'bbbbbbbbbbbbbbbbbbbbbbbb', kind: 'image', mime: 'image/png', bytes: PNG_1X1.length, sha256: '2'.repeat(64), providerReference: 'https://cdn.example.org/img2.png' };
  const vid1 = { id: 'cccccccccccccccccccccccc', kind: 'video', mime: 'video/mp4', bytes: 2_000_000, durationSeconds: 2, sha256: '3'.repeat(64), providerReference: 'https://cdn.example.org/vid1.mp4' };
  const map = new Map([[img1.id, img1], [img2.id, img2], [vid1.id, vid1]]);
  const resolveAsset = (id) => map.get(id) ?? null;

  const prefix = 'Gunakan @image1 dan @image2 untuk adegan sinematik. ';
  const prompt15k = prefix + 'A'.repeat(15000 - prefix.length);
  assert.equal([...prompt15k].length, 15000);

  // Kontrak aplikasi Route 3 masih 15.000; model S dibatasi provider ke 8.000.
  for (const model of [ROUTE3, MODEL_S]) {
    const plan = compileVideo({
      model, mode: 'reference', resolution: '720p', ratio: '16:9', duration: 5,
      prompt: model === MODEL_S ? prompt15k.slice(0, 8000) : prompt15k,
      assets: [
        { assetId: img1.id, role: 'reference_image' },
        { assetId: img2.id, role: 'reference_image' },
      ],
    }, resolveAsset, { forDispatch: true });
    assert.equal(plan.attachmentCount, 2);
    assert.equal(plan.payload.content.length, 2);
  }

  assert.throws(() => compileVideo({
    model: MODEL_S, mode: 'reference', resolution: '720p', ratio: '16:9', duration: 5, prompt: prompt15k,
    assets: [img1,img2].map(a => ({assetId:a.id,role:'reference_image'})),
  }, resolveAsset, {forDispatch:true}), {code:'INVALID_PROMPT'});

  // Per-model bukan global: 888API Lite menolak prompt 15.000 karakter (promptMaxChars = 10000)
  assert.throws(
    () => compileVideo({
      model: LITE_888, mode: 'reference', resolution: '720p', ratio: '16:9', duration: 5,
      prompt: prompt15k,
      assets: [
        { assetId: img1.id, role: 'reference_image' },
        { assetId: img2.id, role: 'reference_image' },
      ],
    }, resolveAsset, { forDispatch: true }),
    { code: 'INVALID_PROMPT' },
  );

  // Per-model bukan global: 888API Flash menolak referensi video (maxVideos = 0)
  assert.throws(
    () => compileVideo({
      model: FLASH_888, mode: 'reference', resolution: '720p', ratio: '16:9', duration: 5,
      prompt: 'Ikuti @video1.',
      assets: [{ assetId: vid1.id, role: 'reference_video' }],
    }, resolveAsset, { forDispatch: true }),
    { code: 'REF_LIMIT' },
  );
});

test('Tahap 2.5 (Model Plaza: HT 2.5 & Magi — katalog tampil != route siap dipakai)', () => {
  const ht = plazaCatalog.find((m) => m.id === 'ht-2.5');
  const magi = plazaCatalog.find((m) => m.id === 'magi-1');
  assert.ok(ht, 'HT 2.5 harus tercatat di plazaCatalog');
  assert.ok(magi, 'Magi harus tercatat di plazaCatalog');

  // HT 2.5: katalog 30 gambar / 10 video / 10 audio; API belum aktif
  assert.equal(ht.maxImages, 30);
  assert.equal(ht.maxAudios, 10);
  assert.equal(ht.maxVideos, 10);
  assert.equal(ht.providerCatalogName, "HT-2.5（满血·官链）");
  assert.equal(ht.catalogPricing.byResolution["720p"] * 5, 2.25);
  assert.equal(ht.catalogPricing.minimumBilledSeconds, 4);
  assert.equal(ht.routeReady, false);
  assert.equal(ht.pricingVerified, true);
  assert.deepEqual(canActivatePlazaModel('ht-2.5', 'hubmodel'), { ok: false, reason: 'PLAZA_HT_API_ROUTE_UNVERIFIED' });

  // Magi: hanya jalur pilihan 888API, bukan Hubmodel; belum aktif bila ID/tarif masih bertentangan
  assert.deepEqual(magi.allowedProviders, ['888api']);
  assert.equal(magi.routeReady, false);
  assert.equal(magi.pricingVerified, false);
  assert.deepEqual(canActivatePlazaModel('magi-1', 'hubmodel'), { ok: false, reason: 'PLAZA_PROVIDER_DISALLOWED' });
  assert.deepEqual(canActivatePlazaModel('magi-1', '888api'), { ok: false, reason: 'PLAZA_888API_ID_OR_TARIFF_CONFLICT' });

  // Tidak ada di profiles aktif, compileVideo menolak, dan tidak ada estimasi/quote menebak
  assert.equal(profiles.some((m) => m.id === 'ht-2.5' || m.id === 'magi-1'), false);
  assert.equal(aragiVideoQuote({ model: 'ht-2.5', duration: 5 }), null);
  assert.equal(aragiVideoQuote({ model: 'magi-1', duration: 5 }), null);
  assert.equal(researchVideoEstimate('ht-2.5', '720p', 5), null);
  assert.equal(researchVideoEstimate('magi-1', '720p', 5), null);
  assert.throws(
    () => compileVideo({ model: 'ht-2.5', mode: 'text_to_video', resolution: '720p', ratio: '16:9', duration: 5, prompt: 'test', assets: [] }, () => null),
    { code: 'VIDEO_MODEL_NOT_DOCUMENTED' },
  );
  assert.throws(
    () => compileVideo({ model: 'magi-1', mode: 'text_to_video', resolution: '720p', ratio: '16:9', duration: 5, prompt: 'test', assets: [] }, () => null),
    { code: 'VIDEO_MODEL_NOT_DOCUMENTED' },
  );
});

test('Tahap 2.6 (UI Error & Keamanan): membedakan aset tidak valid, Aragi bermasalah, dan provider menolak tanpa membocorkan rahasia', () => {
  const assetErr = classifyUserError('VIDEO_REFERENCE_SIZE_EXCEEDED');
  assert.equal(assetErr.category, 'asset_invalid');
  assert.match(assetErr.action, /10 MB/i);
  assert.match(assetErr.fundStatus, /tidak dipotong/i);

  const studioErr = classifyUserError('VIDEO_BALANCE');
  assert.equal(studioErr.category, 'studio_issue');
  assert.equal(studioErr.code, 'STUDIO_UNAVAILABLE');
  assert.match(studioErr.fundStatus, /tidak ditagih|dilepas/i);

  const providerErr = classifyUserError('VIDEO_CONTENT_POLICY');
  assert.equal(providerErr.category, 'provider_rejected');
  assert.match(providerErr.action, /kebijakan konten/i);
  assert.match(providerErr.fundStatus, /dilepas penuh/i);

  const providerGeneric = classifyUserError('VIDEO_PROVIDER_FAILED');
  assert.equal(providerGeneric.category, 'provider_rejected');
  assert.equal(providerGeneric.code, 'STUDIO_PROVIDER_REJECTED');

  // Tidak membocorkan API key, signed URL, atau pesan internal provider
  const leakedKey = publicError('Bearer sk-live-secret-1234567890 upstream error');
  assert.equal(leakedKey, 'STUDIO_UNAVAILABLE');
  assert.doesNotMatch(leakedKey, /sk-live|Bearer/);

  const leakedSignedUrl = publicError('REFERENCE fetch failed https://studio.example.test/reference-media/aaaaaaaaaaaaaaaaaaaaaaaa/1764830000000/' + 'a'.repeat(64));
  assert.equal(leakedSignedUrl, 'STUDIO_REFERENCE_INVALID');
  assert.doesNotMatch(leakedSignedUrl, /https:\/\/|reference-media/);

  const view = operatorView('secret-key-test');
  const serialized = view.serialize({
    provider: 'hubmodel',
    apiKey: 'sk-super-secret-key',
    requestUrl: 'https://huatianli.cc/v1/video/generations',
    errorCode: 'VIDEO_PROVIDER_FAILED',
  });
  const json = JSON.stringify(serialized);
  assert.doesNotMatch(json, /hubmodel|sk-super-secret|huatianli/i);
  assert.equal(serialized.errorCode, 'STUDIO_PROVIDER_REJECTED');
});

test('Terminal Hubmodel render timeout has specific customer-safe feedback but no success or refund claim', () => {
  const body = { status: 'failed', fail_reason: '视频生成超时，请重新提交' };
  assert.equal(feedbackCode(body, undefined, { terminalRender: true }), 'VIDEO_PROVIDER_RENDER_TIMEOUT');
  assert.notEqual(feedbackCode(body, 502), 'VIDEO_PROVIDER_RENDER_TIMEOUT');
  const message = classifyUserError('VIDEO_PROVIDER_RENDER_TIMEOUT');
  assert.match(message.label, /kehabisan waktu/);
  assert.match(message.fundStatus, /Cek riwayat kredit/);
});

test('HT model is an explicit 720p pilot, with verified catalog estimate and bound full-reference request', () => {
  const model=HUBMODEL_HT25_ID;
  assert.equal(modelEnabled({},model),false);
  assert.equal(modelEnabled({models:{[model]:{enabled:true}}},model),true);
  const quote=aragiVideoQuote({provider:'hubmodel',model,resolution:'720p',duration:5,marginPerSecond:0,maxMarginRp:0});
  assert.equal(quote.providerCny,2.25);
  assert.equal(quote.totalRp,6170);
  assert.equal(aragiVideoQuote({provider:'hubmodel',model,resolution:'1080p',duration:5}),null);
  assert.equal(aragiVideoQuote({provider:'hubmodel',model,resolution:'720p',duration:3}),null);
  const refs = Object.fromEntries(['image','image','video','audio','audio'].map((kind,i) => {
    const id='mat_fixture_ht_'+i;
    return [id,{id,kind,bytes:64,durationSeconds:kind==='video'?5:2,mime:kind==='audio'?'audio/mpeg':'',providerReference:'https://media.example/'+id}];
  }));
  const input={model,mode:'reference',resolution:'720p',ratio:'9:16',duration:5,prompt:'Use @image1, @image2, @video1, @audio1 and @audio2.',assets:Object.values(refs).map(a=>({assetId:a.id,role:'reference_'+a.kind}))};
  const plan=compileVideo(input,id=>refs[id],{forDispatch:true,payloadShape:'content'});
  assert.equal(plan.payload.model,model);
  assert.equal(plan.payload.prompt,'Use @图片1, @图片2, @视频1, @音频1 and @音频2.');
  assert.deepEqual(plan.payload.content.map(x=>x.role),['reference_image','reference_image','reference_video','reference_audio','reference_audio']);
  assert.throws(()=>compileVideo({...input,prompt:'Use @video2'},id=>refs[id]),{code:'VIDEO_TAG_UNBOUND'});
});

test('Route 3 terminal audio-duration rejection is distinct from a video length error or a refund',()=>{
 const reason='所选模型对音频总时长有限制，当前音频已超过上限，请缩短音频后重试。';
 const code=feedbackCode({status:'failed',failure_reason:reason},undefined,{terminalRender:true});
 assert.equal(code,'VIDEO_PROVIDER_AUDIO_DURATION_REJECTED');
 assert.notEqual(feedbackCode({message:reason},502),code);
 const publicResult=classifyUserError(code);
 assert.equal(publicResult.code,'STUDIO_AUDIO_DURATION_REJECTED');
 assert.match(publicResult.label,/audio referensi/);
 assert.match(publicResult.action,/angka batas pastinya/);
 assert.match(publicResult.fundStatus,/Cek riwayat kredit/);
});

test('official Flash limit and Aragi fallback block excess total duration before dispatch',()=>{
 const assets={
  img:{id:'img',kind:'image',bytes:10000000},
  a1:{id:'a1',kind:'audio',bytes:3000,durationSeconds:15,mime:'audio/mpeg'},
  a2:{id:'a2',kind:'audio',bytes:3000,durationSeconds:15,mime:'audio/mpeg'},
 };
 const lookup=id=>assets[id];
 const make=(model,ids)=>({model,mode:'reference',ratio:'9:16',resolution:'720p',duration:5,prompt:'A short clip.',assets:ids.map(assetId=>({assetId,role:'reference_'+assets[assetId].kind}))});
 assert.equal(compileVideo(make(FLASH_888,['img','a1','a2']),lookup).attachmentCount,3);
 assets.a2.durationSeconds=15.01;
 assert.throws(()=>compileVideo(make(FLASH_888,['img','a1','a2']),lookup),{code:'VIDEO_REFERENCE_AUDIO_DURATION'});
 assert.throws(()=>compileVideo(make(ROUTE3,['img','a1','a2']),lookup),{code:'VIDEO_REFERENCE_AUDIO_DURATION'});
 assets.a2.durationSeconds=15;
 assert.equal(compileVideo(make(ROUTE3,['img','a1','a2']),lookup).attachmentCount,3);
 assets.v={id:'v',kind:'video',bytes:3000,durationSeconds:30.01};
 assert.throws(()=>compileVideo({...make(ROUTE3,['v']),duration:30},lookup),{code:'VIDEO_REFERENCE_VIDEO_DURATION_MAX'});
 assets.v.durationSeconds=5.5;
 assert.throws(()=>compileVideo(make(ROUTE3,['v']),lookup),{code:'VIDEO_REFERENCE_DURATION'});
 assert.equal(compileVideo(make(MODEL_S,['img']),lookup).attachmentCount,1);
 assets.img.bytes++;
 assert.throws(()=>compileVideo(make(MODEL_S,['img']),lookup),{code:'VIDEO_REFERENCE_FILE_SIZE_EXCEEDED'});
});
