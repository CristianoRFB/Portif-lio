import { CHALLENGE_CONFIG } from "./data.mjs";

export function normalizeChallengeInput(value) {
  return String(value ?? "").normalize("NFC").trim().toLocaleLowerCase("pt-BR");
}

async function sha256Hex(value, cryptoProvider) {
  const bytes = new TextEncoder().encode(value);
  const digest = await cryptoProvider.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

export function getChallenge(challengeId, definitions = CHALLENGE_CONFIG) {
  return definitions[challengeId] ?? null;
}

export async function validateChallenge(challengeId, candidate, options = {}) {
  const definitions = options.definitions ?? CHALLENGE_CONFIG;
  const challenge = definitions[challengeId];
  const cryptoProvider = options.cryptoProvider ?? globalThis.crypto;
  const salt = challenge?.verifier?.salt;
  const expectedDigest = challenge?.verifier?.digest;

  if (!challenge || !salt || !expectedDigest || !cryptoProvider?.subtle?.digest) return false;

  const normalized = normalizeChallengeInput(candidate);
  if (!normalized) return false;
  const actualDigest = await sha256Hex(`${salt}:${normalized}`, cryptoProvider);
  return constantTimeEqual(actualDigest, expectedDigest.toLowerCase());
}
