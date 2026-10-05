import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { ACCESS, AUDIENCE_POLICIES, CHALLENGE_CONFIG, ENTRY_SOURCES, LANYARD_CONFIG, RESOURCE_CATALOG } from "../scripts/v2/data.mjs";
import { resolveRoute, routeFor } from "../scripts/v2/access-router.mjs";
import { resolveAbout, resolveIdentity, resolveProjects, resolveSkills } from "../scripts/v2/content-resolver.mjs";
import { getResourceAccess, listVisibleResources, mayOpenGate } from "../scripts/v2/permission-engine.mjs";
import { resolveNavigation, resolvePage } from "../scripts/v2/navigation-resolver.mjs";
import { normalizeChallengeInput, validateChallenge } from "../scripts/v2/challenge-manager.mjs";
import { createUnlockStore } from "../scripts/v2/unlock-store.mjs";
import { chooseQuality, degradeQuality, profileDevice } from "../scripts/v2/performance-manager.mjs";
import { loadPublicProfile, loadPublicProjects } from "../scripts/v2/integrations/github-public.mjs";
import { loadSpotifyActivity } from "../scripts/v2/integrations/lanyard.mjs";
import worker from "../worker/index.mjs";
import { professionalContent } from "../worker/content/professional.mjs";
import { sha256Hex } from "../worker/security.mjs";

