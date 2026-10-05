import { ACCESS, AUDIENCE_POLICIES, RESOURCE_CATALOG, SOCIAL_MEDIA } from "./data.mjs";
import { resolveAbout, resolveIdentity, resolveProjects } from "./content-resolver.mjs";
import { getResourceAccess } from "./permission-engine.mjs";
import { resolvePage } from "./navigation-resolver.mjs";
import { routeFor } from "./access-router.mjs";

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

export function safeHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

const e = escapeHtml;
const number = (index) => String(index + 1).padStart(2, "0");
const policyFor = (context) => AUDIENCE_POLICIES[context.policyId];
const hrefFor = (context, page, slug = null) => e(routeFor(context.entrySourceId, page, slug));

function icon(platform) {
  return `<img class="resource-icon" src="images/icons/${e(platform || "generic-website")}.svg" width="20" height="20" alt="" aria-hidden="true" loading="lazy" decoding="async">`;
}

export function resourceMarkup(resourceId, context, state = {}, style = "") {
  const resource = RESOURCE_CATALOG[resourceId] ?? (resourceId === "curriculum" ? { id: "curriculum", name: "Baixar currículo", platform: "generic-code" } : null);
  const rule = getResourceAccess(context.policyId, resourceId, state.unlockStore);
  if (!resource || !rule.visible) return "";
  const configured = state.resources?.[resourceId];
  const href = safeHttpsUrl(typeof configured === "string" ? configured : configured?.href || resource.href);
  if (rule.access === ACCESS.OPEN && !href) return "";
  const className = e(`resource-row resource-link ${style} ${rule.access === ACCESS.LOCK ? "is-locked resource-link--locked" : ""}`.trim());
  const body = `${icon(resource.platform)}<span class="resource-name">${e(resource.name)}</span><span class="resource-trailing">${rule.access === ACCESS.LOCK ? "Desafio" : ""}<span class="resource-arrow" aria-hidden="true">${rule.access === ACCESS.LOCK ? "⌑" : "↗"}</span></span>`;
  if (rule.access === ACCESS.LOCK) {
    return `<button class="${className}" type="button" data-resource-id="${e(resourceId)}" data-open-resource="${e(resourceId)}" aria-label="Abrir desafio para acessar ${e(resource.name)}">${body}</button>`;
  }
  return `<a class="${className}" data-resource-id="${e(resourceId)}" href="${e(href)}" target="_blank" rel="noopener noreferrer">${body}</a>`;
}

function resourcesMarkup(ids, context, state, style = "") {
  return ids.map((id) => resourceMarkup(id, context, state, style)).join("");
}

function bannerMarkup(className = "", eager = false) {
  return `<figure class="banner-composition ${e(className)}" data-parallax>
    <picture class="hero-loop">
      <source srcset="images/social/svetke-main-loop.gif" type="image/gif" media="(prefers-reduced-motion: no-preference)">
      <img src="images/social/svetke-main-poster.webp" width="498" height="175" alt="Cena animada em preto, branco e vermelho da identidade pessoal" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
    </picture>
    <figcaption class="banner-caption">CÓDIGO. JOGOS. PRESENÇA.</figcaption><span class="banner-issue" aria-hidden="true">VII</span>
  </figure>`;
}

function personalAvatar(className = "") {
  return `<img class="profile-icon ${e(className)}" src="images/social/svetke-profile-icon.webp" width="80" height="80" alt="Ícone pessoal de Sete em preto e branco" decoding="async">`;
}

function professionalPortrait(identity, className = "") {
  const url = safeHttpsUrl(identity.avatarUrl);
  if (!url) return `<div class="professional-portrait professional-portrait--fallback ${e(className)}" aria-hidden="true"><span>{ }</span></div>`;
  return `<img class="professional-portrait ${e(className)}" data-profile-avatar src="${e(url)}" width="320" height="320" alt="Foto do perfil profissional" decoding="async">`;
}

function socialArt(id, className = "") {
  const art = SOCIAL_MEDIA.find((item) => item.id === id);
  return art ? `<figure class="${e(className)}"><img src="${e(art.src)}" alt="${e(art.alt)}" width="512" height="512" loading="lazy" decoding="async"></figure>` : "";
}

function technologiesMarkup(project, className = "tech-list") {
  const technologies = Array.isArray(project.technologies) ? project.technologies : [];
  return technologies.length ? `<ul class="${e(className)}" aria-label="Tecnologias">${technologies.map((item) => `<li>${e(item)}</li>`).join("")}</ul>` : "";
}

