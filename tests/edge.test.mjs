import assert from "node:assert/strict";
import { test } from "node:test";
import worker, { hasResourceGrant } from "../worker/index.mjs";
import { professionalContent } from "../worker/content/professional.mjs";
import { EDGE_POLICIES } from "../worker/policy.mjs";
import { SESSION_TTL_SECONDS, normalizeChallengeInput, sha256Hex, signToken, verifyToken } from "../worker/security.mjs";

const origin = "https://portfolio.example";
const fixtureCandidate = "synthetic edge verifier fixture";
const fixtureSalt = "synthetic-test-salt-only";
const fixtureSecret = "synthetic-session-secret-for-unit-tests-only";
const allowLimit = { limit: async () => ({ success: true }) };
const baseEnv = { SESSION_SECRET: fixtureSecret, CHALLENGE_LIMITER: allowLimit, CONTACT_LIMITER: allowLimit, PUBLIC_API_LIMITER: allowLimit, ASSETS: { fetch: async () => new Response("static shell") } };
const fixtureDigest = await sha256Hex(`${fixtureSalt}:${fixtureCandidate}`);
const configuredEnv = { ...baseEnv, CHALLENGE_GITHUB_SALT: fixtureSalt, CHALLENGE_GITHUB_DIGEST: fixtureDigest, CHALLENGE_DISCORD_SALT: fixtureSalt, CHALLENGE_DISCORD_DIGEST: fixtureDigest };
const request = (path, { body, cookie, originHeader = origin, ...options } = {}) => new Request(`${origin}${path}`, { ...options, headers: { ...(body !== undefined ? { "Content-Type": "application/json", Origin: originHeader } : {}), ...(cookie ? { Cookie: cookie } : {}), ...options.headers }, ...(body !== undefined ? { method: "POST", body: JSON.stringify(body) } : {}) });
const fetchEdge = (path, options = {}, env = configuredEnv) => worker.fetch(request(path, options), env);
const decode = (response) => response.json();

test("canonical edge source rules preserve OPEN/LOCK/HIDDEN", () => {
  assert.equal(EDGE_POLICIES.discord.linkedin, "HIDDEN");
  assert.equal(EDGE_POLICIES.tiktok.github, "LOCK");
  assert.equal(EDGE_POLICIES.instagram.discord, "LOCK");
  assert.equal(EDGE_POLICIES.professional.github, "OPEN");
  assert.equal(EDGE_POLICIES.professional.discord, "HIDDEN");
  assert.equal(EDGE_POLICIES.professional.curriculum, "OPEN");
});

test("challenge uses NFC trim Portuguese case normalization and preserves punctuation", () => {
  assert.equal(normalizeChallengeInput("  TE\u0301STE!  "), "téste!");
  assert.notEqual(normalizeChallengeInput("teste!"), normalizeChallengeInput("teste"));
});

test("absent secrets fail closed without Set-Cookie or grant", async () => {
  const response = await fetchEdge("/api/challenge/github", { body: { source: "discord", answer: fixtureCandidate } }, baseEnv);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Set-Cookie"), null);
  const session = await decode(await fetchEdge("/api/session?source=discord", {}, baseEnv));
  assert.deepEqual(session.configured, { github: false, discord: false });
  assert.deepEqual(session.grants, { github: false, discord: false });
});

test("successful Github challenge creates secure signed resource cookie, without exposing candidate", async () => {
  const response = await fetchEdge("/api/challenge/github", { body: { source: "discord", answer: `  ${fixtureCandidate.toUpperCase()}  ` } });
  assert.equal(response.status, 200);
  const body = await decode(response);
  assert.equal(body.resourceId, "github");
  assert.equal(body.granted, true);
  assert.ok(!JSON.stringify(body).includes(fixtureCandidate));
  const cookie = response.headers.get("Set-Cookie");
  for (const flag of ["__Host-svetke_github=", "Path=/", "HttpOnly", "Secure", "SameSite=Strict", `Max-Age=${SESSION_TTL_SECONDS}`]) assert.ok(cookie.includes(flag));
  const session = await decode(await fetchEdge("/api/session?source=instagram", { cookie }));
  assert.deepEqual(session.grants, { github: true, discord: false });
  assert.equal((await fetchEdge("/api/resource/discord?source=instagram", { cookie })).status, 403);
  assert.equal((await fetchEdge("/api/resource/github?source=discord", { cookie })).status, 200);
});

