import {
  ACCESS,
  AUDIENCE_POLICIES,
  CHALLENGE_CONFIG,
  LANYARD_CONFIG,
  NAV_ITEMS,
  PROFESSIONAL_PROFILE,
  RESOURCE_CATALOG,
  SOCIAL_MEDIA,
} from "./data.mjs";
import { resolveRoute, routeFor } from "./access-router.mjs";
import { resolveAbout, resolveIdentity, resolveProjects, resolveSkills } from "./content-resolver.mjs";
import { getResourceAccess, listVisibleResources, mayOpenGate } from "./permission-engine.mjs";
import { resolveNavigation, resolvePage } from "./navigation-resolver.mjs";
import { getChallenge, validateChallenge } from "./challenge-manager.mjs";
import { createUnlockStore } from "./unlock-store.mjs";
import { loadPublicProfile, loadPublicProjects } from "./integrations/github-public.mjs";
import { loadSpotifyActivity } from "./integrations/lanyard.mjs";
import { applyMotionProfile } from "./motion-manager.mjs";
import { degradeQuality } from "./performance-manager.mjs";

const root = document.documentElement;
const navList = document.querySelector("[data-nav-list]");
const main = document.querySelector("[data-app-main]");
const pageTitle = document.querySelector("[data-page-title]");
const footer = document.querySelector("[data-app-footer]");
const dialog = document.querySelector("[data-challenge-dialog]");
const challengeForm = document.querySelector("[data-challenge-form]");
const unlockStore = createUnlockStore(safeSessionStorage());
const projectsFallback = resolveProjects();
let currentProfile = null;
let currentProjects = [];
let renderVersion = 0;
let lastContextKey = "";
let lastFocusedElement = null;
let activeChallenge = null;
let performanceMonitorStarted = false;

function safeSessionStorage() {
  try { return globalThis.sessionStorage; } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}

function safeLocalStorage() {
  try { return globalThis.localStorage; } catch { return undefined; }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function safeHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function currentEnvironment() {
  return {
    width: globalThis.innerWidth ?? 0,
    touch: (globalThis.navigator?.maxTouchPoints ?? 0) > 0,
    hardwareConcurrency: globalThis.navigator?.hardwareConcurrency ?? 4,
    deviceMemory: globalThis.navigator?.deviceMemory ?? 4,
    reducedMotion: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  };
}

function resourceIcon(platform) {
  return `images/icons/${escapeHtml(platform || "generic-website")}.svg`;
}

function resourceCardMarkup(resourceId, policyId, override = {}) {
  const resource = RESOURCE_CATALOG[resourceId];
  if (!resource) return "";
  const decision = getResourceAccess(policyId, resourceId, unlockStore);
  if (!decision.visible) return "";

  const href = safeHttpsUrl(resource.href);
  if (decision.access === ACCESS.OPEN && !href) return "";

  const name = escapeHtml(override.name || resource.name);
  const icon = resourceIcon(resource.platform);
  const iconMarkup = `<img class="resource-icon" src="${icon}" alt="" aria-hidden="true" loading="lazy" decoding="async">`;
  const status = decision.access === ACCESS.LOCK
    ? `<span class="resource-state">Desafio</span>`
    : `<span class="resource-state">Abrir ↗</span>`;
  const body = `${iconMarkup}<span class="resource-copy"><strong>${name}</strong>${status}</span><span class="resource-arrow" aria-hidden="true">↗</span>`;

  if (decision.access === ACCESS.LOCK) {
    return `<button class="resource-card resource-card--locked" type="button" data-open-resource="${escapeHtml(resourceId)}" aria-label="Abrir desafio para liberar ${name}">${body}</button>`;
  }

  return `<a class="resource-card" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${body}</a>`;
}

function selectedTheme(policyId) {
  const policy = AUDIENCE_POLICIES[policyId];
  const storage = safeLocalStorage();
  if (!policy?.themeControl) return policy?.theme || "professional";
  try {
    const saved = storage?.getItem(`sv7:theme:${policyId}`);
    return ["blood", "dark", "light"].includes(saved) ? saved : policy.theme;
  } catch {
    return policy.theme;
  }
}

function setTheme(theme, policyId) {
  if (!AUDIENCE_POLICIES[policyId]?.themeControl || !["blood", "dark", "light"].includes(theme)) return;
  try { safeLocalStorage()?.setItem(`sv7:theme:${policyId}`, theme); } catch { /* Theme remains in memory. */ }
  root.dataset.theme = theme;
  document.querySelectorAll("[data-theme-choice]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.themeChoice === theme));
  });
}

