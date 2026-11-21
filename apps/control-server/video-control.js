const videoText = (id, en) => (window.AragiLang?.language === "en" ? en : id);
const feedbackMessages = {
  VIDEO_ACCOUNT_FULL: [
    "Dua slot akun sedang dipakai.",
    "Both account slots are in use.",
  ],
  VIDEO_CLIP_BUDGET: [
    "Total komitmen biaya klip melebihi Rp30.000.",
    "Total committed clip cost exceeds Rp30,000.",
  ],
  AIIDE_POLL_UNAVAILABLE: [
    "Status sementara belum dapat dibaca. Engine akan mengecek kembali.",
    "Status is temporarily unavailable. The engine will check again.",
  ],
  VIDEO_BALANCE: [
    "Saldo provider tidak cukup.",
    "The provider reported insufficient credit.",
  ],
  VIDEO_REFERENCE_DURATION: [
    "Periksa durasi video atau audio referensi.",
    "Check the reference video or audio duration.",
  ],
  VIDEO_CONTENT_POLICY: [
    "Provider menolak konten berdasarkan kebijakannya. Tinjau prompt dan referensi.",
    "The provider declined the content under its policy. Review the prompt and references.",
  ],
  VIDEO_REFERENCE_UNAVAILABLE: [
    "Provider gagal membaca referensi. Periksa URL dan masa berlaku.",
    "The provider could not fetch the reference. Check the URL and expiry.",
  ],
  AIIDE_RESULT_HOST_NOT_APPROVED: [
    "Hasil tersedia. Admin perlu memverifikasi host unduhan.",
    "Result available. The admin needs to verify the download host.",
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
  VIDEO_PROVIDER_FAILED: [
    "Provider melaporkan kegagalan tanpa rincian yang dikenali.",
    "The provider reported a failure without a recognized reason.",
  ],
  AIIDE_PROVIDER_FAILED: [
    "Provider melaporkan kegagalan.",
    "The provider reported a failure.",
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
    "Periksa harga, saldo, dan kapasitas. Maksimum Rp30.000 per klip.",
    "Check price, balance and capacity. The clip limit is Rp30,000.",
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
        ? videoText("Provider dijeda · ", "Provider paused · ")
        : "") +
      videoText("Posisi antrean ", "Queue position ") +
      (job.position || "…") +
      " · " +
      (job.etaSeconds
        ? videoText("sekitar ", "about ") +
          Math.ceil(job.etaSeconds / 60) +
          videoText(" menit", " min")
        : videoText("estimasi belum tersedia", "estimate pending")),
    sending: videoText("Mengirim ke provider…", "Submitting to provider…"),
    submitted: videoText("Diterima provider", "Accepted by provider"),
    queued: videoText("Mengantre di provider", "Queued at provider"),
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
      "Menunggu kepastian provider",
      "Awaiting provider reconciliation",
    ),
    cancelled: videoText("Dibatalkan", "Cancelled"),
    ready: videoText("Siap diputar dan diunduh", "Ready to play and download"),
    failed: videoText("Gagal", "Failed"),
    expired: videoText("Kedaluwarsa", "Expired"),
  };
  const group = document.createElement("div");
  group.className = "job-progress";
  const label = document.createElement("span");
  label.textContent = (stages[id] || id) + " · " + job.provider;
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
    if (["running", "queued", "submitted"].includes(id) && job.progress != null)
      bar.value = job.progress;
    group.append(bar);
  }
  if (job.feedback || job.errorCode) {
    const reason = document.createElement("small");
    const code = job.feedback || job.errorCode;
    reason.textContent = feedbackMessages[code]
      ? videoMessage(code)
      : videoText("Perlu pemeriksaan admin", "Admin review needed") +
        " · " +
        code;
    group.append(reason);
  }
  if (id === "waiting")
    group.append(
      internalButton(videoText("Batalkan", "Cancel"), async () => {
        try {
          await api("/api/aiide-video/jobs/" + job.id + "/cancel", {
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
let controlSnapshot;
async function loadVideoControl() {
  controlSnapshot = await api("/api/video-control");
  $("video-central").hidden = !controlSnapshot.managed;
  if (!controlSnapshot.managed) return;
  const options = controlSnapshot.routes.map((r) => ({
    id: r.id,
    label: r.label,
  }));
  sdOptions("route-id", options);
  sdOptions("route-manual", options, controlSnapshot.manual);
  $("route-mode").value = controlSnapshot.mode;
  $("route-share").checked = !!controlSnapshot.shareCreative;
  paintRoute();
  const accounts = controlSnapshot.accounts || [];
  const accountList = $("route-accounts");
  accountList.replaceChildren();
  for (const account of accounts) {
    const row = internalNode("div", account.label);
    row.append(
      internalButton(videoText("Cabut akses", "Revoke access"), async () => {
        if (
          !confirm(videoText("Cabut akses akun ini?", "Revoke this account?"))
        )
          return;
        try {
          await api("/api/video-control/accounts/" + account.id, {
            method: "DELETE",
          });
          await loadVideoControl();
        } catch (e) {
          sdText("route-message", videoMessage(e.message));
        }
      }),
    );
    accountList.append(row);
  }
  const jobs = $("route-jobs");
  jobs.replaceChildren();
  for (const j of controlSnapshot.jobs || []) {
    const row = internalNode("article");
    row.append(
      internalNode(
        "strong",
        (accounts.find((a) => a.id === j.ownerId)?.label ?? j.ownerId) +
          " · " +
          j.model,
      ),
      videoProgress(j),
    );
    if (j.status === "ready") {
      const link = internalNode("a", videoText("Unduh", "Download"));
      link.href = "/api/aiide-video/jobs/" + j.id + "/media?download=1";
      row.append(link);
    }
    jobs.append(row);
  }

  const recovery = $("route-recovery");
  recovery.replaceChildren();
  for (const j of controlSnapshot.unknown) {
    const label = document.createElement("label");
    label.textContent = j.provider + " · " + j.id;
    const task = document.createElement("input");
    task.placeholder = "Task ID";
    label.append(task);
    recovery.append(label);
    for (const [outcome, caption] of [
      ["found", videoText("Tautkan task yang ditemukan", "Link existing task")],
      [
        "confirmed_not_created",
        videoText(
          "Konfirmasi tidak dibuat dan tidak ditagih",
          "Confirm never created or billed",
        ),
      ],
    ]) {
      recovery.append(
        internalButton(caption, async () => {
          if (!confirm(caption + "?")) return;
          try {
            await api("/api/video-control/reconcile", {
              method: "POST",
              body: { id: j.id, outcome, providerTaskId: task.value.trim() },
            });
            await loadVideoControl();
          } catch (e) {
            $("route-message").textContent = videoMessage(e.message);
          }
        }),
      );
    }
  }
}
function paintRoute() {
  const r = controlSnapshot.routes.find((x) => x.id === $("route-id").value);
  $("route-enabled").checked = r.enabled;
  $("route-enabled").disabled = !r.contractReady;
  for (const key of ["limit", "priority", "quote", "credit"])
    $("route-" + key).value = r[key] ?? "";
  $("route-message").textContent = r.contractReady
    ? r.enabled
      ? videoText("Aktif", "Enabled")
      : videoText("Nonaktif", "Disabled")
    : videoMessage("VIDEO_CONTRACT_PENDING") + " · " + r.catalogModel;
}
$("route-id").onchange = paintRoute;
$("route-refresh").onclick = () =>
  loadVideoControl().catch((e) =>
    sdText("route-message", videoMessage(e.message)),
  );
$("route-form").onsubmit = async (event) => {
  event.preventDefault();
  const numeric = (id) => ($(id).value === "" ? null : Number($(id).value));
  const body = {
    shareCreative: $("route-share").checked,
    revision: controlSnapshot.revision,
    provider: $("route-id").value,
    mode: $("route-mode").value,
    manual: $("route-manual").value,
    enabled: $("route-enabled").checked,
  };
  for (const key of ["limit", "priority", "quote", "credit"])
    body[key] = numeric("route-" + key);
  try {
    await api("/api/video-control", { method: "POST", body });
    await loadVideoControl();
    await sdRenderLiveJobs();
    $("route-message").textContent = videoText(
      "Pengaturan tersimpan.",
      "Settings saved.",
    );
  } catch (e) {
    $("route-message").textContent = videoMessage(e.message);
  }
};
$("route-account").onclick = async () => {
  const label = $("route-account-label").value;
  try {
    const result = await api("/api/video-control/accounts", {
      method: "POST",
      body: { label },
    });
    await loadVideoControl();
    $("route-account-token").textContent =
      videoText(
        "Kode masuk privat (salin sekarang) · ",
        "Private sign-in code (copy now) · ",
      ) + result.token;
  } catch (e) {
    $("route-message").textContent = videoMessage(e.message);
  }
};
$("language-switch").addEventListener("change", () => {
  if (csrf && location.hash === "#video-studio")
    sdRenderLiveJobs().catch(() => {});
});
