# SVETKESEVEN V3 — requisitos e evidências

Fonte: `PROMPT_CODEX_SVETKESEVEN_V3_CLOUDFLARE.txt`, 30 seções. A implementação V2 é o ponto de partida. Este checklist conserva o escopo completo, inclusive publicação e abertura do deploy.

**Estado desta revisão documental (2026-10-02): IN_PROGRESS.** Evidência histórica V2, presença de arquivo ou teste por fixture não provam runtime V3. Cada gate abaixo exige a fonte indicada e resultado atual. Registro final deve informar comando, data, saída/status, screenshot/inspeção quando aplicável e limite da conclusão.

## 30 seções normativas

| # | Requisito e gate concreto | Evidência necessária | Estado corrente |
|---:|---|---|---|
| 01 | Preservar EntrySource, AccessRouter, AudiencePolicy, PermissionEngine, NavigationResolver, ContentResolver, SOT, testes e managers; uma aplicação sem ifs de origem espalhados | diff dos módulos, matriz arquitetural e teste de mapping/navigation | PENDING_CURRENT_VALIDATION |
| 02 | Redesign profundo: superar header/pills/hero/cards genéricos sem cyberpunk/neon/glitch excessivo/template gamer ou SaaS | comparação visual V2/V3 em desktop/mobile, composição e tipografia | PENDING_CURRENT_VALIDATION |
| 03 | PERSONAL 7/Zvekt7: preto/carvão/branco, vermelho restrito, rail/composição editorial, GIF como peça principal, avatar separado, projetos/presença/links na primeira dobra | Home real, assets efetivamente renderizados, primeira dobra em 1280/1440 e mobile | PENDING_CURRENT_VALIDATION |
| 04 | HYBRID ponte pessoal/técnica distinta, mais peso nos projetos; LinkedIn OPEN, GitHub e Discord LOCK | Home/Links Instagram e matriz de permissões | PENDING_CURRENT_VALIDATION |
| 05 | PROFESSIONAL identidade pública civil, preto/grafite/azul discreto, grid/cases e navegação Início/Sobre/Projetos/Competências/Currículo/Contato; pessoal HIDDEN | Home/Projects/Resume/Contact reais, DOM e navigation tests | PENDING_CURRENT_VALIDATION |
| 06 | Composição desktop forte e mobile própria nas seis larguras; sem overflow/texto minúsculo/rail espremida | screenshots/inspeção a 360,390,430,768,1280,1440 | PENDING_CURRENT_VALIDATION |
| 07 | Motion real HIGH/MEDIUM/LOW; um efeito assinatura e 3–5 microefeitos PERSONAL; PROFESSIONAL discreto; conteúdo clicável; reduced-motion e touch | managers/diff, efeito observado, modo reduced-motion, touch e degradação | PENDING_CURRENT_VALIDATION |
| 08 | AGORA usa presença/atividade/Spotify/GitHub somente reais e permitidos; fallback elegante; ID Lanyard não inventado | providers/testes + runtime sucesso disponível e falha forçada | PENDING_CURRENT_VALIDATION |
| 09 | Curadoria explícita de projetos reais; não listar automaticamente todo repo; cases sem métricas/participação/status inventados; nomes sugeridos somente se reais | catálogo, fontes públicas registradas e resolver/testes | PENDING_CURRENT_VALIDATION |
| 10 | Nove URLs legadas preservadas, 21 placeholders não inventados; Home prioritária e Links completo sob policy; OPEN real com destino real | inventário 30 entradas, catálogo e DOM/HTTP quando permitido | PENDING_CURRENT_VALIDATION |
| 11 | Matriz canônica completa e TikTok fonte distinta; HIDDEN ausente e LOCK específico | testes por entrada/recurso + DOM de cada audiência/deep links | PENDING_CURRENT_VALIDATION |
| 12 | STATIC-FIRST, EDGE-WHEN-USEFUL, ZERO-RECURRING-COST; Worker só onde útil, optional D1/Secrets/APIs | config/build/Worker + decisões de custos/ativação | PENDING_CURRENT_VALIDATION |
| 13 | POST github/discord server-side; nenhum segredo público; normalização preservada; cookie assinado HttpOnly; cada grant só um recurso; Secrets ausentes fail-closed | security/Worker/client + testes de sucesso sintético, ausência, escopo, expiração e cookie | PENDING_CURRENT_VALIDATION |
| 14 | Separar identidade profissional da carga comum PERSONAL; origem não é auth; não prometer segredo sobre dados públicos | build/payload/imports, endpoints e privacy audit | PENDING_CURRENT_VALIDATION |
| 15 | Counter opcional Worker/D1 sem número falso; Contact profissional validado/rate-limited, sem sucesso quando não configurado | endpoints/migration/tests e estado real de configuração | PENDING_CURRENT_VALIDATION |
| 16 | Config reproduzível com Wrangler/entrypoint/assets/compatibility/bindings/vars/headers; ignorar credenciais e artefatos | wrangler.jsonc, build, .gitignore, headers e deploy dry-run | PENDING_CURRENT_VALIDATION |
| 17 | README, arquitetura, SOT, validação/diagramas e canonical apontam Cloudflare atual; Pages somente histórico | busca de referências e metadata atual | DOCS_REVIEWED; METADATA_PENDING |
| 18 | Auditar CSS legado antes de remover; GIF/banner distinto de avatar; recortes visuals editoriais | refs/diff CSS e assets; runtime dimensões/recortes | PENDING_CURRENT_VALIDATION |
| 19 | Tipografia pessoal editorial, profissional sóbria; fallback leve/local sem bloqueio de texto | CSS/fonts/render real e rede | PENDING_CURRENT_VALIDATION |
| 20 | Performance/degradação, rAF/transform/opacity, lazy/IO, touch/reduced-motion; acessibilidade foco/labels/teclado/modal/contraste/tap targets | código, testes, inspeção visual/interação e console | PENDING_CURRENT_VALIDATION |
| 21 | Preservar e executar architecture suite; cobrir edge/challenge/routes/privacy/fallback/counter/contact; node --check; diff --check; package scripts relevantes | saídas finais atuais e escopo da cobertura | PENDING_CURRENT_VALIDATION |
| 22 | Rotas mínimas em seis larguras: PERSONAL Home/About/Projects/Links; HYBRID Home/Links; PROFESSIONAL Home/Projects/Resume/Contact; modal; fallback externo | matriz em performance-plan.md + screenshots/inspeção/console | PENDING_CURRENT_VALIDATION |
| 23 | Status/diff/testes → commit descritivo → push CristianoRFB/Portif-lio → deploy Worker portif-lio → abrir URL → verificar SHA/versão/assets/rotas/mobile/desktop/console e não build anterior | git SHA/remoto + deploy/version + URL pública/runtime | PENDING_DEPLOY |
| 24 | Wrangler oficial/auth quando necessária; nenhum token impresso; autorização humana necessária explicitada; deploy não inventado | status de auth sem credenciais e resultado do comando oficial | PENDING_CURRENT_VALIDATION |
| 25 | Manter portif-lio.acai-mais-sabor.workers.dev; não renomear subdomínio da conta ou DNS de outros sistemas; preparar custom domain futuro | diff config e URL vigente | PENDING_CURRENT_VALIDATION |
| 26 | Respeitar proibições: sem restart/framework arbitrário/invenção/secrets públicos/deploy sem testes/Pages principal/avatar-banner/glitch/card em tudo | revisão diff, secrets/privacy, testes e screenshots | PENDING_CURRENT_VALIDATION |
| 27 | Mudanças profundas em apresentação/edge preservam regras funcionais | diff + testes/DOM da matriz | PENDING_CURRENT_VALIDATION |
| 28 | Sucesso integral: identidade 3 contextos, mobile/desktop/motion, policies/HIDDEN/LOCK, privacidade/fallback/docs, testes, repo e deploy atuais | conjunto de evidências acima; nenhum gate obrigatório aberto | NOT_ACHIEVED |
| 29 | Relatório final com todos os 18 campos, resultados reais, SHA, URL aberta e pendências/limites explícitos | relatório final ligado a fontes de evidência | PENDING_FINAL_REPORT |
| 30 | Priorizar design/responsividade/motion/identidade sem gastar a rodada reconstruindo arquitetura boa | diff de apresentação e resultado visual | PENDING_CURRENT_VALIDATION |

