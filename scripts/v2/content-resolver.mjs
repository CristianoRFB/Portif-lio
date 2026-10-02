import { AUDIENCE_POLICIES, STATIC_PROJECTS } from "./data.mjs";

const PERSONAL_CONTENT = Object.freeze({
  title: "7 / Zvekt7",
  label: "ESPAÇO PESSOAL",
  summary: "Pode me chamar de Sete. Projetos, jogos e referências que fazem parte do meu universo.",
  about: "Entre código, jogos e imagens. Aqui ficam os projetos que construo e as referências que acompanho.",
});

const HYBRID_CONTENT = Object.freeze({
  title: "7 / Zvekt7",
  label: "PESSOAL • TÉCNICO",
  summary: "Ideias pessoais, projetos reais e um olhar mais próximo do processo de construção.",
  about: "Um espaço entre interesses pessoais e desenvolvimento, com projetos e acesso ao perfil profissional.",
});

const PROFESSIONAL_CONTENT = Object.freeze({
  title: "Portfólio",
  label: "DESENVOLVIMENTO / PROJETOS",
  summary: "Aplicações web, sistemas de operação e experiências digitais. Uma seleção de projetos com foco em solução, arquitetura e uso.",
  about: "Uma seleção de projetos públicos, com suas funcionalidades, tecnologias e estado documentado.",
});

function professionalBio(profile) {
  return String(profile?.bio || "").replace(/\s+/g, " ").replace(/(?:\s*\|\s*)+$/, "").trim();
}

export function resolveIdentity(policyId, githubProfile = null) {
  const variant = AUDIENCE_POLICIES[policyId]?.identityVariant;
  if (variant === "professional") {
    return {
      ...PROFESSIONAL_CONTENT,
      title: githubProfile?.name || PROFESSIONAL_CONTENT.title,
      summary: professionalBio(githubProfile) || PROFESSIONAL_CONTENT.summary,
      avatarUrl: githubProfile?.avatarUrl || null,
      profileUrl: githubProfile?.htmlUrl || null,
    };
  }
  return variant === "hybrid" ? HYBRID_CONTENT : PERSONAL_CONTENT;
}

export function resolveAbout(policyId, githubProfile = null) {
  const variant = AUDIENCE_POLICIES[policyId]?.aboutVariant;
  const content = variant === "professional" ? PROFESSIONAL_CONTENT : variant === "hybrid" ? HYBRID_CONTENT : PERSONAL_CONTENT;
  return { title: "Sobre", body: variant === "professional" ? professionalBio(githubProfile) || content.about : content.about, note: "" };
}

function httpsUrl(value, hosts = []) {
  try { const url = new URL(value); return url.protocol === "https:" && (!hosts.length || hosts.includes(url.hostname)) ? url.href : ""; } catch { return ""; }
}

export function resolveProjects(remoteProjects = []) {
  const remoteBySlug = new Map((Array.isArray(remoteProjects) ? remoteProjects : []).map((project) => [project?.slug, project]));
  return STATIC_PROJECTS.map((project) => {
    const remote = remoteBySlug.get(project.slug);
    return {
      ...project,
      // Editorial fields are curated; an external repository cannot rewrite a case study.
      url: httpsUrl(remote?.url, ["github.com"]),
      homepage: httpsUrl(remote?.homepage),
      updatedAt: typeof remote?.updatedAt === "string" ? remote.updatedAt : "",
      technologies: [...project.technologies],
      caseStudy: { ...project.caseStudy, features: [...project.caseStudy.features] },
    };
  });
}

export function resolveSkills(projects = STATIC_PROJECTS) {
  const languages = [...new Set(projects.map((project) => project.language).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return { heading: "Tecnologias presentes nos projetos selecionados", items: languages };
}
