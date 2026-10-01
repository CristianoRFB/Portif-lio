import { ACCESS, AUDIENCE_POLICIES } from "./data.mjs";

export function getResourceRule(policyId, resourceId) {
  const policy = AUDIENCE_POLICIES[policyId];
  if (!policy) return { access: ACCESS.HIDDEN };
  return policy.resources[resourceId] ?? { access: ACCESS.HIDDEN };
}

export function getResourceAccess(policyId, resourceId, unlockStore) {
  const rule = getResourceRule(policyId, resourceId);
  if (rule.access === ACCESS.HIDDEN) return { ...rule, resourceId, visible: false };

  if (rule.access === ACCESS.LOCK && unlockStore?.isUnlocked(resourceId, rule.challengeId)) {
    return { ...rule, resourceId, originalAccess: ACCESS.LOCK, access: ACCESS.OPEN, visible: true };
  }

  return { ...rule, resourceId, visible: true };
}

export function listVisibleResources(policyId, resourceIds, unlockStore) {
  return resourceIds
    .map((resourceId) => getResourceAccess(policyId, resourceId, unlockStore))
    .filter((rule) => rule.visible);
}

export function mayOpenGate(policyId, resourceId) {
  const rule = getResourceRule(policyId, resourceId);
  return rule.access === ACCESS.LOCK && Boolean(rule.challengeId);
}
