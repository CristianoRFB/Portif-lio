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

class MemoryStorage {
  #values = new Map();
  getItem(key) { return this.#values.get(key) ?? null; }
  setItem(key, value) { this.#values.set(key, String(value)); }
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

test("LOCK grants unlock only the matching resource and challenge", () => {
  const store = createUnlockStore(new MemoryStorage());
  assert.equal(getResourceAccess("PERSONAL", "github", store).access, ACCESS.LOCK);
  assert.equal(store.grant("discord", "CHALLENGE_GITHUB"), false);
  assert.equal(store.grant("github", "CHALLENGE_DISCORD_INSTAGRAM"), false);
  assert.equal(store.grant("github", "CHALLENGE_GITHUB"), true);
  assert.equal(getResourceAccess("PERSONAL", "github", store).access, ACCESS.OPEN);
  assert.equal(getResourceAccess("HYBRID", "discord", store).access, ACCESS.LOCK);
  assert.equal(store.isUnlocked("discord", "CHALLENGE_GITHUB"), false);
  assert.deepEqual(store.snapshot(), { github: "CHALLENGE_GITHUB" });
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
  const personal = resolveIdentity("PERSONAL");
  const hybrid = resolveAbout("HYBRID");
  const professional = resolveIdentity("PROFESSIONAL");
  const professionalAbout = resolveAbout("PROFESSIONAL");
  assert.equal(personal.title, "7 / Zvekt7");
  assert.match(hybrid.body, /perfil profissional/i);
  assert.doesNotMatch(`${professional.title} ${professional.summary} ${professionalAbout.body}`, /Zvekt7|Sete|Discord|Steam/i);
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const appSource = readFileSync(resolve(root, "scripts/v2/app.mjs"), "utf8");
  assert.doesNotMatch(appSource, /identityVariant\.toUpperCase\(\)|a página continua disponível sem a API|conforme a política desta entrada/i);
});

test("public project fallback contains only evidence-backed fields", () => {
  const projects = resolveProjects();
  assert.ok(projects.some((project) => project.slug === "sistema-de-banca"));
  assert.ok(projects.every((project) => project.url.startsWith("https://github.com/")));
  assert.deepEqual(resolveSkills(projects).items, ["CSS", "TypeScript"]);
});

test("project detail omits descriptions that were not published", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const appSource = readFileSync(resolve(root, "scripts/v2/app.mjs"), "utf8");
  assert.match(appSource, /const description = project\.description \?/);
  assert.doesNotMatch(appSource, /O repositório não publica uma descrição de projeto/);
});

test("challenge answers are not configured in the public source", async () => {
  for (const challenge of Object.values(CHALLENGE_CONFIG)) {
    assert.equal(challenge.verifier.configured, false);
    assert.equal(challenge.verifier.digest, "");
    assert.equal("answer" in challenge, false);
  }
  assert.equal(await validateChallenge("CHALLENGE_GITHUB", "anything"), false);
  assert.equal(normalizeChallengeInput("  A.B  "), "a.b");
  assert.equal(normalizeChallengeInput("A, B"), "a, b");
});

test("unconfigured challenge UI stays fail-closed without exposing verifier setup", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const appSource = readFileSync(resolve(root, "scripts/v2/app.mjs"), "utf8");
  const html = readFileSync(resolve(root, "index.html"), "utf8");
  assert.match(appSource, /input\.disabled = !canValidate/);
  assert.match(appSource, /submit\.disabled = !canValidate/);
  assert.match(appSource, /!activeChallenge\.verifier\.salt \|\| !activeChallenge\.verifier\.digest\) return/);
  assert.match(appSource, /A verificação deste acesso está indisponível no momento\./);
  assert.doesNotMatch(appSource, /o verificador não foi configurado/i);
  assert.match(html, /data-challenge-submit/);
});

test("challenge verifier accepts trim/case variants of a synthetic fixture only", async () => {
  const salt = "non-secret-test-salt";
  const fixture = "synthetic-fixture-token";
  const bytes = new TextEncoder().encode(`${salt}:${normalizeChallengeInput(fixture)}`);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  const expected = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const definitions = {
    TEST_ONLY: { verifier: { salt, digest: expected } },
  };
  assert.equal(await validateChallenge("TEST_ONLY", "  SYNTHETIC-FIXTURE-TOKEN  ", { definitions }), true);
  assert.equal(await validateChallenge("TEST_ONLY", "synthetic fixture token", { definitions }), false);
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
    if (url.endsWith("/users/CristianoRFB")) return {
      ok: true,
      json: async () => ({ login: "CristianoRFB", name: "Public Name", bio: "Public bio |", avatar_url: "https://avatars.githubusercontent.com/u/1?v=4", html_url: "https://github.com/CristianoRFB" }),
    };
    return {
      ok: true,
      json: async () => [
        { name: "CristianoRFB", fork: false, archived: false, html_url: "https://github.com/CristianoRFB/CristianoRFB", language: "Markdown", description: "Profile README" },
        { name: "public-project", fork: false, archived: false, html_url: "https://github.com/CristianoRFB/public-project", language: "TypeScript", description: "Public description", updated_at: "2026-01-01T00:00:00Z" },
      ],
    };
  };
  const profile = await loadPublicProfile({ storage, fetchImpl });
  const projects = await loadPublicProjects({ storage, fetchImpl });
  assert.equal(profile.name, "Public Name");
  assert.equal(profile.bio, "Public bio");
  assert.equal(profile.avatarUrl, "https://avatars.githubusercontent.com/u/1?v=4");
  assert.equal(projects[0].slug, "public-project");
  assert.equal(projects.length, 1);
  assert.equal(calls.every(({ options }) => options.credentials === "omit"), true);
  assert.equal(calls.every(({ options }) => !Object.keys(options.headers).some((name) => name.toLowerCase() === "authorization")), true);
});

