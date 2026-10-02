# SVETKESEVEN V3

Um portfólio com três linguagens visuais, uma única arquitetura de permissões e frontend estático. A produção usa o Worker existente no Cloudflare: [portif-lio.acai-mais-sabor.workers.dev](https://portif-lio.acai-mais-sabor.workers.dev/). Repositório principal: [CristianoRFB/Portif-lio](https://github.com/CristianoRFB/Portif-lio).

`scripts/v2/` mantém o nome histórico da arquitetura evoluída na V3. As regras `OPEN`, `LOCK` e `HIDDEN` permanecem centralizadas; navegação, conteúdo, tema e movimento são derivados da policy.

## Rodar localmente

Para servir apenas frontend e assets, com MIME correto para módulos ES:

```powershell
python scripts/preview_server.py --port 8000
```

Abra `http://localhost:8000/`. Rotas hash:

- `/#discord` e `/#tiktok` — PERSONAL, fontes distintas;
- `/#instagram` — HYBRID;
- `/#professional` — PROFESSIONAL.

Para testar as APIs use o ambiente Worker; o preview Python não executa backend. Configuração, comandos, Secrets e recursos opcionais em [Cloudflare](docs/architecture/cloudflare.md).

## Regras de acesso

`OPEN` abre um destino configurado; `LOCK` exige o challenge daquele recurso; `HIDDEN` é omitido, inclusive em cadeados e placeholders. EntrySource é contexto de apresentação, não autenticação.

Na V3, o Worker verifica challenges. Cookies assinados HttpOnly concedem somente o recurso e desafio validados, respeitando a policy da solicitação. Respostas, verificadores e chave de assinatura são Secrets, nunca parte do frontend ou repositório. Sem configuração real, a API falha fechada e a interface informa indisponibilidade.

Integrações enriquecem conteúdo depois do primeiro render. GitHub usa dados públicos e curadoria, sem exigir token privado. Lanyard/Spotify só mostra presença/música com dados reais; sem Discord ID consentido fica desativado. Counter/contact são opcionais e não fingem envio ou contagem sem configuração.

## Verificação

```powershell
node tests/architecture.test.mjs
git diff --check
```

Também executar `node --check` nos módulos alterados e as suítes Worker quando disponíveis.

## Documentação

- [Fonte de verdade](docs/00-source-of-truth/) — invariantes editados manualmente.
- [36 diagramas](docs/diagrams/) — arquitetura e fluxos.
- [Arquitetura](docs/architecture/) — frontend estático e edge.
- [Auditorias](docs/validation/) — inventário e rastreabilidade.
- [Gates V3](docs/validation/v3-requirements-checklist.md) — requisitos e evidências de conclusão.

O deploy só é validado depois de conferir o commit servido e abrir a URL pública em desktop/mobile. Resultados históricos V2 não validam a V3.