import { AUDIENCE_POLICIES } from "./data.mjs";
import { chooseQuality } from "./performance-manager.mjs";

export function resolveMotionProfile(policyId, environment = {}) {
  const policy = AUDIENCE_POLICIES[policyId];
  return !policy || environment.reducedMotion ? "LOW" : chooseQuality(policy.motionProfile, environment);
}
export function applyMotionProfile(root, policyId, environment = {}) {
  const profile = resolveMotionProfile(policyId, environment);
  root?.setAttribute("data-motion-quality", profile.toLowerCase());
  root?.setAttribute("data-motion-profile", (AUDIENCE_POLICIES[policyId]?.motionProfile ?? "LOW").toLowerCase());
  return profile;
}
const ORDER = ["HIGH", "MEDIUM", "LOW"];
export function createMotionManager({ root, atmosphere } = {}) {
  let policyId = "", environment = {}, ceiling = "HIGH", quality = "LOW";
  let frame = 0, observer = null, pointerBound = false, visible = true;
  let targetX = 0, targetY = 0, currentX = 0, currentY = 0;
  let banner = null, bannerRect = null, bannerFrame = 0, mounted = null;
  const tick = () => {
    frame = 0;
    if (quality === "LOW" || !visible) return;
    currentX += (targetX - currentX) * 0.12; currentY += (targetY - currentY) * 0.12;
    if (atmosphere) atmosphere.style.transform = `translate3d(${currentX - 300}px,${currentY - 300}px,0)`;
    if (Math.abs(targetX-currentX) + Math.abs(targetY-currentY) > 0.5) frame = requestAnimationFrame(tick);
  };
  const onPointer = (event) => {
    targetX = event.clientX; targetY = event.clientY;
    if (atmosphere) atmosphere.dataset.active = "true";
    if (!frame) frame = requestAnimationFrame(tick);
  };
  const onLeave = () => { if (atmosphere) atmosphere.dataset.active = "false"; };
  const onScroll = () => {
    if (quality !== "HIGH" || !banner || !bannerRect || bannerFrame) return;
    bannerFrame = requestAnimationFrame(() => {
      bannerFrame = 0;
      const offset = Math.max(-8,Math.min(8,(scrollY-bannerRect) * 0.035));
      banner.style.transform = `translate3d(0,${offset}px,0)`;
    });
  };
  const sync = () => {
    const requested = resolveMotionProfile(policyId,environment);
    quality = ORDER[Math.max(ORDER.indexOf(requested),ORDER.indexOf(ceiling))] || "LOW";
    root?.setAttribute("data-motion-quality",quality.toLowerCase());
    root?.setAttribute("data-motion-profile",(AUDIENCE_POLICIES[policyId]?.motionProfile || "LOW").toLowerCase());
    const mouseEnabled = quality !== "LOW" && !environment.touch && !environment.reducedMotion;
    if (mouseEnabled && !pointerBound) {
      document.addEventListener("pointermove",onPointer,{ passive:true });
      document.addEventListener("pointerleave",onLeave,{ passive:true });
      window.addEventListener("scroll",onScroll,{ passive:true }); pointerBound = true;
    } else if (!mouseEnabled && pointerBound) {
      document.removeEventListener("pointermove",onPointer); document.removeEventListener("pointerleave",onLeave);
      window.removeEventListener("scroll",onScroll); pointerBound = false;
    }
    if (!mouseEnabled) {
      cancelAnimationFrame(frame); frame = 0; onLeave();
      if (atmosphere) atmosphere.style.transform = "";
    }
    if (quality !== "HIGH" && banner) banner.style.transform = "";
    if (quality === "LOW") {
      observer?.disconnect();
      mounted?.querySelectorAll("[data-reveal]").forEach((element) => { element.dataset.revealed = "true"; });
    }
  };
  document.addEventListener("visibilitychange",() => {
    visible = !document.hidden;
    if (!visible) { cancelAnimationFrame(frame); frame = 0; onLeave(); }
  });
  return Object.freeze({
    setPolicy(nextPolicy,nextEnvironment = {}) { policyId = nextPolicy; environment = nextEnvironment; sync(); },
    setCeiling(next) { if (ORDER.includes(next)) { ceiling = ORDER[Math.max(ORDER.indexOf(ceiling),ORDER.indexOf(next))]; sync(); } },
    mount(container) {
      mounted = container;
      observer?.disconnect(); cancelAnimationFrame(bannerFrame); bannerFrame = 0;
      banner = container?.querySelector("[data-parallax]"); bannerRect = banner ? banner.getBoundingClientRect().top + scrollY : null;
      if (quality === "LOW" || !globalThis.IntersectionObserver) return;
      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.dataset.revealed = "true"; observer.unobserve(entry.target); } });
      },{ threshold:0.08,rootMargin:"0px 0px 32px 0px" });
      container.querySelectorAll("[data-reveal]").forEach((element) => {
        if (element.getBoundingClientRect().top < innerHeight) element.dataset.revealed = "true";
        else { element.dataset.revealed = "false"; observer.observe(element); }
      });
    },
  });
}
