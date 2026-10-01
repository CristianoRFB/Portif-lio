import { AUDIENCE_POLICIES } from "./data.mjs";
import { chooseQuality } from "./performance-manager.mjs";

export function resolveMotionProfile(policyId, environment = {}) {
  const policy = AUDIENCE_POLICIES[policyId];
  if (!policy) return "LOW";
  if (environment.reducedMotion) return "LOW";
  return chooseQuality(policy.motionProfile, environment);
}

export function applyMotionProfile(root, policyId, environment = {}) {
  const profile = resolveMotionProfile(policyId, environment);
  root?.setAttribute("data-motion-quality", profile.toLowerCase());
  root?.setAttribute("data-motion-profile", (AUDIENCE_POLICIES[policyId]?.motionProfile ?? "LOW").toLowerCase());
  return profile;
}
