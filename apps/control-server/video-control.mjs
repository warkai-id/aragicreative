import {
  profiles,
  routeNames,
  videoError,
} from "../../packages/providers/src/video-routes.mjs";
export const terminal = new Set(["ready", "failed", "expired", "cancelled"]);
export const ownerOf = (job) => job.ownerId ?? "local-admin";
export const providerOf = (job) => job.provider ?? "aiide";
export const openJob = (job) =>
  job.source !== "imported" && !terminal.has(job.status);
export const usesSlot = (job) =>
  openJob(job) && !["waiting", "download_pending"].includes(job.status);
export const clipLimit = 30000;
export function initialControl() {
  return {
    mode: "manual",
    manual: "aiide",
    routes: Object.fromEntries(
      Object.keys(routeNames).map((id, index) => [
        id,
        {
          enabled: false,
          limit: 1,
          priority: index + 1,
          quote: null,
          credit: null,
          // Auto-approve (Mode Go-Live): sakelar per-route, default MATI.
          autoApprove: false,
        },
      ]),
    ),
  };
}
export function settingsUpdate(current, input) {
  if (!input || !Object.hasOwn(routeNames, input.provider))
    throw videoError("VIDEO_ROUTE_INVALID");
  const {
    provider,
    enabled,
    limit,
    priority,
    quote,
    credit,
    mode,
    manual,
    autoApprove,
  } = input;
  if (autoApprove !== undefined && typeof autoApprove !== "boolean")
    throw videoError("VIDEO_ROUTE_INVALID");
  if (
    !["auto", "manual"].includes(mode) ||
    !Object.hasOwn(routeNames, manual) ||
    typeof enabled !== "boolean" ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 10 ||
    !Number.isInteger(priority) ||
    priority < 1 ||
    priority > 10 ||
    (quote !== null &&
      (!Number.isSafeInteger(quote) || quote <= 0 || quote > clipLimit)) ||
    (credit !== null &&
      (!Number.isSafeInteger(credit) || credit < 0 || credit > 1e10))
  )
    throw videoError("VIDEO_ROUTE_INVALID");
  if (enabled && (!quote || credit === null))
    throw videoError("VIDEO_BUDGET_REQUIRED");
  // shareCreative dari klien lama diabaikan diam-diam (A4): field ini tidak
  // lagi berpengaruh sejak Router A, dan tab lama tidak boleh gagal simpan.
  return {
    ...current,
    mode,
    manual,
    routes: {
      ...current.routes,
      // Klien lama yang tidak mengirim autoApprove tidak boleh mematikan
      // sakelar yang sudah dinyalakan admin: pertahankan nilai sekarang.
      [provider]: {
        enabled,
        limit,
        priority,
        quote,
        credit,
        autoApprove:
          autoApprove ?? current.routes[provider]?.autoApprove ?? false,
      },
    },
  };
}
export function routeSummary(control, jobs) {
  return Object.entries(control.routes).map(([id, route]) => ({
    id,
    label: routeNames[id],
    catalogModel: profiles.find((m) => m.provider === id)?.id ?? null,
    ...route,
    contractReady: id === "aiide" || profiles.some((m) => m.provider === id),
    pending: jobs.filter((j) => providerOf(j) === id && j.status === "waiting")
      .length,
    running: jobs.filter((j) => providerOf(j) === id && usesSlot(j)).length,
  }));
}
export function queueInfo(j, jobs, route) {
  if (j.status !== "waiting") return {};
  const channel = jobs.filter((other) => providerOf(other) === providerOf(j));
  const position =
    channel.filter((other) => other.status === "waiting").indexOf(j) + 1;
  const samples = channel
    .filter((x) => x.model === j.model && x.status === "ready" && x.sentAt)
    .slice(-20)
    .map((x) => Date.parse(x.updatedAt) - Date.parse(x.sentAt))
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  const etaSeconds =
    samples.length >= 3
      ? Math.ceil(
          (samples[Math.floor(samples.length / 2)] *
            Math.ceil(position / route.limit)) /
            1000,
        )
      : null;
  return {
    position,
    etaSeconds: route.enabled ? etaSeconds : null,
    routePaused: !route.enabled,
  };
}
export function modelProvider(id) {
  return profiles.find((m) => m.id === id)?.provider ?? "aiide";
}
