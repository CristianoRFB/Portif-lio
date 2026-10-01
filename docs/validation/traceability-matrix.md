# Matriz de rastreabilidade da segunda passada

Cada linha liga uma regra/documento à implementação atual, à evidência disponível e ao diagrama correspondente. `RUNTIME_LOCAL` significa observação no preview desta pasta; `AUTOMATED` significa teste Node; `MANUAL_SOURCE_REVIEW` não representa renderização Mermaid nem validação externa.

## Requisitos e regras

| Requisito | Source of truth | Implementação | Teste/evidência | Diagramas | Estado |
|---|---|---|---|---|---|
| DIRECT, DISCORD e TIKTOK permanecem fontes separadas sob PERSONAL | 00, 01 | `data.mjs`, `access-router.mjs` | teste source mapping + rotas | 02, 03, 04, 11 | AUTOMATED |
| Instagram é HYBRID; Professional é PROFESSIONAL | 00, 01 | `data.mjs` | matriz de entrada completa | 02, 03, 05, 07, 08 | AUTOMATED |
| HIDDEN não renderiza nem abre gate | 02, 04 | `permission-engine.mjs`, `navigation-resolver.mjs`, `app.mjs` | `listVisibleResources`, navegação e preview AX | 05, 06, 07, 08, 13, 31, 34 | AUTOMATED + RUNTIME_LOCAL |
| Discord/TikTok → LinkedIn HIDDEN, GitHub LOCK, Games OPEN | 02 | PERSONAL em `data.mjs` | asserts por entrada em `architecture.test.mjs` | 05, 06 | AUTOMATED |
| Instagram → LinkedIn OPEN, GitHub LOCK, Discord LOCK; currículo HIDDEN | 02, 03 | HYBRID em `data.mjs` | asserts por entrada e gate | 05, 07 | AUTOMATED |
| Professional → GitHub, LinkedIn e currículo OPEN; Games/Discord/redes pessoais HIDDEN | 02, 04, 05 | PROFESSIONAL em `data.mjs`; `app.mjs` | asserts da matriz + navegação | 05, 08, 29 | AUTOMATED |
| Projeto e detalhe permanecem OPEN, CTA GitHub segue regra própria; descrição ausente é omitida | 02, 04 | `navigation-resolver.mjs`, `app.mjs` | matriz; preview de detalhe sem descrição | 05, 13, 34 | AUTOMATED + RUNTIME_LOCAL |
| Challenge GitHub libera só GitHub; Instagram → Discord libera só Discord | 03 | `challenge-manager.mjs`, `unlock-store.mjs` | grants aceitos/rejeitados por par | 09, 10, 12, 19, 31 | AUTOMATED |
| Verifier sem configuração falha fechado, desativa controles e não contém respostas | 03, 08 | `data.mjs`, `challenge-manager.mjs`, `app.mjs` | desafio desconfigurado + fixture sintética + gate preview AX | 09, 10, 12, 28, 31 | AUTOMATED + RUNTIME_LOCAL |
| Estado de sessão isolado de tema e cache; sem unlock global | 03, 08 | `unlock-store.mjs`; chaves `sv7:*` separadas | armazenamento com grants inválidos rejeitados | 19, 28, 36 | AUTOMATED + MANUAL_SOURCE_REVIEW |
| Dados pessoais e mídia não vazam para PROFESSIONAL | 00, 05, 08 | `content-resolver.mjs`, `app.mjs`, policies | assert contra identidade pessoal; preview Professional | 14, 29 | AUTOMATED + RUNTIME_LOCAL |
| Primeiro render não depende de API; erro usa fallback e conteúdo em cache é normalizado | 07, 09 | `github-public.mjs`, `lanyard.mjs`, `app.mjs` | mocks de sucesso/falha, cache com bio legada e preview | 20, 21, 22, 33 | AUTOMATED + RUNTIME_LOCAL |
| Lanyard/Spotify sem Discord ID; YouTube API e Counter desativados | 09 | `LANYARD_CONFIG`, ausência de providers Counter/YouTube API | Lanyard não solicita sem ID; inventário de código | 20, 21, 23, 35 | AUTOMATED + MANUAL_SOURCE_REVIEW |
| Reduced motion, responsividade e degradação só decorativa | 06, 07 | `motion-manager.mjs`, `performance-manager.mjs`, `css/v2.css`, `app.mjs` | testes de perfil; CSS e preview em cinco larguras | 24, 25, 26, 27 | AUTOMATED + RUNTIME_LOCAL |
| Mover links antigos sem perder URL real ou ativar placeholders | 10 | `data.mjs`, inventário JSON e cards filtrados | comparação com `git show HEAD:index.html`; inspeção HTTP limitada | 19, 32 | MANUAL_SOURCE_REVIEW |
| GitHub Pages sem build/backend; sem publicar nesta passada | 00 | `index.html`, CSS e ES modules na raiz | estado de trabalho local; nenhuma publicação feita | 01, 16, 30 | MANUAL_SOURCE_REVIEW |

