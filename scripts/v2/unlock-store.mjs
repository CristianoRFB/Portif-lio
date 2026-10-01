import { CHALLENGE_CONFIG } from "./data.mjs";

const STORAGE_KEY = "sv7:resource-grants:v2";

function readGrants(storage, definitions) {
  try {
    const parsed = JSON.parse(storage?.getItem(STORAGE_KEY) ?? "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([resourceId, challengeId]) => (
      typeof challengeId === "string" && definitions[challengeId]?.resourceId === resourceId
    )));
  } catch {
    return {};
  }
}

export function createUnlockStore(storage = globalThis.sessionStorage, definitions = CHALLENGE_CONFIG) {
  let grants = readGrants(storage, definitions);

  function persist() {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(grants));
    } catch {
      // Private browsing or storage limits keep the grant in memory for this page only.
    }
  }

  return Object.freeze({
    isUnlocked(resourceId, challengeId) {
      return Boolean(resourceId && challengeId && grants[resourceId] === challengeId);
    },
    grant(resourceId, challengeId) {
      if (!resourceId || !challengeId || definitions[challengeId]?.resourceId !== resourceId) return false;
      grants = { ...grants, [resourceId]: challengeId };
      persist();
      return true;
    },
    clear() {
      grants = {};
      persist();
    },
    snapshot() {
      return { ...grants };
    },
  });
}
