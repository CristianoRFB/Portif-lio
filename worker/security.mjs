const encoder = new TextEncoder();
export const SESSION_TTL_SECONDS = 30 * 60;

export function normalizeChallengeInput(value) {
  return String(value ?? "").normalize("NFC").trim().toLocaleLowerCase("pt-BR");
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64Url(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid encoding");
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0));
}

export function sessionConfigured(env) {
  return typeof env.SESSION_SECRET === "string" && env.SESSION_SECRET.length >= 32;
}

async function signingKey(secret) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signToken(payload, secret) {
  const serialized = base64Url(encoder.encode(JSON.stringify(payload)));
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await signingKey(secret), encoder.encode(serialized)));
  return `${serialized}.${base64Url(signature)}`;
}

export async function verifyToken(token, secret, now = Math.floor(Date.now() / 1000)) {
  if (!token || token.length > 1024 || typeof secret !== "string" || secret.length < 32) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payload, signature] = parts;
    if (!(await crypto.subtle.verify("HMAC", await signingKey(secret), decodeBase64Url(signature), encoder.encode(payload)))) return null;
    const parsed = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload)));
    if (parsed.v !== 1 || !Number.isSafeInteger(parsed.iat) || !Number.isSafeInteger(parsed.exp)) return null;
    if (parsed.iat > now + 5 || parsed.exp <= now || parsed.exp - parsed.iat > 24 * 60 * 60) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readCookie(request, name) {
  const cookie = request.headers.get("Cookie") ?? "";
  if (cookie.length > 8192) return null;
  const matches = cookie.split(";").map((part) => part.trim()).filter((part) => part.startsWith(`${name}=`));
  return matches.length === 1 ? matches[0].slice(name.length + 1) : null;
}

export function resourceCookieName(resourceId) {
  return `__Host-svetke_${resourceId}`;
}

export function secureCookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

export function isSameOriginMutation(request) {
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  return origin === new URL(request.url).origin && (!fetchSite || fetchSite === "same-origin" || fetchSite === "none");
}

export async function readJsonBody(request, maximumBytes = 8192) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type") ?? "")) {
    return { error: "unsupported_media_type", status: 415 };
  }
  const declared = Number(request.headers.get("Content-Length"));
  if (declared > maximumBytes) return { error: "body_too_large", status: 413 };
  if (!request.body) return { error: "invalid_request", status: 400 };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximumBytes) {
        await reader.cancel();
        return { error: "body_too_large", status: 413 };
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") return { error: "invalid_request", status: 400 };
    return { value: parsed };
  } catch {
    return { error: "invalid_request", status: 400 };
  } finally {
    reader.releaseLock();
  }
}

export function safeHttpsUrl(value, hosts = null) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password && (!hosts || hosts.includes(parsed.hostname)) ? parsed.href : null;
  } catch {
    return null;
  }
}
