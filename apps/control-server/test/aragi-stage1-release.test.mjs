import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { openCredits } from '../credit-ledger.mjs';
import { openVideoLedger } from '../video-ledger.mjs';
import { createAiideVideoEngine } from '../aiide-video.mjs';
import { createEncryptedKeyPools } from '../../../packages/security/src/key-pools.mjs';
import {
  IDR_PER_CNY,
  ARAGI_MARGIN_PER_SECOND,
  aragiVideoQuote,
  researchPrice,
  researchVideoEstimate,
} from '../operator-view.mjs';
import { evaluateAutoApprove } from '../auto-approve.mjs';

const ROUTE3 = 'Seedance2.5 · 720P（全参考）';
const S_MODEL = 'seedance2.5-S（全参考）';
const CONSENT = 'I_ACCEPT_PROVIDER_CHARGES';

test('Tahap 1.1: ACC alokasi manual (auto-approve MATI), idempotensi ACC ulang, dan pemisahan saldo tanpa pengurangan ganda', () => {
  const l = openCredits(':memory:');
  try {
    // Auto-approve MATI secara default
    const autoCheck = evaluateAutoApprove({
      amount: 50000,
      routes: [{ id: 'hubmodel', autoApprove: false }],
      lots: [{ id: 'lot-1', provider: 'hubmodel', unit: 'CNY', remainingRp: 82260 }],
    });
    assert.equal(autoCheck.approved, false);
    assert.equal(autoCheck.reason, 'AUTO_APPROVE_DISABLED');

    // Admin catat lot provider ¥30 = Rp82.260 (kurs 2742)
    l.lot({ provider: 'hubmodel', unit: 'CNY', units: 30, principal: 82260, fee: 0, reference: 'STAGE1-LOT-30CNY' });
    const [lot] = l.lotBalances();
    assert.equal(lot.providerRemainingCny, 30);
    assert.equal(lot.unallocatedCny, 30);
    assert.equal(lot.allocatedCny, 0);
    assert.equal(lot.usedProviderCny, 0);

    // User minta saldo Rp82.260 (100% lot) -> Admin ACC sekali
    l.request('user-a', { id: 'req-a-1', amount: 82260 });
    const accInput = { owner: 'user-a', kind: 'topup', amount: 82260, reference: 'ACC-req-a-1', related: 'req-a-1', lot: lot.id };
    l.fund(accInput);
    // ACC ulang dengan reference sama -> idempotent (tidak mengalokasikan dua kali)
    l.fund(accInput);
    // ACC ulang dengan reference beda -> ditolak CREDIT_REQUEST_CHANGED
    assert.throws(() => l.fund({ ...accInput, reference: 'ACC-req-a-1-dup' }), { code: 'CREDIT_REQUEST_CHANGED' });
    assert.equal(l.balance('user-a').available, 82260);

    // Setelah alokasi 100%, dana induk unallocated = 0, tapi saldo CNY provider MASIH 30 CNY!
    const [afterAlloc] = l.lotBalances();
    assert.equal(afterAlloc.unallocatedRp, 0);
    assert.equal(afterAlloc.allocatedRp, 82260);
    assert.equal(afterAlloc.providerRemainingCny, 30);
    assert.equal(afterAlloc.usedProviderCny, 0);

    // lotForOwner tetap menemukan lot sumber dana meski unallocated === 0!
    assert.equal(l.lotForOwner('user-a', 'hubmodel'), lot.id);

    // User hold & settle 5 detik Route 3 (¥2,34 = Rp6.416)
    l.hold('job-1', 'user-a', { studio: 'video', provider: 'hubmodel', model: ROUTE3, videoCap: 6416 }, 6416);
    assert.equal(l.balance('user-a').held, 6416);
    assert.equal(l.balance('user-a').available, 82260 - 6416);

    l.settle({ job: 'job-1', method: 'measured', evidence: 'task-hub-1', lot: lot.id, quantity: 5, unitPrice: '0.468', blockSize: 1 });
    // Settle ulang idempotent (potongan tepat sekali)
    l.settle({ job: 'job-1', method: 'measured', evidence: 'task-hub-1', lot: lot.id, quantity: 5, unitPrice: '0.468', blockSize: 1 });

    assert.equal(l.balance('user-a').held, 0);
    assert.equal(l.balance('user-a').spent, 6416);
    assert.equal(l.balance('user-a').available, 82260 - 6416);

    // Verifikasi BEBAS PENGURANGAN GANDA:
    // Saldo CNY provider berkurang tepat ¥2,34 (30 - 2.34 = 27.66 CNY), bukan dikurangi lot_draws + usage!
    const [afterSettle] = l.lotBalances();
    assert.ok(Math.abs(afterSettle.providerRemainingCny - 27.66) < 1e-6);
    assert.ok(Math.abs(afterSettle.usedProviderCny - 2.34) < 1e-6);
    assert.equal(afterSettle.unallocatedRp, 0);
    assert.equal(afterSettle.allocatedRp, 82260);
  } finally {
    l.close();
  }
});

