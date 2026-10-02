# Contexto de manutenção — SVETKESEVEN V3

`assistant_context.json` guarda o mapa corrente do projeto e histórico de mudanças. O repositório principal é CristianoRFB/Portif-lio; produção Cloudflare usa o Worker portif-lio. Registros V1/V2 são históricos, não evidência atual de testes/publicação.

Antes de editar, ler o contexto, source of truth e os módulos afetados. Os 11 documentos em `docs/00-source-of-truth` são editados manualmente; nenhuma automação deve sobrescrever as regras.

Preservar EntrySource → AccessRouter → AudiencePolicy → PermissionEngine → Navigation/Content Resolver. Uma aplicação; HIDDEN omitido, LOCK de recurso específico. Fonte/rota não autentica. O nome `scripts/v2` é histórico e permanece na V3.

Challenges privados vivem no Worker/Secrets. Não guardar respostas, hashes privados, credenciais ou signing keys neste contexto, em testes, documentação ou logs. Grants do frontend refletem cookies verificados pelo servidor.

Adicionar entradas a `modification_log` com arquivo/data/descrição factuais. Resultados de teste, inspeção e deploy só entram depois da execução. A matriz `docs/validation/v3-requirements-checklist.md` mantém gates obrigatórios; não preencher pendências com inferências.

Destinos de links ausentes e fatos profissionais não são inventados. Alterações devem preservar URLs reais legadas e a separação das três audiências. Atualizar docs/diagramas quando a semântica da implementação mudar.