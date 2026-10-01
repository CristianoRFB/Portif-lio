const OPEN = "OPEN";
const LOCK = "LOCK";
const HIDDEN = "HIDDEN";
const VARIANT = "VARIANT";

export const ACCESS = Object.freeze({ OPEN, LOCK, HIDDEN, VARIANT });

export const ENTRY_SOURCES = Object.freeze({
  direct: { id: "DIRECT", route: "", sourceGroup: "SOCIAL", policyId: "PERSONAL" },
  discord: { id: "DISCORD", route: "discord", sourceGroup: "SOCIAL", policyId: "PERSONAL" },
  tiktok: { id: "TIKTOK", route: "tiktok", sourceGroup: "SOCIAL", policyId: "PERSONAL" },
  instagram: { id: "INSTAGRAM", route: "instagram", sourceGroup: "HYBRID", policyId: "HYBRID" },
  professional: { id: "PROFESSIONAL", route: "professional", sourceGroup: "PROFESSIONAL", policyId: "PROFESSIONAL" },
});

const socialOpen = ["bluesky", "instagram", "pinterest", "spotify", "steam", "tiktok", "twitch", "whatsapp", "myanimelist", "youtube"];

function socialRules() {
  return Object.fromEntries(socialOpen.map((resourceId) => [resourceId, { access: OPEN }]));
}

export const AUDIENCE_POLICIES = Object.freeze({
  PERSONAL: {
    id: "PERSONAL",
    identityVariant: "personal",
    aboutVariant: "personal",
    homeVariant: "social",
    homeResourceIds: ["tiktok", "instagram", "github"],
    integrations: { github: false, lanyardSpotify: true },
    themeControl: true,
    theme: "blood",
    motionProfile: "HIGH",
    navigation: ["home", "about", "projects", "games", "links"],
    resources: {
      home: { access: VARIANT },
      about: { access: VARIANT, variant: "personal" },
      projects: { access: OPEN },
      projectDetails: { access: OPEN },
      games: { access: OPEN },
      discord: { access: OPEN },
      github: { access: LOCK, challengeId: "CHALLENGE_GITHUB" },
      linkedin: { access: HIDDEN },
      curriculum: { access: HIDDEN },
      professionalIdentity: { access: HIDDEN },
      ...Object.fromEntries(socialOpen.map((resourceId) => [resourceId, { access: OPEN }])),
    },
  },
  HYBRID: {
    id: "HYBRID",
    identityVariant: "hybrid",
    aboutVariant: "hybrid",
    homeVariant: "hybrid",
    homeResourceIds: ["instagram", "linkedin", "github"],
    integrations: { github: false, lanyardSpotify: true },
    themeControl: true,
    theme: "blood",
    motionProfile: "MEDIUM",
    navigation: ["home", "about", "projects", "games", "links"],
    resources: {
      home: { access: VARIANT },
      about: { access: VARIANT, variant: "hybrid" },
      projects: { access: OPEN },
      projectDetails: { access: OPEN },
      games: { access: OPEN },
      discord: { access: LOCK, challengeId: "CHALLENGE_DISCORD_INSTAGRAM" },
      github: { access: LOCK, challengeId: "CHALLENGE_GITHUB" },
      linkedin: { access: OPEN },
      curriculum: { access: HIDDEN },
      professionalIdentity: { access: "VIA_LINKEDIN" },
      ...socialRules(),
    },
  },
  PROFESSIONAL: {
    id: "PROFESSIONAL",
    identityVariant: "professional",
    aboutVariant: "professional",
    homeVariant: "professional",
    homeResourceIds: ["github", "linkedin"],
    integrations: { github: true, lanyardSpotify: false },
    themeControl: false,
    theme: "professional",
    motionProfile: "MEDIUM",
    navigation: ["home", "about", "projects", "skills", "resume", "contact"],
    resources: {
      home: { access: VARIANT },
      about: { access: VARIANT, variant: "professional" },
      projects: { access: OPEN },
      projectDetails: { access: OPEN },
      games: { access: HIDDEN },
      discord: { access: HIDDEN },
      github: { access: OPEN },
      linkedin: { access: OPEN },
      curriculum: { access: OPEN },
      professionalIdentity: { access: OPEN },
      ...Object.fromEntries(socialOpen.map((resourceId) => [resourceId, { access: HIDDEN }])),
    },
  },
});

export const NAV_ITEMS = Object.freeze({
  home: { label: "Início" },
  about: { label: "Sobre" },
  projects: { label: "Projetos" },
  games: { label: "Jogos" },
  links: { label: "Links" },
  skills: { label: "Competências" },
  resume: { label: "Currículo" },
  contact: { label: "Contato" },
});

