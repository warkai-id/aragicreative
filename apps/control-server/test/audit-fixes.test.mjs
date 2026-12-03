// Audit UI — tes regresi item 1–4 (node --test).
// Asersi sumber-teks (pola router-b2.test.mjs): menu, judul, pasangan i18n,
// dan pemetaan navigasi. Perilaku klik (hash, judul, seleksi, scroll,
// pengalihan operator) TIDAK bisa diuji harness node tanpa DOM — diverifikasi
// lewat baca kode + cek browser manual, dicatat di qc.md.
// Yang TIDAK bisa diuji di staging tree: klik manual di browser (lihat qc.md).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");

// ---------- ITEM 1 — "Persetujuan" → "Review Karya" ----------

test("Audit item 1: menu + judul memakai 'Review Karya'", () => {
  const html = read("../ui.html");
  assert.match(html, /✓  Review Karya/);
  assert.doesNotMatch(html, /Persetujuan Karya/);
  assert.doesNotMatch(html, /pada Persetujuan untuk/);
  const app = read("../app.js");
  assert.match(app, /'approvals':\['Review Karya','Tinjau hasil sebelum melanjutkan\.'\]/);
  const i18n = read("../i18n.js");
  assert.match(i18n, /\['✓  Review Karya','✓  Work Review'\]/);
  assert.match(i18n, /\["Review Karya", "Work Review"\]/);
  // Item 4 mengubah label autoApprove (audit §10.4 item 4): label lama
  // "Persetujuan otomatis" tidak boleh ada lagi di ui.html.
  assert.doesNotMatch(html, /Persetujuan otomatis/);
});

// ---------- ITEM 2 — "Provider & Kredit" jadi menu sendiri ----------

test("Audit item 2: entri sidebar 'Provider & Kredit' ada setelah Kunci API", () => {
  const html = read("../ui.html");
  assert.match(html, /data-view="provider-credit" href="#provider-credit">◈  Provider & Kredit</);
  const cred = html.indexOf('data-view="credentials"');
  const prov = html.indexOf('data-view="provider-credit"');
  const pass = html.indexOf('data-view="team-password"');
  assert.ok(cred > -1 && prov > cred && pass > prov);
  // Tetap tidak ada halaman/seksi baru — hanya entri menu yang memetakan
  // ke #credentials (keputusan Mas 14:37 WIB, audit §10.4 item 2).
  assert.doesNotMatch(html, /id="provider-credit"/);
});