test("GitHub API failure uses static profile and project fallbacks", async () => {
  const storage = new MemoryStorage();
  const profile = await loadPublicProfile({ storage, fetchImpl: async () => { throw new Error("offline"); } });
  const projects = await loadPublicProjects({ storage, fetchImpl: async () => { throw new Error("offline"); } });
  assert.equal(profile.login, "CristianoRFB");
  assert.doesNotMatch(profile.bio, /\|\s*$/);
  assert.equal(profile.avatarUrl, "https://avatars.githubusercontent.com/u/198788328?v=4");
  assert.ok(projects.some((project) => project.slug === "sistema-de-banca"));
});

test("cached GitHub bio is normalized before it reaches the visitor", async () => {
  const storage = new MemoryStorage();
  storage.setItem("sv7:github-public:v2:profile", JSON.stringify({
    savedAt: Date.now(),
    value: { login: "CristianoRFB", name: "Public Name", bio: "Cached public bio |" },
  }));
  const profile = await loadPublicProfile({ storage, fetchImpl: async () => { throw new Error("cache should be used"); } });
  assert.equal(profile.bio, "Cached public bio");
});

test("Lanyard makes no request without a configured Discord ID", async () => {
  let called = false;
  const activity = await loadSpotifyActivity({ userId: "", fetchImpl: async () => { called = true; throw new Error("must not run"); } });
  assert.equal(activity, null);
  assert.equal(called, false);
});

test("disabled Spotify fallback does not expose setup details to visitors", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const appSource = readFileSync(resolve(root, "scripts/v2/app.mjs"), "utf8");
  assert.equal(LANYARD_CONFIG.userId, "");
  assert.equal("note" in LANYARD_CONFIG, false);
  assert.doesNotMatch(appSource, /LANYARD_CONFIG\.note|ID público do Discord/i);
});

test("Spotify activity requires a real active track and album artwork", async () => {
  const payload = { success: true, data: { spotify: {
    track_id: "track-id", song: "Track", artist: "Artist", album: "Album",
    album_art_url: "https://i.scdn.co/image/example",
  } } };
  const activity = await loadSpotifyActivity({ userId: "12345678901234567", fetchImpl: async () => ({ ok: true, json: async () => payload }) });
  assert.equal(activity.isListening, true);
  assert.equal(activity.imageUrl, payload.data.spotify.album_art_url);
  assert.equal(activity.trackUrl, "https://open.spotify.com/track/track-id");
  const empty = await loadSpotifyActivity({ userId: "12345678901234567", fetchImpl: async () => ({ ok: true, json: async () => ({ success: true, data: { spotify: null } }) }) });
  assert.equal(empty, null);
  const incomplete = await loadSpotifyActivity({ userId: "12345678901234567", fetchImpl: async () => ({
    ok: true,
    json: async () => ({ success: true, data: { spotify: { track_id: "track-id", song: "", artist: "Artist", album_art_url: "https://i.scdn.co/image/example" } } }),
  }) });
  assert.equal(incomplete, null);
  const untrustedArtwork = await loadSpotifyActivity({ userId: "12345678901234567", fetchImpl: async () => ({
    ok: true,
    json: async () => ({ success: true, data: { spotify: { track_id: "track-id", song: "Track", artist: "Artist", album_art_url: "https://example.com/art.jpg" } } }),
  }) });
  assert.equal(untrustedArtwork, null);
});

test("static shell, source of truth, and legacy inventory are present", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const html = readFileSync(resolve(root, "index.html"), "utf8");
  const inventory = JSON.parse(readFileSync(resolve(root, "docs/validation/legacy-link-inventory.json"), "utf8"));
  const diagrams = readdirSync(resolve(root, "docs/diagrams")).filter((name) => name.endsWith(".mmd"));
  assert.match(html, /lang="pt-BR"/);
  assert.match(html, /data-challenge-dialog/);
  assert.match(html, /data-nav-list/);
  assert.doesNotMatch(html, /images\/social\/svetke-profile-icon/);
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
  assert.equal(inventory.relatedSourceFindings.find((item) => item.id === "linkedin-profile").href, RESOURCE_CATALOG.linkedin.href);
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
