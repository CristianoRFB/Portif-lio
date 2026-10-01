# Estrutura final proposta e aplicada

```text
index.html                 shell estático acessível e metadados
privacy.html               política em português
css/                       reset legado e v2.css para a aplicação atual
images/social/             assets entregues pelo usuário
scripts/v2/
  app.mjs                   UI e composição de módulos
  data.mjs                  catálogo central, fontes e policies
  access-router.mjs         contexto da entrada e rotas hash
  permission-engine.mjs     OPEN / LOCK / HIDDEN
  navigation-resolver.mjs  páginas permitidas
  content-resolver.mjs     identidade, conteúdo, projetos
  challenge-manager.mjs    verificação client-side fail-closed
  unlock-store.mjs          grants de sessão com escopo
  motion-manager.mjs        perfil por audience/ambiente
  performance-manager.mjs  tier e degradação
  integrations/             GitHub público e Lanyard
docs/                       source of truth, arquitetura, 36 diagramas, QA
tests/                      invariantes executáveis
```

É uma evolução modular dentro da stack existente. Vite/React/TypeScript não foram adicionados: a auditoria encontrou um site estático pequeno servido diretamente pelo Pages, e nenhuma necessidade que justifique build ou framework.
