import { ACCESS, AUDIENCE_POLICIES, CHALLENGE_CONFIG, NAV_ITEMS, RESOURCE_CATALOG } from "./data.mjs";
import { resolveRoute, routeFor } from "./access-router.mjs";
import { resolveIdentity, resolveProjects } from "./content-resolver.mjs";
import { getResourceAccess, mayOpenGate } from "./permission-engine.mjs";
import { resolveNavigation, resolvePage } from "./navigation-resolver.mjs";
import { getChallenge, submitChallenge } from "./challenge-manager.mjs";
import { createUnlockStore } from "./unlock-store.mjs";
import { loadPublicProfile, loadPublicProjects, loadProfessionalResources, loadGithubActivity } from "./integrations/github-public.mjs";
import { loadPresenceActivity } from "./integrations/lanyard.mjs";
import { requestApi } from "./api-client.mjs";
import { renderView, escapeHtml, safeHttpsUrl } from "./view-renderer.mjs";
import { createMotionManager } from "./motion-manager.mjs";
import { createPerformanceMonitor } from "./performance-manager.mjs";

const root = document.documentElement;
const main = document.querySelector("[data-app-main]");
const navList = document.querySelector("[data-nav-list]");
const dialog = document.querySelector("[data-challenge-dialog]");
const form = document.querySelector("[data-challenge-form]");
const live = document.querySelector("[data-live-status]");
const unlockStore = createUnlockStore();
const motion = createMotionManager({ root, atmosphere: document.querySelector("[data-cursor-atmosphere]") });
const monitor = createPerformanceMonitor({ onDegrade: (quality) => motion.setCeiling(quality) });
const emptySession = () => ({ configured: {}, grants: {}, contact: {}, counter: {}, lanyard: {} });
let state = { profile: null, projects: resolveProjects(), resources: {}, presence: null, githubActivity: null, session: emptySession(), draft: { name: "", email: "", message: "" }, unlockStore };
let sourceKey = "", generation = 0, activeChallenge = null, lastFocusedElement = null, lastFocusResource = "";

