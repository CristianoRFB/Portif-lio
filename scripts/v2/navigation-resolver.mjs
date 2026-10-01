import { AUDIENCE_POLICIES, NAV_ITEMS } from "./data.mjs";

export function resolveNavigation(policyId) {
  const policy = AUDIENCE_POLICIES[policyId];
  if (!policy) return [];
  return policy.navigation.map((pageId) => ({ id: pageId, label: NAV_ITEMS[pageId].label }));
}

export function resolvePage(policyId, pageId, projectExists = false) {
  const policy = AUDIENCE_POLICIES[policyId];
  if (!policy) return "home";
  if (pageId === "project") return projectExists && policy.resources.projectDetails?.access === "OPEN" ? "project" : "home";
  return policy.navigation.includes(pageId) ? pageId : "home";
}
