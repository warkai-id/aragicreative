(() => {
  const form = $("previz-form"),
    story = $("previz-story"),
    file = $("previz-doc"),
    model = $("previz-model"),
    ratio = $("previz-ratio"),
    seconds = $("previz-duration"),
    status = $("previz-status"),
    list = $("previz-clips"),
    download = $("previz-export");
  const tr = (id, en) => (window.AragiLang?.language === "en" ? en : id);
  let targets = [],
    plan = null,
    revision = 0;
  const mode = $("previz-mode"),
    manual = $("previz-manual"),
    needs = $("previz-needs");
  let source = null;
  function showSource(value) {
    source = value;
    $("previz-source").textContent = value
      ? value.title + " · " + tr("revisi ", "revision ") + value.revision
      : "";
  }
  function explain(code) {
    const hints = {
      PREVIZ_MANUAL: [
        "Periksa setiap durasi klip dan jumlah totalnya. Gunakan detik bulat dalam batas model.",
        "Check each clip and their total. Use whole seconds within the model limits.",
      ],
      PREVIZ_WORKFLOW_CHANGED: [
        "Cerita di Studio Aragi sudah berubah. Buka revisi terbaru dari Studio Aragi.",
        "The workflow story changed. Reopen the latest revision from Studio Aragi.",
      ],
      PREVIZ_STORY: [
        "Isi cerita 1–24.000 karakter.",
        "Enter a story of 1–24,000 characters.",
      ],
      PREVIZ_OPTIONS: [
        "Periksa mode dan panjang arahan produksi.",
        "Check the mode and length of production directions.",
      ],
      PREVIZ_TARGET: [
        "Pilih model dan rasio yang tersedia.",
        "Choose an available model and aspect ratio.",
      ],
      DOCUMENT_DOC_CONVERT_TO_DOCX: [
        "Simpan dokumen DOC sebagai DOCX atau tempel teksnya.",
        "Save the DOC document as DOCX or paste the text.",
      ],
      DOCUMENT_TEXT_INVALID: [
        "Dokumen memerlukan teks terbaca, maksimal 24.000 karakter.",
        "The document must contain readable text, up to 24,000 characters.",
      ],
      DOCUMENT_INVALID: [
        "Dokumen tidak terbaca.",
        "The document could not be read.",
      ],
    };
    return hints[code] ? tr(...hints[code]) : code;
  }
  function clear() {
    revision++;
    plan = null;
    download.hidden = true;
    list.replaceChildren();
    status.textContent = "";
  }
  function limits() {
    const t = targets.find((x) => x.id === model.value);
    if (!t) return;
    sdOptions("previz-ratio", t.ratios, ratio.value || "9:16");
    $("previz-limit").textContent =
      tr("Durasi keluaran", "Output duration") +
      " " +
      t.minSeconds +
      "–" +
      t.maxSeconds +
      " s · " +
      (t.referenceSeconds
        ? tr("referensi maks. ", "reference max. ") + t.referenceSeconds + " s"
        : tr(
            "batas durasi referensi belum terkonfirmasi",
            "reference duration limit unconfirmed",
          ));
  }
  async function load() {
    if (!csrf || !["#previz-studio", "#film-studio"].includes(location.hash))
      return;
    try {
      if (!targets.length) {
        targets = (await api("/api/previz/targets")).targets;
        sdOptions("previz-model", targets, model.value);
      }
      limits();
    } catch (e) {
      status.textContent = explain(e.message);
    }
  }
  window.AragiPreviz = {
    async fromWorkflow(item) {
      if (
        story.value.trim() &&
        !confirm(
          tr(
            "Ganti draf Studio Previz dengan cerita dari Studio Aragi?",
            "Replace the Previz draft with the Studio Aragi story?",
          ),
        )
      )
        return;
      clear();
      openView("previz-studio");
      await load();
      story.value = item.story;
      seconds.value = item.seconds;
      mode.value = "auto";
      $("previz-manual-fields").hidden = true;
      manual.value = "";
      manual.required = false;
      needs.value = "";
      const supported = [...ratio.options].some((o) => o.value === item.ratio);
      ratio.value = supported ? item.ratio : "";
      if (!supported)
        status.textContent = tr(
          "Pilih rasio yang didukung model dan renderer.",
          "Choose an aspect ratio supported by the model and renderer.",
        );
      showSource(item);
    },
  };
  mode.onchange = () => {
    clear();
    $("previz-manual-fields").hidden = mode.value !== "manual";
    manual.required = mode.value === "manual";
  };
  story.addEventListener("input", () => showSource(null));
  model.onchange = () => {
    clear();
    limits();
  };
  for (const el of [story, ratio, seconds, manual, needs])
    el.addEventListener("input", clear);
  file.onchange = async () => {
    const source = file.files[0];
    if (!source) return;
    file.value = "";
    if (source.size > 5 * 1024 * 1024) {
      status.textContent = tr("Maksimal 5 MB.", "Maximum 5 MB.");
      return;
    }
    if (
      story.value.trim() &&
      !confirm(
        tr(
          "Ganti teks cerita dengan isi dokumen?",
          "Replace the story with this document?",
        ),
      )
    )
      return;
    clear();
    const current = revision;
    try {
      const response = await fetch("/api/previz/document", {
        method: "POST",
        headers: {
          "content-type": "application/octet-stream",
          "x-previz-format": source.name.split(".").at(-1).toLowerCase(),
          "x-dramasaku-csrf": csrf,
        },
        body: source,
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      if (current === revision) {
        showSource(null);
        story.value = data.text;
        status.textContent = source.name;
      }
    } catch (e) {
      if (current === revision) status.textContent = explain(e.message);
    }
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    clear();
    const current = revision;
    try {
      const result = await api("/api/previz/plan", {
        method: "POST",
        body: {
          story: story.value,
          mode: mode.value,
          requirements: needs.value,
          workflow: source
            ? { projectId: source.projectId, revision: source.revision }
            : null,
          manualClips:
            mode.value === "manual"
              ? manual.value
                  .split(/\r?\n/)
                  .filter((line) => line.trim())
                  .map((line) => {
                    const [duration, ...rest] = line.split("|");
                    return {
                      seconds: /^\d+$/.test(duration.trim())
                        ? Number(duration)
                        : null,
                      direction: rest.join("|").trim(),
                    };
                  })
              : undefined,
          model: model.value,
          ratio: ratio.value,
          seconds: Number(seconds.value),
        },
      });
      if (current !== revision) return;
      plan = result;
      const shots = new Map(plan.shots.map((s) => [s.id, s.text]));
      for (const c of plan.clips) {
        const details = document.createElement("details"),
          summary = document.createElement("summary");
        summary.textContent =
          c.id +
          " · " +
          c.startSeconds +
          "–" +
          c.endSeconds +
          " s · " +
          c.shotIds.join(", ");
        details.append(summary);
        if (c.direction) details.append(internalNode("p", c.direction));
        if (c.continuesPrevious)
          details.append(
            internalNode(
              "small",
              tr(
                "Melanjutkan bagian cerita sebelumnya.",
                "Continues the preceding story beat.",
              ),
            ),
          );
        for (const id of c.shotIds)
          details.append(internalNode("p", shots.get(id)));
        list.append(details);
      }
      status.textContent =
        plan.clips.length +
        tr(
          " klip direncanakan · render otomatis menunggu integrasi Bejo.",
          " clips planned · automatic rendering awaits Bejo integration.",
        );
      download.hidden = false;
    } catch (e) {
      if (current === revision)
        status.textContent =
          e.message === "PREVIZ_DURATION_UNREPRESENTABLE"
            ? tr(
                "Total durasi tidak dapat dibagi sesuai batas model. Ubah durasi atau model.",
                "This duration cannot be divided into valid clips. Change duration or model.",
              )
            : explain(e.message);
    }
  };
  download.onclick = () => {
    if (!plan) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "aragi-previz-" + plan.storyHash.slice(0, 8) + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  window.addEventListener("hashchange", load);
  $("language-switch").addEventListener("change", limits);
  const before = refresh;
  refresh = async function () {
    const oldSession = csrf;
    await before();
    if (oldSession && oldSession !== csrf) {
      clear();
      form.reset();
      manual.required = false;
      $("previz-manual-fields").hidden = true;
      showSource(null);
      targets = [];
      model.replaceChildren();
      ratio.replaceChildren();
    }
    await load();
  };
  load();
})();
