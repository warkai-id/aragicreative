export function feedbackCode(data, status, { terminalRender = false } = {}) {
  const err =
    data?.data?.data?.error ?? data?.data?.error ?? data?.error ?? data;
  const hint = [
    err?.code,
    err?.message,
    err?.detail,
    data?.fail_reason,
    data?.failure_reason,
    data?.data?.fail_reason,
    data?.data?.failure_reason,
    data?.message,
    typeof err === "string" ? err : "",
  ].join(" ");
  if (terminalRender && /所选模型对音频总时长有限制[，,]\s*当前音频已超过上限/u.test(hint))
    return "VIDEO_PROVIDER_AUDIO_DURATION_REJECTED";
  if (terminalRender && /视频生成超时/i.test(hint))
    return "VIDEO_PROVIDER_RENDER_TIMEOUT";
  if (/content.?policy|moderation|内容审核|违规/i.test(hint))
    return "VIDEO_CONTENT_POLICY";
  if (
    /(reference|素材|参考).*(unreachable|fetch failed|下载失败|无法访问)/i.test(
      hint,
    )
  )
    return "VIDEO_REFERENCE_UNAVAILABLE";
  if (/balance|insufficient.credit|余额不足/i.test(hint) || status === 402)
    return "VIDEO_BALANCE";
  if (/duration|时长/i.test(hint) && /reference|参考/i.test(hint))
    return "VIDEO_REFERENCE_DURATION";
  if (status === 401 || status === 403) return "VIDEO_ACCESS";
  if (status === 429) return "VIDEO_RATE_LIMIT";
  if (
    /invalid.?parameter|invalid.request|参数/i.test(hint) ||
    status === 400 ||
    status === 422
  )
    return "AIIDE_INVALID_PARAMETER";
  return "VIDEO_PROVIDER_FAILED";
}
export function providerProgress(value) {
  if (
    typeof value !== "number" &&
    !(typeof value === "string" && /^\d{1,3}(?:\.\d+)?%?$/.test(value))
  )
    return null;
  const n = Number(String(value).replace("%", ""));
  return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : null;
}

export function retryDelay(headers) {
  const v = headers?.get("retry-after");
  if (!v) return 0;
  const ms = /^\d+$/.test(v) ? Number(v) * 1000 : Date.parse(v) - Date.now();
  return Number.isFinite(ms) ? Math.max(0, ms) : 0;
}
