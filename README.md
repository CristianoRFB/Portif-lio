# SvekteSeven

Portfólio estático servido diretamente pelo GitHub Pages. Uma aplicação, com rotas de entrada para contextos pessoal, híbrido e profissional; políticas de visibilidade ficam centralizadas em `scripts/v2/data.mjs`.

## Rodar localmente

Sirva a raiz deste repositório. O helper abaixo define o tipo MIME de `.mjs` corretamente para módulos ES no navegador:

```powershell
python scripts/preview_server.py --port 8000
```

Abra `http://localhost:8000/`. Rotas de entrada usam hashes e funcionam sem etapa de build:

- `/#discord` e `/#tiktok` — contexto pessoal;
- `/#instagram` — contexto híbrido;
- `/#professional` — contexto profissional.

## Testes de arquitetura

```powershell
node tests/architecture.test.mjs
```

## Regras de acesso

`OPEN`, `LOCK` e `HIDDEN` têm comportamentos distintos. Desafios concedem acesso apenas ao recurso associado e somente na sessão atual. Os verificadores ainda precisam ser configurados; até lá, os bloqueios falham de forma segura.

Integrações externas são opcionais. A página carrega sem GitHub API ou Lanyard; nenhum token privado é embutido no frontend. A atividade do Spotify só exibe música e capa quando a API pública Lanyard devolve a faixa ativa.

## Documentação

- [`docs/00-source-of-truth/`](docs/00-source-of-truth/) — regras normalizadas e editadas manualmente;
- [`docs/diagrams/`](docs/diagrams/) — 36 diagramas Mermaid;
- [`docs/architecture/`](docs/architecture/) — estrutura, planos e arquitetura;
- [`docs/validation/`](docs/validation/) — auditorias, inventário e rastreabilidade.

## Publicação

O repositório é configurado para GitHub Pages pela branch `main`, na raiz. A conta autenticada durante esta implementação tinha permissão de leitura (`READ`); o teste de escrita foi negado pelo GitHub. Portanto, as alterações locais ainda não foram publicadas.
