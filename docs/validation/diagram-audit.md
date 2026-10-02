# Auditoria dos 36 diagramas — V3

Em 2026-10-02, todos os 36 arquivos Mermaid foram abertos integralmente e comparados com os 11 documentos canônicos, módulos centrais, providers, inventário e contrato Worker. Nenhum é vazio ou placeholder genérico. Modelos, sequência, estados e fluxos têm propósitos distintos.

**Estado:** revisão textual/semântica realizada; atualização V3 em andamento. 25 fontes alteradas para arquitetura edge/curadoria. O nº30 foi renomeado de `30-github-pages-deployment.mmd` para `30-cloudflare-worker-deployment.mmd`, conservando o total36. Os quatro diagramas de motion/performance/responsividade aguardam a composição/managers finais antes de fechar a coerência. Não foi executado um renderizador/parser Mermaid nesta revisão.

## Rastreabilidade individual

| Fonte | Conteúdo real revisado | Artefato comparado | Estado |
|---|---|---|---|
| `01-master-architecture.mmd` | Frontend/edge, first render e cookie de recurso | data.mjs; app.mjs; worker/index.mjs; managers | UPDATED_V3 |
| `02-audience-context.mmd` | Cinco fontes, três policies | ENTRY_SOURCES; access-router.mjs | PRESERVED |
| `03-entry-source-group.mmd` | DIRECT/DISCORD/TIKTOK SOCIAL; Instagram HYBRID | ENTRY_SOURCES.sourceGroup | PRESERVED |
| `04-access-router.mmd` | Hash, allowlist, página/slug e Home fallback | resolveRoute; resolvePage | PRESERVED |
| `05-permission-matrix.mmd` | Matriz OPEN/LOCK/HIDDEN sem alteração central | AUDIENCE_POLICIES; EDGE_POLICIES | PRESERVED |
| `06-personal-use-cases.mmd` | Projetos/jogos e sociais; GitHub LOCK; DIRECT incluído | PERSONAL; worker challenge/resource | UPDATED_V3 |
| `07-instagram-hybrid-use-cases.mmd` | LinkedIn OPEN e dois LOCK independentes | HYBRID; EDGE_CHALLENGES | UPDATED_V3 |
| `08-professional-use-cases.mmd` | Cases/competências/currículo factual/contato opcional | PROFESSIONAL; content endpoint; contact | UPDATED_V3 |
| `09-challenge-use-cases.mmd` | Config privada/normalização/validação e grant exato | worker/index.mjs challenge; security.mjs; policy.mjs | UPDATED_V3 |
| `10-challenge-sequence.mmd` | Session API → POST → cookie HttpOnly → destino | challenge-manager.mjs; worker/security.mjs | UPDATED_V3 |
| `11-entry-sequence.mmd` | Router → policy → UI permitida | access-router.mjs; app.mjs | PRESERVED |
| `12-unlock-state-machine.mmd` | LOCK, indisponível, cookie/expiração/HIDDEN sem unlock global | worker cookie verification; unlock-store.mjs | UPDATED_V3 |
| `13-navigation-resolver.mmd` | Página/slug válido ou Home | navigation-resolver.mjs; curated project slugs | PRESERVED |
| `14-content-resolver.mmd` | Três variantes e carga profissional separada | content-resolver.mjs; worker/content/professional.mjs | UPDATED_V3 |
| `15-component-architecture.mmd` | Shell/rail/editorial, cases/Agora/dialog/contato | app.mjs; providers; Worker | UPDATED_V3 |
| `16-frontend-module-architecture.mmd` | Módulos frontend conservados e backend separado | scripts/v2; worker; wrangler.jsonc | UPDATED_V3 |
| `17-content-data-model.mmd` | Modelo source/policy/editorial/professional | data.mjs; content/projects.mjs; Worker-only content | UPDATED_V3 |
| `18-project-model.mmd` | Curadoria/proveniência; repo somente enriquece match | CURATED_PROJECTS; professionalContent.projects | UPDATED_V3 |
| `19-link-model.mmd` | Resource/rule/cookie/destino separados | RESOURCE_CATALOG; signed token fields; resource handler | UPDATED_V3 |
| `20-integration-architecture.mmd` | Static-first, GitHub grant/Open, Lanyard opcional, D1 | integration clients; worker/index.mjs | UPDATED_V3 |
| `21-lanyard-discord-spotify-flow.mmd` | Sem ID sem request; Professional404; faixa/artwork reais | lanyard.mjs; Worker lanyardIntegration | UPDATED_V3 |
| `22-github-integration-flow.mmd` | Grant/policy, cache/timeout, perfil/curadoria/evento | github-public.mjs; Worker githubIntegration | UPDATED_V3 |
| `23-counter-integration-flow.mmd` | Desativado ou agregado real, dedupe24h, erro sem número falso | Worker counter; D1 migration; signing | UPDATED_V3 |
| `24-motion-system.mmd` | Motion real por policy/tier, reduced-motion/touch | motion-manager.mjs; css/v2.css | PENDING_FINAL_MOTION_SOURCE |
| `25-performance-manager.mmd` | Render imediato, tier e degradação de efeitos | performance-manager.mjs; runtime sampling | PENDING_FINAL_MOTION_SOURCE |
| `26-performance-degradation-state.mmd` | HIGH → MEDIUM → LOW; funcionalidade preservada | chooseQuality; degradeQuality; effect cleanup | PENDING_FINAL_MOTION_SOURCE |
| `27-responsive-strategy.mmd` | Composição desktop/mobile e seis larguras | css/v2.css; rail/mobile shell | PENDING_FINAL_CSS_SOURCE |
| `28-security-boundary.mmd` | Secrets/cookie no edge; sem autoridade storage | security.mjs; policy.mjs; browser grant mirror | UPDATED_V3 |
| `29-privacy-identity-separation.mmd` | Carga profissional separada e limite de dado público | common data; Worker professional payload; policies | UPDATED_V3 |
| `30-cloudflare-worker-deployment.mmd` | Testes/commit/push/deploy e SHA servido | wrangler.jsonc; scripts/build.mjs; /api/version | UPDATED_V3_RENAMED |
| `31-ui-access-gate-flow.mmd` | HIDDEN ausente, LOCK exclusivo, erro sem abrir | permission-engine.mjs; app; Worker resource | UPDATED_V3 |
| `32-legacy-link-migration.mmd` | 30 anchors, nove URLs,21 placeholders e TikTok divergente | legacy-link-inventory.json; catalog; related findings | PRESERVED |
| `33-external-api-failure-fallback.mmd` | Timeout/disabled/invalid → fallback sem quebrar UI | providers; app render guards; Worker proxy | UPDATED_V3 |
| `34-project-detail-flow.mmd` | Case OPEN; CTA repo separado e campos sem prova omitidos | curated slug/resolver; Worker project destination | UPDATED_V3 |
| `35-agora-component-flow.mmd` | Presença/Spotify/evento só real e permitido | Home Agora; Worker GitHub/Lanyard | UPDATED_V3 |
| `36-master-relationship-map.mmd` | Rules → UI/edge → evidência → commit/deploy | all modules/config; this matrix; requirement checklist | UPDATED_V3 |

