# Cloudflare — frontend estático e edge V3

Produção conhecida: https://portif-lio.acai-mais-sabor.workers.dev/. Repositório principal: https://github.com/CristianoRFB/Portif-lio. `wrangler.jsonc` reutiliza o Worker `portif-lio`; mantém `workers_dev` e não renomeia o subdomínio de conta `acai-mais-sabor`.

## Build e publicação reproduzível

`package.json` descreve instalação/dev/build/test/check/deploy. O build gera `dist` por allowlist de frontend; docs, testes, source of truth, `.git`, conteúdo profissional Worker e arquivos de credencial não são static assets. Assets ficam no binding `ASSETS`; somente `/api/*` executa Worker antes de assets. Rotas de apresentação continuam hashes.

```powershell
npm install
npm run build
npm run dev
npm test
npm run check
npm run deploy:check
git diff --check
```

Após inspeção e testes: commit/push no remoto principal, novo build daquele commit e `npm run deploy`. O script de deploy exige HEAD limpo e build correspondente; builds dirty são permitidos para dev, nunca para essa publicação. `/api/version` e `/build-info.json` informam SHA, estado dirty e digest de assets. Conferir igualdade com o commit final; abrir URL pública e validar rotas/console/assets/mobile/desktop. Upload bem sucedido não substitui essa verificação.

Wrangler usa fluxo oficial `wrangler login` quando necessário. Não imprimir token, capturar credencial em docs ou colocar valores privados em `vars`. Se a autenticação exigir ação humana, explicitar aquela ação e aguardar.

## APIs

| Método/rota | Contrato e fronteira |
|---|---|
| GET `/api/version` | Versão/build servidos; leitura pública |
| GET `/api/session?source=...` | Grants verificados/configuração disponível; sem respostas/digests privados |
| POST `/api/challenge/github` | JSON `{answer,source}`; somente fontes PERSONAL/HYBRID canônicas LOCK |
| POST `/api/challenge/discord` | JSON `{answer,source}`; somente Instagram LOCK |
| GET `/api/resource/{github,discord,linkedin,curriculum}?source=...` | Retorna destino permitido; HIDDEN 404, LOCK sem cookie 403, destino ausente 503 |
| GET `/api/resource/github?source=...&project=slug` | Destino de repositório curado; slug desconhecido não retorna URL |
| GET `/api/content/professional?source=professional` | Dados profissionais separados do bundle comum; continua sendo endpoint público |
| GET `/api/integrations/github?source=...` | Perfil, projetos curados, evento recente permitido; Professional OPEN, pessoal/híbrido requer grant GitHub |
| GET `/api/integrations/lanyard?source=...` | Só pessoal/híbrido; depende de ID real e habilitação |
| GET `/api/integrations/youtube` | Provider desacoplado, indisponível até implementação/configuração real |
| GET/POST `/api/counter` | Opcional D1; sem binding/habilitação/assinatura não conta nem inventa visitas |
| POST `/api/contact` | Somente Professional, D1/habilitação/limitador necessários; 201 só após insert real |

Métodos incompatíveis recebem 405. Mutação exige Origin exato e content-type JSON, tamanho limitado e payload validado. Headers API usam no-store/nosniff e não retornam exceções ou candidatos. Sem Secret/limiter obrigatório, challenge não concede grant.

## Secrets sem valores no repositório

| Nome | Uso/validação |
|---|---|
| `SESSION_SECRET` | Chave HMAC SHA-256; ao menos 32 caracteres aleatórios |
| `CHALLENGE_GITHUB_SALT` | Salt privado do challenge; ao menos 16 caracteres |
| `CHALLENGE_GITHUB_DIGEST` | SHA-256 hex de `salt + ":" + candidato normalizado`, 64 hex |
| `CHALLENGE_DISCORD_SALT` | Salt privado independente; ao menos 16 caracteres |
| `CHALLENGE_DISCORD_DIGEST` | Digest privado da mesma normalização |
| `LANYARD_USER_ID` | ID público real e consentido; configuração opcional |

Normalização: NFC, trim e minúsculas pt-BR, preservando pontuação/espaços internos. Nunca inserir respostas aqui nem em `.dev.vars.example`. Cadastrar Secrets pelo painel Cloudflare ou prompt interativo oficial `wrangler secret put NOME`; arquivos locais reais precisam estar ignorados. A pergunta pública não autentica identidade.

Cookies `__Host-svetke_github`/`__Host-svetke_discord` são HttpOnly/Secure/SameSite=Strict/Path=/ e duram 1800 segundos. Payload assinado contém versão, recurso, challenge e tempos. A concessão é de recurso e challenge; pode valer entre fontes elegíveis do mesmo recurso. Não é presa a uma source. O Worker sempre aplica a policy da solicitação: cookie Discord não altera HIDDEN profissional; GitHub não libera Discord. Limpeza/expiração remove autoridade; browser storage não a cria.

Limitadores nativos configurados: challenge 5/min por recurso, contact 3/min e API pública 60/min. São limites simples por chave derivada do endereço observado no edge; IP não é armazenado/logado pela aplicação. Namespaces numéricos da config são identificadores locais não sensíveis, não IDs D1 inventados.

## D1 opcional

A migração `worker/migrations/0001_counter_contact.sql` cria tabelas de agregado de visitas e mensagens. `CONTACT_ENABLED` e `COUNTER_ENABLED` são false por padrão. Sem binding `DB` real, os endpoints falham indisponíveis.

Para ativar: criar/selecionar D1 real pelo fluxo oficial, adicionar binding `DB` e ID retornado, aplicar migração e habilitar apenas o recurso desejado. `scripts/configure-d1.mjs` aceita UUID/nome reais e prepara binding/caminho de migrações; não provisiona DB nem liga flags. Não versionar um database_id falso. Usar a camada gratuita enquanto compatível com quotas; não ativar plano/serviço pago implicitamente.

Contact valida nome/e-mail/mensagem, campo honeypot e tamanho. Confirma recebimento apenas depois de sucesso no D1; não há encaminhamento de e-mail automático. Definir atendimento e retenção, atualizar `privacy.html` e testar antes de ativar.

Counter conta no D1 somente quando habilitado e deduplica por cookie assinado de 24 horas. Esse total é o da instalação real; não equivale a pessoas únicas nem ao histórico do site. Não exibir contagem sem resposta válida.

## Integrações e limites

GitHub usa API pública sem token privado, timeout de 4s e cache de edge de 5min. Repositórios remotos só enriquecem a curadoria. A ausência de evento recente não implica ausência de trabalho.

Lanyard exige `LANYARD_ENABLED=true` e ID consentido. Retorna somente status/atividade/Spotify sanitizados; Professional recebe 404. Capa e track real usam hosts válidos. API externa falhando preserva o frontend.

DNS de outros Workers/projetos fica fora do escopo. Custom domain futuro deve ser configurado explicitamente; não migrar silenciosamente para Pages.
