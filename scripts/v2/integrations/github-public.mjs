import { PROFESSIONAL_PROFILE, STATIC_PROJECTS } from "../data.mjs";

const API_ROOT = "https://api.github.com";
const CACHE_PREFIX = "sv7:github-public:v2:";
const CACHE_TTL_MS = 15 * 60 * 1000;

function cleanBio(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .replace(/(?:\s*\|\s*)+$/, "")
    .trim() || PROFESSIONAL_PROFILE.fallbackBio;
}

function readCache(storage, key) {
  try {
    const cached = JSON.parse(storage?.getItem(`${CACHE_PREFIX}${key}`) ?? "null");
    return cached && Date.now() - cached.savedAt < CACHE_TTL_MS ? cached.value : null;
  } catch {
    return null;
  }
}

function writeCache(storage, key, value) {
  try {
    storage?.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify({ savedAt: Date.now(), value }));
  } catch {
    // The public-data fallback does not depend on browser storage.
  }
}

async function requestJson(path, options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") throw new Error("fetch indisponível");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 4000);
  try {
    const response = await fetchImpl(`${API_ROOT}${path}`, {
      signal: controller.signal,
      credentials: "omit",
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) throw new Error(`GitHub API ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadPublicProfile(options = {}) {
  const storage = options.storage ?? globalThis.sessionStorage;
  const cached = readCache(storage, "profile");
  if (cached) return { ...cached, bio: cleanBio(cached.bio) };

  try {
    const data = await requestJson(`/users/${encodeURIComponent(PROFESSIONAL_PROFILE.login)}`, options);
    const profile = {
      login: data.login || PROFESSIONAL_PROFILE.login,
      name: data.name || PROFESSIONAL_PROFILE.fallbackName,
      bio: cleanBio(data.bio),
      avatarUrl: /^https:\/\/avatars\.githubusercontent\.com\//.test(data.avatar_url || "") ? data.avatar_url : null,
      htmlUrl: /^https:\/\/github\.com\//.test(data.html_url || "") ? data.html_url : `https://github.com/${PROFESSIONAL_PROFILE.login}`,
    };
    writeCache(storage, "profile", profile);
    return profile;
  } catch {
    return {
      login: PROFESSIONAL_PROFILE.login,
      name: PROFESSIONAL_PROFILE.fallbackName,
      bio: PROFESSIONAL_PROFILE.fallbackBio,
      avatarUrl: PROFESSIONAL_PROFILE.avatarUrl || null,
      htmlUrl: `https://github.com/${PROFESSIONAL_PROFILE.login}`,
    };
  }
}

export async function loadPublicProjects(options = {}) {
  const storage = options.storage ?? globalThis.sessionStorage;
  const cached = readCache(storage, "projects");
  if (cached) return cached;

  try {
    const repositories = await requestJson(`/users/${encodeURIComponent(PROFESSIONAL_PROFILE.login)}/repos?per_page=100&sort=updated`, options);
    const projects = repositories
      .filter((repo) => !repo.fork && !repo.archived && String(repo.name || "").toLowerCase() !== PROFESSIONAL_PROFILE.login.toLowerCase())
      .map((repo) => ({
        slug: String(repo.name || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, ""),
        title: repo.name || "",
        description: repo.description || "",
        language: repo.language || "",
        url: /^https:\/\/github\.com\//.test(repo.html_url || "") ? repo.html_url : "",
        homepage: /^https:\/\//.test(repo.homepage || "") ? repo.homepage : "",
        updatedAt: repo.updated_at || "",
        featured: false,
      }))
      .filter((project) => project.slug && project.title && project.url);
    writeCache(storage, "projects", projects);
    return projects;
  } catch {
    return [...STATIC_PROJECTS];
  }
}
