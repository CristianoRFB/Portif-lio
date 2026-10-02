# Matriz de rastreabilidade — SVETKESEVEN V3

A coluna artefato aponta a implementação concreta. SOURCE_REVIEW significa leitura; testes por fixture provam lógica coberta; preview/deploy requerem observação própria. Registros históricos V2 não são validação corrente.

## Regras e implementação

| Regra | Source of truth | Implementação | Evidência exigida |
|---|---|---|---|
| Fontes separadas, uma policy central | 00,01 | data.mjs; access-router.mjs | arquitetura: source mapping por DIRECT/DISCORD/TIKTOK/INSTAGRAM/PROFESSIONAL |
| Matriz OPEN/LOCK/HIDDEN canônica | 02 | AUDIENCE_POLICIES; EDGE_POLICIES; permission-engine | testes completos por audiência/recurso; parity client/edge |
| HIDDEN não monta UI/navegação/gate | 02,04 | navigation-resolver; app; Worker resource404 | suíte arquitetural e DOM/deep links das três audiências |
| Projetos/detalhes OPEN; CTA GitHub independente | 02,04,05 | curated cases; app; Worker resource project slug | detalhes permitidos, slug inválido, GitHub LOCK/Open |
| Server-side challenges sem resposta pública | 03,08 | challenge-manager; worker/index/security/policy | testes sintéticos de ausência/normalização/origem/escopo/cookie/expiração |
| Grant um recurso sem autoridade storage | 03,08 | signed __Host cookies; unlock-store mirror | GitHub não libera Discord; tamper/local storage/expiry/HIDDEN |
| Identidade profissional fora da carga comum | 05,08 | content/projects; worker/content/professional; build allowlist | payload/build/DOM PERSONAL vs PROFESSIONAL, sem alegar segredo externo |
| Curadoria real, nenhum repo automático | 05,09 | CURATED_PROJECTS; worker project evidence; githubIntegration | fontes/commits e tests/content.test.mjs |
| AGORA e arte musical só com dados reais | 05,09 | Home Agora; lanyard/GitHub providers | available/disabled/error + payload validado |
| Integrações não bloqueiam primeiro render | 07,09 | app initial render; timeout/cache providers | falha forçada em preview/Worker e teste de fallback |
| Counter/contact opcionais honestos | 09 | Worker; D1 migration; vars false | disabled tests, bounded input, limiter, insert failure/success, dedupe |
| Motion real/reduced-motion/touch/degradação | 06,07 | motion/performance managers; CSS | código final + observação normal/reduced/touch + testes |
| Mobile/desktop seis larguras | 06,07 | app shell/rail; CSS | matriz visual 360/390/430/768/1280/1440 |
| URLs legadas sem placeholder inventado | 10 | inventory30; Resource catalog | baseline/curation comparison; HTTP limitado separado |
| Publicação Cloudflare commit final | 00 | config/build/version endpoints | testes → commit/push/deploy → SHA/digest/URL pública/console/rotas |

## Cada diagrama e suas fontes