export const RESOURCE_CATALOG = Object.freeze({
  bluesky: { id: "bluesky", name: "Bluesky", platform: "bluesky", href: "https://bsky.app/profile/did:plc:rdedejocimir7ubc5to5siu2", category: "social", featured: false, dynamicIntegration: null },
  github: { id: "github", name: "GitHub", platform: "github", href: "https://github.com/CristianoRFB", category: "code", featured: true, dynamicIntegration: "github-public" },
  instagram: { id: "instagram", name: "Instagram", platform: "instagram", href: null, category: "social", featured: true, dynamicIntegration: null },
  linkedin: { id: "linkedin", name: "LinkedIn", platform: "linkedin", href: "https://www.linkedin.com/in/cristiano-ronaldo-38022033b/", category: "professional", featured: true, dynamicIntegration: null },
  pinterest: { id: "pinterest", name: "Pinterest", platform: "pinterest", href: "https://br.pinterest.com/crisfbueno10/", category: "social", featured: false, dynamicIntegration: null },
  spotify: { id: "spotify", name: "Spotify", platform: "spotify", href: "https://open.spotify.com/user/31cmfte4hzafqchjxmwl5wey7qci", category: "music", featured: true, dynamicIntegration: "lanyard-spotify" },
  steam: { id: "steam", name: "Steam", platform: "steam", href: "https://steamcommunity.com/profiles/76561199849309966", category: "games", featured: true, dynamicIntegration: null },
  tiktok: { id: "tiktok", name: "TikTok", platform: "tiktok", href: "https://www.tiktok.com/@svekte.seven.7", category: "social", featured: true, dynamicIntegration: null },
  twitch: { id: "twitch", name: "Twitch", platform: "twitch", href: "https://www.twitch.tv/bnadarlinglv", category: "social", featured: false, dynamicIntegration: null },
  whatsapp: { id: "whatsapp", name: "WhatsApp", platform: "whatsapp", href: "https://wa.me/5517996543360", category: "contact", featured: true, dynamicIntegration: null },
  myanimelist: { id: "myanimelist", name: "MyAnimeList", platform: "generic-website", href: "https://myanimelist.net/profile/svetke", category: "media", featured: false, dynamicIntegration: null },
  youtube: { id: "youtube", name: "YouTube", platform: "youtube", href: "https://www.youtube.com/channel/UCpkDV3Pao95tLkC-TZ9Q2-w", category: "social", featured: false, dynamicIntegration: null },
  discord: { id: "discord", name: "Discord", platform: "discord", href: null, category: "social", featured: true, dynamicIntegration: null },
});

export const SOCIAL_MEDIA = Object.freeze([
  { id: "silhouette", src: "images/social/visuals/silhouette.webp", alt: "Ilustração em preto e branco de uma silhueta de anime", label: "Silhueta" },
  { id: "eye-closeup", src: "images/social/visuals/eye-closeup.webp", alt: "Ilustração monocromática em close de um olho", label: "Olhar" },
  { id: "eye-sketch", src: "images/social/visuals/eye-sketch.webp", alt: "Olho em estilo de esboço anime com detalhe vermelho", label: "Traço" },
  { id: "profile-side", src: "images/social/visuals/profile-side.webp", alt: "Perfil anime em tons de cinza", label: "Perfil" },
  { id: "portrait", src: "images/social/visuals/portrait.webp", alt: "Retrato anime monocromático de frente", label: "Retrato" },
]);

export const STATIC_PROJECTS = Object.freeze([
  {
    slug: "sistema-de-banca",
    title: "Sistema de Banca",
    url: "https://github.com/CristianoRFB/sistema-de-banca",
    description: "",
    language: "TypeScript",
    featured: true,
  },
  {
    slug: "acaiteria",
    title: "Acaiteria",
    url: "https://github.com/CristianoRFB/Acaiteria",
    description: "",
    language: "TypeScript",
    featured: true,
  },
  {
    slug: "portifolio-integrado",
    title: "Portfólio Integrado",
    url: "https://github.com/CristianoRFB/Portifolio-Integrado.",
    description: "Plataforma pessoal e profissional unificada para apresentar trajetória, projetos e atividades, com integrações opcionais.",
    language: "",
    featured: true,
  },
  {
    slug: "portifolio-fatec",
    title: "Portfólio Fatec",
    url: "https://github.com/CristianoRFB/Portifolio-Fatec",
    description: "Portfólio da Fatec.",
    language: "TypeScript",
    featured: false,
  },
  {
    slug: "landing-page-clinica-estetica",
    title: "Landing page para clínica de estética",
    url: "https://github.com/CristianoRFB/landing-page-clinica-estetica",
    description: "Landing page responsiva para clínica de estética, desenvolvida com foco em performance, SEO e experiência do usuário.",
    language: "CSS",
    featured: false,
  },
  {
    slug: "portif-lio-dublagem",
    title: "Portfólio de Dublagem",
    url: "https://github.com/CristianoRFB/Portif-lio-Dublagem",
    description: "Site para demonstrar um portfólio de dublagem e meios de contato.",
    language: "CSS",
    featured: false,
  },
]);

export const PROFESSIONAL_PROFILE = Object.freeze({
  login: "CristianoRFB",
  fallbackName: "Cristiano Ronaldo Ferreira Bueno",
  fallbackBio: "Cursando Superior, ADS na Fatec | Técnico em ADS",
  avatarUrl: "https://avatars.githubusercontent.com/u/198788328?v=4",
});

export const LANYARD_CONFIG = Object.freeze({
  userId: "",
});

export const CHALLENGE_CONFIG = Object.freeze({
  CHALLENGE_GITHUB: {
    id: "CHALLENGE_GITHUB",
    question: "Qual o meu terceiro nome?",
    resourceId: "github",
    policies: ["PERSONAL", "HYBRID"],
    normalization: "trim-case-insensitive",
    verifier: { algorithm: "SHA-256", salt: "", digest: "", configured: false },
  },
  CHALLENGE_DISCORD_INSTAGRAM: {
    id: "CHALLENGE_DISCORD_INSTAGRAM",
    question: "Qual o ponto da carne que eu mais gosto?",
    resourceId: "discord",
    policies: ["HYBRID"],
    normalization: "trim-case-insensitive-preserve-punctuation",
    verifier: { algorithm: "SHA-256", salt: "", digest: "", configured: false },
  },
});