function themeControlMarkup(policyId) {
  if (!AUDIENCE_POLICIES[policyId]?.themeControl) return "";
  const active = selectedTheme(policyId);
  return `<fieldset class="theme-control"><legend>Aparência</legend><div class="theme-options" role="group" aria-label="Tema visual">
    <button type="button" data-theme-choice="blood" aria-pressed="${active === "blood"}" aria-label="Tema vermelho">Vermelho</button>
    <button type="button" data-theme-choice="dark" aria-pressed="${active === "dark"}" aria-label="Tema escuro">Escuro</button>
    <button type="button" data-theme-choice="light" aria-pressed="${active === "light"}" aria-label="Tema claro">Claro</button>
  </div></fieldset>`;
}

function socialGalleryMarkup() {
  const cards = SOCIAL_MEDIA.map((item) => `<figure class="visual-tile">
    <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.alt)}" loading="lazy" decoding="async">
    <figcaption>${escapeHtml(item.label)}</figcaption>
  </figure>`).join("");
  return `<section class="module-block social-visuals" aria-labelledby="visual-heading">
    <div class="section-heading"><p class="eyebrow">VISUAL</p><h2 id="visual-heading">Recortes do meu universo</h2></div>
    <div class="visual-grid">${cards}</div>
  </section>`;
}

function socialHeroMarkup() {
  return `<div class="identity-media" aria-label="Identidade visual pessoal">
    <img class="profile-icon" src="images/social/svetke-profile-icon.webp" alt="Ícone pessoal em preto e branco" width="96" height="96" fetchpriority="high">
    <picture class="hero-loop">
      <source srcset="images/social/svetke-main-loop.gif" type="image/gif" media="(prefers-reduced-motion: no-preference)">
      <img src="images/social/svetke-profile-icon.webp" alt="Identidade visual pessoal em preto e branco" loading="lazy" decoding="async">
    </picture>
  </div>`;
}

function professionalHeroMarkup(identity) {
  const safeAvatar = safeHttpsUrl(identity.avatarUrl);
  const avatar = safeAvatar
    ? `<img class="professional-avatar" data-profile-avatar src="${escapeHtml(safeAvatar)}" alt="Foto de perfil profissional do GitHub" width="104" height="104" loading="eager" referrerpolicy="no-referrer">`
    : `<div class="professional-avatar professional-avatar--fallback" aria-hidden="true">CR</div>`;
  return `<div class="professional-media">${avatar}<a class="profile-source" href="${escapeHtml(safeHttpsUrl(identity.profileUrl))}" target="_blank" rel="noopener noreferrer">Perfil público do GitHub ↗</a></div>`;
}

