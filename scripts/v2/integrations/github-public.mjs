import { ACCESS, AUDIENCE_POLICIES, ENTRY_SOURCES } from "../data.mjs";
import { resolveProjects } from "../content-resolver.mjs";

const PROFILE_FALLBACK = Object.freeze({ name: "", bio: "", avatarUrl: null, htmlUrl: null });

function sourceContext(value = "professional") {
  const source = ENTRY_SOURCES[String(value).toLowerCase()];
  return source ? { source: source.id.toLowerCase(), policy: AUDIENCE_POLICIES[source.policyId] } : null;
}

function safeHttpsUrl(value, hosts = []) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password && (!hosts.length || hosts.includes(parsed.hostname)) ? parsed.href : "";
  } catch { return ""; }
}

function cleanText(value, limit = 600) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";
}

function cleanBio(value) {
  return cleanText(value).replace(/(?:\s*\|\s*)+$/, "").trim();
}

async function requestJson(path, options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") throw new Error("unavailable");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 4000);
  try {
    const response = await fetchImpl(path, {
      signal: controller.signal,
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error("unavailable");
    const data = await response.json();
    if (data?.ok !== true) throw new Error("unavailable");
    return data;
  } finally { clearTimeout(timeout); }
}

export async function loadPublicProfile(options = {}) {
  const context = sourceContext(options.source);
  if (!context?.policy.integrations.github) return null;
  try {
    const payload = await requestJson(`/api/content/professional?source=${context.source}`, options);
    const profile = payload.profile;
    return {
      login: cleanText(profile?.login, 80),
      name: cleanText(profile?.name, 160),
      bio: cleanBio(profile?.bio),
      avatarUrl: safeHttpsUrl(profile?.avatarUrl, ["avatars.githubusercontent.com"]) || null,
      htmlUrl: safeHttpsUrl(profile?.htmlUrl, ["github.com"]) || null,
    };
  } catch { return { ...PROFILE_FALLBACK }; }
}

export async function loadPublicProjects(options = {}) {
  const context = sourceContext(options.source);
  if (!context?.policy.integrations.github) return resolveProjects();
  try {
    const payload = await requestJson(`/api/content/professional?source=${context.source}`, options);
    return resolveProjects(payload.projects);
  } catch { return resolveProjects(); }
}

export async function loadProfessionalResources(options = {}) {
  const context = sourceContext(options.source);
  if (!context) return {};
  const resourceHosts = { github: ["github.com"], linkedin: ["www.linkedin.com", "linkedin.com"], discord: ["discord.gg", "discord.com"], curriculum: [] };
  const entries = await Promise.all(Object.keys(resourceHosts).map(async (resourceId) => {
    if (context.policy.resources[resourceId]?.access === ACCESS.HIDDEN) return null;
    try {
      const payload = await requestJson(`/api/resource/${resourceId}?source=${context.source}`, options);
      const href = safeHttpsUrl(payload.href, resourceHosts[resourceId]);
      return href ? [resourceId, href] : null;
    } catch { return null; }
  }));
  return Object.fromEntries(entries.filter(Boolean));
}

export async function loadGithubActivity(options = {}) {
  const context = sourceContext(options.source);
  if (!context?.policy.integrations.github) return null;
  try {
    const payload = await requestJson(`/api/integrations/github?source=${context.source}`, options);
    const activity = payload.activity;
    const url = safeHttpsUrl(activity?.url, ["github.com"]);
    const occurredAt = typeof activity?.occurredAt === "string" && Number.isFinite(Date.parse(activity.occurredAt)) ? activity.occurredAt : "";
    const title = cleanText(activity?.title, 120);
    if (!url || !occurredAt || !title) return null;
    return { title, repository: cleanText(activity.repository, 160), type: cleanText(activity.type, 80), url, occurredAt };
  } catch { return null; }
}