class MemoryStorage {
  #values = new Map();
  reads = 0;
  writes = 0;
  getItem(key) { this.reads++; return this.#values.get(key) ?? null; }
  setItem(key, value) { this.writes++; this.#values.set(key, String(value)); }
}

const fixtureOrigin = "https://architecture.example";
const allowLimit = { limit: async () => ({ success: true }) };
const baseEdgeEnv = { CHALLENGE_LIMITER: allowLimit, CONTACT_LIMITER: allowLimit, PUBLIC_API_LIMITER: allowLimit };
function browserFixture(env = baseEdgeEnv) {
  let cookie = "";
  const calls = [];
  return {
    calls,
    fetchImpl: async (path, options = {}) => {
      calls.push({ path, options });
      const request = new Request(`${fixtureOrigin}${path}`, {
        ...options,
        headers: { ...options.headers, Origin: fixtureOrigin, ...(cookie ? { Cookie: cookie } : {}) },
      });
      const response = await worker.fetch(request, env);
      const issued = response.headers.get("Set-Cookie");
      if (issued) cookie = issued.split(";")[0];
      return response;
    },
  };
}

test("Discord and TikTok remain distinct sources sharing PERSONAL policy", () => {
  assert.equal(ENTRY_SOURCES.discord.id, "DISCORD");
  assert.equal(ENTRY_SOURCES.tiktok.id, "TIKTOK");
  assert.notEqual(ENTRY_SOURCES.discord.id, ENTRY_SOURCES.tiktok.id);
  assert.equal(ENTRY_SOURCES.discord.policyId, "PERSONAL");
  assert.equal(ENTRY_SOURCES.tiktok.policyId, "PERSONAL");
  assert.equal(ENTRY_SOURCES.instagram.policyId, "HYBRID");
  assert.equal(ENTRY_SOURCES.professional.policyId, "PROFESSIONAL");
});

test("resource matrix preserves OPEN, LOCK, and HIDDEN semantics", () => {
  for (const policyId of ["PERSONAL", "HYBRID"]) {
    assert.equal(getResourceAccess(policyId, "github").access, ACCESS.LOCK);
    assert.equal(getResourceAccess(policyId, "games").access, ACCESS.OPEN);
    assert.equal(getResourceAccess(policyId, "curriculum").access, ACCESS.HIDDEN);
  }
  assert.equal(getResourceAccess("PERSONAL", "linkedin").access, ACCESS.HIDDEN);
  assert.equal(getResourceAccess("PERSONAL", "discord").access, ACCESS.OPEN);
  assert.equal(getResourceAccess("HYBRID", "discord").access, ACCESS.LOCK);
  assert.equal(getResourceAccess("HYBRID", "linkedin").access, ACCESS.OPEN);
  assert.equal(getResourceAccess("HYBRID", "curriculum").access, ACCESS.HIDDEN);
  assert.equal(getResourceAccess("PROFESSIONAL", "github").access, ACCESS.OPEN);
  assert.equal(getResourceAccess("PROFESSIONAL", "linkedin").access, ACCESS.OPEN);
  assert.equal(getResourceAccess("PROFESSIONAL", "curriculum").access, ACCESS.OPEN);
  assert.equal(getResourceAccess("PROFESSIONAL", "games").access, ACCESS.HIDDEN);
  assert.equal(getResourceAccess("PROFESSIONAL", "discord").access, ACCESS.HIDDEN);
});

test("every entry source matches its required audience permission matrix", () => {
  const checks = [
    ["discord", "linkedin", ACCESS.HIDDEN],
    ["discord", "github", ACCESS.LOCK],
    ["discord", "games", ACCESS.OPEN],
    ["tiktok", "linkedin", ACCESS.HIDDEN],
    ["tiktok", "github", ACCESS.LOCK],
    ["instagram", "linkedin", ACCESS.OPEN],
    ["instagram", "github", ACCESS.LOCK],
    ["instagram", "discord", ACCESS.LOCK],
    ["professional", "github", ACCESS.OPEN],
    ["professional", "linkedin", ACCESS.OPEN],
    ["professional", "curriculum", ACCESS.OPEN],
    ["professional", "games", ACCESS.HIDDEN],
    ["professional", "discord", ACCESS.HIDDEN],
  ];

  for (const [sourceKey, resourceId, expectedAccess] of checks) {
    const source = ENTRY_SOURCES[sourceKey];
    assert.equal(getResourceAccess(source.policyId, resourceId).access, expectedAccess, `${source.id} -> ${resourceId}`);
  }
  assert.notEqual(ENTRY_SOURCES.discord.id, ENTRY_SOURCES.tiktok.id);
  assert.equal(ENTRY_SOURCES.discord.policyId, ENTRY_SOURCES.tiktok.policyId);
});

test("HIDDEN resources are absent and never open a gate", () => {
  const ids = ["github", "linkedin", "discord", "steam", "games", "curriculum"];
  const professionalIds = listVisibleResources("PROFESSIONAL", ids).map((item) => item.resourceId);
  assert.deepEqual(professionalIds, ["github", "linkedin", "curriculum"]);
  assert.equal(mayOpenGate("PROFESSIONAL", "discord"), false);
  assert.equal(mayOpenGate("PERSONAL", "linkedin"), false);
  assert.equal(mayOpenGate("PERSONAL", "github"), true);
  assert.equal(mayOpenGate("HYBRID", "discord"), true);
  assert.equal(RESOURCE_CATALOG.discord.href, null);
});

test("LOCK grants unlock only the matching resource and challenge", async () => {
  const maliciousStorage = new MemoryStorage();
  maliciousStorage.setItem("sv7:unlock:v2", JSON.stringify({ github: "CHALLENGE_GITHUB", discord: "CHALLENGE_DISCORD_INSTAGRAM", unlockAll: true }));
  const store = createUnlockStore(maliciousStorage);
  assert.equal(getResourceAccess("PERSONAL", "github", store).access, ACCESS.LOCK);
  assert.equal(store.grant("discord", "CHALLENGE_GITHUB"), false);
  assert.equal(store.grant("github", "CHALLENGE_DISCORD_INSTAGRAM"), false);
  assert.equal(store.grant("github", "CHALLENGE_GITHUB"), true);
  assert.equal(getResourceAccess("PERSONAL", "github", store).access, ACCESS.OPEN);
  assert.equal((await browserFixture().fetchImpl("/api/resource/github?source=discord")).status, 403, "a memory grant must never authorize the Worker");
  assert.equal(getResourceAccess("HYBRID", "discord", store).access, ACCESS.LOCK);
  assert.equal(store.isUnlocked("discord", "CHALLENGE_GITHUB"), false);
  assert.deepEqual(store.snapshot(), { github: "CHALLENGE_GITHUB" });
  assert.equal(maliciousStorage.reads, 0);
  assert.equal(maliciousStorage.writes, 1);
  assert.deepEqual(createUnlockStore(maliciousStorage).snapshot(), {});
  store.replaceFromSession({ discord: true, github: false, unlockAll: true, linkedin: true });
  assert.deepEqual(store.snapshot(), { discord: "CHALLENGE_DISCORD_INSTAGRAM" });
  assert.equal(getResourceAccess("HYBRID", "github", store).access, ACCESS.LOCK);
  assert.equal(getResourceAccess("PROFESSIONAL", "discord", store).visible, false);
});

test("entry routes resolve source and page without changing policy", () => {
  const discord = resolveRoute("#discord/projects");
  const instagram = resolveRoute("#instagram/links");
  const direct = resolveRoute("#about");
  assert.equal(discord.entrySourceId, "DISCORD");
  assert.equal(discord.pageId, "projects");
  assert.equal(discord.policyId, "PERSONAL");
  assert.equal(instagram.policyId, "HYBRID");
  assert.equal(direct.policyId, "PERSONAL");
  assert.equal(resolveRoute(routeFor("PROFESSIONAL", "resume")).pageId, "resume");
  assert.equal(resolvePage("PROFESSIONAL", "games"), "home");
  assert.equal(resolvePage("PERSONAL", "games"), "games");
});

test("navigation is generated from each audience policy", () => {
  assert.deepEqual(resolveNavigation("PERSONAL").map((item) => item.id), ["home", "about", "projects", "games", "links"]);
  assert.deepEqual(resolveNavigation("HYBRID").map((item) => item.id), ["home", "about", "projects", "games", "links"]);
  assert.deepEqual(resolveNavigation("PROFESSIONAL").map((item) => item.id), ["home", "about", "projects", "skills", "resume", "contact"]);
});

test("content variants keep personal identity out of Professional", () => {
  const civilFixture = { name: "Fixture Professional", bio: "Public fixture bio", avatarUrl: "https://avatars.githubusercontent.com/u/1", htmlUrl: "https://github.com/fixture" };
  const personal = resolveIdentity("PERSONAL", civilFixture);
  const hybrid = resolveAbout("HYBRID");
  const professional = resolveIdentity("PROFESSIONAL");
  const professionalAbout = resolveAbout("PROFESSIONAL");
  assert.equal(personal.title, "7 / Zvekt7");
  assert.match(hybrid.body, /perfil profissional/i);
  assert.doesNotMatch(`${professional.title} ${professional.summary} ${professionalAbout.body}`, /Zvekt7|Sete|Discord|Steam/i);
  assert.doesNotMatch(JSON.stringify(personal), /Fixture Professional|Public fixture bio|github\.com\/fixture/);
  assert.doesNotMatch(JSON.stringify(resolveIdentity("HYBRID", civilFixture)), /Fixture Professional|Public fixture bio/);
  assert.equal(resolveIdentity("PROFESSIONAL", civilFixture).title, civilFixture.name);
  assert.equal(professional.avatarUrl, null);
});

test("public project fallback contains only evidence-backed fields", () => {
  const projects = resolveProjects();
  assert.ok(projects.some((project) => project.slug === "sistema-de-banca"));
  assert.ok(projects.every((project) => project.url === "" && project.homepage === ""));
  assert.ok(projects.every((project) => project.description && project.caseStudy.features.length));
  assert.doesNotMatch(JSON.stringify(projects), /CristianoRFB|github\.com|github\.io/);
  assert.deepEqual(resolveSkills(projects).items, ["CSS", "TypeScript"]);
});

test("project details preserve evidenced editorial descriptions and omit unknown repository details", () => {
  const projects = resolveProjects([{ slug: "sistema-de-banca", description: "Invented external result", url: "javascript:alert(1)" }, { slug: "unknown-project", title: "Invented case", description: "Invented result" }]);
  assert.equal(projects.find((project) => project.slug === "unknown-project"), undefined);
  assert.notEqual(projects.find((project) => project.slug === "sistema-de-banca").description, "Invented external result");
  assert.equal(projects.find((project) => project.slug === "sistema-de-banca").url, "");
  assert.ok(projects.every((project) => !("metrics" in project) && !("clients" in project)));
});

test("challenge answers are not configured in the public source", async () => {
  for (const challenge of Object.values(CHALLENGE_CONFIG)) {
    for (const field of ["answer", "salt", "digest", "verifier", "secret"]) assert.equal(field in challenge, false);
  }
  const browser = browserFixture();
  assert.equal(await validateChallenge("CHALLENGE_GITHUB", "synthetic unconfigured fixture", { fetchImpl: browser.fetchImpl, source: "discord" }), false);
  assert.equal(normalizeChallengeInput("  A.B  "), "a.b");
  assert.equal(normalizeChallengeInput("A, B"), "a, b");
});

test("unconfigured session and challenge stay fail-closed without exposing verifier setup", async () => {
  const browser = browserFixture();
  const session = await (await browser.fetchImpl("/api/session?source=instagram")).json();
  assert.deepEqual(session.configured, { github: false, discord: false });
  assert.deepEqual(session.grants, { github: false, discord: false });
  const store = createUnlockStore();
  store.replaceFromSession(session.grants);
  assert.equal(getResourceAccess("HYBRID", "github", store).access, ACCESS.LOCK);
  const response = await browser.fetchImpl("/api/challenge/github", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source: "instagram", answer: "synthetic candidate" }) });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { ok: false, code: "unavailable" });
  assert.equal(response.headers.get("Set-Cookie"), null);
  assert.doesNotMatch(JSON.stringify(session), /salt|digest|SESSION_SECRET|synthetic candidate/);
});

