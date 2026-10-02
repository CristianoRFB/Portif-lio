import { CHALLENGE_CONFIG } from "./data.mjs";
// Presentation state only. The Worker verifies its signed cookie on every protected request.
export function createUnlockStore(_storage = null, definitions = CHALLENGE_CONFIG) {
  let grants = {};
  return Object.freeze({
    isUnlocked(resourceId, challengeId) {
      return Boolean(resourceId && challengeId && grants[resourceId] === challengeId);
    },
    grant(resourceId, challengeId) {
      if (!resourceId || !challengeId || definitions[challengeId]?.resourceId !== resourceId) return false;
      grants = { ...grants, [resourceId]: challengeId };
      return true;
    },
    replaceFromSession(sessionGrants = {}) {
      grants = Object.fromEntries(Object.values(definitions)
        .filter((definition) => sessionGrants[definition.resourceId] === true)
        .map((definition) => [definition.resourceId, definition.id]));
    },
    clear() { grants = {}; },
    snapshot() { return { ...grants }; },
  });
}
