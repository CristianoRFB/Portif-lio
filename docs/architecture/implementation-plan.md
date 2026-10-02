# Implementação V3

A V3 preserva a arquitetura V2 e substitui a linguagem visual e a camada de publicação. O diretório `scripts/v2` não implica que o redesign tenha sido reiniciado.

| Frente | Artefatos | Gate de conclusão |
|---|---|---|
| Policies/router/resolvers | módulos existentes em `scripts/v2` | matriz canônica, navegação e HIDDEN verificados |
| PERSONAL/HYBRID/PROFESSIONAL | `index.html`, `app.mjs`, `css/v2.css` | linguagem editorial distinta e inspeção das rotas/resoluções obrigatórias |
| Motion/performance | managers existentes | efeitos reais, touch/reduced-motion e degradação preservando função |
| Curadoria/AGORA | catálogo e providers | fontes reais, sem transformar todos os repos em cases ou inventar atividade |
| Cloudflare | Worker/config/assets | configuração reproduzível; challenges privados; optional services fail-closed |
| Docs/diagramas | `docs/`, README e contexto | 36 fontes coerentes e rastreabilidade |
| Publicação | repo principal e Worker portif-lio | testes; commit/push; deploy; commit servido e URL aberta |

O estado de cada requisito, as verificações reais e os bloqueios ficam em [checklist V3](../validation/v3-requirements-checklist.md). Este plano não prova testes nem publicação.

Verificadores de challenge, ID consentido Lanyard, PDF e destinos ausentes precisam ser fornecidos pelo proprietário antes de ativação. Não preencher com suposições.