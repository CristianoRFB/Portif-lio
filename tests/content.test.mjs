import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AUDIENCE_POLICIES, RESOURCE_CATALOG, STATIC_PROJECTS } from "../scripts/v2/data.mjs";
import { resolveAbout, resolveIdentity, resolveProjects } from "../scripts/v2/content-resolver.mjs";
import { loadGithubActivity, loadProfessionalResources, loadPublicProfile, loadPublicProjects } from "../scripts/v2/integrations/github-public.mjs";
import { loadPresenceActivity, loadSpotifyActivity } from "../scripts/v2/integrations/lanyard.mjs";
import { professionalContent } from "../worker/content/professional.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const jsonResponse = (body, ok = true) => ({ ok, json: async () => body });

test("project curation retains named, evidenced cases and rejects arbitrary repository enumeration", () => {
  const projects = resolveProjects([
    { slug: "unselected-repository", title: "Do not publish", url: "https://github.com/fixture/unselected" },
    { slug: "sistema-de-banca", title: "Untrusted title", description: "Invented result", url: "https://github.com/fixture/banca" },
  ]);
  assert.deepEqual(projects.map(({ slug }) => slug), ["sistema-de-banca", "acai-mais-sabor", "learnmathk", "landing-page-clinica-estetica"]);
  assert.equal(projects[0].title, "Sistema de Banca");
  assert.notEqual(projects[0].description, "Invented result");
  assert.equal(projects[0].url, "https://github.com/fixture/banca");
  assert.ok(projects.every((project) => project.caseStudy.features.length && project.description));
});

test("curated fallback is usable without exposing repository owners or claiming live activity", () => {
  const projects = resolveProjects();
  assert.ok(projects.every(({ url, homepage }) => url === "" && homepage === ""));
  assert.ok(STATIC_PROJECTS.every((project) => !("repository" in project) && !("evidence" in project)));
  assert.doesNotMatch(JSON.stringify(projects), /CristianoRFB|github\.com|github\.io/);
  const suspicious = resolveProjects([{ slug: "learnmathk", url: "https://untrusted.example/redirect", homepage: "javascript:alert(1)" }]);
  assert.equal(suspicious.find(({ slug }) => slug === "learnmathk").url, "");
  assert.equal(suspicious.find(({ slug }) => slug === "learnmathk").homepage, "");
});

test("professional fields and destinations exist only in the Worker content record", () => {
  assert.equal(RESOURCE_CATALOG.github.href, null);
  assert.equal(RESOURCE_CATALOG.linkedin.href, null);
  for (const name of ["scripts/v2/data.mjs", "scripts/v2/content-resolver.mjs", "scripts/v2/content/projects.mjs", "scripts/v2/integrations/github-public.mjs"]) {
    const source = readFileSync(resolve(root, name), "utf8");
    assert.doesNotMatch(source, /Cristiano Ronaldo Ferreira Bueno|CristianoRFB|cristiano-ronaldo-38022033b|198788328/);
    assert.doesNotMatch(source, /import\s.*worker\/content|import\s.*professional\.mjs/);
  }
  assert.ok(professionalContent.profile.name);
  assert.ok(professionalContent.projects.every(({ evidence, repository, url }) => evidence.length && repository && url));
  assert.equal(professionalContent.resources.curriculum.href, null);
});

test("sync identity resolver omits hydrated civil fields from PERSONAL and HYBRID", () => {
  const profile = { name: "Fixture Professional", bio: "Fixture bio", avatarUrl: "https://avatars.githubusercontent.com/u/1", htmlUrl: "https://github.com/fixture" };
  for (const policy of ["PERSONAL", "HYBRID"]) {
    assert.doesNotMatch(JSON.stringify(resolveIdentity(policy, profile)), /Fixture Professional|Fixture bio|github\.com\/fixture/);
    assert.doesNotMatch(JSON.stringify(resolveAbout(policy, profile)), /Fixture Professional|Fixture bio/);
  }
  assert.equal(resolveIdentity("PROFESSIONAL", profile).title, profile.name);
  assert.equal(resolveIdentity("PROFESSIONAL").avatarUrl, null);
});

test("professional providers make no request from personal and hybrid sources", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; throw new Error("must not run"); };
  for (const source of ["direct", "discord", "tiktok", "instagram", "unknown"]) {
    assert.equal(await loadPublicProfile({ source, fetchImpl }), null);
    assert.equal(await loadGithubActivity({ source, fetchImpl }), null);
    assert.equal((await loadPublicProjects({ source, fetchImpl })).length, STATIC_PROJECTS.length);
  }
  assert.equal(calls, 0);
});

test("professional resource loading skips HIDDEN and retains only server-authorized scoped hrefs", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url.includes("/linkedin")) return jsonResponse({ ok: true, href: "https://www.linkedin.com/in/fixture/" });
    return jsonResponse({ ok: false, code: "locked" }, false);
  };
  assert.deepEqual(await loadProfessionalResources({ source: "discord", fetchImpl }), {});
  assert.ok(calls.every(({ url }) => !url.includes("linkedin")));
  calls.length = 0;
  assert.deepEqual(await loadProfessionalResources({ source: "instagram", fetchImpl }), { linkedin: "https://www.linkedin.com/in/fixture/" });
  assert.ok(calls.every(({ options }) => options.credentials === "same-origin" && !("Authorization" in options.headers)));
});

