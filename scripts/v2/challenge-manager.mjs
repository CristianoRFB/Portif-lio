import { CHALLENGE_CONFIG } from "./data.mjs";
import { requestApi } from "./api-client.mjs";
export function normalizeChallengeInput(value) {
  return String(value ?? "").normalize("NFC").trim().toLocaleLowerCase("pt-BR");
}
export function getChallenge(challengeId, definitions = CHALLENGE_CONFIG) {
  return definitions[challengeId] ?? null;
}
export async function submitChallenge(challengeId, candidate, options = {}) {
  const challenge = getChallenge(challengeId);
  if (!challenge || !String(candidate ?? "").trim()) return { ok: false, code: "invalid_answer" };
  return requestApi(`/api/challenge/${challenge.resourceId}`, {
    ...options, method: "POST",
    body: { answer: String(candidate), source: options.source ?? "direct" },
  });
}
export async function validateChallenge(challengeId, candidate, options = {}) {
  const result = await submitChallenge(challengeId, candidate, options);
  return result.ok === true && result.granted === true && result.resourceId === getChallenge(challengeId)?.resourceId;
}
