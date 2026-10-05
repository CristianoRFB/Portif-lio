import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveRoute } from "../scripts/v2/access-router.mjs";
import { resolveProjects } from "../scripts/v2/content-resolver.mjs";
import { createUnlockStore } from "../scripts/v2/unlock-store.mjs";
import { loadProfessionalResources } from "../scripts/v2/integrations/github-public.mjs";
import { renderView, resourceMarkup, escapeHtml, safeHttpsUrl } from "../scripts/v2/view-renderer.mjs";

const context = (source, page = "home", slug = "") => resolveRoute(`#${source}/${page}${slug ? `/${slug}` : ""}`);
const profile = { name: "Fixture Professional Name", bio: "Fixture professional biography", avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4", htmlUrl: "https://github.com/fixture" };
const resources = { github: "https://github.com/fixture", linkedin: "https://www.linkedin.com/in/fixture/", curriculum: "https://example.com/fixture-cv.pdf", discord: "https://discord.gg/fixture" };
const projects = resolveProjects([{ slug: "sistema-de-banca", url: "https://github.com/fixture/banca" }]);
const leakedState = { profile, resources, projects, githubActivity: { repository: "fixture/private-marker", title: "Fixture professional activity", occurredAt: "2026-01-01T12:00:00Z", url: "https://github.com/fixture/banca" }, session: { contact: { available: true } } };

test("PERSONAL and HYBRID omit hydrated civil identity even when state contains professional data", () => {
  for (const source of ["discord", "tiktok", "instagram"]) {
    for (const page of ["home", "about", "projects", "games", "links", "project"]) {
      const html = renderView(context(source, page, "sistema-de-banca"), leakedState);
      assert.doesNotMatch(html, /Fixture Professional Name|Fixture professional biography|fixture\/private-marker|Fixture professional activity/);
      assert.doesNotMatch(html, /href="https:\/\/github\.com\/fixture/);
      assert.doesNotMatch(html, /fixture-cv\.pdf|data-contact-form/);
    }
  }
});

test("HIDDEN has no rendered name, resource marker, lock or destination", () => {
  for (const source of ["discord", "tiktok"]) {
    assert.equal(resourceMarkup("linkedin", context(source), leakedState), "");
    assert.equal(resourceMarkup("curriculum", context(source), leakedState), "");
    const html = renderView(context(source, "links"), leakedState);
    assert.doesNotMatch(html, /LinkedIn|linkedin\.com|data-resource-id="linkedin"|Currículo|fixture-cv/);
  }
  for (const id of ["discord", "steam", "tiktok", "instagram", "myanimelist"]) {
    assert.equal(resourceMarkup(id, context("professional"), leakedState), "");
  }
});

test("PROFESSIONAL pages never render personal media, nickname or gaming resources", () => {
  const state = { ...leakedState, presence: { status: "online", activity: { name: "Secret Game" }, spotify: { title: "Secret Track" } } };
  for (const page of ["home", "about", "projects", "skills", "resume", "contact", "project", "games", "links"]) {
    const html = renderView(context("professional", page, "sistema-de-banca"), state);
    assert.doesNotMatch(html, /images\/social|Zvekt7|SETE|影|Steam|Discord|Secret Game|Secret Track|myanimelist/);
    assert.match(html, /Fixture Professional Name|Sistema de Banca|Competências|Vamos conversar/);
  }
});

test("personal and hybrid banners use the GIF and its poster while avatar stays a separate image", () => {
  for (const source of ["discord", "instagram"]) {
    const html = renderView(context(source), {});
    assert.match(html, /<source srcset="images\/social\/svetke-main-loop\.gif" type="image\/gif" media="\(prefers-reduced-motion: no-preference\)"/);
    assert.match(html, /<img src="images\/social\/svetke-main-poster\.webp" width="498" height="175"/);
    const picture = html.match(/<picture class="hero-loop">[\s\S]*?<\/picture>/)?.[0];
    assert.ok(picture);
    assert.doesNotMatch(picture, /svetke-profile-icon/);
    assert.match(html, /class="profile-icon[^"]*" src="images\/social\/svetke-profile-icon\.webp" width="80" height="80"/);
  }
});

test("LOCK creates scoped challenge buttons and never embeds protected hrefs", () => {
  const github = resourceMarkup("github", context("discord"), leakedState);
  assert.match(github, /<button/);
  assert.match(github, /data-open-resource="github"/);
  assert.doesNotMatch(github, /href=|github\.com\/fixture/);
  const discord = resourceMarkup("discord", context("instagram"), leakedState);
  assert.match(discord, /data-open-resource="discord"/);
  assert.doesNotMatch(discord, /href=|discord\.gg/);
  assert.match(resourceMarkup("linkedin", context("instagram"), leakedState), /href="https:\/\/www\.linkedin\.com\/in\/fixture\/"/);
});

test("OPEN renders only valid configured destinations and scoped grants change only their resource", () => {
  assert.equal(resourceMarkup("instagram", context("discord"), {}), "");
  assert.equal(resourceMarkup("github", context("professional"), { resources: { github: "javascript:alert(1)" } }), "");
  const unlockStore = createUnlockStore();
  unlockStore.grant("github", "CHALLENGE_GITHUB");
  const state = { resources, unlockStore };
  assert.match(resourceMarkup("github", context("instagram"), state), /href="https:\/\/github\.com\/fixture"/);
  assert.match(resourceMarkup("discord", context("instagram"), state), /data-open-resource="discord"/);
  assert.doesNotMatch(resourceMarkup("discord", context("instagram"), state), /href=/);
  const discordOnly = createUnlockStore();
  discordOnly.grant("discord", "CHALLENGE_DISCORD_INSTAGRAM");
  assert.match(resourceMarkup("discord", context("instagram"), { resources, unlockStore: discordOnly }), /href="https:\/\/discord\.gg\/fixture"/);
  const githubStillLocked = resourceMarkup("github", context("instagram"), { resources, unlockStore: discordOnly });
  assert.match(githubStillLocked, /data-open-resource="github"/);
  assert.doesNotMatch(githubStillLocked, /href=/);
});

test("Worker configured destinations reach OPEN views without exposing HIDDEN ones", async () => {
  const fetchImpl = async (url) => {
    const resourceId = url.match(/\/api\/resource\/([^?]+)/)?.[1];
    return { ok: true, json: async () => ({ ok: true, resourceId, href: resources[resourceId] }) };
  };
  const personalResources = await loadProfessionalResources({ source: "discord", fetchImpl });
  const personal = renderView(context("discord", "links"), { resources: personalResources });
  assert.match(personal, /href="https:\/\/discord\.gg\/fixture"/);
  assert.doesNotMatch(personal, /linkedin\.com|fixture-cv\.pdf/);
  const professionalResources = await loadProfessionalResources({ source: "professional", fetchImpl });
  const resume = renderView(context("professional", "resume"), { resources: professionalResources });
  assert.match(resume, /href="https:\/\/example\.com\/fixture-cv\.pdf"/);
  assert.doesNotMatch(resume, /discord\.gg|data-resource-id="discord"/);
});

test("project details render evidence-backed sections and preserve Github access gate", () => {
  const personal = renderView(context("discord", "project", "sistema-de-banca"), { projects });
  assert.match(personal, /class="case-section"/);
  assert.match(personal, /class="feature-list"/);
  assert.match(personal, /OCR local/);
  assert.match(personal, /data-open-resource="github" data-project-slug="sistema-de-banca"/);
  assert.doesNotMatch(personal, /github\.com\/fixture|clientes atendidos|Minha participação|100%/);
  const professional = renderView(context("professional", "project", "sistema-de-banca"), { projects });
  assert.match(professional, /href="https:\/\/github\.com\/fixture\/banca"/);
  const fallback = renderView(context("professional", "project", "sistema-de-banca"), {});
  assert.match(fallback, /data-open-project="sistema-de-banca"/);
});

test("Links retains all configured legacy social destinations and Home is a priority subset", () => {
  const inventory = JSON.parse(readFileSync(new URL("../docs/validation/legacy-link-inventory.json", import.meta.url), "utf8"));
  const directory = renderView(context("discord", "links"), {});
  for (const entry of inventory.entries.filter((entry) => entry.classification === "VALID_URL" && !entry.href.startsWith("https://github.com/"))) {
    assert.ok(directory.includes(escapeHtml(entry.href)), `${entry.href} was lost from the directory`);
  }
  assert.match(directory, /data-open-resource="github"/);
  assert.doesNotMatch(directory, /href="#"/);
  const home = renderView(context("discord"), {});
  assert.match(home, /data-resource-id="tiktok"/);
  assert.doesNotMatch(home, /data-resource-id="pinterest"|data-resource-id="whatsapp"|data-resource-id="twitch"/);
});

test("Agora renders real Spotify cover and game data only for permitted identity", () => {
  const presence = { status: "idle", activity: { name: "Fixture Game", type: 0 }, spotify: { title: "Fixture Track", artist: "Fixture Artist", album: "Fixture Album", imageUrl: "https://i.scdn.co/image/fixture", trackUrl: "https://open.spotify.com/track/fixture", isListening: true } };
  const html = renderView(context("discord"), { presence });
  assert.match(html, /Ausente no Discord|Fixture Game/);
  assert.match(html, /class="activity-cover" src="https:\/\/i\.scdn\.co\/image\/fixture"/);
  assert.match(html, /Fixture Track|Fixture Artist/);
  const fallback = renderView(context("discord"), {});
  assert.match(fallback, /Sem atividade ao vivo compartilhada/);
  assert.doesNotMatch(fallback, /API|ID ausente|configuração|erro técnico/i);
  const noArtwork = renderView(context("discord"), { presence: { spotify: { ...presence.spotify, imageUrl: "https://untrusted.example/cover" } } });
  assert.doesNotMatch(noArtwork, /Fixture Track|untrusted\.example/);
});

test("professional recent activity retains its actual timestamp instead of implying a live action", () => {
  const activity = { title: "Atualização no projeto", repository: "fixture/project", url: "https://github.com/fixture/project", occurredAt: "2026-01-01T12:00:00Z" };
  const html = renderView(context("professional"), { githubActivity: activity });
  assert.match(html, /Atividade recente/);
  assert.match(html, /<time datetime="2026-01-01T12:00:00\.000Z"/);
  const invalid = renderView(context("professional"), { githubActivity: { ...activity, occurredAt: "right now" } });
  assert.doesNotMatch(invalid, /fixture\/project/);
});

test("contact form exists only for configured professional contact and preserves safe draft", () => {
  assert.doesNotMatch(renderView(context("professional", "contact"), {}), /data-contact-form|Enviar mensagem/);
  const draft = { name: 'A "fixture"', email: "fixture@example.com", message: "<script>fixture</script> & message" };
  const html = renderView(context("professional", "contact"), { session: { contact: { available: true } }, draft });
  assert.match(html, /data-contact-form/);
  assert.match(html, /id="contact-name" name="name"/);
  assert.match(html, /id="contact-email" name="email"/);
  assert.match(html, /id="contact-message" name="message"/);
  assert.match(html, /name="website"/);
  assert.match(html, /A &quot;fixture&quot;/);
  assert.match(html, /&lt;script&gt;fixture&lt;\/script&gt; &amp; message/);
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(renderView(context("discord", "contact"), { session: { contact: { available: true } }, draft }), /data-contact-form/);
});

test("resume download is absent until a real safe URL exists", () => {
  const fallback = renderView(context("professional", "resume"), { profile });
  assert.doesNotMatch(fallback, /\.pdf|Baixar currículo|download=/);
  assert.match(fallback, /Fixture Professional Name|Sistema de Banca/);
  const configured = renderView(context("professional", "resume"), { profile, resources });
  assert.match(configured, /href="https:\/\/example\.com\/fixture-cv\.pdf"/);
});

test("URL helpers and all supplied profile fields remain safe to embed", () => {
  assert.equal(safeHttpsUrl("javascript:alert(1)"), "");
  assert.equal(safeHttpsUrl("https://user:password@example.com/private"), "");
  assert.equal(escapeHtml('<a href="x">&'), "&lt;a href=&quot;x&quot;&gt;&amp;");
  const html = renderView(context("professional"), { profile: { name: '<img src=x onerror="alert(1)">', bio: "</p><script>bad</script>", avatarUrl: "javascript:alert(1)" } });
  assert.doesNotMatch(html, /<script>|<img src=x|src="javascript:/);
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
});

test("visitor fallbacks omit empty placeholders and integration configuration details on every route", () => {
  for (const source of ["discord", "instagram", "professional"]) {
    for (const page of ["home", "about", "projects", "project", "games", "links", "skills", "resume", "contact"]) {
      const html = renderView(context(source, page, "sistema-de-banca"), {});
      const visibleText = html.replace(/<[^>]*>/g, " ");
      assert.doesNotMatch(visibleText, /\b(TODO|TBD|placeholder|namespace|digest|verifier|LANYARD_USER_ID|GITHUB_USERNAME|CHALLENGE_GITHUB)\b|ID ausente|API key|faltando chave/i);
      assert.doesNotMatch(html, /href="#"|href=""|src=""/);
      assert.ok(visibleText.trim().length > 30);
    }
  }
});
