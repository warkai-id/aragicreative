/** Image direction reuses Workflow vocabulary. Imports/drafts remain local. */
(async () => {
  const [
    { sizes, framings, angles },
    { normalizeImageSpec, compileImagePrompt },
  ] = await Promise.all([
    import("/workflow-core/index.mjs"),
    import("/workflow-core/image.mjs"),
  ]);
  let slots = [{ assetId: null }],
    projectId,
    uploading = 0;
  const select = (id, label, values, selected) => {
    const box = internalNode("div"),
      caption = internalNode("label", label);
    caption.htmlFor = id;
    const input = document.createElement("select");
    input.id = id;
    for (const value of values) {
      const option = internalNode("option", value);
      option.value = value;
      input.append(option);
    }
    input.value = selected;
    box.append(caption, input);
    return box;
  };
  const direction = $("image-direction");
  direction.append(
    select("image-size", "Jenis shot / ukuran", sizes, "Medium"),
    select("image-framing", "Hubungan dalam frame", framings, "Single"),
    select("image-angle", "Sudut kamera", angles, "Eye level"),
    internalNode(
      "p",
      "Pilihan mengikuti dasar sinematografi Workflow. Shot storyboard di atas menautkan gambar ke adegan proyek.",
      "image-studio-help",
    ),
  );
  const spec = () =>
    normalizeImageSpec({
      size: $("image-size").value,
      framing: $("image-framing").value,
      angle: $("image-angle").value,
      references: slots.map((s) => s.assetId).filter(Boolean),
    });
  const resolve = (id) => sdAssets.find((a) => a.id === id);
  function compiled() {
    return compileImagePrompt($("image-prompt").value, spec(), resolve);
  }
  function preview() {
    try {
      $("image-compiled-prompt").textContent = $("image-prompt").value.trim()
        ? compiled()
        : "Isi deskripsi gambar untuk menyusun prompt.";
    } catch (e) {
      $("image-compiled-prompt").textContent = message(e);
    }
  }
  function message(e) {
    return (
      {
        IMAGE_DIRECTION_INVALID: "Periksa deskripsi dan pilihan shot.",
        IMAGE_REFERENCE_MISSING:
          "Referensi tidak tersedia. Lampirkan ulang gambar.",
        IMAGE_PROMPT_TOO_LONG:
          "Prompt terstruktur melebihi 4.000 karakter. Ringkas deskripsi; teks tidak dipotong.",
        IMAGE_IMPORT_MAX_20MB: "Ukuran gambar maksimal 20 MB.",
        IMAGE_FORMAT_UNSUPPORTED:
          "Format belum dapat dibaca. Coba ekspor sebagai PNG atau JPG.",
        IMAGE_DECODE_FAILED_CHECK_FFMPEG:
          "Gambar belum dapat dibaca oleh FFmpeg/FFprobe di perangkat ini. Coba ekspor sebagai PNG/JPG.",
        IMAGE_DIMENSIONS_INVALID:
          "Resolusi gambar tidak valid atau melebihi 40 megapiksel.",
        IMAGE_NORMALIZED_MAX_10MB:
          "Hasil normalisasi melebihi 10 MB. Perkecil gambar terlebih dahulu.",
      }[e.message] || studioError(e)
    );
  }
  async function svgAsPng(file) {
    const text = await file.text();
    if (/<!DOCTYPE|<!ENTITY|<script\b|<foreignObject\b/i.test(text))
      throw Error("IMAGE_FORMAT_UNSUPPORTED");
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    if (
      doc.querySelector("parsererror") ||
      doc.documentElement.localName !== "svg"
    )
      throw Error("IMAGE_FORMAT_UNSUPPORTED");
    for (const el of doc.querySelectorAll("*"))
      for (const a of el.attributes)
        if (
          /^on/i.test(a.name) ||
          (/href$/i.test(a.name) && !a.value.startsWith("#")) ||
          [...a.value.matchAll(/url\(([^)]*)\)/gi)].some(
            (m) =>
              !m[1]
                .trim()
                .replace(/^['"]|['"]$/g, "")
                .startsWith("#"),
          )
        )
          throw Error("IMAGE_FORMAT_UNSUPPORTED");
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(doc)], {
        type: "image/svg+xml",
      }),
    );
    try {
      const image = new Image();
      image.src = url;
      try {
        await image.decode();
      } catch {
        throw Error("IMAGE_FORMAT_UNSUPPORTED");
      }
      const width = image.naturalWidth,
        height = image.naturalHeight;
      if (!width || !height || width * height > 40_000_000)
        throw Error("IMAGE_DIMENSIONS_INVALID");
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(image, 0, 0);
      const bytes = await new Promise((r) => canvas.toBlob(r, "image/png"));
      if (!bytes) throw Error("IMAGE_FORMAT_UNSUPPORTED");
      return new File([bytes], file.name.replace(/\.svg$/i, "") + ".png", {
        type: "image/png",
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function upload(file, slot) {
    if (!csrf) {
      $("image-reference-status").textContent = "Masuk terlebih dahulu.";
      return;
    }
    const owner = projectId;
    uploading++;
    paint();
    try {
      if (file.size > 20 * 1024 * 1024) throw Error("IMAGE_IMPORT_MAX_20MB");
      const normalized =
        /\.svg$/i.test(file.name) || file.type === "image/svg+xml"
          ? await svgAsPng(file)
          : file;
      const response = await fetch("/api/image-studio/import", {
        method: "POST",
        headers: {
          "content-type": "application/octet-stream",
          "x-dramasaku-csrf": csrf,
          "x-asset-name": encodeURIComponent(normalized.name),
        },
        credentials: "same-origin",
        body: normalized,
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      await sdRefresh();
      if (projectId !== owner) throw Error("PROJECT_CHANGED_RELOAD");
      if (slots.includes(slot)) slot.assetId = result.asset.id;
      $("image-reference-status").textContent = result.converted
        ? "Gambar dinormalisasi ke PNG dan disimpan lokal."
        : "Gambar tersimpan lokal; belum dikirim ke provider.";
    } catch (e) {
      $("image-reference-status").textContent = message(e);
    } finally {
      uploading--;
      paint();
    }
  }
  function paint() {
    const root = $("image-reference-slots");
    root.replaceChildren();
    let count = 0;
    for (const slot of slots) {
      const file = resolve(slot.assetId),
        row = internalNode("article", undefined, "image-reference-slot"),
        visual = file ? internalMedia(file) : internalNode("span", "＋");
      row.append(visual);
      const body = internalNode("div");
      body.append(
        internalNode(
          "strong",
          slot.assetId ? "@Image " + ++count : "Lampiran gambar",
        ),
        internalNode(
          "small",
          file
            ? file.name
            : slot.assetId
              ? "Gambar perlu dilampirkan ulang."
              : "Pilih satu gambar.",
        ),
      );
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*,.heic,.heif,.tif,.tiff,.avif,.bmp,.gif,.svg";
      input.setAttribute(
        "aria-label",
        "Gambar referensi " + (slots.indexOf(slot) + 1),
      );
      input.disabled = !!uploading;
      input.onchange = () => {
        if (input.files[0]) upload(input.files[0], slot);
      };
      body.append(input);
      row.append(body);
      const remove = internalButton("×", () => {
        if (slots.length === 1) slot.assetId = null;
        else slots = slots.filter((s) => s !== slot);
        paint();
      });
      remove.setAttribute(
        "aria-label",
        "Lepas lampiran gambar " + (slots.indexOf(slot) + 1),
      );
      remove.disabled = !!uploading;
      row.append(remove);
      root.append(row);
    }
    $("image-add-reference").disabled = slots.length >= 10 || !!uploading;
    $("image-generate").disabled = !internalState?.projectHash || !!uploading;
    preview();
  }
  function attach(id) {
    if (uploading) return;
    const asset = resolve(id);
    if (!asset || asset.kind !== "image") return;
    if (slots.some((s) => s.assetId === id)) {
      $("image-reference-status").textContent = "Gambar sudah dilampirkan.";
      return;
    }
    const empty = slots.find((s) => !s.assetId);
    if (empty) empty.assetId = id;
    else if (slots.length < 10) slots.push({ assetId: id });
    else {
      $("image-reference-status").textContent = "Maksimal 10 gambar referensi.";
      return;
    }
    paint();
  }
  function restore(draft) {
    $("image-prompt").value = draft.prompt;
    $("image-shot").value = draft.shotId || "";
    const value = normalizeImageSpec(draft.imageSpec || {});
    $("image-size").value = value.size;
    $("image-framing").value = value.framing;
    $("image-angle").value = value.angle;
    slots = value.references.length
      ? value.references.map((assetId) => ({ assetId }))
      : [{ assetId: null }];
    updatePromptCount("image-prompt");
    paint();
  }
  async function toVideo() {
    try {
      const prompt = compiled()
          .replace("STILL IMAGE ·", "VIDEO START FRAME ·")
          .replace(
            "Compose a single still frame, not a camera-movement sequence.",
            "Preserve this opening composition. Animate only actions explicitly requested in the brief; invent no camera movement.",
          ),
        refs = spec().references;
      if (
        !internalSelectMode(
          refs.length > 1
            ? "reference"
            : refs.length
              ? "image_to_video"
              : "text_to_video",
          "image",
        )
      )
        return;
      sdChosen = refs.map((assetId) => ({
        assetId,
        role: refs.length > 1 ? "reference_image" : "first_frame",
      }));
      sdRevise();
      $("sd-prompt").value = prompt;
      sdRenderAssets();
      sdInvalidate();
      $("sd-plan-status").textContent =
        "Prompt gambar dan referensi dimuat. Periksa pengaturan video sebelum generate.";
    } catch (e) {
      $("image-status").textContent = message(e);
    }
  }
  window.AragiImageStudio = {
    attach,
    restore,
    toVideo,
    syncProject(id) {
      if (projectId !== id) {
        projectId = id;
        slots = [{ assetId: null }];
        $("image-reference-status").textContent = "";
        paint();
      }
    },
  };
  $("image-add-reference").onclick = () => {
    if (slots.length < 10) {
      slots.push({ assetId: null });
      paint();
    }
  };
  for (const id of [
    "image-size",
    "image-framing",
    "image-angle",
    "image-prompt",
  ])
    $(id).addEventListener("input", preview);
  $("image-from-plan").addEventListener("click", preview);
  $("image-generate").onclick = async () => {
    if (uploading) return;
    try {
      compiled();
      await internalChange(
        "brief",
        {
          kind: "image",
          prompt: $("image-prompt").value,
          shotId: $("image-shot").value || null,
          imageSpec: spec(),
        },
        "image-status",
      );
    } catch (e) {
      $("image-status").textContent = message(e);
    }
  };
  $("image-copy-prompt").onclick = async () => {
    try {
      await navigator.clipboard.writeText(compiled());
      $("image-status").textContent = "Prompt gambar terstruktur disalin.";
    } catch (e) {
      $("image-status").textContent = message(e);
    }
  };
  window.AragiImageStudio.syncProject(internalState?.projectId ?? null);
  internalPaintMedia();
  paint();
})().catch(() => {
  $("image-status").textContent =
    "Pengaturan gambar belum termuat. Muat ulang halaman.";
});
