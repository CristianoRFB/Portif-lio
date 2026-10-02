# Estrutura V3

```text
index.html                  shell acessível e metadata Cloudflare
privacy.html                privacidade alinhada ao Worker
css/                        reset e CSS da apresentação V3
images/social/              GIF banner, avatar e recortes pessoais distintos
scripts/v2/                 arquitetura preservada da V2
  app.mjs                   UI editorial e interações
  data.mjs                  fontes, policies e catálogo público comum
  access-router.mjs         contexto de entrada e rotas hash
  permission-engine.mjs     OPEN / LOCK / HIDDEN
  navigation-resolver.mjs   páginas permitidas
  content-resolver.mjs      variantes e projetos curados
  challenge-manager.mjs     cliente da API; nenhuma verificação privada
  unlock-store.mjs          reflexo de grants do servidor, sem autoridade local
  motion-manager.mjs        efeitos por policy/capacidade
  performance-manager.mjs   tier e degradação
  integrations/             providers com timeout/cache/fallback
worker/                     verificação e APIs no edge
wrangler.jsonc              Worker existente, static assets e config pública
docs/                       regras, arquitetura, 36 diagramas e evidência
tests/                      invariantes e fronteiras client/server
```

Frontend estático continua ES modules; edge existe para controles que requerem servidor. Configuração exata e comandos em [Cloudflare](cloudflare.md). Secrets não integram a estrutura versionada.

CSS/efeitos legados só podem sair depois de conferir referências. Arquivos históricos LittleLink não definem a interface V3 nem são automaticamente assets de produção.