test("Instagram Discord challenge grants only Discord and never becomes global unlock", async () => {
  const response = await fetchEdge("/api/challenge/discord", { body: { source: "instagram", answer: fixtureCandidate } });
  const cookie = response.headers.get("Set-Cookie");
  assert.equal(response.status, 200);
  const session = await decode(await fetchEdge("/api/session?source=instagram", { cookie }));
  assert.deepEqual(session.grants, { github: false, discord: true });
  assert.equal((await fetchEdge("/api/resource/github?source=instagram", { cookie })).status, 403);
  assert.equal((await fetchEdge("/api/resource/discord?source=professional", { cookie })).status, 404);
  assert.equal((await fetchEdge("/api/challenge/discord", { body: { source: "discord", answer: fixtureCandidate } })).status, 404);
});

test("tampered, expired, wrong-resource, wrong-challenge and arbitrary client grants are rejected", async () => {
  const now = Math.floor(Date.now() / 1000);
  for (const payload of [
    { v: 1, r: "github", c: "CHALLENGE_GITHUB", iat: now - 3600, exp: now - 1 },
    { v: 1, r: "discord", c: "CHALLENGE_GITHUB", iat: now, exp: now + 60 },
    { v: 1, r: "github", c: "CHALLENGE_DISCORD_INSTAGRAM", iat: now, exp: now + 60 },
    { v: 1, r: "github", c: "CHALLENGE_GITHUB", iat: now, exp: now + SESSION_TTL_SECONDS + 1 },
  ]) {
    const token = await signToken(payload, fixtureSecret);
    assert.equal(await hasResourceGrant(request("/", { cookie: `__Host-svetke_github=${token}` }), configuredEnv, "github"), false);
  }
  const token = await signToken({ v: 1, r: "github", c: "CHALLENGE_GITHUB", iat: now, exp: now + 60 }, fixtureSecret);
  assert.equal(await verifyToken(`${token.slice(0, -2)}aa`, fixtureSecret), null);
  assert.equal((await fetchEdge("/api/resource/github?source=discord&unlockAll=true", { cookie: "__Host-svetke_github=true" })).status, 403);
});

test("cross-origin challenge/contact requests, wrong answers, unknown sources and unsupported methods reject", async () => {
  assert.equal((await fetchEdge("/api/challenge/github", { body: { source: "discord", answer: fixtureCandidate }, originHeader: "https://evil.example" })).status, 403);
  assert.equal((await fetchEdge("/api/contact", { body: { source: "professional" }, originHeader: "https://evil.example" })).status, 403);
  assert.equal((await fetchEdge("/api/challenge/github", { body: { source: "discord", answer: "a different synthetic fixture" } })).status, 403);
  assert.equal((await fetchEdge("/api/session?source=unknown")).status, 400);
  assert.equal((await fetchEdge("/api/challenge/github")).status, 405);
  assert.equal((await fetchEdge("/api/version", { method: "PUT" })).status, 405);
});

test("challenge rejects excessive request bodies and native limiter rejection", async () => {
  assert.equal((await fetchEdge("/api/challenge/github", { body: { source: "discord", answer: "x".repeat(3000) } })).status, 413);
  assert.equal((await fetchEdge("/api/challenge/github", { body: { source: "discord", answer: fixtureCandidate } }, { ...configuredEnv, CHALLENGE_LIMITER: { limit: async () => ({ success: false }) } })).status, 429);
  assert.equal((await fetchEdge("/api/challenge/github", { body: { source: "discord", answer: fixtureCandidate } }, { ...configuredEnv, CHALLENGE_LIMITER: undefined })).status, 503);
});

