const QUALITY_ORDER = ["HIGH", "MEDIUM", "LOW"];

export function profileDevice(environment = {}) {
  const width = environment.width ?? globalThis.innerWidth ?? 0;
  const touch = environment.touch ?? (globalThis.navigator?.maxTouchPoints > 0);
  const reducedMotion = environment.reducedMotion ?? false;
  const cores = environment.hardwareConcurrency ?? globalThis.navigator?.hardwareConcurrency ?? 4;
  const memory = environment.deviceMemory ?? globalThis.navigator?.deviceMemory ?? 4;

  if (reducedMotion || touch || width < 700 || cores <= 4 || memory <= 4) return "LOW";
  if (cores >= 8 && memory >= 8 && width >= 1200) return "HIGH";
  return "MEDIUM";
}

export function chooseQuality(policyProfile, environment = {}) {
  const deviceQuality = profileDevice(environment);
  const policyRank = QUALITY_ORDER.indexOf(policyProfile);
  const deviceRank = QUALITY_ORDER.indexOf(deviceQuality);
  return QUALITY_ORDER[Math.max(policyRank, deviceRank, 0)] ?? "LOW";
}

export function degradeQuality(currentQuality) {
  const index = QUALITY_ORDER.indexOf(currentQuality);
  return QUALITY_ORDER[Math.min(index + 1, QUALITY_ORDER.length - 1)] ?? "LOW";
}
