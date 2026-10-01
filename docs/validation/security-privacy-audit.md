# Revisão de segurança e privacidade

## Controles implementados

- Nenhuma chave privada ou resposta de challenge embutida; GitHub API pública sem autenticação.
- `OPEN`, `LOCK` e `HIDDEN` resolvidos antes de gerar navegação e recursos.
- Grants armazenados em sessão e associados ao recurso e challenge exatos; desafio ausente não libera recurso.
- Sem verifier completo, a pergunta do gate permanece visível, os controles de resposta ficam desativados e o recurso continua LOCK.
- Texto remoto escapado antes de interpolar em HTML; URLs de links precisam usar HTTPS. Avatar restringido ao host público `avatars.githubusercontent.com`.
- Professional renderiza avatar/bio/projetos GitHub e oculta jogos, Discord, Spotify, links pessoais e imagens enviadas como arte pessoal.
- Cache local é de dados públicos; nenhum analytics, OAuth, contador ou formulário de coleta ativo.
- `prefers-reduced-motion` reduz animações e troca GIF pelo ícone.

## Limites

Desafios no cliente com SHA-256 são apenas um gate casual e não podem proteger segredo ou conteúdo confidencial contra inspeção do código. As respostas não foram incluídas; a UX de validação permanece bloqueada até a configuração privada de verificador apropriado. GitHub Pages, browser e APIs aplicam seus próprios logs/políticas.

## Revisão de exposição

Conferir `PROFESSIONAL` contra `resolveIdentity`, `renderHome`, `renderLinks`, `renderGames` e `AUDIENCE_POLICIES`. A UI profissional não monta galerias social/pessoais nem consulta Lanyard. O avatar autorizado do GitHub é a única imagem de pessoa no módulo profissional.