test("HIDDEN destinations and source presentation cannot bypass locked destinations", async () => {
  assert.equal((await fetchEdge("/api/resource/linkedin?source=discord")).status, 404);
  assert.equal((await fetchEdge("/api/resource/linkedin?source=tiktok")).status, 404);
  assert.equal((await fetchEdge("/api/resource/curriculum?source=instagram")).status, 404);
  assert.equal((await fetchEdge("/api/resource/github?source=instagram")).status, 403);
  assert.equal((await fetchEdge("/api/resource/github?source=professional")).status, 200);
  assert.equal((await fetchEdge("/api/resource/curriculum?source=professional")).status, 503);
  assert.equal((await fetchEdge("/api/resource/discord?source=discord")).status, 503);
  assert.equal((await fetchEdge("/api/resource/github?source=professional&project=unknown-slug")).status, 404);
  const project = professionalContent.projects[0];
  const response = await decode(await fetchEdge(`/api/resource/github?source=professional&project=${project.slug}`));
  assert.equal(response.href, project.url);
});

test("professional content is server-side and only presentation professional route returns it", async () => {
  assert.equal((await fetchEdge("/api/content/professional?source=discord")).status, 404);
  const payload = await decode(await fetchEdge("/api/content/professional?source=professional"));
  assert.equal(payload.ok, true);
  assert.equal(payload.profile.login, professionalContent.profile.login);
});

test("optional Lanyard/Youtube/counter/contact return unavailable without real configuration", async () => {
  for (const path of ["/api/integrations/lanyard?source=discord", "/api/integrations/youtube", "/api/counter"]) assert.equal((await fetchEdge(path)).status, 503);
  assert.equal((await fetchEdge("/api/integrations/lanyard?source=professional")).status, 404);
  assert.equal((await fetchEdge("/api/contact", { body: { source: "professional", name: "Synthetic", email: "fixture@example.com", message: "Synthetic contact fixture" } })).status, 503);
});

test("GitHub rejects personal unauthenticated proxy and upstream failures never break static assets", async () => {
  const env = { ...configuredEnv, GITHUB_USERNAME: "SyntheticFixture", FETCH: async () => new Response("Unavailable", { status: 503 }) };
  assert.equal((await fetchEdge("/api/integrations/github?source=discord", {}, env)).status, 403);
  assert.equal((await fetchEdge("/api/integrations/github?source=professional", {}, env)).status, 502);
  const page = await fetchEdge("/", {}, env);
  assert.equal(page.status, 200);
  assert.equal(await page.text(), "static shell");
});

test("GitHub only enriches curated projects and never surfaces arbitrary public repositories", async () => {
  const known = professionalContent.projects[0];
  const env = { ...configuredEnv, GITHUB_USERNAME: "SyntheticCuratedFixture", FETCH: async (url) => {
    if (url.includes("/repos?")) return Response.json([{ full_name: known.repository, description: "Synthetic metadata", private: false, fork: false }, { full_name: "Synthetic/unlisted-repository", description: "Must stay absent", private: false, fork: false }]);
    if (url.includes("/events/")) return Response.json([]);
    return Response.json({ login: "SyntheticCuratedFixture", name: "Fixture", avatar_url: "https://evil.example/avatar", html_url: "https://github.com/SyntheticCuratedFixture" });
  } };
  const payload = await decode(await fetchEdge("/api/integrations/github?source=professional", {}, env));
  assert.equal(payload.projects.length, professionalContent.projects.length);
  assert.ok(!JSON.stringify(payload.projects).includes("unlisted-repository"));
  assert.equal(payload.profile.avatarUrl, null);
  assert.equal(payload.activity, null);
});

test("upstream redirects remain manual and cannot send requests to unapproved destinations", async () => {
  const calls = [];
  const env = { ...configuredEnv, GITHUB_USERNAME: "SyntheticRedirectFixture", FETCH: async (url, options) => {
    calls.push({ url, options });
    return new Response(null, { status: 302, headers: { Location: "https://untrusted.example/redirect" } });
  } };
  assert.equal((await fetchEdge("/api/integrations/github?source=professional", {}, env)).status, 502);
  assert.ok(calls.every(({ url, options }) => new URL(url).hostname === "api.github.com" && options.redirect === "manual"));
});