function spotifyCardMarkup(activity = null) {
  const image = activity?.imageUrl
    ? `<img class="spotify-art" src="${escapeHtml(safeHttpsUrl(activity.imageUrl))}" alt="Capa do álbum ${escapeHtml(activity.album)}" loading="lazy" referrerpolicy="no-referrer">`
    : `<span class="spotify-art spotify-art--fallback"><img src="images/icons/spotify.svg" alt="" aria-hidden="true"></span>`;
  const status = activity?.isListening
    ? `<p class="eyebrow">OUVINDO AGORA</p><h3>${escapeHtml(activity.title)}</h3><p>${escapeHtml(activity.artist)}${activity.album ? ` · ${escapeHtml(activity.album)}` : ""}</p>`
    : `<p class="eyebrow">SPOTIFY</p><h3>Atividade ao vivo indisponível</h3>`;
  const link = activity?.trackUrl ? safeHttpsUrl(activity.trackUrl) : safeHttpsUrl(RESOURCE_CATALOG.spotify.href);
  return `<article class="spotify-card" data-spotify-card>${image}<div class="spotify-copy">${status}
    ${link ? `<a href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">${activity?.isListening ? "Abrir faixa" : "Abrir perfil do Spotify"} ↗</a>` : ""}
  </div></article>`;
}

function navMarkup(context, currentPage) {
  const items = resolveNavigation(context.policyId);
  return items.map((item) => `<li><a href="${escapeHtml(routeFor(context.entrySourceId, item.id))}"${currentPage === item.id ? ' aria-current="page"' : ""}>${escapeHtml(item.label)}</a></li>`).join("");
}

function resourceGridMarkup(policyId, ids) {
  return listVisibleResources(policyId, ids, unlockStore)
    .map(({ resourceId }) => resourceCardMarkup(resourceId, policyId))
    .join("");
}

function renderHome(context, identity, projects) {
  const policy = AUDIENCE_POLICIES[context.policyId];
  const professional = policy.homeVariant === "professional";
  const featured = (projects.some((project) => project.featured)
    ? projects.filter((project) => project.featured)
    : projects).slice(0, 3);
  const featuredMarkup = featured.map((project) => `<article class="project-card">
    <p class="eyebrow">${escapeHtml(project.language || "PROJETO PÚBLICO")}</p>
    <h3><a href="${escapeHtml(routeFor(context.entrySourceId, "project", project.slug))}">${escapeHtml(project.title)}</a></h3>
    ${project.description ? `<p>${escapeHtml(project.description)}</p>` : ""}
  </article>`).join("");
  const visual = professional ? professionalHeroMarkup(identity) : socialHeroMarkup();
  const extra = policy.integrations.lanyardSpotify ? `${spotifyCardMarkup()}${socialGalleryMarkup()}` : "";
  const quickLinks = resourceGridMarkup(context.policyId, policy.homeResourceIds);

  return `<section class="hero ${professional ? "hero--professional" : "hero--social"}">
    <div class="hero-copy"><p class="eyebrow">${escapeHtml(identity.label)}</p><h1>${escapeHtml(identity.title)}</h1>
      <p class="hero-summary">${escapeHtml(identity.summary)}</p>
      <div class="hero-actions">${quickLinks}</div>
    </div>${visual}
  </section>
  <section class="module-block home-projects"><div class="section-heading"><p class="eyebrow">PROJETOS PÚBLICOS</p><h2>Projetos</h2></div>
    <div class="project-grid">${featuredMarkup}</div><p><a class="text-link" href="${escapeHtml(routeFor(context.entrySourceId, "projects"))}">Ver todos os projetos →</a></p>
  </section>${extra}`;
}

function renderAbout(context, profile) {
  const about = resolveAbout(context.policyId, profile);
  const identity = resolveIdentity(context.policyId, profile);
  return `<section class="view-heading"><p class="eyebrow">${escapeHtml(identity.label)}</p><h1>${escapeHtml(about.title)}</h1></section>
    <article class="prose-card"><p>${escapeHtml(about.body)}</p>${about.note ? `<p class="muted">${escapeHtml(about.note)}</p>` : ""}</article>`;
}

function renderProjectsPage(context, projects) {
  const cards = projects.map((project) => `<article class="project-card project-card--large">
    <div class="project-card__meta"><p class="eyebrow">${escapeHtml(project.language || "PROJETO")}</p>${project.updatedAt ? `<time datetime="${escapeHtml(project.updatedAt)}">${escapeHtml(new Date(project.updatedAt).toLocaleDateString("pt-BR"))}</time>` : ""}</div>
    <h2><a href="${escapeHtml(routeFor(context.entrySourceId, "project", project.slug))}">${escapeHtml(project.title)}</a></h2>
    ${project.description ? `<p>${escapeHtml(project.description)}</p>` : ""}
    <div class="project-actions"><a class="text-link" href="${escapeHtml(routeFor(context.entrySourceId, "project", project.slug))}">Ver detalhes →</a>${projectLinkMarkup(context.policyId, project)}</div>
  </article>`).join("");
  return `<section class="view-heading"><p class="eyebrow">TRABALHOS PÚBLICOS</p><h1>Projetos</h1><p>Projetos publicados em repositórios públicos.</p></section><div class="project-grid">${cards}</div>`;
}

function projectLinkMarkup(policyId, project) {
  const access = getResourceAccess(policyId, "github", unlockStore);
  if (access.access === ACCESS.HIDDEN) return "";
  if (access.access === ACCESS.LOCK) return `<button class="text-button" type="button" data-open-resource="github">Desafio para abrir o repositório ↗</button>`;
  const href = safeHttpsUrl(project.url);
  return href ? `<a class="text-link" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">Repositório GitHub ↗</a>` : "";
}