function currentContext() { return resolveRoute(location.hash); }
function environment() {
  return { width: innerWidth, touch: navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches,
    hardwareConcurrency: navigator.hardwareConcurrency, deviceMemory: navigator.deviceMemory, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches };
}
function announce(message) { live.textContent = message; }
function storage() { try { return localStorage; } catch { return null; } }
function selectedTheme(policyId) {
  const policy = AUDIENCE_POLICIES[policyId];
  if (!policy.themeControl) return policy.theme;
  try { const saved = storage()?.getItem(`sv7:theme:${policyId}`); return ["blood", "dark", "light"].includes(saved) ? saved : policy.theme; } catch { return policy.theme; }
}
function themeMarkup(policyId) {
  if (!AUDIENCE_POLICIES[policyId].themeControl) return "";
  const active = selectedTheme(policyId);
  return `<fieldset class="theme-control"><legend>Aparência</legend><div class="theme-options">${[["blood","Vermelho"],["dark","Escuro"],["light","Claro"]].map(([theme,label]) => `<button type="button" data-theme-choice="${theme}" aria-pressed="${active === theme}" aria-label="Tema ${label.toLowerCase()}"><span class="theme-swatch theme-swatch--${theme}" aria-hidden="true"></span><span class="sr-only">${label}</span></button>`).join("")}</div></fieldset>`;
}
function setMenu(open) {
  document.querySelector("[data-site-rail]").dataset.navOpen = String(open);
  const toggle = document.querySelector("[data-menu-toggle]");
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Fechar navegação" : "Abrir navegação");
}
function render() {
  const context = currentContext(), source = context.entrySourceId.toLowerCase();
  if (sourceKey !== source) {
    sourceKey = source; generation += 1; unlockStore.clear();
    state = { profile: null, projects: resolveProjects(), resources: {}, presence: null, githubActivity: null, session: emptySession(), draft: { name: "", email: "", message: "" }, unlockStore };
    if (dialog.open) dialog.close(); activeChallenge = null;
    hydrateContext(context, generation);
  }
  const identity = resolveIdentity(context.policyId, state.profile);
  const page = resolvePage(context.policyId, context.pageId, state.projects.some((project) => project.slug === context.projectSlug));
  const professional = context.policy.identityVariant === "professional";
  const focused = main.contains(document.activeElement) ? { id: document.activeElement.id, href: document.activeElement.getAttribute("href") } : null;
  root.dataset.audience = context.policyId.toLowerCase(); root.dataset.entrySource = source; root.dataset.theme = selectedTheme(context.policyId);
  motion.setPolicy(context.policyId, environment());
  const brand = document.querySelector("[data-brand]");
  brand.href = routeFor(context.entrySourceId, "home");
  brand.innerHTML = `<span class="brand-mark">${professional ? "/" : "7"}</span><span class="brand-word">${professional ? "PORTFÓLIO" : "SVETKESEVEN"}<small>${professional ? "PROJETOS & CÓDIGO" : "ZVEKT7 / ARQUIVO"}</small></span>`;
  brand.setAttribute("aria-label", professional ? "Portfólio — início" : "Sete — início");
  document.querySelector("[data-rail-note]").textContent = professional ? "Desenvolvimento & projetos públicos." : "Um recorte do meu universo.";
  document.querySelector("[data-context-label]").textContent = identity.label;
  const navigation = resolveNavigation(context.policyId), index = navigation.findIndex((item) => item.id === page);
  document.querySelector("[data-page-index]").textContent = `${String(Math.max(index + 1,1)).padStart(2,"0")} / ${NAV_ITEMS[page]?.label || "PROJETO"}`;
  navList.innerHTML = navigation.map((item,position) => `<li><a href="${routeFor(context.entrySourceId,item.id)}"${page === item.id || (page === "project" && item.id === "projects") ? ' aria-current="page"' : ""}><span class="nav-number" aria-hidden="true">${String(position+1).padStart(2,"0")}</span><span>${escapeHtml(item.label)}</span><span class="nav-arrow" aria-hidden="true">↗</span></a></li>`).join("");
  navList.hidden = false; document.querySelector("[data-shell-nav-loading]")?.remove();
  main.innerHTML = renderView({ ...context, pageId: page }, state);
  document.querySelector("[data-page-title]").textContent = `${page === "project" ? state.projects.find((project) => project.slug === context.projectSlug)?.title || "Projeto" : NAV_ITEMS[page]?.label || "Início"} · ${professional ? "Portfólio" : "Sete"}`;
  document.querySelector("[data-app-footer]").innerHTML = `<a href="${routeFor(context.entrySourceId,"home")}">${professional ? "PROJETOS & DESENVOLVIMENTO" : "7 / SVETKESEVEN"}</a><a href="privacy.html">Privacidade <span aria-hidden="true">↗</span></a><span>V3 / ${professional ? "PORTFÓLIO" : "ARQUIVO DIGITAL"}</span>`;
  document.querySelector("[data-theme-control]").innerHTML = themeMarkup(context.policyId);
  document.querySelector("[data-favicon]").href = professional ? "images/icons/generic-website.svg" : "images/social/svetke-profile-icon.webp";
  main.querySelectorAll("[data-profile-avatar]").forEach((image) => image.addEventListener("error", () => {
    const fallback = document.createElement("div"); fallback.className = "portrait-placeholder"; fallback.textContent = "/"; fallback.setAttribute("aria-hidden","true"); image.replaceWith(fallback);
  }, { once: true }));
  motion.mount(main); monitor.sample(root.dataset.motionQuality?.toUpperCase(), environment());
  if (focused?.id) document.getElementById(focused.id)?.focus({ preventScroll: true });
  else if (focused?.href) [...main.querySelectorAll("a")].find((link) => link.getAttribute("href") === focused.href)?.focus({ preventScroll: true });
  refreshGate();
}
function renderSafely() {
  try { render(); } catch (error) {
    console.error("Não foi possível apresentar o portfólio.", error);
    main.innerHTML = '<section class="runtime-error" role="alert"><h1>Uma pausa por aqui.</h1><p>Atualize a página para tentar novamente.</p></section>';
  }
}
async function hydrateContext(context, token) {
  const source = context.entrySourceId.toLowerCase();
  const session = await requestApi(`/api/session?source=${source}`);
  if (token !== generation) return;
  if (session.ok) { state.session = session; unlockStore.replaceFromSession(session.grants); renderSafely(); }
  const [resources, professional, presence] = await Promise.all([
    loadProfessionalResources({ source }),
    context.policy.integrations.github ? Promise.all([loadPublicProfile({ source }),loadPublicProjects({ source }),loadGithubActivity({ source })]) : null,
    context.policy.integrations.lanyardSpotify ? loadPresenceActivity({ source, enabled: session.lanyard?.available === true }) : null,
  ]);
  if (token !== generation) return;
  state.resources = resources || {}; state.presence = presence;
  if (professional) { state.profile = professional[0]; state.projects = resolveProjects(professional[1]); state.githubActivity = professional[2]; }
  renderSafely();
}
function refreshGate() {
  if (!activeChallenge) return;
  const canValidate = state.session.configured?.[activeChallenge.resourceId] === true;
  const input = form.elements.namedItem("challenge-answer"), submit = form.querySelector("[data-challenge-submit]");
  input.disabled = !canValidate; submit.disabled = !canValidate;
  dialog.querySelector("[data-challenge-notice]").textContent = canValidate ? "O acesso vale apenas para este recurso e tem duração limitada." : "A verificação deste acesso está indisponível no momento.";
}
function openGate(resourceId, trigger) {
  const context = currentContext();
  if (!mayOpenGate(context.policyId, resourceId)) return;
  const decision = getResourceAccess(context.policyId,resourceId,unlockStore);
  if (decision.access !== ACCESS.LOCK) return;
  const challenge = getChallenge(decision.challengeId,CHALLENGE_CONFIG);
  if (!challenge?.policies.includes(context.policyId)) return;
  activeChallenge = challenge; lastFocusedElement = trigger; lastFocusResource = resourceId;
  dialog.querySelector("[data-challenge-title]").textContent = RESOURCE_CATALOG[resourceId]?.name || "";
  dialog.querySelector("[data-challenge-question]").textContent = challenge.question;
  dialog.querySelector("[data-challenge-error]").textContent = "";
  form.reset(); refreshGate(); dialog.showModal();
  (form.elements.namedItem("challenge-answer").disabled ? dialog.querySelector("[data-close-dialog]") : form.elements.namedItem("challenge-answer")).focus();
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeChallenge || !state.session.configured?.[activeChallenge.resourceId]) return;
  const submitted = activeChallenge, token = generation, input = form.elements.namedItem("challenge-answer"), submit = form.querySelector("[data-challenge-submit]");
  submit.disabled = true;
  const result = await submitChallenge(submitted.id,input.value,{ source: sourceKey });
  input.value = "";
  if (token !== generation || activeChallenge !== submitted) return;
  if (!result.ok || result.granted !== true || result.resourceId !== submitted.resourceId) {
    dialog.querySelector("[data-challenge-error]").textContent = result.code === "rate_limited" ? "Aguarde um pouco antes de tentar de novo." : result.code === "unavailable" || result.status === 503 ? "A verificação está indisponível no momento." : "Essa resposta não foi validada. Tente novamente.";
    submit.disabled = false; input.focus(); return;
  }
  const latest = await requestApi(`/api/session?source=${sourceKey}`);
  if (token !== generation) return;
  if (!latest.ok || latest.grants?.[submitted.resourceId] !== true) {
    dialog.querySelector("[data-challenge-error]").textContent = "Não foi possível confirmar o acesso. Tente novamente."; submit.disabled = false; return;
  }
  state.session = latest; unlockStore.replaceFromSession(latest.grants);
  const unlockedResources = await loadProfessionalResources({ source: sourceKey });
  if (token !== generation) return;
  state.resources = unlockedResources; activeChallenge = null; renderSafely(); dialog.close();
  announce(`Acesso a ${RESOURCE_CATALOG[submitted.resourceId].name} liberado nesta sessão.`);
});
dialog.addEventListener("close", () => {
  form.elements.namedItem("challenge-answer").value = ""; activeChallenge = null;
  if (lastFocusedElement?.isConnected) lastFocusedElement.focus();
  else main.querySelector(`[data-resource-id="${lastFocusResource}"]`)?.focus();
  lastFocusedElement = null;
});
dialog.querySelector("[data-close-dialog]").addEventListener("click", () => dialog.close());
document.addEventListener("click", async (event) => {
  const target = event.target.closest("button,a"); if (!target) return;
  if (target.matches("[data-open-resource]")) { openGate(target.dataset.openResource,target); return; }
  if (target.matches("[data-open-project]")) {
    const token = generation; target.disabled = true;
    const result = await requestApi(`/api/resource/github?source=${sourceKey}&project=${encodeURIComponent(target.dataset.openProject)}`);
    if (token !== generation) return; target.disabled = false;
    const url = safeHttpsUrl(result.href); if (result.ok && url) location.assign(url); else announce("Não foi possível abrir o repositório agora.");
  }
  if (target.matches("[data-theme-choice]")) {
    const policyId = currentContext().policyId;
    if (!AUDIENCE_POLICIES[policyId].themeControl) return;
    try { storage()?.setItem(`sv7:theme:${policyId}`,target.dataset.themeChoice); } catch { /* Optional visual preference. */ }
    root.dataset.theme = target.dataset.themeChoice;
    document.querySelectorAll("[data-theme-choice]").forEach((button) => button.setAttribute("aria-pressed",String(button === target)));
  }
  if (target.matches("[data-menu-toggle]")) setMenu(target.getAttribute("aria-expanded") !== "true");
  if (target.closest(".primary-nav")) setMenu(false);
  if (target.matches("[data-share-profile]")) {
    try {
      if (navigator.share) await navigator.share({ title: document.title,url: location.href });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(location.href); announce("Link copiado."); }
      else announce("Copie o endereço desta página no navegador.");
    } catch { announce("Não foi possível compartilhar agora."); }
  }
});
document.addEventListener("input", (event) => {
  if (event.target.closest("[data-contact-form]") && Object.hasOwn(state.draft,event.target.name)) state.draft[event.target.name] = event.target.value;
});
document.addEventListener("submit", async (event) => {
  const contact = event.target.closest("[data-contact-form]"); if (!contact) return; event.preventDefault();
  const button = contact.querySelector("button[type=submit]"), status = contact.querySelector("[data-contact-status]"), token = generation;
  button.disabled = true; status.textContent = "Enviando…";
  const result = await requestApi("/api/contact",{ method:"POST",body:{ ...state.draft,website:contact.elements.namedItem("website").value,source:sourceKey } });
  if (token !== generation || !contact.isConnected) return; button.disabled = false;
  if (result.ok && result.received === true) { state.draft = { name:"",email:"",message:"" }; contact.reset(); for (const name of Object.keys(state.draft)) contact.elements.namedItem(name).value = ""; status.textContent = "Mensagem recebida. Obrigado pelo contato."; }
  else status.textContent = result.code === "rate_limited" ? "Aguarde um pouco antes de enviar outra mensagem." : "Não foi possível receber a mensagem. Tente novamente ou use um dos perfis ao lado.";
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.querySelector("[data-menu-toggle]").getAttribute("aria-expanded") === "true") { setMenu(false); document.querySelector("[data-menu-toggle]").focus(); }
});
window.addEventListener("hashchange", () => { renderSafely(); main.focus({ preventScroll:true }); scrollTo({ top:0,behavior:"instant" }); setMenu(false); });
window.addEventListener("resize", () => motion.setPolicy(currentContext().policyId,environment()),{ passive:true });
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => motion.setPolicy(currentContext().policyId,environment()));
renderSafely();