| Fonte | SOT | Artefatos reais | Estado documental |
|---|---|---|---|
| `01-master-architecture.mmd` | 00, 01, 02, 03, 07, 09 | data.mjs; app.mjs; worker/index.mjs; managers | UPDATED_V3 |
| `02-audience-context.mmd` | 00, 01 | ENTRY_SOURCES; access-router.mjs | PRESERVED |
| `03-entry-source-group.mmd` | 00, 01 | ENTRY_SOURCES.sourceGroup | PRESERVED |
| `04-access-router.mmd` | 01, 04 | resolveRoute; resolvePage | PRESERVED |
| `05-permission-matrix.mmd` | 02 | AUDIENCE_POLICIES; EDGE_POLICIES | PRESERVED |
| `06-personal-use-cases.mmd` | 02, 03, 05 | PERSONAL; worker challenge/resource | UPDATED_V3 |
| `07-instagram-hybrid-use-cases.mmd` | 02, 03 | HYBRID; EDGE_CHALLENGES | UPDATED_V3 |
| `08-professional-use-cases.mmd` | 02, 04, 05, 09 | PROFESSIONAL; content endpoint; contact | UPDATED_V3 |
| `09-challenge-use-cases.mmd` | 03, 08 | worker/index.mjs challenge; security.mjs; policy.mjs | UPDATED_V3 |
| `10-challenge-sequence.mmd` | 03, 08 | challenge-manager.mjs; worker/security.mjs | UPDATED_V3 |
| `11-entry-sequence.mmd` | 01, 02, 04 | access-router.mjs; app.mjs | PRESERVED |
| `12-unlock-state-machine.mmd` | 03, 08 | worker cookie verification; unlock-store.mjs | UPDATED_V3 |
| `13-navigation-resolver.mmd` | 04 | navigation-resolver.mjs; curated project slugs | PRESERVED |
| `14-content-resolver.mmd` | 05, 08 | content-resolver.mjs; worker/content/professional.mjs | UPDATED_V3 |
| `15-component-architecture.mmd` | 00, 04, 05 | app.mjs; providers; Worker | UPDATED_V3 |
| `16-frontend-module-architecture.mmd` | 00, 03, 09 | scripts/v2; worker; wrangler.jsonc | UPDATED_V3 |
| `17-content-data-model.mmd` | 01, 02, 05 | data.mjs; content/projects.mjs; Worker-only content | UPDATED_V3 |
| `18-project-model.mmd` | 05, 09 | CURATED_PROJECTS; professionalContent.projects | UPDATED_V3 |
| `19-link-model.mmd` | 02, 03, 10 | RESOURCE_CATALOG; signed token fields; resource handler | UPDATED_V3 |
| `20-integration-architecture.mmd` | 07, 09 | integration clients; worker/index.mjs | UPDATED_V3 |
| `21-lanyard-discord-spotify-flow.mmd` | 09 | lanyard.mjs; Worker lanyardIntegration | UPDATED_V3 |
| `22-github-integration-flow.mmd` | 09 | github-public.mjs; Worker githubIntegration | UPDATED_V3 |
| `23-counter-integration-flow.mmd` | 09 | Worker counter; D1 migration; signing | UPDATED_V3 |
| `24-motion-system.mmd` | 06, 07 | motion-manager.mjs; css/v2.css | PENDING_FINAL_MOTION_SOURCE |
| `25-performance-manager.mmd` | 07 | performance-manager.mjs; runtime sampling | PENDING_FINAL_MOTION_SOURCE |
| `26-performance-degradation-state.mmd` | 06, 07 | chooseQuality; degradeQuality; effect cleanup | PENDING_FINAL_MOTION_SOURCE |
| `27-responsive-strategy.mmd` | 06, 07 | css/v2.css; rail/mobile shell | PENDING_FINAL_CSS_SOURCE |
| `28-security-boundary.mmd` | 03, 08 | security.mjs; policy.mjs; browser grant mirror | UPDATED_V3 |
| `29-privacy-identity-separation.mmd` | 05, 08 | common data; Worker professional payload; policies | UPDATED_V3 |
| `30-cloudflare-worker-deployment.mmd` | 00, 08, 09 | wrangler.jsonc; scripts/build.mjs; /api/version | UPDATED_V3_RENAMED |
| `31-ui-access-gate-flow.mmd` | 02, 03 | permission-engine.mjs; app; Worker resource | UPDATED_V3 |
| `32-legacy-link-migration.mmd` | 10 | legacy-link-inventory.json; catalog; related findings | PRESERVED |
| `33-external-api-failure-fallback.mmd` | 07, 09 | providers; app render guards; Worker proxy | UPDATED_V3 |
| `34-project-detail-flow.mmd` | 02, 04, 05 | curated slug/resolver; Worker project destination | UPDATED_V3 |
| `35-agora-component-flow.mmd` | 05, 09 | Home Agora; Worker GitHub/Lanyard | UPDATED_V3 |
| `36-master-relationship-map.mmd` | 00–10 | all modules/config; this matrix; requirement checklist | UPDATED_V3 |

## Gates correntes

A [lista V3](v3-requirements-checklist.md) conserva as 30 seções normativas e o relatório final. A [matriz visual](performance-plan.md) precisa de evidência corrente para cada largura/rota. A [auditoria de integrações](integration-audit.md) separa configuração, fonte pública e runtime. A [fronteira de privacidade](security-privacy-audit.md) inclui limites de dados públicos.

As linhas desta matriz apontam onde verificar; não alegam que testes/deploy foram executados. Atualizar estados com resultado real depois da validação final.