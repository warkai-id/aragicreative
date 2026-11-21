import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, createReadStream, statSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";

const dir = dirname(fileURLToPath(import.meta.url));
const accounts = { director: "Sutradara Demo", editor: "Editor Demo" };
const files = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/orbit.jpg", ["media/orbit.jpg", "image/jpeg"]],
  ["/logo.png", ["../../apps/web/public/aragi-logo.png", "image/png"]],
]);
const bad = (status, message) => Object.assign(new Error(message), { status });
const sessionDuration = 8 * 60 * 60 * 1000;
const runMs = 8000;

export function createUserDemo(database, nowMs = Date.now) {
  const db = new DatabaseSync(database);
  db.exec(`CREATE TABLE IF NOT EXISTS works (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, prompt TEXT NOT NULL,
    ratio TEXT NOT NULL, price INTEGER NOT NULL, created INTEGER NOT NULL, starts INTEGER
  )`);
  const sessions = new Map();
  const server = http.createServer(async (req, res) => {
    const json = (status, data) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    try {
      const origin = "http://127.0.0.1:" + server.address().port;
      if (
        ![
          "127.0.0.1:" + server.address().port,
          "localhost:" + server.address().port,
        ].includes(req.headers.host)
      )
        throw bad(403, "Host lokal diperlukan.");
      if (
        req.method === "POST" &&
        req.headers.origin !== "http://" + req.headers.host
      )
        throw bad(403, "Gunakan halaman Aragi lokal.");
      const url = new URL(req.url, origin),
        path = url.pathname;
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; connect-src 'self'; img-src 'self'; media-src 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
      );
      if (req.method === "GET" && files.has(path)) {
        const [file, mime] = files.get(path);
        res.writeHead(200, { "Content-Type": mime });
        createReadStream(join(dir, file))
          .on("error", () => res.destroy())
          .pipe(res);
        return;
      }
      let body = {};
      if (req.method === "POST") {
        let size = 0;
        const chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 18000) throw bad(413, "Isian terlalu panjang.");
          chunks.push(chunk);
        }
        try {
          body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
        } catch {
          throw bad(400, "Isian tidak terbaca.");
        }
        if (!body || typeof body !== "object" || Array.isArray(body))
          throw bad(400, "Isian tidak terbaca.");
      }
      const sid = /\baragi_user_demo=([\da-f-]{36})\b/.exec(
        req.headers.cookie || "",
      )?.[1];
      const session = sessions.get(sid),
        now = nowMs(),
        owner = session?.until > now ? session.owner : null;
      if (req.method === "POST" && path === "/demo/login") {
        if (!Object.hasOwn(accounts, body.account))
          throw bad(400, "Pilih akun demo.");
        sessions.delete(sid);
        const token = randomUUID();
        sessions.set(token, {
          owner: body.account,
          until: now + sessionDuration,
        });
        res.setHeader(
          "Set-Cookie",
          "aragi_user_demo=" +
            token +
            "; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800",
        );
        return json(200, { name: accounts[body.account] });
      }
      if (req.method === "POST" && path === "/demo/logout") {
        sessions.delete(sid);
        res.setHeader(
          "Set-Cookie",
          "aragi_user_demo=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0",
        );
        return json(200, { ok: true });
      }
      if (req.method === "GET" && path === "/demo/session")
        return json(200, { name: accounts[owner] ?? null, mode: "local-demo" });
      if (!owner) throw bad(401, "Masuk dengan akun demo untuk melanjutkan.");
      function summary(r) {
        const progress = Math.max(
          0,
          Math.min(100, Math.floor(((now - r.starts) / runMs) * 100)),
        );
        return {
          id: r.id,
          title: r.title,
          prompt: r.prompt,
          ratio: r.ratio,
          price: r.price,
          progress,
          status:
            now < r.starts ? "queued" : progress < 100 ? "rendering" : "ready",
          created: r.created,
        };
      }
      if (req.method === "GET" && path === "/demo/works")
        return json(
          200,
          db
            .prepare(
              "SELECT * FROM works WHERE owner=? AND starts IS NOT NULL ORDER BY created DESC",
            )
            .all(owner)
            .map(summary),
        );
      if (req.method === "POST" && path === "/demo/quote") {
        const { title, prompt, ratio } = body;
        if (
          typeof title !== "string" ||
          !title.trim() ||
          title.length > 80 ||
          typeof prompt !== "string" ||
          !prompt.trim() ||
          prompt.length > 2000 ||
          !["16:9", "9:16"].includes(ratio)
        )
          throw bad(422, "Isi judul, arahan visual, dan format video.");
        const id = randomUUID(),
          price = 15152;
        db.prepare("INSERT INTO works VALUES(?,?,?,?,?,?,?,NULL)").run(
          id,
          owner,
          title.trim(),
          prompt.trim(),
          ratio,
          price,
          now,
        );
        return json(201, { id, price, ratio, title: title.trim() });
      }
      const route = /^\/demo\/works\/([a-f0-9-]{36})\/(confirm|media)$/.exec(
        path,
      );
      if (!route) throw bad(404, "Halaman tidak ditemukan.");
      const row = db
        .prepare("SELECT * FROM works WHERE id=? AND owner=?")
        .get(route[1], owner);
      if (!row) throw bad(404, "Karya tidak ditemukan.");
      if (route[2] === "confirm" && req.method === "POST") {
        if (body.agree !== true)
          throw bad(422, "Konfirmasi biaya simulasi terlebih dahulu.");
        if (row.starts === null) {
          const active = db
            .prepare(
              "SELECT COUNT(*) AS n FROM works WHERE owner=? AND starts+?>?",
            )
            .get(owner, runMs, now);
          if (active.n >= 2)
            throw bad(
              409,
              "Dua karya sedang diproses. Tunggu satu karya selesai.",
            );
          const last = db
            .prepare("SELECT MAX(starts) AS last FROM works")
            .get().last;
          row.starts = Math.max(now + 1400, (last ?? 0) + runMs);
          db.prepare("UPDATE works SET starts=? WHERE id=?").run(
            row.starts,
            row.id,
          );
        }
        return json(200, summary(row));
      }
      if (route[2] !== "media" || req.method !== "GET")
        throw bad(405, "Metode tidak tersedia.");
      if (row.starts === null || now < row.starts + runMs)
        throw bad(409, "Video masih diproses.");
      const file = join(
          dir,
          "media",
          row.ratio === "16:9" ? "orbit-wide.mp4" : "orbit-vertical.mp4",
        ),
        size = statSync(file).size;
      const headers = {
        "Content-Type": "video/mp4",
        "Accept-Ranges": "bytes",
        "Content-Disposition":
          (url.searchParams.has("download") ? "attachment" : "inline") +
          '; filename="aragi-' +
          row.id +
          '.mp4"',
      };
      let start = 0,
        end = size - 1;
      if (req.headers.range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        start = match?.[1]
          ? Number(match[1])
          : Math.max(0, size - Number(match?.[2]));
        end =
          match?.[1] && match[2]
            ? Math.min(size - 1, Number(match[2]))
            : size - 1;
        if (
          !match ||
          (!match[1] && !match[2]) ||
          !Number.isSafeInteger(start) ||
          start > end
        ) {
          res.writeHead(416, {
            ...headers,
            "Content-Range": "bytes */" + size,
          });
          res.end();
          return;
        }
        headers["Content-Range"] = "bytes " + start + "-" + end + "/" + size;
      }
      res.writeHead(req.headers.range ? 206 : 200, {
        ...headers,
        "Content-Length": end - start + 1,
      });
      const stream = createReadStream(file, { start, end });
      res.on("close", () => stream.destroy());
      stream.on("error", () => res.destroy()).pipe(res);
    } catch (e) {
      if (!res.headersSent)
        json(e.status || 500, {
          error: e.status ? e.message : "Layanan demo belum tersedia.",
        });
      else res.destroy();
    }
  });
  server.on("close", () => db.close());
  return server;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const root = join(dir, "../../.local-private/user-preview");
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const port = Number(process.env.PORT || 4285);
  createUserDemo(join(root, "demo.sqlite")).listen(port, "127.0.0.1", () =>
    console.log("Aragi user demo: http://127.0.0.1:" + port),
  );
}
