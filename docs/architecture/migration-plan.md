# Evolução V2 → V3

1. Preservar EntrySource, policies canônicas, PermissionEngine e resolvers; manter uma aplicação.
2. Redesenhar apresentação, rail desktop e navegação mobile; separar GIF/avatar; diferenciar Professional pela composição.
3. Curar projetos reais e enriquecer somente seleções; AGORA recebe dados observados e fallback neutro.
4. Implementar motion gerenciado, com touch/reduced-motion e degradação HIGH → MEDIUM → LOW.
5. Transferir verificação de challenges para Worker e Secrets; substituir autoridade de storage por cookies assinados HttpOnly com escopo.
6. Servir assets estáticos pelo Worker `portif-lio`; preparar proxy, counter e contact sem exigir configuração inventada.
7. Preservar nove URLs históricas e registrar 21 placeholders; Home prioriza poucos destinos, Links conserva catálogo permitido.
8. Revisar testes, seis resoluções e rotas obrigatórias antes de commit/push/deploy.
9. Conferir no Cloudflare o commit realmente servido, assets, console, fallback, desktop e mobile.

Produção principal: https://portif-lio.acai-mais-sabor.workers.dev/. GitHub Pages é o legado histórico. A V3 reutiliza o projeto Cloudflare atual; não renomeia subdomínio da conta e não mexe em DNS de outros sistemas.

A publicação só fica concluída com evidência atual registrada em `docs/validation/v3-requirements-checklist.md`.