test("server challenge accepts normalized synthetic fixture only and client cannot verify locally", async () => {
  const salt = "non-secret-test-salt";
  const fixture = "synthetic-fixture-token";
  const expected = await sha256Hex(`${salt}:${normalizeChallengeInput(fixture)}`);
  const browser = browserFixture({ ...baseEdgeEnv, SESSION_SECRET: "synthetic-session-secret-for-architecture-only", CHALLENGE_GITHUB_SALT: salt, CHALLENGE_GITHUB_DIGEST: expected });
  assert.equal(await validateChallenge("CHALLENGE_GITHUB", "  SYNTHETIC-FIXTURE-TOKEN  ", { fetchImpl: browser.fetchImpl, source: "discord" }), true);
  assert.equal(await validateChallenge("CHALLENGE_GITHUB", "synthetic fixture token", { fetchImpl: browser.fetchImpl, source: "discord" }), false);
  assert.equal((await browser.fetchImpl("/api/resource/github?source=discord")).status, 200);
  assert.equal((await browser.fetchImpl("/api/resource/discord?source=instagram")).status, 403);
  assert.ok(browser.calls.every(({ options }) => !options.headers?.Authorization));
  assert.equal(await validateChallenge("CHALLENGE_GITHUB", fixture, { fetchImpl: async () => Response.json({ ok: true, granted: true, resourceId: "discord" }) }), false);
});

