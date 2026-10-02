// Select presentation rules from source; only verified resource cookies authenticate LOCK.
const PERSONAL = Object.freeze({ github: "LOCK", discord: "OPEN", linkedin: "HIDDEN", curriculum: "HIDDEN" });
const HYBRID = Object.freeze({ github: "LOCK", discord: "LOCK", linkedin: "OPEN", curriculum: "HIDDEN" });
const PROFESSIONAL = Object.freeze({ github: "OPEN", discord: "HIDDEN", linkedin: "OPEN", curriculum: "OPEN" });
export const EDGE_POLICIES = Object.freeze({ direct: PERSONAL, discord: PERSONAL, tiktok: PERSONAL, instagram: HYBRID, professional: PROFESSIONAL });
export const EDGE_CHALLENGES = Object.freeze({
  github: { id: "CHALLENGE_GITHUB", resources: ["github"], allowedSources: ["direct", "discord", "tiktok", "instagram"], secretPrefix: "CHALLENGE_GITHUB" },
  discord: { id: "CHALLENGE_DISCORD_INSTAGRAM", resources: ["discord"], allowedSources: ["instagram"], secretPrefix: "CHALLENGE_DISCORD" },
});

export function normalizeSource(value) {
  const source = String(value ?? "direct").trim().toLowerCase();
  return Object.hasOwn(EDGE_POLICIES, source) ? source : null;
}

export function challengeConfigured(env, resourceId) {
  const challenge = EDGE_CHALLENGES[resourceId];
  return Boolean(challenge && typeof env[`${challenge.secretPrefix}_SALT`] === "string" && env[`${challenge.secretPrefix}_SALT`].length >= 16 && /^[a-fA-F0-9]{64}$/.test(env[`${challenge.secretPrefix}_DIGEST`] ?? "") && typeof env.SESSION_SECRET === "string" && env.SESSION_SECRET.length >= 32);
}