function renderProjectDetail(context, project) {
  if (!project) return "";
  const technologies = project.language ? `<dl class="detail-list"><div><dt>Tecnologia identificada</dt><dd>${escapeHtml(project.language)}</dd></div></dl>` : "";
  const description = project.description ? `<section><h2>Descrição pública</h2><p>${escapeHtml(project.description)}</p></section>` : "";
  const demo = safeHttpsUrl(project.homepage);
  return `<article class="project-detail"><a class="text-link" href="${escapeHtml(routeFor(context.entrySourceId, "projects"))}">← Projetos</a>
    <p class="eyebrow">DETALHE DO PROJETO</p><h1>${escapeHtml(project.title)}</h1>${description}${technologies}
    <div class="project-actions">${projectLinkMarkup(context.policyId, project)}${demo ? `<a class="text-link" href="${escapeHtml(demo)}" target="_blank" rel="noopener noreferrer">Demo ↗</a>` : ""}</div>
  </article>`;
}

function renderGames(context) {
  return `<section class="view-heading"><p class="eyebrow">ESPAÇO PESSOAL</p><h1>Jogos</h1><p>Perfis públicos de jogos e anime.</p></section>
    <div class="resource-grid">${resourceGridMarkup(context.policyId, ["steam", "myanimelist", "discord"])}</div>`;
}

function renderLinks(context) {
  const ids = ["bluesky", "discord", "github", "instagram", "linkedin", "myanimelist", "pinterest", "spotify", "steam", "tiktok", "twitch", "whatsapp", "youtube"];
  return `<section class="view-heading"><p class="eyebrow">DIRETÓRIO</p><h1>Links</h1><p>Encontre meus perfis e projetos nas plataformas públicas.</p></section>
    <div class="resource-grid">${resourceGridMarkup(context.policyId, ids)}</div>`;
}

function renderSkills(projects) {
  const skills = resolveSkills(projects).items;
  const list = skills.length ? `<section class="module-block"><div class="section-heading"><p class="eyebrow">PROJETOS</p><h2>Tecnologias presentes nos projetos</h2></div><ul class="skill-list">${skills.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section>` : "";
  return `<section class="view-heading"><p class="eyebrow">PROFISSIONAL</p><h1>Competências</h1><p>Linguagens e tecnologias presentes nos projetos publicados.</p></section>${list}`;
}

function renderResume(profile, projects) {
  const skills = resolveSkills(projects).items;
  const projectCards = projects.slice(0, 6).map((project) => `<article class="project-card">
    <p class="eyebrow">${escapeHtml(project.language || "PROJETO PÚBLICO")}</p>
    <h2><a href="${escapeHtml(routeFor("PROFESSIONAL", "project", project.slug))}">${escapeHtml(project.title)}</a></h2>
    ${project.description ? `<p>${escapeHtml(project.description)}</p>` : ""}
  </article>`).join("");
  const projectSection = projectCards ? `<section class="module-block"><div class="section-heading"><p class="eyebrow">PROJETOS</p><h2>Projetos públicos</h2></div><div class="project-grid">${projectCards}</div></section>` : "";
  const skillsSection = skills.length ? `<section class="module-block"><div class="section-heading"><p class="eyebrow">PROJETOS</p><h2>Tecnologias presentes nos projetos</h2></div><ul class="skill-list">${skills.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section>` : "";
  return `<section class="view-heading"><p class="eyebrow">PROFISSIONAL</p><h1>Currículo</h1><p>Perfil, projetos e tecnologias reunidos em um só lugar.</p></section>
    <article class="prose-card"><h2>Perfil</h2><p>${escapeHtml(profile?.bio || PROFESSIONAL_PROFILE.fallbackBio)}</p></article>
    ${projectSection}${skillsSection}`;
}

function renderContact(context) {
  return `<section class="view-heading"><p class="eyebrow">PROFISSIONAL</p><h1>Contato</h1><p>Me encontre pelo LinkedIn ou acompanhe meus projetos no GitHub.</p></section>
    <div class="resource-grid">${resourceGridMarkup(context.policyId, ["github", "linkedin"])}</div>`;
}

function renderCurrentPage(context, identity, projects) {
  const pageId = resolvePage(context.policyId, context.pageId, projects.some((project) => project.slug === context.projectSlug));
  if (pageId === "home") return renderHome(context, identity, projects);
  if (pageId === "about") return renderAbout(context, currentProfile);
  if (pageId === "projects") return renderProjectsPage(context, projects);
  if (pageId === "project") return renderProjectDetail(context, projects.find((project) => project.slug === context.projectSlug));
  if (pageId === "games") return renderGames(context);
  if (pageId === "links") return renderLinks(context);
  if (pageId === "skills") return renderSkills(projects);
  if (pageId === "resume") return renderResume(currentProfile, projects);
  if (pageId === "contact") return renderContact(context);
  return renderHome(context, identity, projects);
}