test("device profile and runtime quality degrade decoration only", () => {
  assert.equal(profileDevice({ width: 390, touch: true, hardwareConcurrency: 8, deviceMemory: 8 }), "LOW");
  assert.equal(profileDevice({ width: 1440, touch: false, hardwareConcurrency: 12, deviceMemory: 16 }), "HIGH");
  assert.equal(chooseQuality("HIGH", { width: 900, touch: false, hardwareConcurrency: 8, deviceMemory: 8 }), "MEDIUM");
  assert.equal(degradeQuality("HIGH"), "MEDIUM");
  assert.equal(degradeQuality("MEDIUM"), "LOW");
  assert.equal(AUDIENCE_POLICIES.PROFESSIONAL.resources.games.access, ACCESS.HIDDEN);
});

test("GitHub integration normalizes public data and omits credentials", async () => {
  const calls = [];
  const storage = new MemoryStorage();
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: true,
      json: async () => ({ ok: true, profile: { login: "Fixture", name: "Public Name", bio: "Public bio |", avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4", htmlUrl: "https://github.com/Fixture" }, projects: [
        { slug: "unselected-public-project", title: "Uncurated project", url: "https://github.com/Fixture/unselected", language: "Markdown" },
        { slug: "sistema-de-banca", url: "https://github.com/Fixture/selected", updatedAt: "2026-01-01T00:00:00Z" },
      ] }),
    };
  };
  const profile = await loadPublicProfile({ storage, fetchImpl });
  const projects = await loadPublicProjects({ storage, fetchImpl });
  assert.equal(profile.name, "Public Name");
  assert.equal(profile.bio, "Public bio");
  assert.equal(profile.avatarUrl, "https://avatars.githubusercontent.com/u/1?v=4");
  assert.equal(projects[0].slug, "sistema-de-banca");
  assert.equal(projects[0].url, "https://github.com/Fixture/selected");
  assert.equal(projects.find((project) => project.slug === "unselected-public-project"), undefined);
  assert.equal(calls.every(({ url }) => url === "/api/content/professional?source=professional"), true);
  assert.equal(calls.every(({ options }) => options.credentials === "same-origin"), true);
  assert.equal(calls.every(({ options }) => !Object.keys(options.headers).some((name) => name.toLowerCase() === "authorization")), true);
});