function projectRows(projects, context, compact = false) {
  const headingTag = compact ? "h3" : "h2";
  return `<div class="project-list ${compact ? "project-list--compact" : ""}">${projects.map((project, index) => `<article class="project-row" data-reveal>
    <span class="project-number" aria-hidden="true">${number(index)}</span>
    <div class="project-copy"><p class="project-meta">${e(project.category || "Projeto")}</p><${headingTag} class="project-title"><a href="${hrefFor(context, "project", project.slug)}">${e(project.title)}<span class="project-arrow" aria-hidden="true">↗</span></a></${headingTag}>${project.description ? `<p class="project-description">${e(project.description)}</p>` : ""}${compact ? "" : technologiesMarkup(project)}</div>
  </article>`).join("")}</div>`;
}

function selectedProjects(projects, context, className = "home-projects") {
  const selected = projects.filter((project) => project.featured).slice(0, 3);
  return `<section class="${e(className)}" aria-labelledby="selected-projects-heading" data-reveal>
    <div class="section-heading"><div><p class="eyebrow">SELEÇÃO / PROJETOS</p><h2 id="selected-projects-heading">Em construção.<br>Em movimento.</h2></div><a class="text-link" href="${hrefFor(context, "projects")}">Todos os projetos <span aria-hidden="true">↗</span></a></div>
    ${projectRows(selected.length ? selected : projects.slice(0, 3), context, true)}
  </section>`;
}

function spotifyMarkup(spotify) {
  const image = safeHttpsUrl(spotify?.imageUrl);
  const track = safeHttpsUrl(spotify?.trackUrl);
  if (spotify?.isListening !== true || !spotify.title || !spotify.artist || !image || !track) return "";
  try {
    if (new URL(image).hostname !== "i.scdn.co" || new URL(track).hostname !== "open.spotify.com") return "";
  } catch { return ""; }
  return `<a class="current-track" href="${e(track)}" target="_blank" rel="noopener noreferrer">
    <img class="activity-cover" src="${e(image)}" width="88" height="88" alt="Capa de ${e(spotify.album || spotify.title)}" loading="lazy" decoding="async">
    <span class="activity-copy"><span class="eyebrow">OUVINDO NO SPOTIFY</span><strong>${e(spotify.title)}</strong><span>${e(spotify.artist)}</span></span><span class="resource-arrow" aria-hidden="true">↗</span>
  </a>`;
}

function nowMarkup(context, state) {
  const policy = policyFor(context);
  let content = "";
  let heading = "Agora";
  if (policy?.integrations.lanyardSpotify && state.presence) {
    const statuses = { online: "Online no Discord", idle: "Ausente no Discord", dnd: "Não perturbe no Discord", offline: "Offline no Discord" };
    const status = statuses[state.presence.status];
    const activity = state.presence.activity?.name;
    content = `${status ? `<p class="current-status"><span class="status-dot" aria-hidden="true"></span>${e(status)}</p>` : ""}${activity ? `<p class="current-game"><span class="eyebrow">ATIVIDADE COMPARTILHADA</span><strong>${e(activity)}</strong></p>` : ""}${spotifyMarkup(state.presence.spotify)}`;
  }
  if (policy?.integrations.github && state.githubActivity) {
    const activity = state.githubActivity;
    const url = safeHttpsUrl(activity.url);
    const timestamp = typeof activity.occurredAt === "string" ? Date.parse(activity.occurredAt) : NaN;
    if (url && new URL(url).hostname === "github.com" && Number.isFinite(timestamp) && activity.title) {
      heading = "Atividade recente";
      content = `<a class="github-activity" href="${e(url)}" target="_blank" rel="noopener noreferrer">${icon("github")}<span class="activity-copy"><strong>${e(activity.title)}</strong><span>${e(activity.repository)}</span><time datetime="${e(new Date(timestamp).toISOString())}">${e(new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(timestamp))}</time></span><span class="resource-arrow" aria-hidden="true">↗</span></a>`;
    }
  }
  return `<aside class="now-module" aria-labelledby="now-heading" data-reveal><div class="now-heading"><p class="eyebrow">PRESENÇA / ATIVIDADE</p><h2 id="now-heading">${heading}</h2></div>${content || '<div class="now-fallback"><span class="now-mark" aria-hidden="true">—</span><p>Sem atividade ao vivo compartilhada.</p></div>'}</aside>`;
}