## Correções semânticas V3

- Produção é o Worker Cloudflare atual; o deploy mostra testes, commit/push, build allowlist, SHA servido e abertura pública.
- Client-side SHA/salt/digest e sessionStorage deixam de ser autoridade; perguntas públicas continuam no cliente, verificação no Worker/Secrets.
- Grants/cookies assinados são de recurso/challenge, não fonte. Current policy continua aplicada; HIDDEN404 mesmo com cookie.
- Challenge Sequence/State/Access Gate apresentam configuração ausente, Origin/limiter/payload e falha fechada.
- Identity Separation mostra dados profissionais em módulo Worker separado, sem prometer segredo sobre endpoint público.
- Project Model/Details mostram curadoria/proveniência e campos comprovados; API não lista automaticamente todo repo.
- Counter mudou de ideia futura sem provider para API preparada/D1 opcional, desligada por padrão; nenhuma contagem presumida.
- AGORA não afirma mais que GitHub activity inexiste: atividade recente real pode enriquecer contexts permitidos.
- Integrações/proxy/fallback e Contact opcional foram incluídos onde a arquitetura mudou.

## Evidência e limites

Arquivo existente/tipo Mermaid/tabela não provam semântica nem renderização. O teste estrutural enumera36 fontes e rastreabilidade; a revisão humana verifica os fluxos. Resultados atuais de teste, motion, visual e deploy ficam no checklist V3. Revisão manual não prova que o parser aceita cada layout; não alegar SVG/PNG renderizado sem executar.