function renderFooter(context) {
  const sourceUrl = routeFor(context.entrySourceId, "home");
  return `<div class="footer-inner"><a href="${escapeHtml(sourceUrl)}">Voltar ao início</a><a href="privacy.html">Privacidade</a><span>SVETKESEVEN V2 · site estático</span></div>`;
}

function render() {
  const version = ++renderVersion;
  const context = resolveRoute(window.location.hash);
  const policy = AUDIENCE_POLICIES[context.policyId];
  const projects = currentProjects.length ? currentProjects : projectsFallback;
  const projectExists = projects.some((project) => project.slug === context.projectSlug);
  const pageId = resolvePage(context.policyId, context.pageId, projectExists);
  const identity = resolveIdentity(context.policyId, currentProfile);

  root.dataset.audience = policy.id.toLowerCase();
  root.dataset.entrySource = context.entrySourceId.toLowerCase();
  root.dataset.theme = selectedTheme(context.policyId);
  applyMotionProfile(root, context.policyId, currentEnvironment());
  navList.innerHTML = navMarkup(context, pageId);
  navList.hidden = false;
  document.querySelector("[data-shell-nav-loading]")?.remove();
  main.innerHTML = renderCurrentPage(context, identity, projects);
  pageTitle.textContent = pageId === "project"
    ? `${projects.find((project) => project.slug === context.projectSlug)?.title || "Projeto"} · SvekteSeven`
    : `${NAV_ITEMS[pageId]?.label || "Início"} · SvekteSeven`;
  footer.innerHTML = renderFooter(context);
  document.querySelector("[data-theme-control]").innerHTML = themeControlMarkup(context.policyId);

  document.querySelectorAll("[data-profile-avatar]").forEach((image) => {
    image.addEventListener("error", () => image.replaceWith(Object.assign(document.createElement("span"), {
      className: "professional-avatar professional-avatar--fallback",
      textContent: "CR",
      ariaHidden: "true",
    })), { once: true });
  });

  const contextKey = `${context.policyId}:${context.pageId}`;
  if (policy.integrations.github && lastContextKey !== contextKey) hydrateProfessional(version);
  if (policy.integrations.lanyardSpotify && context.pageId === "home" && lastContextKey !== contextKey) hydrateSpotify(version);
  lastContextKey = contextKey;
  monitorFrames();
}

async function hydrateProfessional(version) {
  const [profile, remoteProjects] = await Promise.all([loadPublicProfile({ storage: safeSessionStorage() }), loadPublicProjects({ storage: safeSessionStorage() })]);
  const activePolicy = AUDIENCE_POLICIES[resolveRoute(window.location.hash).policyId];
  if (version !== renderVersion || !activePolicy?.integrations.github) return;
  currentProfile = profile;
  currentProjects = resolveProjects(remoteProjects);
  renderSafely();
}

async function hydrateSpotify(version) {
  const activity = await loadSpotifyActivity();
  const activePolicy = AUDIENCE_POLICIES[resolveRoute(window.location.hash).policyId];
  if (version !== renderVersion || !activePolicy?.integrations.lanyardSpotify) return;
  if (!activity) return;
  const card = document.querySelector("[data-spotify-card]");
  if (!card) return;
  const parsed = document.createElement("div");
  parsed.innerHTML = spotifyCardMarkup(activity);
  card.replaceWith(parsed.firstElementChild);
}

function openGate(resourceId, trigger) {
  const context = resolveRoute(window.location.hash);
  if (!mayOpenGate(context.policyId, resourceId)) return;
  const rule = getResourceAccess(context.policyId, resourceId, unlockStore);
  if (rule.access !== ACCESS.LOCK) return;
  const challenge = getChallenge(rule.challengeId, CHALLENGE_CONFIG);
  if (!challenge || !challenge.policies.includes(context.policyId)) return;

  activeChallenge = challenge;
  lastFocusedElement = trigger;
  const input = challengeForm.elements.namedItem("challenge-answer");
  const submit = challengeForm.querySelector("[data-challenge-submit]");
  const canValidate = Boolean(challenge.verifier.configured && challenge.verifier.salt && challenge.verifier.digest);
  dialog.querySelector("[data-challenge-title]").textContent = RESOURCE_CATALOG[resourceId]?.name || "Acesso";
  dialog.querySelector("[data-challenge-question]").textContent = challenge.question;
  dialog.querySelector("[data-challenge-notice]").textContent = canValidate ? "" : "A verificação deste acesso está indisponível no momento.";
  dialog.querySelector("[data-challenge-error]").textContent = "";
  challengeForm.reset();
  input.disabled = !canValidate;
  submit.disabled = !canValidate;
  dialog.showModal();
  (canValidate ? input : dialog.querySelector("[data-close-dialog]")).focus();
}

challengeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeChallenge) return;
  if (!activeChallenge.verifier.configured || !activeChallenge.verifier.salt || !activeChallenge.verifier.digest) return;
  const input = challengeForm.elements.namedItem("challenge-answer");
  const valid = await validateChallenge(activeChallenge.id, input.value);
  if (!valid) {
    dialog.querySelector("[data-challenge-error]").textContent = "Não foi possível validar o desafio. Tente novamente.";
    input.focus();
    return;
  }
  unlockStore.grant(activeChallenge.resourceId, activeChallenge.id);
  dialog.close();
  document.querySelector("[data-live-status]").textContent = `Acesso a ${RESOURCE_CATALOG[activeChallenge.resourceId]?.name || "este recurso"} liberado nesta sessão.`;
  activeChallenge = null;
  renderSafely();
});

dialog.addEventListener("close", () => {
  if (lastFocusedElement?.isConnected) lastFocusedElement.focus();
  lastFocusedElement = null;
});

dialog.querySelector("[data-close-dialog]").addEventListener("click", () => dialog.close());

document.addEventListener("click", (event) => {
  const gateButton = event.target.closest("[data-open-resource]");
  if (gateButton) {
    openGate(gateButton.dataset.openResource, gateButton);
    return;
  }

  const themeButton = event.target.closest("[data-theme-choice]");
  if (themeButton) {
    const context = resolveRoute(window.location.hash);
    setTheme(themeButton.dataset.themeChoice, context.policyId);
    return;
  }

  if (event.target.closest("[data-share-profile]")) shareCurrentPage();
});

async function shareCurrentPage() {
  const payload = { title: document.title, text: "SvekteSeven", url: window.location.href };
  try {
    if (navigator.share) await navigator.share(payload);
    else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload.url);
      document.querySelector("[data-live-status]").textContent = "Link copiado.";
    } else {
      document.querySelector("[data-live-status]").textContent = "Use a opção de compartilhamento do navegador.";
    }
  } catch {
    document.querySelector("[data-live-status]").textContent = "Não foi possível compartilhar agora.";
  }
}

function monitorFrames() {
  if (performanceMonitorStarted || !globalThis.requestAnimationFrame) return;
  const environment = currentEnvironment();
  if (environment.reducedMotion) return;
  performanceMonitorStarted = true;
  let frames = 0;
  let previous = 0;
  let totalFrameTime = 0;
  let quality = root.dataset.motionQuality?.toUpperCase() || "LOW";

  const sample = (now) => {
    if (previous) {
      totalFrameTime += now - previous;
      frames += 1;
    }
    previous = now;
    if (frames < 90) {
      requestAnimationFrame(sample);
      return;
    }
    const average = totalFrameTime / frames;
    if (average > 24 && quality !== "LOW") {
      quality = degradeQuality(quality);
      root.dataset.motionQuality = quality.toLowerCase();
      frames = 0;
      previous = 0;
      totalFrameTime = 0;
      requestAnimationFrame(sample);
      return;
    }
    performanceMonitorStarted = false;
  };
  requestAnimationFrame(sample);
}

function renderSafely() {
  try {
    render();
  } catch (error) {
    console.error("Falha ao renderizar o contexto atual.", error);
    navList.replaceChildren();
    navList.hidden = true;
    main.innerHTML = `<section class="runtime-error" role="alert"><h1>Conteúdo temporariamente indisponível</h1><p>Atualize a página para tentar novamente.</p></section>`;
    pageTitle.textContent = "Conteúdo indisponível · SvekteSeven";
  }
}

window.addEventListener("hashchange", renderSafely);
window.addEventListener("resize", () => {
  const context = resolveRoute(window.location.hash);
  applyMotionProfile(root, context.policyId, currentEnvironment());
});

renderSafely();
