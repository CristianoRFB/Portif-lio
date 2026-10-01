import { AUDIENCE_POLICIES, PROFESSIONAL_PROFILE, STATIC_PROJECTS } from "./data.mjs";

const PERSONAL_CONTENT = Object.freeze({
  title: "7 / Zvekt7",
  label: "ESPAÇO PESSOAL",
  summary: "Pode me chamar de Sete. Este espaço reúne meus projetos, jogos e formas de contato.",
  about: "Um perfil pessoal para projetos, jogos e redes, reunidos em um só lugar.",
});

const HYBRID_CONTENT = Object.freeze({
  title: "7 / Zvekt7",
  label: "PESSOAL • TÉCNICO",
  summary: "Um espaço pessoal com projetos e meu perfil profissional.",
  about: "Interesses pessoais e projetos, com acesso ao perfil profissional.",
});

export function resolveIdentity(policyId, githubProfile = null) {
  const policy = AUDIENCE_POLICIES[policyId];
  if (policy?.identityVariant === "professional") {
    return {
      title: githubProfile?.name || PROFESSIONAL_PROFILE.fallbackName,
      label: "PORTFÓLIO PROFISSIONAL",
      summary: githubProfile?.bio || PROFESSIONAL_PROFILE.fallbackBio,
      avatarUrl: githubProfile?.avatarUrl || PROFESSIONAL_PROFILE.avatarUrl || null,
      profileUrl: githubProfile?.htmlUrl || `https://github.com/${PROFESSIONAL_PROFILE.login}`,
    };
  }
  return policy?.identityVariant === "hybrid" ? HYBRID_CONTENT : PERSONAL_CONTENT;
}

export function resolveAbout(policyId, githubProfile = null) {
  const policy = AUDIENCE_POLICIES[policyId];
  if (policy?.aboutVariant === "professional") {
    return {
      title: "Sobre",
      body: githubProfile?.bio || PROFESSIONAL_PROFILE.fallbackBio,
      note: "",
    };
  }
  const variant = policy?.aboutVariant;
  return variant === "hybrid"
    ? { title: "Sobre", body: HYBRID_CONTENT.about, note: "" }
    : { title: "Sobre", body: PERSONAL_CONTENT.about, note: "" };
}

export function resolveProjects(remoteProjects = []) {
  const projects = remoteProjects.length ? remoteProjects : STATIC_PROJECTS;
  return projects.map((project) => ({
    slug: project.slug,
    title: project.title,
    description: project.description || "",
    language: project.language || "",
    url: project.url,
    featured: Boolean(project.featured),
    homepage: project.homepage || "",
    updatedAt: project.updatedAt || "",
  }));
}

export function resolveSkills(projects = STATIC_PROJECTS) {
  const languages = [...new Set(projects.map((project) => project.language).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return {
    heading: "Tecnologias presentes nos projetos públicos",
    items: languages,
  };
}