test("contact reports received only after valid bounded input persists to D1", async () => {
  const writes = [];
  const env = { ...configuredEnv, CONTACT_ENABLED: "true", DB: { prepare: (sql) => ({ bind: (...values) => ({ run: async () => { writes.push({ sql, values }); return { success: true }; } }) }) } };
  const invalid = await fetchEdge("/api/contact", { body: { source: "professional", name: "a", email: "invalid", message: "short" } }, env);
  assert.equal(invalid.status, 400);
  assert.equal(writes.length, 0);
  const valid = { source: "professional", name: "Synthetic Fixture", email: "fixture@example.com", message: "Synthetic contact unit test message", website: "" };
  const response = await fetchEdge("/api/contact", { body: valid }, env);
  assert.equal(response.status, 201);
  assert.equal((await decode(response)).received, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].values[2], valid.email);
  const failedEnv = { ...env, DB: { prepare: () => ({ bind: () => ({ run: async () => { throw new Error("Fixture failure"); } }) }) } };
  assert.equal((await fetchEdge("/api/contact", { body: valid }, failedEnv)).status, 503);
  assert.equal((await fetchEdge("/api/contact", { body: { ...valid, source: "discord" } }, env)).status, 404);
  assert.equal((await fetchEdge("/api/contact", { body: { ...valid, website: "https://spam.example" } }, env)).status, 400);
});

test("counter increments actual stored count once per signed visit session and DB errors fail gracefully", async () => {
  let visits = 0;
  const env = { ...configuredEnv, COUNTER_ENABLED: "true", DB: { prepare: (sql) => ({ bind: () => ({ first: async () => ({ visits: sql.startsWith("INSERT") ? ++visits : visits }) }) }) } };
  const first = await fetchEdge("/api/counter", { body: { source: "discord" } }, env);
  assert.deepEqual(await decode(first), { ok: true, visits: 1, counted: true });
  const cookie = first.headers.get("Set-Cookie");
  const second = await fetchEdge("/api/counter", { body: { source: "discord" }, cookie }, env);
  assert.deepEqual(await decode(second), { ok: true, visits: 1, counted: false });
  assert.equal((await fetchEdge("/api/counter", { body: { source: "discord" }, originHeader: "https://evil.example" }, env)).status, 403);
  const brokenEnv = { ...env, DB: { prepare: () => ({ bind: () => ({ first: async () => { throw new Error("Synthetic DB failure"); } }) }) } };
  assert.equal((await fetchEdge("/api/counter", { body: { source: "discord" } }, brokenEnv)).status, 503);
  const emptyInsertEnv = { ...env, DB: { prepare: () => ({ bind: () => ({ first: async () => null }) }) } };
  assert.equal((await fetchEdge("/api/counter", { body: { source: "discord" } }, emptyInsertEnv)).status, 503);
});

test("Lanyard strips account identity and untrusted media while keeping verified status and game fields", async () => {
  const syntheticLanyardId = "111111111111111111";
  const env = { ...configuredEnv, LANYARD_ENABLED: "true", LANYARD_USER_ID: syntheticLanyardId, FETCH: async () => Response.json({ success: true, data: { discord_user: { username: "Do not expose", id: syntheticLanyardId }, discord_status: "idle", activities: [{ type: 0, name: "Synthetic Game" }], listening_to_spotify: true, spotify: { song: "Synthetic Track", artist: "Synthetic Artist", track_id: "A".repeat(22), album_art_url: "https://evil.example/art" } } }) };
  const payload = await decode(await fetchEdge("/api/integrations/lanyard?source=discord", {}, env));
  assert.equal(payload.status, "idle");
  assert.deepEqual(payload.activity, { name: "Synthetic Game", type: 0 });
  assert.equal(payload.spotify, null);
  assert.ok(!JSON.stringify(payload).includes(syntheticLanyardId));
  assert.ok(!JSON.stringify(payload).includes("Do not expose"));
});