function personalHome(context, state, identity, projects) {
  return `<section class="personal-hero" aria-labelledby="home-heading">
    <div class="hero-heading"><p class="eyebrow">7 / ZVEKT7 — ESPAÇO PESSOAL</p><h1 id="home-heading">SETE<span class="title-period">.</span></h1><span class="hero-symbol" aria-hidden="true">影</span></div>
    ${bannerMarkup("personal-banner", true)}
    <div class="identity-strip"><div class="identity-intro">${personalAvatar()}<div><p class="eyebrow">SVETKESEVEN / VII</p><p>${e(identity.summary)}</p></div></div><div class="hero-links">${resourcesMarkup(policyFor(context).homeResourceIds, context, state, "hero-resource")}</div></div>
  </section>
  <div class="home-lower">${selectedProjects(projects, context)}${nowMarkup(context, state)}</div>`;
}

function hybridHome(context, state, identity, projects) {
  return `<section class="hybrid-hero" aria-labelledby="home-heading"><div class="hybrid-copy"><p class="eyebrow">7 / ZVEKT7 — PESSOAL & TÉCNICO</p><h1 id="home-heading">Entre ideias.<br>Entre mundos<span class="title-period">.</span></h1><p class="hybrid-statement">${e(identity.summary)}</p><div class="hero-links">${resourcesMarkup(policyFor(context).homeResourceIds, context, state, "hero-resource")}</div></div><div class="hybrid-media">${bannerMarkup("hybrid-banner", true)}<div class="identity-intro">${personalAvatar()}<div><strong>7 / Zvekt7</strong><p>Projetos e referências pessoais.</p></div></div></div></section>
  <div class="home-lower home-lower--hybrid">${selectedProjects(projects, context)}${nowMarkup(context, state)}</div>`;
}

function professionalHome(context, state, identity, projects) {
  return `<section class="professional-hero" aria-labelledby="home-heading"><div class="professional-intro"><p class="eyebrow">PORTFÓLIO / DESENVOLVIMENTO</p><h1 id="home-heading">${e(identity.title)}<span class="title-period">.</span></h1><p class="professional-summary">${e(identity.summary)}</p><div class="hero-links">${resourcesMarkup(policyFor(context).homeResourceIds, context, state, "hero-resource")}</div><a class="text-link" href="${hrefFor(context, "projects")}">Conheça os projetos <span aria-hidden="true">↓</span></a></div>${professionalPortrait(identity)}</section>
  <section class="professional-divider" aria-labelledby="professional-projects-heading" data-reveal><div class="section-heading"><div><p class="eyebrow">TRABALHOS SELECIONADOS</p><h2 id="professional-projects-heading">Sistemas. Interfaces. Soluções.</h2></div><a class="text-link" href="${hrefFor(context, "projects")}">Ver projetos <span aria-hidden="true">↗</span></a></div>${projectRows(projects.filter((project) => project.featured).slice(0, 3), context, true)}</section>
  <div class="professional-lower">${nowMarkup(context, state)}<section class="contact-callout" data-reveal><p class="eyebrow">CONTATO</p><h2>Vamos conversar.</h2><p>Encontre meu perfil profissional e os canais de contato.</p><a class="text-link" href="${hrefFor(context, "contact")}">Entre em contato <span aria-hidden="true">↗</span></a></section></div>`;
}

function renderHome(context, state, identity, projects) {
  const views = { social: personalHome, hybrid: hybridHome, professional: professionalHome };
  return (views[policyFor(context)?.homeVariant] ?? personalHome)(context, state, identity, projects);
}

function viewHeading(kicker, title, description = "") {
  return `<header class="view-heading" data-reveal><p class="eyebrow">${e(kicker)}</p><h1>${e(title)}<span class="title-period">.</span></h1>${description ? `<p>${e(description)}</p>` : ""}</header>`;
}

function renderAbout(context, state, identity, projects) {
  const about = resolveAbout(context.policyId, state.profile);
  const professional = policyFor(context)?.aboutVariant === "professional";
  const art = professional ? "" : socialArt(policyFor(context)?.aboutVariant === "hybrid" ? "eye-sketch" : "portrait", "about-art");
  return `${viewHeading(professional ? "PERFIL / DESENVOLVIMENTO" : "7 / ZVEKT7", "Sobre")}
  <section class="about-layout ${professional ? "about-layout--professional" : ""}" data-reveal><div class="about-copy">${professional ? `<h2>${e(identity.title)}</h2>` : ""}<p class="about-lead">${e(about.body)}</p><p>${professional ? "Os projetos abaixo reúnem diferentes aplicações: operação, pedidos, educação e presença digital. Cada caso apresenta as funcionalidades e tecnologias documentadas." : "Este espaço reúne código, jogos e imagens em uma mesma identidade. Os projetos têm sua própria página, com o processo e os detalhes de cada construção."}</p><a class="text-link" href="${hrefFor(context, "projects")}">Explore os projetos <span aria-hidden="true">↗</span></a></div>${art}</section>
  ${professional ? `<section class="about-projects" data-reveal><div class="section-heading"><h2>Projetos selecionados</h2></div>${projectRows(projects.filter((project) => project.featured).slice(0, 3), context, true)}</section>` : ""}`;
}

