import { professionalContent } from "./content/professional.mjs";
import { BUILD_INFO } from "./generated-build.mjs";
import { EDGE_CHALLENGES, EDGE_POLICIES, challengeConfigured, normalizeSource } from "./policy.mjs";
import { SESSION_TTL_SECONDS, constantTimeEqual, isSameOriginMutation, normalizeChallengeInput, readCookie, readJsonBody, resourceCookieName, safeHttpsUrl, secureCookie, sessionConfigured, sha256Hex, signToken, verifyToken } from "./security.mjs";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Vary": "Cookie, Origin",
};
const integrationCache = new Map();
const enabled = (value) => value === true || value === "true";

function json(value, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(value), { status, headers: { ...JSON_HEADERS, ...extraHeaders } });
}

function failure(code, status = 503, extraHeaders = {}) {
  return json({ ok: false, code }, status, extraHeaders);
}

function sourceFrom(url, body = null) {
  return normalizeSource(body?.source ?? url.searchParams.get("source") ?? "direct");
}

export async function hasResourceGrant(request, env, resourceId) {
  const challenge = EDGE_CHALLENGES[resourceId];
  if (!challengeConfigured(env, resourceId)) return false;
  const token = readCookie(request, resourceCookieName(resourceId));
  const payload = await verifyToken(token, env.SESSION_SECRET);
  return Boolean(payload && payload.r === resourceId && payload.c === challenge.id && payload.exp - payload.iat <= SESSION_TTL_SECONDS);
}

async function canReadResource(request, env, source, resourceId) {
  const access = EDGE_POLICIES[source]?.[resourceId];
  if (access === "HIDDEN" || !access) return false;
  return access === "OPEN" || (access === "LOCK" && await hasResourceGrant(request, env, resourceId));
}

async function rateLimit(request, env, binding, scope) {
  if (!env[binding]?.limit) return failure("unavailable");
  try {
    // Anonymous requests have no account identity. Hash the edge-provided address; never store or log it.
    const address = request.headers.get("CF-Connecting-IP") ?? "local-development";
    const key = `${scope}:${await sha256Hex(address)}`;
    const { success } = await env[binding].limit({ key });
    return success ? null : failure("rate_limited", 429, { "Retry-After": "60" });
  } catch {
    return failure("unavailable");
  }
}

function methodGuard(request, allowed) {
  return allowed.includes(request.method) ? null : failure("method_not_allowed", 405, { Allow: allowed.join(", ") });
}

async function session(request, env, url) {
  const source = sourceFrom(url);
  if (!source) return failure("invalid_source", 400);
  const configured = Object.fromEntries(Object.keys(EDGE_CHALLENGES).map((resource) => [resource, challengeConfigured(env, resource) && EDGE_POLICIES[source][resource] === "LOCK"]));
  const grants = {};
  for (const resource of Object.keys(EDGE_CHALLENGES)) grants[resource] = configured[resource] && await hasResourceGrant(request, env, resource);
  return json({
    ok: true,
    configured,
    grants,
    contact: { available: source === "professional" && enabled(env.CONTACT_ENABLED) && Boolean(env.DB?.prepare && env.CONTACT_LIMITER?.limit) },
    counter: { available: enabled(env.COUNTER_ENABLED) && Boolean(env.DB?.prepare && env.PUBLIC_API_LIMITER?.limit && sessionConfigured(env)) },
    lanyard: { available: source !== "professional" && enabled(env.LANYARD_ENABLED) && /^\d{17,20}$/.test(env.LANYARD_USER_ID ?? "") },
  });
}

async function challenge(request, env, url, resourceId) {
  const definition = EDGE_CHALLENGES[resourceId];
  if (!definition) return failure("not_found", 404);
  if (!isSameOriginMutation(request)) return failure("origin_rejected", 403);
  const limited = await rateLimit(request, env, "CHALLENGE_LIMITER", `challenge:${resourceId}`);
  if (limited) return limited;
  const body = await readJsonBody(request, 1024);
  if (body.error) return failure(body.error, body.status);
  const source = sourceFrom(url, body.value);
  if (!source || !definition.allowedSources.includes(source) || EDGE_POLICIES[source][resourceId] !== "LOCK") return failure("resource_unavailable", 404);
  if (!challengeConfigured(env, resourceId)) return failure("unavailable");
  if (typeof body.value.answer !== "string" || body.value.answer.length > 256) return failure("invalid_request", 400);
  const candidate = normalizeChallengeInput(body.value.answer);
  if (!candidate) return failure("invalid_request", 400);
  const digest = await sha256Hex(`${env[`${definition.secretPrefix}_SALT`]}:${candidate}`);
  if (!constantTimeEqual(digest, env[`${definition.secretPrefix}_DIGEST`].toLowerCase())) return failure("incorrect_answer", 403);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + SESSION_TTL_SECONDS;
  const token = await signToken({ v: 1, r: resourceId, c: definition.id, iat: now, exp: expiresAt }, env.SESSION_SECRET);
  return json({ ok: true, resourceId, granted: true, expiresAt }, 200, { "Set-Cookie": secureCookie(resourceCookieName(resourceId), token, SESSION_TTL_SECONDS) });
}

