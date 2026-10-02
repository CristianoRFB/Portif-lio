export async function requestApi(path, options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function" || !String(path).startsWith("/api/")) return { ok: false, code: "unavailable" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 6000);
  try {
    const response = await fetchImpl(path, {
      method: options.method ?? "GET",
      credentials: "same-origin",
      mode: "same-origin",
      signal: controller.signal,
      headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}) },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
    const payload = await response.json();
    return response.ok && payload?.ok !== false ? { ...payload, ok: true } : { ok: false, code: payload?.code || "unavailable", status: response.status };
  } catch {
    return { ok: false, code: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}