function renderProjects(context, projects) {
  return `${viewHeading("SELEÇÃO / PROJETOS", "Projetos", "Aplicações, interfaces e sistemas. Cada projeto tem seu contexto, suas escolhas e seu processo.")}
  <section class="projects-editorial" aria-label="Projetos selecionados">${projectRows(projects, context)}</section>`;
}

function projectDestination(project, context, state) {
  const rule = getResourceAccess(context.policyId, "github", state.unlockStore);
  if (!rule.visible) return "";
  if (rule.access === ACCESS.LOCK) return `<button class="text-link project-source is-locked" type="button" data-resource-id="github" data-open-resource="github" data-project-slug="${e(project.slug)}">GitHub <span>Desafio</span><span aria-hidden="true">⌑</span></button>`;
  const url = safeHttpsUrl(project.url);
  if (url && new URL(url).hostname === "github.com") return `<a class="text-link project-source" data-resource-id="github" href="${e(url)}" target="_blank" rel="noopener noreferrer">Ver código no GitHub <span aria-hidden="true">↗</span></a>`;
  return `<button class="text-link project-source" type="button" data-resource-id="github" data-open-project="${e(project.slug)}">Ver código no GitHub <span aria-hidden="true">↗</span></button>`;
}

function caseSection(index, title, content) {
  return content ? `<section class="case-section" data-reveal><span class="case-number" aria-hidden="true">${number(index)}</span><div><h2>${e(title)}</h2>${content}</div></section>` : "";
}

function renderProjectDetail(project, context, state) {
  const detail = project.caseStudy || {};
  const features = Array.isArray(detail.features) ? detail.features : [];
  const demo = safeHttpsUrl(project.homepage);
  return `<article class="project-detail"><header class="detail-intro" data-reveal><a class="text-link back-link" href="${hrefFor(context, "projects")}"><span aria-hidden="true">←</span> Projetos</a><p class="eyebrow">${e(project.category || "PROJETO")}</p><h1>${e(project.title)}<span class="title-period">.</span></h1>${project.description ? `<p class="detail-summary">${e(project.description)}</p>` : ""}${technologiesMarkup(project)}<div class="detail-links">${projectDestination(project, context, state)}${demo ? `<a class="text-link" href="${e(demo)}" target="_blank" rel="noopener noreferrer">Abrir projeto <span aria-hidden="true">↗</span></a>` : ""}</div></header>
    ${caseSection(0, "O contexto", detail.problem ? `<p>${e(detail.problem)}</p>` : "")}
    ${caseSection(1, "A solução", detail.solution ? `<p>${e(detail.solution)}</p>` : "")}
    ${caseSection(2, "Funcionalidades", features.length ? `<ul class="feature-list">${features.map((feature) => `<li>${e(feature)}</li>`).join("")}</ul>` : "")}
    ${caseSection(3, "Estado do projeto", detail.status ? `<p>${e(detail.status)}</p>` : "")}
  </article>`;
}

function renderGames(context, state) {
  return `${viewHeading("ESPAÇO PESSOAL / VII", "Jogos", "Perfis, anime e referências que acompanho.")}
    <section class="games-layout" data-reveal><div class="games-links"><p class="eyebrow">MEU UNIVERSO</p><h2>Entre uma partida<br>e outra.</h2><p>Os perfis públicos ficam reunidos aqui.</p>${resourcesMarkup(["steam", "myanimelist", "discord"], context, state)}</div>${socialArt("silhouette", "games-art")}</section>`;
}

function renderLinks(context, state) {
  const groups = [
    { title: "Encontre-me", ids: ["tiktok", "instagram", "discord", "bluesky"] },
    { title: "Música e referências", ids: ["spotify", "myanimelist", "pinterest", "youtube"] },
    { title: "Jogos e transmissões", ids: ["steam", "twitch"] },
    { title: "Projetos e contato", ids: ["github", "linkedin", "whatsapp"] },
  ];
  return `${viewHeading("DIRETÓRIO / PERFIS", "Links", "Um lugar para encontrar meus perfis e canais públicos.")}
    <div class="directory-banner" data-reveal>${bannerMarkup("directory-loop")}${personalAvatar("directory-avatar")}</div>
    <div class="directory-layout">${groups.map(({ title, ids }, index) => {
      const entries = resourcesMarkup(ids, context, state, "directory-link");
      return entries ? `<section class="directory-group" data-reveal><div class="section-heading"><span class="project-number" aria-hidden="true">${number(index)}</span><h2>${e(title)}</h2></div><div class="directory-items">${entries}</div></section>` : "";
    }).join("")}</div>`;
}