test("Audit item 2: navigate() memetakan provider-credit ke credentials", () => {
  const app = read("../app.js");
  assert.match(app, /adminViews=new Set\(\[[^\]]*'provider-credit'/);
  assert.match(app, /'provider-credit':\['Provider & Kredit','Route, kartu provider, antrean, dan rekonsiliasi\.'\]/);
  assert.match(app, /if\(view==='provider-credit'\)view='credentials';/);
  assert.match(app, /if\(requestedView==='provider-credit'\)\$\('video-central'\)\?\.scrollIntoView\(\);/);
  // Judul memakai requestedView, bukan view yang sudah dipetakan.
  assert.match(app, /requestedView==='provider-credit'\?\(pageMeta\['provider-credit'\]\|\|pageMeta\[view\]\)/);
});

test("Audit item 2: pasangan i18n tautan + subtitle ada", () => {
  const i18n = read("../i18n.js");
  assert.match(i18n, /\['◈  Provider & Kredit','◈  Provider & Credit'\]/);
  assert.match(i18n, /\['Route, kartu provider, antrean, dan rekonsiliasi\.','Routes, provider cards, queue, and reconciliation\.'\]/);
});

// ---------- ITEM 3 — Perbaiki bug rekonsiliasi F25 ----------

// Asersi urutan pada sumber: `first` harus muncul sebelum `second` dalam
// potongan yang diawali `anchor` (pola: handler memuat ulang dulu, baru scroll).
function orderBefore(src, anchor, first, second, label) {
  const start = src.indexOf(anchor);
  assert.ok(start > -1, `anchor tidak ditemukan: ${label}`);
  const slice = src.slice(start, start + 800);
  const a = slice.indexOf(first);
  const b = slice.indexOf(second);
  assert.ok(a > -1, `${label}: ${first} tidak ditemukan`);
  assert.ok(b > -1, `${label}: ${second} tidak ditemukan`);
  assert.ok(a < b, `${label}: ${first} harus sebelum ${second}`);
}

test("Audit item 3: keempat tombol 'Buka rekonsiliasi' memuat ulang dulu, baru scroll", () => {
  const adminKeys = read("../admin-keys.js");
  const credits = read("../credits.js");
  // "Memuat ulang" di sini = helper reloadVideoControlUnlessDirty() (3b):
  // reload bila form bersih, lewati bila form sedang diedit — pemanggil
  // tetap scroll. Banner route (paintRoute).
  orderBefore(adminKeys, "open.onclick = async", "reloadVideoControlUnlessDirty()", "scrollIntoView", "banner route");
  // Tombol kartu provider (onOpenRecovery).
  orderBefore(adminKeys, "onOpenRecovery:async", "reloadVideoControlUnlessDirty()", "scrollIntoView", "kartu provider");
  // Strip "5 · Rekonsiliasi".
  orderBefore(adminKeys, 'task==="reconcile"', "reloadVideoControlUnlessDirty()", "scrollIntoView", "strip tugas");
  // Banner Pengelolaan Kredit (credits.js) — juga pindah ke menu baru item 2.
  orderBefore(credits, "action('Buka rekonsiliasi'", "reloadVideoControlUnlessDirty()", "scrollIntoView", "banner kredit");
  assert.match(credits, /location\.hash='#provider-credit'/);
});

test("Audit item 3: masuk #credentials/#provider-credit memuat ulang snapshot", () => {
  const adminKeys = read("../admin-keys.js");
  const start = adminKeys.indexOf('window.addEventListener("hashchange"');
  assert.ok(start > -1, "listener hashchange ada di admin-keys.js");
  const slice = adminKeys.slice(start, start + 800);
  assert.match(slice, /"#credentials"/);
  assert.match(slice, /"#provider-credit"/);
  // Reload lewat helper 3b (cek kotor dulu), bukan loadVideoControl langsung.
  assert.match(slice, /reloadVideoControlUnlessDirty\(\)/);
});

test("Audit item 3: interval 30 detik dijaga hash + tab + form kotor + in-flight", () => {
  const adminKeys = read("../admin-keys.js");
  const start = adminKeys.indexOf("setInterval(()=>{");
  assert.ok(start > -1, "interval ada di admin-keys.js");
  const slice = adminKeys.slice(start, start + 800);
  assert.match(slice, /30000/);
  assert.match(slice, /location\.hash!=="#credentials"/);
  assert.match(slice, /document\.hidden/);
  assert.match(slice, /isRouteFormDirty\(\)/);
  assert.match(slice, /controlLoadPromise/);
  assert.match(slice, /loadVideoControl\(\)/);
});

test("Audit item 3: loadVideoControl punya penjaga in-flight", () => {
  const adminKeys = read("../admin-keys.js");
  assert.match(adminKeys, /let controlLoadPromise=null;/);
  assert.match(adminKeys, /if\(controlLoadPromise\)return controlLoadPromise;/);
  assert.match(adminKeys, /controlLoadPromise=\(async\(\)=>\{/);
  assert.match(adminKeys, /finally\{controlLoadPromise=null;\}/);
});

test("Audit item 3: timestamp + baris status kosong di #route-recovery", () => {
  const html = read("../ui.html");
  assert.match(html, /id="route-recovery-updated"/);
  const adminKeys = read("../admin-keys.js");
  assert.match(adminKeys, /route-recovery-updated/);
  assert.match(adminKeys, /toLocaleTimeString\('id-ID'/);
  assert.match(adminKeys, /Data per \$\{jam\} — klik Muat ulang untuk memperbarui\./);
  assert.match(adminKeys, /Tidak ada job yang perlu rekonsiliasi\./);
});

test("Audit item 3: isRouteFormDirty membandingkan form dengan snapshot", () => {
  const adminKeys = read("../admin-keys.js");
  assert.match(adminKeys, /function isRouteFormDirty\(\)\{/);
  assert.match(adminKeys, /\$\("route-enabled"\)\.checked!==route\.enabled/);
  assert.match(adminKeys, /\$\("route-auto-approve"\)\.checked/);
  assert.match(adminKeys, /\$\("route-payload-shape"\)\.value/);
  assert.match(adminKeys, /#route-models input\[type=checkbox\]/);
  // Interval memanggil pemeriksaan kotor SEBELUM memuat ulang.
  const start = adminKeys.indexOf("setInterval(()=>{");
  const slice = adminKeys.slice(start, start + 800);
  assert.ok(slice.indexOf("isRouteFormDirty()") < slice.indexOf("loadVideoControl()"), "tick: cek kotor dulu, baru muat ulang");
});

test("Audit item 3: pasangan i18n 'Buka rekonsiliasi' ada", () => {
  const i18n = read("../i18n.js");
  assert.match(i18n, /\["Buka rekonsiliasi", "Open reconciliation"\]/);
  assert.match(i18n, /\["Buka rekonsiliasi \(bukan verifikasi biaya\)", "Open reconciliation \(not cost verification\)"\]/);
  // Kalimat banner credits.js berbahasa dua arah (videoText), bukan string polos.
  const credits = read("../credits.js");
  assert.match(credits, /videoText\(unknown\.length\+' job pengirimannya belum jelas/);
});

// ---------- HARDENING 3b — reload rekonsiliasi tidak menghapus edit form ----------
// Temuan QC parent: handler tangga 1–2 item 3 memanggil loadVideoControl()
// langsung — paintRoute() di dalamnya menulis ulang form route dari snapshot,
// sehingga edit yang belum disimpan terhapus diam-diam. Helper ini menjaga:
// reload hanya bila form bersih; bila kotor, pemanggil tetap scroll saja
// (timestamp tangga 4 menunjukkan kebasiannya).

test("Hardening 3b: helper reloadVideoControlUnlessDirty menjaga form kotor", () => {
  const adminKeys = read("../admin-keys.js");
  assert.match(adminKeys, /async function reloadVideoControlUnlessDirty\(\)\{/);
  const start = adminKeys.indexOf("async function reloadVideoControlUnlessDirty()");
  assert.ok(start > -1, "helper ada di admin-keys.js");
  const slice = adminKeys.slice(start, start + 400);
  assert.match(slice, /if\(isRouteFormDirty\(\)\)return false;/);
  assert.match(slice, /await loadVideoControl\(\);/);
  assert.match(slice, /await refreshProviderCards\(\);/);
});

test("Hardening 3b: keempat handler + hashchange tidak memanggil load langsung", () => {
  const adminKeys = read("../admin-keys.js");
  // Di tiap potongan handler, loadVideoControl() langsung TIDAK boleh muncul
  // — reload hanya lewat helper (yang cek kotor dulu). Interval dikecualikan:
  // tick-nya memanggil loadVideoControl langsung tapi sudah dijaga
  // isRouteFormDirty() di depannya (tes item 3 di atas).
  for (const [anchor, label] of [
    ["open.onclick = async", "banner route"],
    ["onOpenRecovery:async", "kartu provider"],
    ['task==="reconcile"', "strip tugas"],
  ]) {
    const start = adminKeys.indexOf(anchor);
    assert.ok(start > -1, `anchor tidak ditemukan: ${label}`);
    const slice = adminKeys.slice(start, start + 500);
    assert.doesNotMatch(slice, /loadVideoControl\(\)/, `${label}: jangan panggil load langsung`);
    assert.match(slice, /reloadVideoControlUnlessDirty\(\)/, `${label}: pakai helper`);
  }
  const h = adminKeys.indexOf('window.addEventListener("hashchange"');
  // Potongan 500 karakter: hanya badan listener — potongan lebih panjang
  // akan mencapai komentar helper 3b yang menyebut loadVideoControl().
  const hslice = adminKeys.slice(h, h + 500);
  assert.doesNotMatch(hslice, /loadVideoControl\(\)/, "hashchange: jangan panggil load langsung");
  assert.match(hslice, /reloadVideoControlUnlessDirty\(\)/, "hashchange: pakai helper");
});

test("Hardening 3b: banner kredit memakai helper bila ada, fallback bila tidak", () => {
  const credits = read("../credits.js");
  const start = credits.indexOf("action('Buka rekonsiliasi'");
  assert.ok(start > -1, "aksi banner ada di credits.js");
  const slice = credits.slice(start, start + 900);
  // Helper diutamakan (ada typeof guard — admin-keys.js mungkin tidak dimuat).
  assert.match(slice, /typeof reloadVideoControlUnlessDirty==='function'/);
  assert.match(slice, /await reloadVideoControlUnlessDirty\(\);/);
  // Fallback lama tetap ada bila helper tidak terdefinisi.
  assert.match(slice, /else if\(typeof loadVideoControl==='function'\)/);
});

// ---------- ITEM 4 — Label autoApprove + banner ----------

test("Audit item 4a: label sakelar autoApprove + sub-teks", () => {
  const html = read("../ui.html");
  assert.match(html, /Setujui request top-up otomatis \(maks\. Rp50\.000\)/);
  assert.match(html, /Generate tetap minta konfirmasi biaya tiap kali\./);
  assert.doesNotMatch(html, /Persetujuan otomatis/);
  const i18n = read("../i18n.js");
  assert.match(i18n, /\['Setujui request top-up otomatis \(maks\. Rp50\.000\)','Auto-approve top-up requests \(max\. Rp50\.000\)'\]/);
  assert.match(i18n, /\['Generate tetap minta konfirmasi biaya tiap kali\.','Generate still asks for cost confirmation every time\.'\]/);
});

test("Audit item 4a: kartu provider + pesan auto-approve memakai istilah top-up", () => {
  const cards = read("../provider-cards.mjs");
  assert.match(cards, /Top-up otomatis: /);
  assert.doesNotMatch(cards, /Persetujuan otomatis/);
  const aa = read("../auto-approve.mjs");
  assert.match(aa, /Top-up otomatis belum dinyalakan/);
  assert.match(aa, /Melebihi batas top-up otomatis Rp50\.000 per request/);
  assert.match(aa, /Top-up otomatis gagal diproses/);
  // Alasan ledger TIDAK berubah (jejak audit; tes auto-approve.test.mjs:168
  // menguncinya) — hanya label/pesan UI yang disamakan istilahnya.
  assert.match(aa, /Persetujuan otomatis · provider \$\{provider\} · maks\. Rp50\.000 per request/);
  const credits = read("../credits.js");
  assert.match(credits, /Saldo langsung aktif \(top-up otomatis\)\./);
});

test("Audit item 4b: banner punya catatan angka model yang dihitung live", () => {
  const html = read("../ui.html");
  assert.match(html, /<small id="engine-model-note" class="hint" hidden><\/small>/);
  const app = read("../app.js");
  assert.match(app, /const models=live\?\.availableModels\|\|\[\];/);
  assert.match(app, /const auto=models\.includes\('aragi-seedance-2\.5'\);/);
  assert.match(app, /const matched=models\.length-\(auto\?1:0\);/);
  assert.match(app, /engine-model-note/);
  assert.match(app, /profil cocok/);
  assert.match(app, /Periksa Koneksi menghitung profil yang cocok saja\./);
});

test("Audit item 4b: Status Sistem menjelaskan angka profil model", () => {
  const internal = read("../internal.js");
  assert.match(internal, /profil model terdaftar \(termasuk yang tidak ada di katalog live dan yang nonaktif\)/);
});

// ---------- ITEM 5b — Panel Gerbang Generate di Buat Video ----------

test("Audit item 6 (balik 5b): TIDAK ADA panel #sd-gate di Buat Video — studio bersih", () => {
  const html = read("../ui.html");
  assert.doesNotMatch(html, /id="sd-gate"/);
  // Tombol + baris status tetap ada (kunci tombol + alasan satu baris).
  assert.match(html, /id="sd-live"/);
  assert.match(html, /id="sd-live-status"/);
});

test("Audit item 5b: renderer panel bersama ada di video-control.js (dipakai tampilan detail Kesiapan Engine)", () => {
  const vc = read("../video-control.js");
  assert.match(vc, /function renderVideoGate\(panelEl, gate, opts/);
  assert.match(vc, /function gateBlocksGenerate\(gate\)/);
  assert.match(vc, /function gateFirstReason\(gate\)/);
  assert.match(vc, /function gateFirstFailure\(gate\)/);
  assert.match(vc, /function gatePreviewErrorCheck\(code\)/);
  assert.match(vc, /GATE_LABELS/);
  assert.match(vc, /GATE_ADMIN_ONLY_FIXES/);
  // Cek sesudah kegagalan pertama tampil "belum diperiksa" (berhenti di
  // cek pertama — spec §3.3), bukan dinilai.
  assert.match(vc, /Belum diperiksa — perbaiki cek di atas dulu\./);
  // 6 pasangan feedbackMessages yang dipakai alasan gagal gerbang.
  for (const code of ["AIIDE_LOCAL_ASSETS_NEED_PUBLIC_REFERENCE","AIIDE_VIDEO_DISABLED","AIIDE_MODEL_PROFILE_UNVERIFIED","AIIDE_COST_CONSENT_REQUIRED","AIIDE_DUPLICATE_JOB","CREDIT_INSUFFICIENT"])
    assert.match(vc, new RegExp(code));
});

test("Audit item 5b: app.js punya jadwal + render gate Buat Video", () => {
  const app = read("../app.js");
  assert.match(app, /let sdGate=null,sdGateTimer=null,sdGateBusy=false/);
  assert.match(app, /function sdLocalGate\(\)/);
  assert.match(app, /function sdGateSchedule\(\)/);
  assert.match(app, /function sdGateRefresh\(\)/);
  assert.match(app, /function sdGateRender\(gate\)/);
  assert.match(app, /function sdPaintGenerateButton\(\)/);
  assert.match(app, /function sdGateStatusLine\(\)/);
  // Tombol Hasilkan memakai gate, bukan hanya sdCanGenerate.
  assert.match(app, /\$\('sd-live'\)\.disabled=sdUploading\|\|!sdCanGenerate\(sdLiveConfiguration\)\|\|!sdGate\|\|!sdGate\.pass;/);
  // Klik memakai gate server segar sebagai otoritas sebelum confirm.
  assert.match(app, /if\(plan\.gate\)\{sdGateInputHash=JSON\.stringify\(input\);sdGateAt=Date\.now\(\);sdGateRender\(plan\.gate\);if\(!plan\.gate\.pass\)\{submitError=gateFirstReason\(plan\.gate\);return;\}\}/);
  // Jadwal dipicu perubahan input + navigasi ke Buat Video.
  assert.match(app, /function sdInvalidate\(\)\{[\s\S]*?sdGateSchedule\(\);/);
  assert.match(app, /if\(view==='video-studio'\)\{updatePromptCount\('sd-prompt'\);sdGateSchedule\(\);\}/);
});

test("Audit item 5b: sdPromptPaint memakai sdPaintGenerateButton (tombol satu pintu)", () => {
  const vm = read("../video-mentions.js");
  assert.match(vm, /sdPaintGenerateButton\(\);/);
  assert.doesNotMatch(vm, /\$\('sd-live'\)\.disabled=sdUploading/);
});

test("Audit item 5b: F19 — label + tombol review di baris hasil siap", () => {
  const app = read("../app.js");
  assert.match(app, /Belum direview QC/);
  assert.match(app, /Sudah direview QC/);
  assert.match(app, /Minta review/);
  assert.match(app, /qcReviewed=internalState\?\.reviews\?\.some/);
  assert.match(app, /openView\('approvals'\)/);
});

test("Audit item 5b: pasangan i18n panel gerbang ada", () => {
  const i18n = read("../i18n.js");
  for (const [id, en] of [
    ["Gerbang Generate", "Generate Gate"],
    ["Sesi & mode", "Session & mode"],
    ["Kunci & katalog", "Key & catalog"],
    ["Route & slot", "Route & slots"],
    ["Input valid", "Valid input"],
    ["Referensi lengkap", "Complete references"],
    ["Harga & saldo", "Price & balance"],
    ["Duplikat", "Duplicate"],
    ["Konfirmasi biaya", "Cost confirmation"],
    ["Gerbang: siap", "Gate: ready"],
    ["Perbaiki di Kunci API", "Fix in API Keys"],
    ["Perbaiki di Provider & Kredit", "Fix in Providers & Credit"],
    ["Buka Pengelolaan Kredit", "Open Credit Management"],
    ["Hubungi admin", "Contact your admin"],
  ])
    assert.ok(i18n.includes(`["${id}", "${en}"]`), "pasangan hilang: " + id);
});

test("Audit item 5b: CSS panel gerbang ada", () => {
  const css = read("../app.css");
  assert.match(css, /\.gate-panel\{/);
  assert.match(css, /\.gate-mark\.ok\{/);
  assert.match(css, /\.gate-mark\.bad\{/);
  assert.match(css, /\.gate-mark\.pending\{/);
  assert.match(css, /\.gate-badge\.gate-ok\{/);
  assert.match(css, /\.gate-badge\.gate-blocked\{/);
});

// ---------- ITEM 5c — Panel Gerbang Generate di Studio Gerak ----------
test("Audit item 6 (balik 5c): TIDAK ADA panel #motion-gate di Studio Gerak — studio bersih", () => {
  const html = read("../ui.html");
  assert.doesNotMatch(html, /id="motion-gate"/);
  assert.match(html, /id="motion-generate"/);
  assert.match(html, /id="motion-status"/);
});

test("Audit item 5c: motion-studio punya gate lokal + refresh + render", () => {
  const src = read("../motion-studio.js");
  assert.match(src, /function localGate\(\)/);
  assert.match(src, /function renderGate\(g\)/);
  assert.match(src, /function scheduleGate\(\)/);
  assert.match(src, /async function refreshGate\(\)/);
  assert.match(src, /function paintGenerateButton\(eligible\)/);
  assert.match(src, /function eligibleNow\(\)/);
  // Panel dihapus (item 6): renderGate menulis SATU alasan ke #motion-status.
  assert.doesNotMatch(src, /renderVideoGate\(/);
  assert.match(src, /let gateStatusReason = "";/);
  assert.match(src, /gateStatusReason = gateFirstReason\(g\);/);
  assert.match(src, /statusEl\.textContent = gateStatusReason;/);
  // Bila lolos, alasan lama dihapus hanya bila baris masih memuatnya.
  assert.match(src, /statusEl\.textContent === gateStatusReason/);
  assert.match(src, /gatePreviewErrorCheck\(code\)/);
  // Cek 4 lokal memakai compileMotion (validasi input Gerak).
  assert.match(src, /compileMotion\(\$\("motion-prompt"\)\.value, spec\(\), settings\(\), resolve\)/);
  // Karakter mode -> cek 4 gagal, bukan crash.
  assert.match(src, /MOTION_CONTROL_NOT_SUPPORTED/);
});

test("Audit item 5c: tombol Hasilkan Gerak dikunci gate + klik menegakkan gate server", () => {
  const src = read("../motion-studio.js");
  assert.match(src, /!gate \|\|\s*!gate\.pass/);
  // Jalur cepat: gate server gagal yang masih berlaku -> jangan confirm.
  assert.match(src, /gate\.source !== "local" &&/);
  assert.match(src, /gateInputHash === JSON\.stringify\(request\)/);
  assert.match(src, /gateFirstReason\(gate\)/);
  // Preview segar adalah otoritas sebelum dialog konfirmasi.
  assert.match(src, /if \(preview\.gate\) \{\s*gateInputHash = JSON\.stringify\(request\);/);
  assert.match(src, /if \(!preview\.gate\.pass\) \{\s*\$\("motion-status"\)\.textContent = gateFirstReason\(preview\.gate\);/);
});

test("Audit item 5c: preview manual + pemicu input menyegarkan gate", () => {
  const src = read("../motion-studio.js");
  assert.match(src, /\$\("motion-preview"\)\.onclick = async \(\) => \{[\s\S]*?if \(preview\.gate\) \{\s*gateInputHash = JSON\.stringify\(body\(\)\);/);
  assert.match(src, /\$\(id\)\.addEventListener\("input", \(\) => \{\s*paint\(\);\s*scheduleGate\(\);/);
  assert.match(src, /paint\(\);\s*scheduleGate\(\);\s*\}\n  function show\(job\)/);
});

test("Audit item 5c: i18n 'Periksa arahan' berpasangan", () => {
  const i18n = read("../i18n.js");
  assert.ok(i18n.includes('["Periksa arahan", "Check direction"]'));
});

// ---------- ITEM 5d — Panel Gerbang Generate di Workflow ----------
test("Audit item 6 (balik 5d): TIDAK ADA panel #wf-gate di template Workflow — studio bersih", () => {
  const src = read("../workflow.js");
  assert.doesNotMatch(src, /id="wf-gate"/);
  assert.match(src, /id="wf-send"/);
  assert.match(src, /id="wf-status"/);
});

test("Audit item 5d: state gate di level modul (bertahan melewati render ulang)", () => {
  const src = read("../workflow.js");
  assert.match(src, /gate = null,\s*gateTimer = null,\s*gateBusy = false,\s*gateInputHash = null,\s*gateLocalHash = null,\s*gateAt = 0,\s*lastIssues = \[\];/);
});

test("Audit item 5d: helper gerbang + clipIssues dipakai providerNote", () => {
  const src = read("../workflow.js");
  assert.match(src, /function clipIssues\(c\)/);
  assert.match(src, /function localGate\(\)/);
  assert.match(src, /function renderGate\(g\)/);
  assert.match(src, /function scheduleGate\(\)/);
  assert.match(src, /async function refreshGate\(\)/);
  assert.match(src, /function paintSendButton\(\)/);
  // Panel dihapus (item 6): renderGate menulis SATU alasan via status().
  assert.doesNotMatch(src, /renderVideoGate\(/);
  assert.match(src, /let gateStatusReason = "";/);
  assert.match(src, /status\(gateStatusReason\);/);
  // providerNote memakai clipIssues + kunci tombol + jadwal gate (bukan
  // rumus disabled lama).
  assert.match(src, /lastIssues = clipIssues\(c\);[\s\S]*?paintSendButton\(\);\s*scheduleGate\(\);/);
  assert.ok(!src.includes('q("#wf-send").disabled = !record.approvalValid || issues.length > 0;'), "rumus disabled lama masih ada");
  // Cek 4 lokal = masalah clip (teks bebas, tanpa kode) — renderer
  // menampilkan reason bila code null.
  assert.match(src, /code: null,\s*reason: issues\[0\],/);
});

test("Audit item 6 (balik 5d): render ulang DOM memulihkan gate tersimpan tanpa guard panel", () => {
  const src = read("../workflow.js");
  assert.doesNotMatch(src, /q\("#wf-gate"\)/);
  assert.doesNotMatch(src, /hasChildNodes\(\)/);
  assert.match(src, /if \(gate && gateInputHash === JSON\.stringify\(inputFor\(currentClip\(\)\)\)\) \{\s*renderGate\(gate\);/);
  // Bila tidak ada gate tersimpan yang berlaku dan sinyal lokal tidak
  // berubah, tombol hasil render ulang tetap dikunci ulang.
  assert.match(src, /else \{\s*paintSendButton\(\);\s*\}/);
});

test("Audit item 5d: tombol kirim dikunci gate + klik menegakkan gate server", () => {
  const src = read("../workflow.js");
  assert.match(src, /!gate \|\|\s*!gate\.pass/);
  assert.match(src, /gate\.source !== "local" &&\s*gate\.source !== "local-error" &&\s*gateInputHash === JSON\.stringify\(inputFor\(c\)\)/);
  assert.match(src, /status\(gateFirstReason\(gate\)\);/);
  assert.match(src, /if \(quote\.gate\) \{\s*gateInputHash = JSON\.stringify\(inputFor\(c\)\);[\s\S]*?if \(!quote\.gate\.pass\) \{\s*status\(gateFirstReason\(quote\.gate\)\);/);
});

test("Audit item 5d: preview manual + perubahan audio menyegarkan gate", () => {
  const src = read("../workflow.js");
  assert.match(src, /if \(result\.gate\) \{\s*gateInputHash = JSON\.stringify\(inputFor\(c\)\);/);
  assert.match(src, /q\("#wf-vaudio"\)\.onchange = \(\) => \{\s*settings\.generateAudio = q\("#wf-vaudio"\)\.checked;\s*scheduleGate\(\);/);
});

test("Audit item 5d: i18n 'Periksa pengaturan clip' berpasangan", () => {
  const i18n = read("../i18n.js");
  assert.ok(i18n.includes('["Periksa pengaturan clip", "Check clip settings"]'));
});

// ---------- ITEM 5e — Lencana header panel gerbang (perilaku) ----------
// Lencana hidup di header panel itu sendiri (bukan header aplikasi global):
// "Gerbang Generate" + lencana. Diuji perilaku lewat vm + DOM palsu minimal
// karena renderVideoGate hanya memakai createElement/append/textContent.
import vm from "node:vm";

class FakeEl {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.className = "";
    this.textContent = "";
    this._cls = new Set();
    this.classList = {
      add: (...c) => c.forEach((x) => this._cls.add(x)),
      contains: (x) => this._cls.has(x),
    };
  }
  append(...els) {
    this.children.push(...els);
  }
  appendChild(el) {
    this.children.push(el);
    return el;
  }
  replaceChildren(...els) {
    this.children = [...els];
  }
}
function gateEnv(language = "id") {
  const document = { createElement: (tag) => new FakeEl(tag) };
  const window = { AragiLang: { language } };
  // video-control.js punya satu baris top-level yang menyentuh DOM nyata
  // ($("language-switch").addEventListener...) — stub $ supaya file bisa
  // dimuat di vm; callback-nya tidak pernah dipanggil di tes ini.
  const $ = () => ({ addEventListener() {} });
  const ctx = vm.createContext({ window, document, console, $ });
  vm.runInContext(read("../video-control.js"), ctx);
  return ctx;
}
function renderGateIn(ctx, gate) {
  const panel = new FakeEl("div");
  ctx.panel = panel;
  ctx.gate = gate;
  vm.runInContext("renderVideoGate(panel, gate)", ctx);
  return panel;
}
function gateWith(statuses) {
  // statuses: array 8 status cek 1..8.
  return {
    checks: statuses.map((status, i) => ({
      id: i + 1,
      label: "",
      status,
      code: status === "fail" ? "AIIDE_VIDEO_DISABLED" : null,
      reason: "",
      fix: "",
    })),
    pass: statuses.slice(0, 7).every((s) => s === "pass"),
    firstFailure: null,
    source: "server",
  };
}
const badgeOf = (panel) => panel.children[0].children[1];

test("Audit item 5e: lencana 'Gerbang: siap' bila cek 1–7 hijau (cek 8 pending tidak dihitung)", () => {
  const panel = renderGateIn(
    gateEnv("id"),
    gateWith(["pass", "pass", "pass", "pass", "pass", "pass", "pass", "pending"]),
  );
  assert.equal(panel.children[0].children[0].textContent, "Gerbang Generate");
  assert.equal(badgeOf(panel).textContent, "Gerbang: siap");
  assert.ok(badgeOf(panel).classList.contains("gate-ok"));
});

test("Audit item 5e: lencana menghitung gagal + menunggu di cek 1–7 (cek 8 tidak dihitung)", () => {
  const panel = renderGateIn(
    gateEnv("id"),
    gateWith(["pass", "fail", "pass", "pending", "pending", "pending", "pending", "pending"]),
  );
  // Gagal 1 (cek 2) + menunggu 4 (cek 4–7) = 5; cek 8 pending tidak dihitung.
  assert.equal(badgeOf(panel).textContent, "Gerbang: 5 cek belum lolos");
  assert.ok(badgeOf(panel).classList.contains("gate-blocked"));
});

test("Audit item 5e: cek 8 saja yang gagal (hipotetis) tidak mengubah lencana", () => {
  const panel = renderGateIn(
    gateEnv("id"),
    gateWith(["pass", "pass", "pass", "pass", "pass", "pass", "pass", "fail"]),
  );
  assert.equal(badgeOf(panel).textContent, "Gerbang: siap");
});

test("Audit item 5e: lencana Inggris bila bahasa Inggris", () => {
  const panel = renderGateIn(
    gateEnv("en"),
    gateWith(["pass", "pass", "pass", "pass", "pass", "pass", "pass", "pending"]),
  );
  assert.equal(panel.children[0].children[0].textContent, "Generate Gate");
  assert.equal(badgeOf(panel).textContent, "Gate: ready");
});

test("Audit item 5e: gate null -> lencana 'Belum diperiksa'", () => {
  const panel = renderGateIn(gateEnv("id"), null);
  assert.equal(badgeOf(panel).textContent, "Belum diperiksa");
  assert.equal(panel.children[1].textContent, "Memeriksa gerbang…");
});

// ---------- ITEM 6 — Kesiapan Engine di sidebar, studio bersih ----------
// Keputusan Mas 3 Des 2026 16:19 WIB (mengesampingkan sembunyikan total +
// dua-jalur panel-di-studio): panel gerbang HILANG dari ketiga studio;
// detail gerbang pindah ke sidebar admin "Kesiapan Engine".

test("Audit item 6: entri sidebar 'Kesiapan Engine' (admin-only, setelah Provider & Kredit, ada lencana)", () => {
  const html = read("../ui.html");
  assert.match(html, /<a data-admin-only hidden inert data-view="engine-readiness" href="#engine-readiness">◆  Kesiapan Engine <span class="pill gate-badge" id="engine-readiness-badge">Belum diperiksa<\/span><\/a>/);
  const provider = html.indexOf('data-view="provider-credit"');
  const readiness = html.indexOf('data-view="engine-readiness"');
  assert.ok(provider > 0 && readiness > provider, "Kesiapan Engine harus setelah Provider & Kredit");
});

test("Audit item 6: adminViews + pageMeta + navigate() memicu evaluasi saat masuk Kesiapan Engine", () => {
  const app = read("../app.js");
  assert.match(app, /new Set\(\['credit-admin','credentials','provider-credit','team-password','audit','engine-readiness'\]\)/);
  assert.match(app, /'engine-readiness':\['Kesiapan Engine','Periksa kesiapan engine sebelum generate\.'\]/);
  assert.match(app, /if\(view==='engine-readiness'\)sdGateSchedule\(\);/);
  // Penjadwalan diperluas ke tampilan detail (tanpa endpoint / traffic baru).
  assert.match(app, /if\(location\.hash!=='#video-studio'&&location\.hash!=='#engine-readiness'\)return;/);
  assert.match(app, /if\(location\.hash!=='#video-studio'&&location\.hash!=='#engine-readiness'\|\|sdGateBusy\)return;/);
});

test("Audit item 6: seksi detail #engine-readiness ada (admin-only, ringkasan + wadah gate)", () => {
  const html = read("../ui.html");
  assert.match(html, /<section data-admin-only hidden inert class="panel view-section" id="engine-readiness">/);
  assert.match(html, /<h2>Kesiapan Engine<\/h2>/);
  assert.match(html, /<p class="hint" id="engine-readiness-summary">Memeriksa kesiapan…<\/p>/);
  assert.match(html, /<div id="engine-readiness-gate" class="gate-panel" aria-live="polite"><\/div>/);
});

test("Audit item 6: sdGateRender merender detail hanya untuk admin + memanggil sdGateSummary", () => {
  const app = read("../app.js");
  assert.doesNotMatch(app, /renderVideoGate\(\$\('sd-gate'\)/);
  assert.match(app, /if\(adminView\(\)\)renderVideoGate\(\$\('engine-readiness-gate'\),gate,\{admin:true,/);
  assert.match(app, /function sdGateSummary\(gate\)\{/);
  assert.match(app, /sdGateSummary\(gate\);/);
  // Override cek 4: dari tampilan detail, pindah dulu ke Buat Video,
  // baru fokus kolom prompt (fokus di halaman tersembunyi tidak berguna).
  assert.match(app, /run:\(\)=>\{openView\('video-studio'\);const p=\$\('sd-prompt'\);p\?\.focus\(\);p\?\.scrollIntoView\?\.\(\);/);
});

test("Audit item 6: sdGateSummary — lencana + ringkasan 3 keadaan, hitungan sama dengan lencana panel", () => {
  const app = read("../app.js");
  // Hitungan: gagal + menunggu di cek 1–7, cek 8 tidak dihitung.
  assert.match(app, /const failed=gate\.checks\.filter\(c=>c\.id<8&&c\.status==='fail'\);/);
  assert.match(app, /const pending=gate\.checks\.filter\(c=>c\.id<8&&c\.status!=='pass'&&c\.status!=='fail'\);/);
  // Tanpa gate: "Belum diperiksa".
  assert.match(app, /if\(!gate\)\{badge\.textContent=videoText\('Belum diperiksa','Not checked yet'\);badge\.className='pill gate-badge';summary\.textContent=videoText\('Memeriksa kesiapan…','Checking readiness…'\);return;\}/);
  // Lolos: "Siap" (hijau) + ringkasan 8 cek lolos.
  assert.match(app, /if\(gate\.pass\)\{badge\.textContent=videoText\('Siap','Ready'\);badge\.className='pill gate-badge gate-ok';summary\.textContent=videoText\('Engine siap generate — semua 8 cek lolos\.','Engine is ready to generate — all 8 checks pass\.'\);return;\}/);
  // Gagal: "N jalur bermasalah" (merah) + nama cek gagal (GATE_LABELS).
  assert.match(app, /badge\.textContent=videoText\(blocked\+' jalur bermasalah',blocked\+' paths need attention'\);/);
  assert.match(app, /badge\.className='pill gate-badge gate-blocked';/);
  assert.match(app, /failed\.map\(c=>GATE_LABELS\[c\.id\]\|\|c\.label\)\.join\(', '\)/);
  // Hanya menunggu (belum ada gagal): "Menunggu pemeriksaan server."
  assert.match(app, /videoText\('Menunggu pemeriksaan server\.','Waiting for the server check\.'\)/);
});

test("Audit item 6: pemetaan perbaiki — wallet ke Pengelolaan Kredit, token lain tetap", () => {
  const vc = read("../video-control.js");
  // KOREKSI (spec §5): #wallet adalah "Kredit saya"; satu-satunya pemakai
  // panel kini tampilan admin, dan saldo operator yang kurang diperbaiki
  // admin lewat alokasi di Pengelolaan Kredit (#credit-admin).
  assert.match(vc, /wallet: "#credit-admin",/);
  assert.match(vc, /wallet: \["Buka Pengelolaan Kredit", "Open Credit Management"\],/);
  assert.match(vc, /credentials: "#credentials",/);
  assert.match(vc, /"provider-credit": "#provider-credit",/);
  assert.match(vc, /assets: "#assets",/);
  assert.match(vc, /history: "#history",/);
  const i18n = read("../i18n.js");
  assert.ok(i18n.includes('["Buka Pengelolaan Kredit", "Open Credit Management"]'));
  assert.ok(!i18n.includes("Lihat Kredit saya"), "label lama 'Lihat Kredit saya' masih ada");
});

test("Audit item 6: pasangan i18n Kesiapan Engine ada + CSS lencana sidebar ada", () => {
  const i18n = read("../i18n.js");
  assert.ok(i18n.includes("['◆  Kesiapan Engine','◆  Engine Readiness']"));
  assert.ok(i18n.includes("['Kesiapan Engine','Engine Readiness']"));
  assert.ok(i18n.includes("['Periksa kesiapan engine sebelum generate.','Check engine readiness before generating.']"));
  assert.ok(i18n.includes("['Memeriksa kesiapan…','Checking readiness…']"));
  const css = read("../app.css");
  assert.match(css, /#engine-readiness-badge\{margin-left:6px\}/);
});