test('Tahap 1.2: Perhitungan quote + margin Aragi Rp250/detik (Rp7.500 / 30 detik) dengan metadata tarif/kurs', () => {
  assert.equal(ARAGI_MARGIN_PER_SECOND, 250);
  const q5 = aragiVideoQuote({ provider: 'hubmodel', model: ROUTE3, resolution: '720p', duration: 5 });
  assert.equal(q5.providerCny, 2.34);
  assert.equal(q5.providerCostRp, 6416);
  assert.equal(q5.marginRp, 1250);
  assert.equal(q5.totalRp, 7666);
  assert.equal(q5.idrPerCny, IDR_PER_CNY);
  assert.equal(q5.rounding, 'Math.round');
  assert.ok(q5.rateVersion);

  const q30 = aragiVideoQuote({ provider: 'hubmodel', model: S_MODEL, resolution: '720p', duration: 30 });
  assert.equal(q30.providerCny, 10.5);
  assert.equal(q30.providerCostRp, 28791);
  assert.equal(q30.marginRp, 7500);
  assert.equal(q30.totalRp, 36291);

  // Model tidak dikenal -> null (jangan menebak)
  assert.equal(aragiVideoQuote({ provider: 'hubmodel', model: 'unknown-model', duration: 5 }), null);
});

test('Tahap 1.3 (Regresi Wajib): Selisih quote Rp6.416 vs tagihan Rp6.417 / ¥2,34 — buktikan kedua penyebab & cegah debit diam-diam', () => {
  const quote5s = researchPrice(ROUTE3, '720p', 5);
  assert.equal(quote5s, 6416);
  assert.equal(researchVideoEstimate(ROUTE3, '720p', 5), 7666);

  // Penyebab A: Kurs lot aktual sedikit di atas hardcoded 2742 (mis. ¥100 = Rp274.220 -> 2.34 * 2742.20 = 6416.748 -> Rp6.417)
  const lA = openCredits(':memory:');
  try {
    lA.lot({ provider: 'hubmodel', unit: 'CNY', units: 100, principal: 274220, fee: 0, reference: 'LOT-FX-2742-20' });
    const lotA = lA.lotBalances()[0].id;
    lA.fund({ owner: 'u1', kind: 'allocation', amount: 20000, reference: 'alloc-u1' });
    lA.hold('reg-fx', 'u1', { studio: 'video', provider: 'hubmodel', model: ROUTE3, videoCap: 6416 }, 6416);
    lA.settle({ job: 'reg-fx', method: 'measured', evidence: 'task-fx-1', lot: lotA, quantity: 5, unitPrice: '0.468', blockSize: 1 });
    // Settle ulang dengan bukti sama tidak menagih dua kali
    lA.settle({ job: 'reg-fx', method: 'measured', evidence: 'task-fx-1', lot: lotA, quantity: 5, unitPrice: '0.468', blockSize: 1 });

    const [exc] = lA.overruns();
    assert.equal(exc.job, 'reg-fx');
    assert.equal(exc.cap, 6416);
    assert.equal(exc.actual, 6417);
    assert.equal(exc.diff, 1);
    assert.equal(exc.units, 2340000);
    // Tidak mendebit diam-diam di atas quote (charged tetap null, held tetap cap 6416)
    assert.equal(lA.balance('u1').spent, 0);
    assert.equal(lA.balance('u1').held, 6416);
  } finally {
    lA.close();
  }

  // Penyebab B: Pembulatan kumulatif lot meski kurs lot TEPAT 2742 (job 1: 6416.28 -> 6416; job 2: round(12832.56) - 6416 = 6417)
  const lB = openCredits(':memory:');
  try {
    lB.lot({ provider: 'hubmodel', unit: 'CNY', units: 100, principal: 274200, fee: 0, reference: 'LOT-FX-EXACT-2742' });
    const lotB = lB.lotBalances()[0].id;
    lB.fund({ owner: 'u2', kind: 'allocation', amount: 20000, reference: 'alloc-u2' });
    lB.hold('reg-cum-1', 'u2', { studio: 'video', provider: 'hubmodel', model: ROUTE3, videoCap: 6416 }, 6416);
    lB.settle({ job: 'reg-cum-1', method: 'measured', evidence: 'task-cum-1', lot: lotB, quantity: 5, unitPrice: '0.468', blockSize: 1 });
    assert.equal(lB.balance('u2').spent, 6416);

    lB.hold('reg-cum-2', 'u2', { studio: 'video', provider: 'hubmodel', model: ROUTE3, videoCap: 6416 }, 6416);
    lB.settle({ job: 'reg-cum-2', method: 'measured', evidence: 'task-cum-2', lot: lotB, quantity: 5, unitPrice: '0.468', blockSize: 1 });
    const [excB] = lB.overruns();
    assert.equal(excB.job, 'reg-cum-2');
    assert.equal(excB.cap, 6416);
    assert.equal(excB.actual, 6417);
    assert.equal(excB.diff, 1);
    assert.equal(lB.balance('u2').spent, 6416);
    assert.equal(lB.balance('u2').held, 6416);
  } finally {
    lB.close();
  }
});