test("GitHub API failure keeps safe profile and curated project fallbacks without exposing civil identity", async () => {
  const storage = new MemoryStorage();
  const profile = await loadPublicProfile({ storage, fetchImpl: async () => { throw new Error("offline"); } });
  const projects = await loadPublicProjects({ storage, fetchImpl: async () => { throw new Error("offline"); } });
  assert.equal(profile.name, "");
  assert.doesNotMatch(profile.bio, /\|\s*$/);
  assert.equal(profile.avatarUrl, null);
  assert.equal(profile.htmlUrl, null);
  assert.doesNotMatch(JSON.stringify(profile), /Cristiano|Zvekt7|Sete/);
  assert.ok(projects.some((project) => project.slug === "sistema-de-banca"));
  assert.ok(projects.every((project) => project.url === ""));
});

test("legacy cached civil data is ignored and new API bio is normalized before rendering", async () => {
  const storage = new MemoryStorage();
  storage.setItem("sv7:github-public:v2:profile", JSON.stringify({
    savedAt: Date.now(),
    value: { login: "Fixture", name: "Stale public name", bio: "Poisoned cached public bio |" },
  }));
  let calls = 0;
  const profile = await loadPublicProfile({ storage, fetchImpl: async () => { calls++; return Response.json({ ok: true, profile: { name: "Fresh API name", bio: "Fresh public bio |" } }); } });
  assert.equal(profile.name, "Fresh API name");
  assert.equal(profile.bio, "Fresh public bio");
  assert.equal(calls, 1);
  assert.equal(storage.reads, 0);
  assert.equal(storage.writes, 1);
});

test("Lanyard makes no request without a configured Discord ID", async () => {
  let called = false;
  const activity = await loadSpotifyActivity({ userId: "", fetchImpl: async () => { called = true; throw new Error("must not run"); } });
  assert.equal(activity, null);
  assert.equal(called, false);
});

test("disabled Spotify fallback does not expose setup details to visitors", async () => {
  assert.equal(LANYARD_CONFIG.userId, "");
  assert.equal("note" in LANYARD_CONFIG, false);
  const browser = browserFixture();
  const session = await (await browser.fetchImpl("/api/session?source=discord")).json();
  assert.deepEqual(session.lanyard, { available: false });
  assert.equal(await loadSpotifyActivity({ enabled: true, source: "discord", fetchImpl: browser.fetchImpl }), null);
  assert.doesNotMatch(JSON.stringify(session.lanyard), /userId|LANYARD|configuration|note/);
});

