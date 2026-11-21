const $ = (id) => document.getElementById(id);
const money = (v) => "Rp" + new Intl.NumberFormat("id-ID").format(v);
let quote = null,
  session = "",
  version = 0,
  timer,
  readNumber = 0;
function node(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function notice(text) {
  $("notice").textContent = text;
}
function setSession(name) {
  clearTimeout(timer);
  version++;
  session = name || "";
  quote = null;
  readNumber++;
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  $("login").hidden = !!session;
  $("workspace").hidden = !session;
  $("logout").hidden = !session;
  $("welcome").textContent = session;
  $("brief").reset();
  $("works").replaceChildren();
  $("count").textContent = "0";
  $("empty").hidden = true;
  $("player-title").textContent = "";
  $("download").removeAttribute("href");
  $("quote-title").textContent = "";
  selectPage(false);
  notice("");
}
async function api(path, data) {
  const r = await fetch(
    path,
    data === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const value = await r.json();
  if (!r.ok) {
    if (r.status === 401) setSession("");
    throw Error(value.error || "Permintaan gagal. Coba lagi.");
  }
  return value;
}
function selectPage(library) {
  $("library").hidden = !library;
  $("composer").hidden = library;
  $("new-tab").setAttribute("aria-pressed", String(!library));
  $("library-tab").setAttribute("aria-pressed", String(library));
}
function openDialog(id) {
  const d = $(id),
    e = d.querySelector(".error");
  if (e) e.textContent = "";
  if (!d.open) d.showModal();
}
async function act(button, fn) {
  if (button.disabled) return;
  button.disabled = true;
  try {
    await fn();
  } catch (e) {
    const output = button.closest("dialog[open]")?.querySelector(".error");
    if (output) output.textContent = e.message;
    else notice(e.message);
  } finally {
    button.disabled = false;
  }
}
function play(work) {
  $("player-title").textContent = work.title;
  $("player-meta").textContent =
    "Film contoh Orbit · " + work.ratio + " · 5 detik · 720p";
  $("video").src = "/demo/works/" + work.id + "/media";
  $("download").href = $("video").src + "?download=1";
  $("download").download = work.title + ".mp4";
  openDialog("player");
}
$("player").addEventListener("close", () => {
  $("video").pause();
  $("video").removeAttribute("src");
  $("video").load();
});
$("video").addEventListener("error", () => {
  if ($("video").getAttribute("src"))
    $("player-meta").textContent =
      "Video belum bisa diputar. Tutup pratinjau dan coba lagi.";
});
function showWorks(works) {
  $("count").textContent = works.length;
  $("empty").hidden = !!works.length;
  const root = $("works"),
    previous = new Map([...root.children].map((r) => [r.dataset.id, r]));
  works.forEach((w, i) => {
    let row = previous.get(w.id);
    if (!row) {
      row = node("article", "");
      row.className = "work";
      row.dataset.id = w.id;
      const info = node("div", "");
      info.append(
        node("h3", w.title),
        node("small", w.ratio + " · 5 detik · 720p"),
      );
      const state = node("span", "");
      state.className = "state";
      state.setAttribute("role", "status");
      const bar = document.createElement("progress");
      bar.max = 100;
      bar.setAttribute("aria-label", "Progres " + w.title);
      row.append(info, state, bar);
      root.insertBefore(row, root.children[i] || null);
    }
    previous.delete(w.id);
    const state = row.children[1],
      bar = row.children[2];
    if (w.status === "ready") {
      bar.hidden = true;
      if (state.tagName !== "BUTTON") {
        const action = node("button", "Lihat hasil");
        action.onclick = () => play(w);
        state.replaceWith(action);
      }
    } else {
      const txt =
        w.status === "queued"
          ? "Dalam antrean"
          : "Memproses · " + w.progress + "%";
      if (state.textContent !== txt) state.textContent = txt;
      bar.value = w.progress;
    }
  });
  for (const r of previous.values()) r.remove();
}
async function refresh() {
  clearTimeout(timer);
  if (!session) return;
  const current = version,
    read = ++readNumber;
  let delay = 2200;
  try {
    const works = await api("/demo/works");
    if (current !== version || read !== readNumber) return;
    showWorks(works);
    delay = works.some((w) => w.status !== "ready") ? 550 : 6000;
  } catch (e) {
    if (current === version) notice(e.message);
  }
  if (current === version && read === readNumber && !document.hidden)
    timer = setTimeout(refresh, delay);
}
$("google").onclick = () => openDialog("accounts");
for (const btn of document.querySelectorAll("[data-person]"))
  btn.onclick = () =>
    act(btn, async () => {
      const result = await api("/demo/login", { account: btn.dataset.person });
      setSession(result.name);
      await refresh();
      $("title").focus();
    });
$("logout").onclick = () =>
  act($("logout"), async () => {
    await api("/demo/logout", {});
    setSession("");
    $("google").focus();
  });
$("new-tab").onclick = $("empty-new").onclick = () => {
  notice("");
  selectPage(false);
  $("title").focus();
};
$("library-tab").onclick = () => {
  notice("");
  selectPage(true);
  refresh();
};
$("brief").onsubmit = (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  act(form.querySelector("button"), async () => {
    quote = await api("/demo/quote", {
      title: $("title").value,
      prompt: $("prompt").value,
      ratio: new FormData(form).get("ratio"),
    });
    $("quote-title").textContent = quote.title;
    $("quote-format").textContent = quote.ratio + " · 5 detik · 720p";
    $("quote-price").textContent = money(quote.price);
    notice("");
    openDialog("quote");
  });
};
$("back").onclick = () => $("quote").close();
$("confirm").onclick = () =>
  act($("confirm"), async () => {
    if (!quote) return;
    await api("/demo/works/" + quote.id + "/confirm", { agree: true });
    quote = null;
    $("quote").close();
    $("brief").reset();
    notice("");
    selectPage(true);
    await refresh();
    $("library-tab").focus();
  });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearTimeout(timer);
  else refresh();
});
api("/demo/session")
  .then(async (s) => {
    setSession(s.name);
    if (session) {
      await refresh();
      if (Number($("count").textContent) > 0) selectPage(true);
    }
  })
  .catch((e) => {
    setSession("");
    notice(e.message);
  });