test('Tahap 1.4: Saldo kurang, dua user bersamaan, quote kedaluwarsa, gagal/refund, dua worker lock, submit ambigu, dan restart Studio', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'aragi-stage1-'));
  t.after(async () => rm(root, { recursive: true, force: true }));

  // 1) Dua user bersamaan + saldo kurang + quote kedaluwarsa + gagal/refund
  const credits = openCredits(join(root, 'credits.sqlite'));
  t.after(() => credits.close());
  credits.fund({ owner: 'user-1', kind: 'allocation', amount: 10000, reference: 'alloc-1' });
  credits.fund({ owner: 'user-2', kind: 'allocation', amount: 5000, reference: 'alloc-2' });

  // Quote kedaluwarsa / berubah
  assert.throws(
    () => credits.hold('j-stale', 'user-1', { studio: 'video', provider: 'hubmodel', model: ROUTE3, videoCap: 6416 }, 6000),
    { code: 'CREDIT_QUOTE_CHANGED' },
  );
  // Saldo kurang untuk user-2
  assert.throws(
    () => credits.hold('j-low', 'user-2', { studio: 'video', provider: 'hubmodel', model: ROUTE3, videoCap: 6416 }, 6416),
    { code: 'CREDIT_INSUFFICIENT' },
  );
  // User-1 hold + gagal -> release() tepat sekali mengembalikan saldo penuh
  credits.hold('j-fail', 'user-1', { studio: 'video', provider: 'hubmodel', model: ROUTE3, videoCap: 6416 }, 6416);
  assert.equal(credits.balance('user-1').available, 3584);
  credits.release('j-fail');
  credits.release('j-fail');
  assert.equal(credits.balance('user-1').available, 10000);
  assert.equal(credits.balance('user-1').held, 0);

  // 2) Dua worker pada direktori yang sama ditolak oleh scheduler.lock.sqlite
  const lockDir = join(root, 'worker-lock');
  await import('node:fs/promises').then((fs) => fs.mkdir(lockDir, { recursive: true }));
  const worker1 = await openVideoLedger(lockDir);
  await assert.rejects(() => openVideoLedger(lockDir), /database is locked/i);
  worker1.close();

  // 3) Klik ganda (actionId), respons submit putus (submission_unknown), dan restart Studio tanpa submit ulang
  const keyPool = createEncryptedKeyPools({ key: randomBytes(32), file: join(root, 'vault.enc') });
  await keyPool.add({ label: 'Hubmodel dummy', provider: 'hubmodel', group: 'video', secret: 'dummy-key-123' });

  let submitCalls = 0;
  let pollCalls = 0;
  let failSubmitOnce = true;
  const mockFetch = async (url, opts) => {
    if (url === 'https://huatianli.cc/v1/models') {
      return Response.json({ data: [{ id: ROUTE3 }, { id: S_MODEL }] });
    }
    if (url === 'https://huatianli.cc/v1/video/generations' && opts.method === 'POST') {
      submitCalls++;
      if (failSubmitOnce) {
        failSubmitOnce = false;
        throw new Error('ECONNRESET');
      }
      return Response.json({ task_id: 'task_restart_001', status: 'pending' }, { status: 202 });
    }
    if (url === 'https://huatianli.cc/v1/video/generations/task_restart_001') {
      pollCalls++;
      return Response.json({ status: 'processing', progress: 55 });
    }
    throw new Error('Unexpected fetch: ' + url);
  };

  const engineDir = join(root, 'video-engine');
  const makeEngine = () =>
    createAiideVideoEngine({
      root: engineDir,
      keyPool,
      creditLedger: credits,
      online: true,
      enabled: true,
      capabilityVerified: true,
      managed: true,
      channelFetch: mockFetch,
      catalogFetch: mockFetch,
    });

  const e1 = makeEngine();
  await e1.init();
  await e1.configure({
    provider: 'hubmodel',
    enabled: true,
    mode: 'manual',
    manual: 'hubmodel',
    priority: 1,
    limit: 2,
    quote: 50000,
    credit: 50000,
    revision: e1.control().revision,
  });

  // Klik ganda dengan actionId sama -> hanya 1 job dibuat
  const input1 = { model: ROUTE3, mode: 'text_to_video', prompt: 'Uji klik ganda & submit putus', ratio: '16:9', resolution: '720p', duration: 5, assets: [] };
  const a1 = await e1.submit({ input: input1, consent: CONSENT, expectedQuote: 7666, actionId: 'action-click-double-0001' }, 'proj-1', 'local_generation', 'user-1');
  const a2 = await e1.submit({ input: input1, consent: CONSENT, expectedQuote: 7666, actionId: 'action-click-double-0001' }, 'proj-1', 'local_generation', 'user-1');
  assert.equal(a1.id, a2.id);

  // Pump -> submit putus (ECONNRESET) -> status submission_unknown, tidak di-retry otomatis
  await e1.pump();
  assert.equal(submitCalls, 1);
  assert.equal(e1.job(a1.id).status, 'submission_unknown');
  await e1.pump();
  assert.equal(submitCalls, 1);

  // Rekonsiliasi admin: confirmed_not_created -> dana kembali
  await e1.reconcile({ id: a1.id, outcome: 'confirmed_not_created' });
  assert.equal(e1.job(a1.id).status, 'failed');
  assert.equal(credits.balance('user-1').available, 10000);

  // Submit kedua sukses -> restart engine -> poll tanpa submit ulang
  const input2 = { model: ROUTE3, mode: 'text_to_video', prompt: 'Uji restart studio tanpa submit ulang', ratio: '16:9', resolution: '720p', duration: 5, assets: [] };
  const b1 = await e1.submit({ input: input2, consent: CONSENT, expectedQuote: 7666, actionId: 'action-restart-test-0002' }, 'proj-1', 'local_generation', 'user-1');
  await e1.pump();
  assert.equal(submitCalls, 2);
  assert.equal(e1.job(b1.id).status, 'submitted');
  assert.equal(e1.job(b1.id).providerTaskId, 'task_restart_001');
  await e1.close();

  // Restart Studio (instance engine baru membaca video-ledger.sqlite)
  const e2 = makeEngine();
  await e2.init();
  t.after(() => e2.close());
  assert.equal(e2.job(b1.id).providerTaskId, 'task_restart_001');
  await e2.pump(); // Tidak boleh submit ulang!
  assert.equal(submitCalls, 2);
  const polled = await e2.check(b1.id);
  assert.equal(pollCalls, 1);
  assert.equal(polled.status, 'running');
  assert.equal(polled.progress, 55);
});