## Rastreabilidade individual dos 36 Mermaid

| Diagrama | Regra/artefato correlato | Evidência | Estado |
|---|---|---|---|
| `01-master-architecture.mmd` | 00; módulos V2 | `data.mjs`, resolvers, motion manager | MANUAL_SOURCE_REVIEW |
| `02-audience-context.mmd` | 00, 01 | source mapping automatizado | AUTOMATED |
| `03-entry-source-group.mmd` | 00, 01 | DIRECT/DISCORD/TIKTOK/INSTAGRAM/PROFESSIONAL | AUTOMATED |
| `04-access-router.mmd` | 01, 04 | allowlist e rotas | AUTOMATED |
| `05-permission-matrix.mmd` | 02 | matriz completa | AUTOMATED |
| `06-personal-use-cases.mmd` | 02, 03 | PERSONAL e GitHub LOCK | AUTOMATED |
| `07-instagram-hybrid-use-cases.mmd` | 02, 03 | HYBRID e destinos presentes/ausentes | AUTOMATED |
| `08-professional-use-cases.mmd` | 02, 05 | currículo como resumo factual; Professional sem galeria social | AUTOMATED + RUNTIME_LOCAL |
| `09-challenge-use-cases.mmd` | 03 | fail-closed | AUTOMATED |
| `10-challenge-sequence.mmd` | 03 | validação com fixture sintética | AUTOMATED |
| `11-entry-sequence.mmd` | 01 | router para policy | AUTOMATED |
| `12-unlock-state-machine.mmd` | 03 | grants por recurso/desafio | AUTOMATED |
| `13-navigation-resolver.mmd` | 04 | página permitida, negada e slug inválido | AUTOMATED |
| `14-content-resolver.mmd` | 05 | variantes de identidade | AUTOMATED |
| `15-component-architecture.mmd` | 00, 01 | módulos presentes em `scripts/v2` | MANUAL_SOURCE_REVIEW |
| `16-frontend-module-architecture.mmd` | 00 | entry estático e ES modules | MANUAL_SOURCE_REVIEW |
| `17-content-data-model.mmd` | 01, 02 | modelo no `data.mjs` | MANUAL_SOURCE_REVIEW |
| `18-project-model.mmd` | 05, 09 | repositório normalizado no provider público | AUTOMATED |
| `19-link-model.mmd` | 02, 03, 10 | catálogo, regra e grant | AUTOMATED |
| `20-integration-architecture.mmd` | 09 | integração por policy e static-first | AUTOMATED + RUNTIME_LOCAL |
| `21-lanyard-discord-spotify-flow.mmd` | 09 | sem ID não há chamada | AUTOMATED |
| `22-github-integration-flow.mmd` | 09 | timeout, cache, normalização e fallback | AUTOMATED + RUNTIME_LOCAL |
| `23-counter-integration-flow.mmd` | 09 | integração não implementada, sem contagem | MANUAL_SOURCE_REVIEW |
| `24-motion-system.mmd` | 06 | media query e perfil por dispositivo | AUTOMATED + RUNTIME_LOCAL |
| `25-performance-manager.mmd` | 07 | amostras requestAnimationFrame e step-down | AUTOMATED + MANUAL_SOURCE_REVIEW |
| `26-performance-degradation-state.mmd` | 07 | LOW/MEDIUM/HIGH | AUTOMATED |
| `27-responsive-strategy.mmd` | 07 | breakpoint 600px do CSS | RUNTIME_LOCAL |
| `28-security-boundary.mmd` | 03, 08 | sem token/resposta pública | AUTOMATED |
| `29-privacy-identity-separation.mmd` | 00, 08 | conteúdo condicional por policy | AUTOMATED + RUNTIME_LOCAL |
| `30-github-pages-deployment.mmd` | 00 | deploy estático; sem ação remota | MANUAL_SOURCE_REVIEW |
| `31-ui-access-gate-flow.mmd` | 02, 03 | hidden omitido; open sem URL omitido; locked gate | AUTOMATED + RUNTIME_LOCAL |
| `32-legacy-link-migration.mmd` | 10 | 30 itens comparados com HTML antigo e arquivos relacionados | MANUAL_SOURCE_REVIEW |
| `33-external-api-failure-fallback.mmd` | 07, 09 | mocks de falha e render local | AUTOMATED + RUNTIME_LOCAL |
| `34-project-detail-flow.mmd` | 02, 04 | detalhe aberto; ação do repositório aplica policy | AUTOMATED |
| `35-agora-component-flow.mmd` | 05, 09 | fallback de Spotify; sem atividade GitHub inventada | AUTOMATED + MANUAL_SOURCE_REVIEW |
| `36-master-relationship-map.mmd` | 00–10 | matriz, scripts, testes e auditorias | MANUAL_SOURCE_REVIEW |
