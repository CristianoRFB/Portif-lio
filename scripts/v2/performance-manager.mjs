const QUALITY_ORDER = ["HIGH", "MEDIUM", "LOW"];

export function profileDevice(environment = {}) {
  const width = environment.width ?? globalThis.innerWidth ?? 0;
  const touch = environment.touch ?? (globalThis.navigator?.maxTouchPoints > 0);
  const reducedMotion = environment.reducedMotion ?? false;
  const cores = environment.hardwareConcurrency ?? globalThis.navigator?.hardwareConcurrency ?? 4;
  const memory = environment.deviceMemory ?? globalThis.navigator?.deviceMemory ?? 8;

  if (reducedMotion || touch || width < 700 || cores <= 2 || memory <= 2) return "LOW";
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

export function createPerformanceMonitor({ onDegrade = () => {} } = {}) {
  let sampling = false;
  return Object.freeze({
    sample(initialQuality, environment = {}) {
      if (sampling || initialQuality === "LOW" || environment.reducedMotion || environment.touch || !globalThis.requestAnimationFrame) return;
      sampling = true;
      let quality = initialQuality, previous = 0, count = 0, total = 0, slow = 0;
      const frame = (now) => {
        if (globalThis.document?.hidden) { sampling = false; return; }
        const duration = previous ? now - previous : 0;
        previous = now;
        if (duration > 0 && duration < 150) { count += 1; total += duration; if (duration > 28) slow += 1; }
        if (count < 120) { requestAnimationFrame(frame); return; }
        if ((total / count > 26 || slow / count > 0.3) && quality !== "LOW") {
          quality = degradeQuality(quality); onDegrade(quality);
          if (quality !== "LOW") { previous = 0; count = 0; total = 0; slow = 0; requestAnimationFrame(frame); return; }
        }
        sampling = false;
      };
      requestAnimationFrame(frame);
    },
  });
}
