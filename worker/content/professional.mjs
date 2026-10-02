import { CURATED_PROJECTS } from "../../scripts/v2/content/projects.mjs";

const destinations = {
  "sistema-de-banca": {
    repository: "CristianoRFB/sistema-de-banca",
    url: "https://github.com/CristianoRFB/sistema-de-banca",
    evidence: ["https://github.com/CristianoRFB/sistema-de-banca/blob/main/README.md", "https://github.com/CristianoRFB/sistema-de-banca/blob/main/package.json"],
  },
  "acai-mais-sabor": {
    repository: "CristianoRFB/Acaiteria",
    url: "https://github.com/CristianoRFB/Acaiteria",
    evidence: ["https://github.com/CristianoRFB/Acaiteria/blob/main/README.md", "https://github.com/CristianoRFB/Acaiteria/blob/main/package.json"],
  },
  learnmathk: {
    repository: "learnmathk/learnmathk.github.io",
    url: "https://github.com/learnmathk/learnmathk.github.io",
    evidence: [
      "https://github.com/learnmathk/learnmathk.github.io/blob/main/README.md",
      "https://github.com/learnmathk/learnmathk.github.io/blob/main/package.json",
      "https://github.com/learnmathk/learnmathk.github.io/commit/f39b39ff3a062495be6bcc60c1b2082b8962f49e",
    ],
  },
  "landing-page-clinica-estetica": {
    repository: "CristianoRFB/landing-page-clinica-estetica",
    url: "https://github.com/CristianoRFB/landing-page-clinica-estetica",
    evidence: ["https://github.com/CristianoRFB/landing-page-clinica-estetica/blob/main/README.md"],
  },
};

// Verified public profile facts; this module is bundled only in the Worker.
export const professionalContent = Object.freeze({
  profile: {
    login: "CristianoRFB",
    name: "Cristiano Ronaldo Ferreira Bueno",
    bio: "Cursando Superior, ADS na Fatec | Técnico em ADS",
    avatarUrl: "https://avatars.githubusercontent.com/u/198788328?v=4",
    htmlUrl: "https://github.com/CristianoRFB",
  },
  resources: {
    github: { href: "https://github.com/CristianoRFB" },
    linkedin: { href: "https://www.linkedin.com/in/cristiano-ronaldo-38022033b/" },
    curriculum: { href: null },
  },
  projects: CURATED_PROJECTS.map((project) => ({ ...project, ...destinations[project.slug] })),
});