test("Spotify activity requires a real active track and album artwork", async () => {
  const payload = { ok: true, available: true, spotify: {
    title: "Synthetic Track", artist: "Synthetic Artist", album: "Synthetic Album", isListening: true,
    imageUrl: "https://i.scdn.co/image/fixture", trackUrl: `https://open.spotify.com/track/${"A".repeat(22)}`,
  } };
  const load = (body) => loadSpotifyActivity({ enabled: true, source: "discord", fetchImpl: async () => Response.json(body) });
  const activity = await load(payload);
  assert.equal(activity.isListening, true);
  assert.equal(activity.imageUrl, payload.spotify.imageUrl);
  assert.equal(activity.trackUrl, payload.spotify.trackUrl);
  const empty = await load({ ok: true, available: true, spotify: null });
  assert.equal(empty, null);
  const incomplete = await load({ ...payload, spotify: { ...payload.spotify, title: "" } });
  assert.equal(incomplete, null);
  const untrustedArtwork = await load({ ...payload, spotify: { ...payload.spotify, imageUrl: "https://untrusted.example/art.jpg" } });
  assert.equal(untrustedArtwork, null);
  assert.equal(await load({ ...payload, spotify: { ...payload.spotify, isListening: false } }), null);
});

test("static shell, source of truth, and legacy inventory are present", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const html = readFileSync(resolve(root, "index.html"), "utf8");
  const inventory = JSON.parse(readFileSync(resolve(root, "docs/validation/legacy-link-inventory.json"), "utf8"));
  const diagrams = readdirSync(resolve(root, "docs/diagrams")).filter((name) => name.endsWith(".mmd"));
  assert.match(html, /lang="pt-BR"/);
  assert.match(html, /data-challenge-dialog/);
  assert.match(html, /data-nav-list/);
  assert.match(html, /data-challenge-submit/);
  assert.equal(inventory.total, 30);
  assert.equal(inventory.configuredHttpsHref, 9);
  assert.equal(inventory.placeholders, 21);
  assert.equal(diagrams.length, 36);
});

test("legacy entries use the required classification and preserve related configured links", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const inventory = JSON.parse(readFileSync(resolve(root, "docs/validation/legacy-link-inventory.json"), "utf8"));
  const classes = new Set(["VALID_URL", "PLACEHOLDER", "BROKEN", "UNKNOWN"]);
  assert.equal(inventory.entries.length, 30);
  assert.ok(inventory.entries.every((entry) => classes.has(entry.classification)));
  assert.equal(inventory.entries.filter((entry) => entry.classification === "VALID_URL").length, 9);
  assert.equal(inventory.entries.filter((entry) => entry.classification === "PLACEHOLDER").length, 21);
  assert.ok(inventory.entries.filter((entry) => entry.classification === "VALID_URL").every((entry) => /^https:\/\//.test(entry.href)));
  assert.ok(inventory.entries.filter((entry) => entry.classification === "PLACEHOLDER").every((entry) => entry.href === "#"));
  assert.equal(inventory.relatedSourceFindings.find((item) => item.id === "youtube-channel").href, RESOURCE_CATALOG.youtube.href);
  assert.equal(inventory.relatedSourceFindings.find((item) => item.id === "linkedin-profile").href, professionalContent.resources.linkedin.href);
  assert.equal(RESOURCE_CATALOG.linkedin.href, null);
  assert.equal(inventory.relatedSourceFindings.find((item) => item.id === "tiktok-historical-mapping").classification, "UNKNOWN");
});

test("all Mermaid sources are substantive and individually traceable", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const diagramsDir = resolve(root, "docs/diagrams");
  const audit = readFileSync(resolve(root, "docs/validation/diagram-audit.md"), "utf8");
  const traceability = readFileSync(resolve(root, "docs/validation/traceability-matrix.md"), "utf8");
  const diagrams = readdirSync(diagramsDir).filter((name) => name.endsWith(".mmd")).sort();

  for (const name of diagrams) {
    const source = readFileSync(resolve(diagramsDir, name), "utf8").trim();
    assert.ok(source.length > 40, `${name} must contain a real diagram`);
    assert.match(source, /^(flowchart|sequenceDiagram|stateDiagram-v2|classDiagram)\b/, name);
    assert.doesNotMatch(source, /\b(TODO|TBD|lorem ipsum)\b/i, name);
    assert.ok(audit.includes(name), `${name} missing from diagram audit`);
    assert.ok(traceability.includes(name), `${name} missing from traceability matrix`);
  }
});