function destination(env, resourceId) {
  const catalog = professionalContent.resources ?? {};
  if (resourceId === "github") return safeHttpsUrl(catalog.github?.href ?? professionalContent.profile?.htmlUrl, ["github.com"]);
  if (resourceId === "linkedin") return safeHttpsUrl(catalog.linkedin?.href, ["www.linkedin.com", "linkedin.com"]);
  if (resourceId === "discord") return safeHttpsUrl(env.DISCORD_URL, ["discord.gg", "discord.com"]);
  if (resourceId === "curriculum") {
    const href = env.CURRICULUM_URL ?? catalog.curriculum?.href;
    return safeHttpsUrl(href);
  }
  return null;
}

async function resource(request, env, url, resourceId) {
  const source = sourceFrom(url);
  if (!source) return failure("invalid_source", 400);
  const access = EDGE_POLICIES[source][resourceId];
  if (!access || access === "HIDDEN") return failure("not_found", 404);
  if (!(await canReadResource(request, env, source, resourceId))) return failure("locked", 403);
  const projectSlug = url.searchParams.get("project");
  if (projectSlug && resourceId !== "github") return failure("not_found", 404);
  const project = projectSlug ? (professionalContent.projects ?? []).find((entry) => entry.slug === projectSlug) : null;
  if (projectSlug && !project) return failure("not_found", 404);
  const href = project ? validGithubRepositoryUrl(project.url) : destination(env, resourceId);
  return href ? json({ ok: true, resourceId, href }) : failure("unavailable");
}