test("resource hydration includes real configured Discord and curriculum while preserving audience rules", async () => {
  const available = { github: "https://github.com/fixture", linkedin: "https://www.linkedin.com/in/fixture/", discord: "https://discord.gg/fixture", curriculum: "https://example.com/fixture-cv.pdf" };
  const requested = [];
  const fetchImpl = async (url) => {
    requested.push(url);
    const resourceId = url.match(/\/api\/resource\/([^?]+)/)?.[1];
    return jsonResponse({ ok: true, resourceId, href: available[resourceId] });
  };
  const personal = await loadProfessionalResources({ source: "discord", fetchImpl });
  assert.deepEqual(personal, { github: available.github, discord: available.discord });
  assert.ok(requested.every((url) => !/linkedin|curriculum/.test(url)));
  requested.length = 0;
  const hybrid = await loadProfessionalResources({ source: "instagram", fetchImpl });
  assert.deepEqual(hybrid, { github: available.github, linkedin: available.linkedin, discord: available.discord });
  assert.ok(requested.every((url) => !url.includes("curriculum")));
  requested.length = 0;
  const professional = await loadProfessionalResources({ source: "professional", fetchImpl });
  assert.deepEqual(professional, { github: available.github, linkedin: available.linkedin, curriculum: available.curriculum });
  assert.ok(requested.every((url) => !url.includes("/discord")));
});

test("resource hydration rejects unsafe configured URLs and wrong Discord hosts without inventing replacements", async () => {
  const disallowed = { github: "https://github.com@untrusted.example/fixture", linkedin: "https://www.linkedin.com.evil.example/fixture", discord: "https://untrusted.example/invite", curriculum: "http://example.com/cv.pdf" };
  const fetchImpl = async (url) => {
    const resourceId = url.match(/\/api\/resource\/([^?]+)/)?.[1];
    return jsonResponse({ ok: true, href: disallowed[resourceId] });
  };
  assert.deepEqual(await loadProfessionalResources({ source: "professional", fetchImpl }), {});
  assert.deepEqual(await loadProfessionalResources({ source: "instagram", fetchImpl }), {});
  const credentialed = await loadProfessionalResources({ source: "professional", fetchImpl: async () => jsonResponse({ ok: true, href: "https://user:password@example.com/cv.pdf" }) });
  assert.deepEqual(credentialed, {});
});

test("professional content response normalizes profile while preserving curated fallback on API failure", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return jsonResponse({ ok: true, profile: { name: "Public fixture", bio: "Fixture bio |", avatarUrl: "https://untrusted.example/avatar", htmlUrl: "https://github.com/fixture" }, projects: [{ slug: "learnmathk", url: "https://github.com/fixture/study" }, { slug: "unselected", url: "https://github.com/fixture/no" }] });
  };
  const profile = await loadPublicProfile({ source: "professional", fetchImpl });
  assert.equal(profile.name, "Public fixture");
  assert.equal(profile.bio, "Fixture bio");
  assert.equal(profile.avatarUrl, null);
  const projects = await loadPublicProjects({ fetchImpl });
  assert.equal(projects.length, STATIC_PROJECTS.length);
  assert.equal(projects.find(({ slug }) => slug === "learnmathk").url, "https://github.com/fixture/study");
  assert.ok(calls.every(({ url }) => url === "/api/content/professional?source=professional"));
  const offline = async () => { throw new Error("offline"); };
  const fallbackProfile = await loadPublicProfile({ fetchImpl: offline });
  assert.equal(fallbackProfile.name, "");
  assert.equal((await loadPublicProjects({ fetchImpl: offline })).length, STATIC_PROJECTS.length);
});

test("recent GitHub activity requires a real timestamp, title and safe URL", async () => {
  const valid = { title: "Atualização no projeto", repository: "fixture/project", type: "PushEvent", url: "https://github.com/fixture/project", occurredAt: "2026-01-01T12:00:00Z" };
  assert.deepEqual(await loadGithubActivity({ fetchImpl: async () => jsonResponse({ ok: true, activity: valid }) }), valid);
  assert.equal(await loadGithubActivity({ fetchImpl: async () => jsonResponse({ ok: true, activity: { ...valid, occurredAt: "now" } }) }), null);
  assert.equal(await loadGithubActivity({ fetchImpl: async () => jsonResponse({ ok: true, activity: { ...valid, url: "https://evil.example/activity" } }) }), null);
});

test("Lanyard stays silent until configured and is absent from the professional policy", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; throw new Error("must not run"); };
  assert.equal(await loadPresenceActivity({ source: "discord", fetchImpl }), null);
  assert.equal(await loadPresenceActivity({ source: "professional", enabled: true, fetchImpl }), null);
  assert.equal(AUDIENCE_POLICIES.PROFESSIONAL.integrations.lanyardSpotify, false);
  assert.equal(calls, 0);
});

test("Lanyard proxy activity uses real supplied fields and Spotify album artwork", async () => {
  const payload = { ok: true, available: true, status: "idle", activity: { name: "Fixture Game", type: 0 }, spotify: { title: "Fixture Track", artist: "Fixture Artist", album: "Fixture Album", imageUrl: "https://i.scdn.co/image/fixture", trackUrl: "https://open.spotify.com/track/fixture", isListening: true } };
  let requested;
  const fetchImpl = async (url) => { requested = url; return jsonResponse(payload); };
  const presence = await loadPresenceActivity({ enabled: true, source: "instagram", fetchImpl });
  assert.equal(requested, "/api/integrations/lanyard?source=instagram");
  assert.equal(presence.status, "idle");
  assert.equal(presence.activity.name, "Fixture Game");
  assert.equal(presence.spotify.imageUrl, payload.spotify.imageUrl);
  assert.equal((await loadSpotifyActivity({ enabled: true, fetchImpl })).title, "Fixture Track");
  const invalid = await loadPresenceActivity({ enabled: true, fetchImpl: async () => jsonResponse({ ...payload, spotify: { ...payload.spotify, imageUrl: "https://untrusted.example/art" } }) });
  assert.equal(invalid.spotify, null);
});