## Matriz de policies que deve permanecer verdadeira

| Entrada | About | Projects | Games | GitHub | LinkedIn | Discord | Curriculum |
|---|---|---|---|---|---|---|---|
| DIRECT / DISCORD | PERSONAL | OPEN | OPEN | LOCK | HIDDEN | OPEN | HIDDEN |
| TIKTOK | PERSONAL | OPEN | OPEN | LOCK | HIDDEN | OPEN | HIDDEN |
| INSTAGRAM | HYBRID | OPEN | OPEN | LOCK | OPEN | LOCK | HIDDEN |
| PROFESSIONAL | PROFESSIONAL | OPEN | HIDDEN | OPEN | OPEN | HIDDEN | OPEN |

HIDDEN nunca vira cadeado, placeholder ou pista. URL ausente não altera a policy; não criar link inerte. Project details são OPEN; ação GitHub respeita regra própria.

## Gates de challenges/servidor

A evidência precisa cobrir: Secrets ausentes; normalização pontuação/Unicode; origem/método/tamanho; rate-limit; recurso/policy/source incompatíveis; cookie assinado adulterado/expirado; grant GitHub não liberar Discord e vice-versa; store local não forjar grant; limpeza de sessão; URL segura; nenhuma resposta real em build/docs/mapa/testes. Teste sintético comprova lógica, não configuração real de produção.

## Gates de publicação

Registrar SHA completo final, URL do remoto, resultado do push, ID/versão do deploy e commit informado pelo servidor. Abrir https://portif-lio.acai-mais-sabor.workers.dev/ depois do deploy e verificar que metadata/build endpoint/assets correspondem àquele commit. Repetir rotas/console/desktop/mobile contra a URL pública. Não usar um preview local ou o sucesso de upload como prova do deploy servido.

## Relatório final obrigatório

Campos: 1 RESUMO; 2 ARQUIVOS MODIFICADOS; 3 REDESIGN PERSONAL; 4 REDESIGN HYBRID; 5 REDESIGN PROFESSIONAL; 6 MOTION IMPLEMENTADO; 7 MOBILE; 8 CHALLENGES; 9 CLOUDFLARE/BACKEND; 10 INTEGRAÇÕES; 11 LINKS CORRIGIDOS; 12 TESTES; 13 DEPLOY; 14 URL PUBLICADA; 15 PENDÊNCIAS REAIS; 16 RISCOS/LIMITAÇÕES; 17 COMMIT SHA; 18 READY_FOR_DEPLOY YES/NO. Se NO, registrar motivo exato; se publicado, URL realmente aberta.