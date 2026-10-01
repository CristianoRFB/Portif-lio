import { ENTRY_SOURCES, AUDIENCE_POLICIES } from "./data.mjs";

const ROUTE_PAGES = new Set(["home", "about", "projects", "games", "links", "skills", "resume", "contact", "project"]);

export function resolveRoute(hash = "") {
  const parts = String(hash).replace(/^#\/?/, "").split("/").filter(Boolean).map((part) => {
    try { return decodeURIComponent(part); } catch { return ""; }
  });
  const source = Object.values(ENTRY_SOURCES).find((item) => item.route && item.route === parts[0]) ?? ENTRY_SOURCES.direct;
  const hasSourcePrefix = Boolean(source.route && parts[0] === source.route);
  const pageCandidate = hasSourcePrefix ? parts[1] : parts[0];
  const pageId = ROUTE_PAGES.has(pageCandidate) ? pageCandidate : "home";
  const projectSlug = pageId === "project" ? (hasSourcePrefix ? parts[2] : parts[1]) ?? null : null;
  const policy = AUDIENCE_POLICIES[source.policyId];

  return Object.freeze({
    entrySourceId: source.id,
    sourceGroup: source.sourceGroup,
    policyId: source.policyId,
    pageId,
    projectSlug,
    policy,
  });
}

export function routeFor(sourceId, pageId = "home", projectSlug = null) {
  const source = Object.values(ENTRY_SOURCES).find((item) => item.id === sourceId) ?? ENTRY_SOURCES.direct;
  const segments = [source.route, pageId, ...(projectSlug ? [projectSlug] : [])].filter(Boolean);
  return `#${segments.map(encodeURIComponent).join("/")}`;
}
