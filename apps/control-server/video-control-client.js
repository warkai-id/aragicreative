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
};
function videoMessage(code) {
  return feedbackMessages[code] ? videoText(...feedbackMessages[code]) : code;
}
function videoProgress(job) {
  const id = job.status,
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