async function upstreamJson(url, env) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const fetchImpl = env.FETCH ?? globalThis.fetch.bind(globalThis);
    const response = await fetchImpl(url, {
      signal: controller.signal,
      redirect: "manual",
      headers: { Accept: "application/json", "User-Agent": "SVETKESEVEN-Public-Portfolio", "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (!response.ok) throw new Error("Upstream unavailable");
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function validGithubRepositoryUrl(value) {
  const safe = safeHttpsUrl(value, ["github.com"]);
  if (!safe) return null;
  const path = new URL(safe).pathname.split("/").filter(Boolean);
  return path.length >= 2 ? safe : null;
}

async function githubIntegration(request, env, url) {
  const source = sourceFrom(url);
  if (!source) return failure("invalid_source", 400);
  if (!(await canReadResource(request, env, source, "github"))) return failure("locked", 403);
  const limited = await rateLimit(request, env, "PUBLIC_API_LIMITER", "github");
  if (limited) return limited;
  const login = env.GITHUB_USERNAME ?? professionalContent.profile?.login;
  if (!/^[a-zA-Z0-9-]{1,39}$/.test(login ?? "")) return failure("unavailable");
  const cacheKey = `github:${login}`;
  const cached = integrationCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < 5 * 60 * 1000) return json(cached.value);
  try {
    const [profileRaw, repos, events] = await Promise.all([
      upstreamJson(`https://api.github.com/users/${encodeURIComponent(login)}`, env),
      upstreamJson(`https://api.github.com/users/${encodeURIComponent(login)}/repos?per_page=100&sort=updated`, env),
      upstreamJson(`https://api.github.com/users/${encodeURIComponent(login)}/events/public?per_page=30`, env).catch(() => []),
    ]);
    if (!Array.isArray(repos)) throw new Error("Invalid upstream");
    const knownProjects = professionalContent.projects ?? [];
    const profile = {
      login: String(profileRaw.login ?? login).slice(0, 39),
      name: String(profileRaw.name ?? professionalContent.profile?.name ?? "").slice(0, 120),
      bio: String(profileRaw.bio ?? professionalContent.profile?.bio ?? "").replace(/(?:\s*\|\s*)+$/, "").trim().slice(0, 500),
      avatarUrl: safeHttpsUrl(profileRaw.avatar_url, ["avatars.githubusercontent.com"]),
      htmlUrl: safeHttpsUrl(profileRaw.html_url, ["github.com"]),
    };
    const projects = knownProjects.map((project) => {
      const found = repos.find((repo) => !repo.private && !repo.fork && String(repo.full_name ?? "").toLowerCase() === String(project.repository ?? "").toLowerCase());
      return found ? { ...project, description: project.description || String(found.description ?? "").slice(0, 2000), language: project.language || String(found.language ?? ""), updatedAt: found.updated_at ?? "" } : { ...project };
    });
    const names = new Set(knownProjects.map((project) => String(project.repository ?? "").toLowerCase()));
    const event = Array.isArray(events) ? events.find((item) => item.public === true && names.has(String(item.repo?.name ?? "").toLowerCase()) && Number.isFinite(Date.parse(item.created_at))) : null;
    const typeLabels = { PushEvent: "Atualização de código", CreateEvent: "Novo recurso no repositório", ReleaseEvent: "Release publicada", PullRequestEvent: "Pull request", IssuesEvent: "Issue", IssueCommentEvent: "Discussão no projeto", PullRequestReviewEvent: "Revisão de código" };
    const activity = event && typeLabels[event.type] ? { repository: String(event.repo.name), title: typeLabels[event.type], type: event.type, occurredAt: event.created_at, url: validGithubRepositoryUrl(`https://github.com/${event.repo.name}`) } : null;
    const value = { ok: true, available: true, profile, projects, activity };
    integrationCache.set(cacheKey, { savedAt: Date.now(), value });
    return json(value);
  } catch {
    return failure("upstream_unavailable", 502);
  }
}

async function lanyardIntegration(request, env, url) {
  const source = sourceFrom(url);
  if (!source) return failure("invalid_source", 400);
  if (source === "professional") return failure("not_found", 404);
  if (!enabled(env.LANYARD_ENABLED) || !/^\d{17,20}$/.test(env.LANYARD_USER_ID ?? "")) return failure("unavailable");
  const limited = await rateLimit(request, env, "PUBLIC_API_LIMITER", "lanyard");
  if (limited) return limited;
  try {
    const payload = await upstreamJson(`https://api.lanyard.rest/v1/users/${env.LANYARD_USER_ID}`, env);
    if (!payload.success || !payload.data) return failure("upstream_unavailable", 502);
    const data = payload.data;
    const status = ["online", "idle", "dnd", "offline"].includes(data.discord_status) ? data.discord_status : "offline";
    const game = Array.isArray(data.activities) ? data.activities.find((item) => item.type === 0 && typeof item.name === "string" && item.name.trim()) : null;
    const raw = data.spotify;
    const imageUrl = safeHttpsUrl(raw?.album_art_url, ["i.scdn.co"]);
    const track = /^[a-zA-Z0-9]{22}$/.test(raw?.track_id ?? "") ? raw.track_id : null;
    const spotify = data.listening_to_spotify === true && imageUrl && track && raw.song && raw.artist ? { title: String(raw.song).slice(0, 200), artist: String(raw.artist).slice(0, 200), album: String(raw.album ?? "").slice(0, 200), imageUrl, trackUrl: `https://open.spotify.com/track/${track}`, isListening: true } : null;
    return json({ ok: true, available: true, status, activity: game ? { name: game.name.slice(0, 150), type: 0 } : null, spotify });
  } catch {
    return failure("upstream_unavailable", 502);
  }
}

async function counter(request, env, url) {
  if (!enabled(env.COUNTER_ENABLED) || !env.DB?.prepare || !sessionConfigured(env)) return failure("unavailable");
  const limited = await rateLimit(request, env, "PUBLIC_API_LIMITER", "counter");
  if (limited) return limited;
  try {
    if (request.method === "GET") {
      const record = await env.DB.prepare("SELECT visits FROM site_counter WHERE id = ?").bind("portfolio").first();
      const visits = record === null ? 0 : Number(record?.visits);
      return Number.isSafeInteger(visits) && visits >= 0 ? json({ ok: true, visits }) : failure("unavailable");
    }
    if (!isSameOriginMutation(request)) return failure("origin_rejected", 403);
    const body = await readJsonBody(request, 1024);
    if (body.error) return failure(body.error, body.status);
    if (!sourceFrom(url, body.value)) return failure("invalid_source", 400);
    const existing = await verifyToken(readCookie(request, "__Host-svetke_visit"), env.SESSION_SECRET);
    if (existing?.r === "visit") {
      const record = await env.DB.prepare("SELECT visits FROM site_counter WHERE id = ?").bind("portfolio").first();
      const visits = record === null ? 0 : Number(record?.visits);
      return Number.isSafeInteger(visits) && visits >= 0 ? json({ ok: true, visits, counted: false }) : failure("unavailable");
    }
    const record = await env.DB.prepare("INSERT INTO site_counter (id, visits) VALUES (?, 1) ON CONFLICT(id) DO UPDATE SET visits = visits + 1 RETURNING visits").bind("portfolio").first();
    const visits = Number(record?.visits);
    if (!Number.isSafeInteger(visits) || visits < 1) return failure("unavailable");
    const now = Math.floor(Date.now() / 1000);
    const token = await signToken({ v: 1, r: "visit", iat: now, exp: now + 86400 }, env.SESSION_SECRET);
    return json({ ok: true, visits, counted: true }, 200, { "Set-Cookie": secureCookie("__Host-svetke_visit", token, 86400) });
  } catch {
    return failure("unavailable");
  }
}

async function contact(request, env, url) {
  if (!isSameOriginMutation(request)) return failure("origin_rejected", 403);
  if (!enabled(env.CONTACT_ENABLED) || !env.DB?.prepare) return failure("unavailable");
  const limited = await rateLimit(request, env, "CONTACT_LIMITER", "contact");
  if (limited) return limited;
  const body = await readJsonBody(request, 8192);
  if (body.error) return failure(body.error, body.status);
  if (sourceFrom(url, body.value) !== "professional") return failure("not_found", 404);
  const { name, email, message, website = "" } = body.value;
  if (typeof website !== "string" || website.trim()) return failure("invalid_request", 400);
  if (typeof name !== "string" || typeof email !== "string" || typeof message !== "string") return failure("invalid_request", 400);
  const cleanName = name.normalize("NFC").trim();
  const cleanEmail = email.trim();
  const cleanMessage = message.normalize("NFC").trim();
  if (cleanName.length < 2 || cleanName.length > 100 || /[\u0000-\u001f\u007f]/.test(cleanName) || cleanEmail.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(cleanEmail) || cleanMessage.length < 10 || cleanMessage.length > 3000 || /[\u0000\u007f]/.test(cleanMessage)) return failure("invalid_request", 400);
  try {
    const id = crypto.randomUUID();
    const result = await env.DB.prepare("INSERT INTO contact_messages (id, name, email, message) VALUES (?, ?, ?, ?)").bind(id, cleanName, cleanEmail, cleanMessage).run();
    if (result?.success !== true) return failure("unavailable");
    return json({ ok: true, received: true }, 201);
  } catch {
    return failure("unavailable");
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!path.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      if (path === "/api/version") return methodGuard(request, ["GET"]) ?? json({ ok: true, ...BUILD_INFO });
      if (path === "/api/session") return methodGuard(request, ["GET"]) ?? await session(request, env, url);
      if (path === "/api/content/professional") {
        const method = methodGuard(request, ["GET"]);
        if (method) return method;
        if (sourceFrom(url) !== "professional") return failure("not_found", 404);
        return json({ ok: true, ...professionalContent });
      }
      if (/^\/api\/challenge\/[a-z]+$/.test(path)) return methodGuard(request, ["POST"]) ?? await challenge(request, env, url, path.split("/").at(-1));
      if (/^\/api\/resource\/[a-z]+$/.test(path)) return methodGuard(request, ["GET"]) ?? await resource(request, env, url, path.split("/").at(-1));
      if (path === "/api/integrations/github") return methodGuard(request, ["GET"]) ?? await githubIntegration(request, env, url);
      if (path === "/api/integrations/lanyard") return methodGuard(request, ["GET"]) ?? await lanyardIntegration(request, env, url);
      if (path === "/api/integrations/youtube") return methodGuard(request, ["GET"]) ?? failure("unavailable");
      if (path === "/api/counter") return methodGuard(request, ["GET", "POST"]) ?? await counter(request, env, url);
      if (path === "/api/contact") return methodGuard(request, ["POST"]) ?? await contact(request, env, url);
      return failure("not_found", 404);
    } catch {
      // Exceptions and candidate answers are never logged or returned to visitors.
      return failure("unavailable");
    }
  },
};