function renderSkills(projects) {
  const technologies = [...new Set(projects.flatMap((project) => Array.isArray(project.technologies) ? project.technologies : []).filter(Boolean))];
  return `${viewHeading("TECNOLOGIAS / PROJETOS", "Competências", "Tecnologias presentes nos projetos selecionados.")}
    <section class="competencies" aria-label="Tecnologias dos projetos" data-reveal><ul class="competency-list">${technologies.map((technology, index) => `<li><span class="project-number" aria-hidden="true">${number(index)}</span><span class="code-bracket" aria-hidden="true">[</span><strong>${e(technology)}</strong><span class="code-bracket" aria-hidden="true">]</span></li>`).join("")}</ul></section>`;
}

function renderResume(context, state, identity, projects) {
  const download = resourceMarkup("curriculum", context, state, "resume-download");
  return `${viewHeading("PERFIL / PROJETOS", "Currículo", "Perfil profissional, projetos selecionados e tecnologias documentadas.")}
    <div class="resume-layout"><section class="resume-profile" data-reveal><p class="eyebrow">PERFIL</p><h2>${e(identity.title)}</h2><p>${e(identity.summary)}</p>${download}<a class="text-link" href="${hrefFor(context, "skills")}">Tecnologias dos projetos <span aria-hidden="true">↗</span></a></section><section class="resume-projects" data-reveal><div class="section-heading"><h2>Projetos selecionados</h2></div>${projectRows(projects, context, true)}</section></div>`;
}

function contactForm(draft = {}) {
  return `<form class="contact-form" data-contact-form method="post" action="/api/contact">
    <div class="contact-field"><label for="contact-name">Nome</label><input id="contact-name" name="name" type="text" autocomplete="name" minlength="2" maxlength="100" required value="${e(draft.name || "")}"></div>
    <div class="contact-field"><label for="contact-email">E-mail</label><input id="contact-email" name="email" type="email" autocomplete="email" maxlength="254" required value="${e(draft.email || "")}"></div>
    <div class="contact-field contact-field--message"><label for="contact-message">Mensagem</label><textarea id="contact-message" name="message" rows="6" minlength="10" maxlength="3000" required>${e(draft.message || "")}</textarea></div>
    <div class="contact-trap" hidden aria-hidden="true"><label for="contact-website">Website</label><input id="contact-website" name="website" type="text" tabindex="-1" autocomplete="off" value=""></div>
    <p class="contact-privacy">Nome, e-mail e mensagem serão recebidos para responder ao seu contato. <a href="privacy.html">Privacidade</a>.</p>
    <button class="contact-submit" data-contact-submit type="submit">Enviar mensagem <span aria-hidden="true">↗</span></button><p class="contact-status" data-contact-status role="status" aria-live="polite"></p>
  </form>`;
}

function renderContact(context, state) {
  const links = resourcesMarkup(["linkedin", "github"], context, state, "contact-link");
  return `${viewHeading("CONTATO / CONVERSA", "Vamos conversar", "Encontre meu perfil profissional e os projetos que construo.")}
    <section class="contact-layout" data-reveal><div class="contact-links"><p class="eyebrow">PERFIS PROFISSIONAIS</p><h2>Um próximo contato.</h2>${links}</div>${state.session?.contact?.available === true ? contactForm(state.draft) : ""}</section>`;
}

export function renderView(context, state = {}) {
  if (!policyFor(context)) return "";
  const projects = resolveProjects(state.projects);
  const project = projects.find((item) => item.slug === context.projectSlug);
  const page = resolvePage(context.policyId, context.pageId, Boolean(project));
  const identity = resolveIdentity(context.policyId, state.profile);
  const views = {
    home: () => renderHome(context, state, identity, projects),
    about: () => renderAbout(context, state, identity, projects),
    projects: () => renderProjects(context, projects),
    project: () => renderProjectDetail(project, context, state),
    games: () => renderGames(context, state),
    links: () => renderLinks(context, state),
    skills: () => renderSkills(projects),
    resume: () => renderResume(context, state, identity, projects),
    contact: () => renderContact(context, state),
  };
  return (views[page] ?? views.home)();
}
