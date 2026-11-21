import { randomBytes, createHash } from "node:crypto";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
const digest = (value) => createHash("sha256").update(value).digest("hex");
export function productionAccounts(path) {
  async function records() {
    try {
      return JSON.parse(await readFile(path, "utf8"));
    } catch (e) {
      if (e.code === "ENOENT") return [];
      throw e;
    }
  }
  async function save(rows) {
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    const tmp = path + "." + randomBytes(8).toString("hex");
    await writeFile(tmp, JSON.stringify(rows), { mode: 0o600, flag: "wx" });
    await rename(tmp, path);
  }
  return {
    async list() {
      return (await records()).map(({ id, label }) => ({ id, label }));
    },
    async revoke(id) {
      const rows = await records();
      const next = rows.filter((row) => row.id !== id);
      if (next.length === rows.length)
        throw Object.assign(Error("ACCOUNT_NOT_FOUND"), {
          code: "ACCOUNT_NOT_FOUND",
          status: 404,
        });
      await save(next);
    },
    async create(label) {
      if (typeof label !== "string" || !label.trim() || label.length > 80)
        throw Object.assign(Error("INVALID_NAME"), {
          code: "INVALID_NAME",
          status: 422,
        });
      const rows = await records(),
        token = "aragi_" + randomBytes(24).toString("hex"),
        id = randomBytes(12).toString("hex");
      rows.push({ id, label: label.trim(), digest: digest(token) });
      await save(rows);
      return { id, label: label.trim(), token };
    },
    async login(token) {
      if (typeof token !== "string" || !/^aragi_[0-9a-f]{48}$/.test(token))
        return null;
      const value = digest(token),
        row = (await records()).find((r) => r.digest === value);
      return row?.id ?? null;
    },
  };
}
