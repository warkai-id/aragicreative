const videoText = (id, en) => (window.AragiLang?.language === "en" ? en : id);
const feedbackMessages = {
  STUDIO_UNAVAILABLE: [
    "Aragi sedang bermasalah. Coba lagi nanti atau hubungi admin. Dana tidak ditagih atau dilepas kembali.",
    "Aragi is temporarily unavailable. Try again later or contact your admin. No funds were charged or held funds are released.",
  ],
  STUDIO_REFERENCE_INVALID: [
    "Aset tidak valid. Periksa format, ukuran, durasi, dan lampiran lalu coba lagi. Dana tidak dipotong.",
    "Invalid attachment. Check the format, size, duration, and attachments then try again. No balance was deducted.",
  ],
  STUDIO_PROVIDER_REJECTED: [
    "Layanan pembuat video menolak permintaan ini. Periksa prompt dan lampiran sebelum mencoba lagi. Dana tertahan dilepas kembali setelah status gagal terkonfirmasi.",
    "The video engine rejected this request. Review your prompt and attachments before retrying. Held funds are released once failure is confirmed.",
  ],
  VIDEO_REFERENCE_SIZE_EXCEEDED: [
    "Aset tidak valid: total ukuran video referensi melebihi batas 10 MB (10.000.000 byte). Kurangi lampiran tanpa memotong otomatis. Dana tidak dipotong.",
    "Invalid attachment: total reference video size exceeds the 10 MB (10,000,000 bytes) limit. Reduce attachments before submitting. No balance was deducted.",
  ],
  MEDIA_UNREADABLE_OR_FFPROBE_MISSING: [
    "Aset tidak valid: metadata media gagal dibaca. Unggah ulang file MP4/MP3/gambar yang utuh. Dana tidak dipotong.",
    "Invalid attachment: media metadata could not be read. Re-upload a valid MP4/MP3/image file. No balance was deducted.",
  ],
  STUDIO_SETTINGS_CHANGED: ["Pengaturan berubah. Periksa kembali sebelum melanjutkan.", "Settings changed. Review them before continuing."],
  VIDEO_ACCOUNT_FULL: [
    "Dua slot akun sedang dipakai.",
    "Both account slots are in use.",
  ],
  VIDEO_CLIP_BUDGET: [
    "Total komitmen biaya klip melebihi Rp50.000.",
    "Total committed clip cost exceeds Rp50,000.",
  ],
  AIIDE_POLL_UNAVAILABLE: [
    "Status sementara belum dapat dibaca. Engine akan mengecek kembali.",
    "Status is temporarily unavailable. The engine will check again.",
  ],
  VIDEO_BALANCE: [
    "Saldo provider tidak cukup.",
    "The provider reported insufficient credit.",
  ],
  VIDEO_REFERENCE_FILE_SIZE_EXCEEDED: [
    "Ukuran salah satu file melampaui batas model. Dana tidak dipotong.",
    "One attachment exceeds the model’s per-file size limit. No funds were deducted.",
  ],
  VIDEO_REFERENCE_VIDEO_DURATION_MAX: [
    "Total durasi video referensi melampaui batas di Spesifikasi. Dana tidak dipotong.",
    "The total reference video duration exceeds the limit in Specifications. No funds were deducted.",
  ],
  VIDEO_REFERENCE_AUDIO_DURATION: [
    "Total durasi audio referensi melampaui batas model. Dana tidak dipotong.",
    "The total reference audio duration exceeds the model limit. No funds were deducted.",
  ],
  VIDEO_REFERENCE_DURATION: [
    "Aset tidak valid: total durasi video referensi melebihi durasi output. Kurangi lampiran atau naikkan durasi output. Dana tidak dipotong.",
    "Invalid attachment: total reference video duration exceeds output duration. Reduce attachments or increase output duration. No balance was deducted.",
  ],
  VIDEO_CONTENT_POLICY: [
    "Ditolak oleh layanan pembuat video (kebijakan konten). Sesuaikan prompt dan referensi lalu kirim ulang. Dana tertahan dilepas kembali setelah status gagal terkonfirmasi.",
    "Rejected by the video engine (content policy). Adjust your prompt and references before retrying. Held funds are released once failure is confirmed.",
  ],
  VIDEO_REFERENCE_UNAVAILABLE: [
    "Referensi belum dapat dibaca oleh layanan pembuat video. Periksa lampiran lalu coba lagi. Dana tertahan dilepas kembali jika gagal.",
    "The reference could not be read by the video engine. Check attachments and retry. Held funds are released if failed.",
  ],
  AIIDE_RESULT_HOST_NOT_APPROVED: [
    "Hasil tersedia. Admin perlu memverifikasi host unduhan.",
    "Result available. The admin needs to verify the download host.",
  ],
  AIIDE_VIDEO_FETCH_TIMEOUT: [
    "Render sudah selesai, tetapi transfer MP4 dari provider belum tuntas. Aragi mencoba mengambil hasil task ini lagi. Jangan klik Hasilkan ulang.",
    "Rendering finished, but the provider MP4 transfer did not complete. Aragi will retry fetching this task. Do not generate it again.",
  ],
  AIIDE_VIDEO_INCOMPLETE: [
    "Transfer MP4 belum lengkap. Aragi akan mengambil ulang hasil task yang sama.",
    "The MP4 transfer is incomplete. Aragi will fetch the same task again.",
  ],
  AIIDE_VIDEO_FETCH_DEADLINE: [
    "Transfer MP4 melewati batas waktu. Aragi akan mencoba lagi pada task yang sama.",
    "The MP4 transfer reached its time limit. Aragi will retry the same task.",
  ],
  AIIDE_VIDEO_RANGE_INVALID: [
    "Render sudah selesai, tetapi data unduhan MP4 belum lengkap. Aragi akan mencoba lagi pada task yang sama.",
    "Rendering finished, but the MP4 download is incomplete. Aragi will retry fetching the same task.",
  ],
  AIIDE_VIDEO_FETCH_FAILED: [
    "Pengambilan MP4 tertunda. Engine mengambil ulang task yang sama.",
    "MP4 retrieval is pending. The engine will fetch the same task again.",
  ],
  AIIDE_SUBMISSION_UNKNOWN: [
    "Pengiriman sedang direkonsiliasi.",
    "Submission is awaiting reconciliation.",
  ],
  VIDEO_ACCESS: [
    "Provider menolak akses akun.",
    "The provider denied account access.",
  ],
  VIDEO_RATE_LIMIT: [
    "Provider membatasi permintaan.",
    "The provider rate-limited the request.",
  ],
  VIDEO_PROVIDER_AUDIO_DURATION_REJECTED: [
    "Total durasi audio referensi ditolak provider. Pendekkan audionya dan cek riwayat kredit.",
    "The provider rejected the total reference audio duration. Shorten the clips and check credit history.",
  ],
  STUDIO_AUDIO_DURATION_REJECTED: [
    "Total durasi audio referensi terlalu panjang. Gunakan cuplikan lebih pendek.",
    "Total reference audio duration is too long. Use shorter clips.",
  ],
  VIDEO_PROVIDER_RENDER_TIMEOUT: [
    "Provider kehabisan waktu saat membuat video. Cek riwayat kredit.",
    "The provider timed out while generating the video. Check credit history.",
  ],
  STUDIO_RENDER_TIMEOUT: [
    "Layanan video kehabisan waktu saat membuat video. Cek riwayat kredit.",
    "The video service timed out while generating the video. Check credit history.",
  ],
  VIDEO_PROVIDER_FAILED: [
    "Provider melaporkan kegagalan tanpa rincian yang dikenali.",
    "The provider reported a failure without a recognized reason.",
  ],
  AIIDE_PROVIDER_FAILED: [
    "Provider melaporkan kegagalan.",
    "The provider reported a failure.",
  ],
  VIDEO_PROVIDER_PROMPT_REJECTED: [
    "Provider menolak prompt sebelum task dibuat. Tidak ada tagihan provider.",
    "The provider rejected the prompt before creating a task. No provider charge.",
  ],
  AIIDE_INVALID_PARAMETER: [
    "Provider menolak parameter. Periksa pengaturan dan referensi.",
    "The provider rejected a parameter. Review settings and references.",
  ],
  VIDEO_BUDGET_REQUIRED: [
    "Anggaran tersedia belum mencukupi. Periksa Provider & Kredit.",
    "Insufficient available budget. Check Providers & Credit.",
  ],
  VIDEO_CONTROL_CHANGED: [
    "Anggaran berubah. Muat ulang sebelum menyimpan.",
    "The budget changed. Reload before saving.",
  ],
  VIDEO_ROUTE_DISABLED: [
    "Jalur ini belum diaktifkan admin.",
    "This route has not been enabled by the admin.",
  ],
  VIDEO_NO_ROUTE: [
    "Belum ada jalur aktif yang cocok.",
    "No compatible route is available.",
  ],
  VIDEO_CONTRACT_PENDING: [
    "Kontrak model belum dikonfirmasi.",
    "The model contract still needs confirmation.",
  ],
  VIDEO_TAG_UNBOUND: [
    "Ada tag prompt yang belum memiliki lampiran.",
    "A prompt reference tag has no matching attachment.",
  ],
  AIIDE_REQUEST_CHANGED: [
    "Prompt atau lampiran berubah. Periksa ulang.",
    "The prompt or attachments changed. Review again.",
  ],
  VIDEO_NOT_CREATED: [
    "Admin telah memastikan task tidak dibuat.",
    "The admin confirmed the task was never created.",
  ],
  AIIDE_MODEL_NOT_AVAILABLE: [
    "Key belum memiliki akses model ini.",
    "The key does not have access to this model.",
  ],
  AIIDE_NO_ACTIVE_KEY: [
    "Tambahkan key video aktif untuk provider ini.",
    "Add an active video key for this provider.",
  ],
  VIDEO_ROUTE_INVALID: [
    "Periksa harga, saldo, dan kapasitas. Maksimum Rp50.000 per klip.",
    "Check price, balance and capacity. The clip limit is Rp50,000.",
  ],
  VIDEO_QUOTE_CHANGED: [
    "Estimasi biaya berubah. Tinjau ulang.",
    "The cost estimate changed. Review again.",
  ],
  VIDEO_SETTINGS_UNSUPPORTED: [
    "Pengaturan tidak cocok dengan kontrak model.",
    "These settings are incompatible with the model.",
  ],
  // Gerbang Generate (item 5b): pasangan untuk kode yang dipakai gerbang
  // tapi belum ada di peta ini — alasan gagal gerbang harus dua bahasa.
  AIIDE_LOCAL_ASSETS_NEED_PUBLIC_REFERENCE: [
    "Ada lampiran yang belum punya URL publik.",
    "Some attachments still need a public URL.",
  ],
  AIIDE_VIDEO_DISABLED: [
    "Pembuatan video sedang nonaktif.",
    "Video generation is off.",
  ],
  AIIDE_MODEL_PROFILE_UNVERIFIED: [
    "Profil model belum dikonfirmasi.",
    "The model profile is not confirmed yet.",
  ],
  AIIDE_COST_CONSENT_REQUIRED: [
    "Konfirmasi biaya belum diberikan.",
    "Cost confirmation has not been given yet.",
  ],
  AIIDE_DUPLICATE_JOB: [
    "Task yang sama masih aktif. Periksa riwayat sebelum mengulang.",
    "The same task is still active. Check history before retrying.",
  ],
  CREDIT_INSUFFICIENT: [
    "Saldo operator tidak cukup untuk klip ini.",
    "Operator balance is not enough for this clip.",
  ],
};
function videoMessage(code) {
  return feedbackMessages[code] ? videoText(...feedbackMessages[code]) : code;
}
// ---------- Gerbang Generate (item 5, panel bersama 3 studio) ----------
// Label cek + label jalur perbaiki (pasangan id/en; sama persis dengan
// pasangan di i18n.js supaya MutationObserver tidak mengubahnya).
const GATE_LABELS = {
  1: ["Sesi & mode", "Session & mode"],
  2: ["Kunci & katalog", "Key & catalog"],
  3: ["Route & slot", "Route & slots"],
  4: ["Input valid", "Valid input"],
  5: ["Referensi lengkap", "Complete references"],
  6: ["Harga & saldo", "Price & balance"],
  7: ["Duplikat", "Duplicate"],
  8: ["Konfirmasi biaya", "Cost confirmation"],
};
const GATE_FIX_LABELS = {
  credentials: ["Perbaiki di Kunci API", "Fix in API Keys"],
  "provider-credit": ["Perbaiki di Provider & Kredit", "Fix in Providers & Credit"],
  assets: ["Lihat Aset", "View Assets"],
  history: ["Lihat Riwayat", "View History"],
  wallet: ["Buka Pengelolaan Kredit", "Open Credit Management"],
  reload: ["Muat ulang halaman", "Reload page"],
};
const GATE_FIX_HREF = {
  credentials: "#credentials",
  "provider-credit": "#provider-credit",
  assets: "#assets",
  history: "#history",
  wallet: "#credit-admin",
};
// Jalur perbaiki yang hanya bisa dipakai admin — operator melihat teks
// "Hubungi admin", bukan tautan ke halaman yang tidak bisa dibukanya.
const GATE_ADMIN_ONLY_FIXES = new Set(["credentials", "provider-credit"]);
// Kode error preview -> cek gerbang yang gagal (dipakai bila preview
// melempar sebelum mengembalikan objek gate; default = cek 4).
function gatePreviewErrorCheck(code) {
  return (
    {
      AIIDE_VIDEO_DISABLED: 1,
      AIIDE_MODEL_PROFILE_UNVERIFIED: 1,
      AIIDE_NO_ACTIVE_KEY: 2,
      AIIDE_MODEL_NOT_AVAILABLE: 2,
      VIDEO_NO_ROUTE: 3,
      VIDEO_ROUTE_DISABLED: 3,
      VIDEO_ACCOUNT_FULL: 3,
      AIIDE_LOCAL_ASSETS_NEED_PUBLIC_REFERENCE: 5,
      VIDEO_BUDGET_REQUIRED: 6,
      VIDEO_CLIP_BUDGET: 6,
      CREDIT_INSUFFICIENT: 6,
      VIDEO_QUOTE_CHANGED: 6,
      AIIDE_DUPLICATE_JOB: 7,
      AIIDE_COST_CONSENT_REQUIRED: 8,
    }[code] || 4
  );
}
function gateFirstFailure(gate) {
  return gate?.checks?.find((c) => c.id < 8 && c.status === "fail") ?? null;
}
function gateBlocksGenerate(gate) {
  return !gate || !gate.pass;
}
function gateFirstReason(gate) {
  const f = gateFirstFailure(gate);
  if (!f) return "";
  const msg = f.code ? videoMessage(f.code) : "";
  return msg && msg !== f.code ? msg : f.reason || f.code || "";
}
// Render panel Gerbang Generate ke dalam elemen wadah (dipakai ulang Buat
// Video, Gerak, Workflow — komponen yang sama, opts yang berbeda).
// opts: {admin:boolean, fixOverrides?:{4:{label:[id,en], run:()=>{}}}} —
// override dipakai untuk cek yang jalur perbaikinya berupa aksi fokus
// (bukan tautan), mis. cek 4 -> fokus ke kolom prompt studio itu.
// Cek sesudah kegagalan pertama tampil sebagai "belum diperiksa" — gerbang
// berhenti di cek pertama yang gagal (spec §3.3), bukan menilai sisanya.
function renderVideoGate(panelEl, gate, opts = {}) {
  if (!panelEl) return;
  const admin = !!opts.admin;
  panelEl.replaceChildren();
  const head = document.createElement("div");
  head.className = "gate-head";
  const title = document.createElement("strong");
  title.textContent = videoText("Gerbang Generate", "Generate Gate");
  head.append(title);
  const badge = document.createElement("span");
  badge.className = "pill gate-badge";
  if (!gate) {
    badge.textContent = videoText("Belum diperiksa", "Not checked yet");
    head.append(badge);
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = videoText(
      "Memeriksa gerbang…",
      "Checking the gate…",
    );
    panelEl.append(head, hint);
    return;
  }
  const failed = gate.checks.filter((c) => c.id < 8 && c.status === "fail");
  const pending = gate.checks.filter(
    (c) => c.id < 8 && c.status !== "pass" && c.status !== "fail",
  );
  const blocked = failed.length + pending.length;
  badge.textContent =
    blocked === 0
      ? videoText("Gerbang: siap", "Gate: ready")
      : videoText(
          "Gerbang: " + blocked + " cek belum lolos",
          "Gate: " + blocked + " checks not passed",
        );
  badge.classList.add(blocked === 0 ? "gate-ok" : "gate-blocked");
  head.append(badge);
  panelEl.append(head);
  const firstFail = gateFirstFailure(gate);
  for (const check of gate.checks) {
    const row = document.createElement("div");
    row.className = "gate-row";
    const mark = document.createElement("span");
    const afterFirstFail =
      firstFail && check.id > firstFail.id && check.id < 8;
    const status = afterFirstFail ? "pending" : check.status;
    mark.className =
      "gate-mark " +
      (status === "pass" ? "ok" : status === "fail" ? "bad" : "pending");
    mark.textContent = status === "pass" ? "✓" : status === "fail" ? "✗" : "…";
    const body = document.createElement("div");
    body.className = "gate-body";
    const label = document.createElement("strong");
    label.textContent = videoText(...(GATE_LABELS[check.id] || [check.label, check.label]));
    body.append(label);
    const reason = document.createElement("small");
    if (afterFirstFail) {
      reason.textContent = videoText(
        "Belum diperiksa — perbaiki cek di atas dulu.",
        "Not checked yet — fix the check above first.",
      );
    } else if (status === "fail" && check.code) {
      const msg = videoMessage(check.code);
      reason.textContent = msg !== check.code ? msg : check.reason || check.code;
    } else if (status === "pending" && check.id === 8) {
      const msg = check.code ? videoMessage(check.code) : "";
      reason.textContent =
        msg && msg !== check.code
          ? msg
          : videoText(
              "Menunggu konfirmasi biaya dari kamu.",
              "Waiting for your cost confirmation.",
            );
    } else if (status === "pending") {
      reason.textContent = videoText(
        "Menunggu pemeriksaan server.",
        "Waiting for the server check.",
      );
    } else {
      reason.textContent = check.reason || "";
    }
    body.append(reason);
    // Jalur perbaiki — hanya untuk cek yang gagal dan bukan sesudah
    // kegagalan pertama. Override studio (mis. fokus prompt) didahulukan.
    if (status === "fail" && !afterFirstFail) {
      const override = opts.fixOverrides?.[check.id];
      if (override) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ghost gate-fix";
        btn.textContent = videoText(...override.label);
        btn.onclick = override.run;
        body.append(btn);
      } else if (check.fix && GATE_FIX_LABELS[check.fix]) {
        if (!admin && GATE_ADMIN_ONLY_FIXES.has(check.fix)) {
          const note = document.createElement("small");
          note.className = "gate-admin-note";
          note.textContent = videoText("Hubungi admin", "Contact your admin");
          body.append(note);
        } else if (check.fix === "reload") {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "ghost gate-fix";
          btn.textContent = videoText(...GATE_FIX_LABELS.reload);
          btn.onclick = () => location.reload();
          body.append(btn);
        } else {
          const link = document.createElement("a");
          link.className = "gate-fix";
          link.href = GATE_FIX_HREF[check.fix];
          link.textContent = videoText(...GATE_FIX_LABELS[check.fix]);
          body.append(link);
        }
      }
    }
    row.append(mark, body);
    panelEl.append(row);
  }
}
function videoProgress(job) {
  const id = job.mediaExpired ? "media_expired" : job.status,
    minutes = Math.floor(
      Math.max(0, Date.now() - Date.parse(job.sentAt || job.createdAt)) / 60000,
    );
  const stages = {
    waiting:
      (job.routePaused
        ? videoText("Pembuatan dijeda · ", "Creation paused · ")
        : "") +
      videoText("Posisi antrean ", "Queue position ") +
      (job.position || "…") +
      " · " +
      (job.etaSeconds
        ? videoText("sekitar ", "about ") +
          Math.ceil(job.etaSeconds / 60) +
          videoText(" menit", " min")
        : videoText("estimasi belum tersedia", "estimate pending")),
    sending: videoText("Mengirim pekerjaan…", "Submitting job…"),
    submitted: videoText("Pekerjaan diterima", "Job accepted"),
    queued: videoText("Dalam antrean", "Queued"),
    running:
      videoText("Membuat video", "Rendering video") +
      " · " +
      (job.progress != null
        ? job.progress + "%"
        : minutes + videoText(" menit", " min")),
    download_pending: videoText(
      "Render selesai · mengambil hasil",
      "Render complete · retrieving result",
    ),
    submission_unknown: videoText(
      "Menunggu konfirmasi",
      "Awaiting confirmation",
    ),
    cancelled: videoText("Dibatalkan", "Cancelled"),
    ready: videoText("Siap diputar dan diunduh", "Ready to play and download"),
    media_expired: videoText(
      "Video terhapus (72 jam)",
      "Video removed (72 hours)",
    ),
    failed: videoText("Gagal", "Failed"),
    expired: videoText("Kedaluwarsa", "Expired"),
  };
  const group = document.createElement("div");
  group.className = "job-progress";
  const label = document.createElement("span");
  label.textContent = stages[id] || id;
  group.append(label);
  if (
    [
      "waiting",
      "sending",
      "submitted",
      "queued",
      "running",
      "download_pending",
    ].includes(id)
  ) {
    const bar = document.createElement("progress");
    bar.max = 100;
    bar.setAttribute("aria-label", label.textContent);
    if (id === "download_pending" && job.downloadTotal > 0 && job.downloadBytes != null)
      bar.value = Math.min(100, (100 * job.downloadBytes) / job.downloadTotal);
    else if (["running", "queued", "submitted"].includes(id) && job.progress != null)
      bar.value = job.progress;
    group.append(bar);
  }
  if (job.feedback || job.errorCode) {
    const reason = document.createElement("small");
    const code = job.feedback || job.errorCode;
    reason.textContent = feedbackMessages[code]
      ? videoMessage(code)
      : videoText("Perlu pemeriksaan admin", "Admin review needed") +
        (adminView()?" · "+code:"");
    group.append(reason);
  }
  if (id === "waiting")
    group.append(
      internalButton(videoText("Batalkan", "Cancel"), async () => {
        try {
          await api("/api/video/jobs/" + job.id + "/cancel", {
            method: "POST",
            body: {},
          });
          await sdRenderLiveJobs();
        } catch (e) {
          sdText("sd-live-status", videoMessage(e.message));
        }
      }),
    );
  return group;
}
$("language-switch").addEventListener("change", () => {
  if (csrf && location.hash === "#video-studio")
    sdRenderLiveJobs().catch(() => {});
});
