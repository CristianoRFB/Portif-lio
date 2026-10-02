# Segurança e privacidade V3

## Fronteiras a verificar

- Frontend contém apenas perguntas públicas; respostas, verificadores e assinatura vivem em Secrets.
- Challenge API verifica normalização NFC/trim/minúsculas pt-BR, challenge, recurso e policy exatos.
- Grants são cookies assinados HttpOnly/Secure, com expiração e escopo; localStorage/sessionStorage não concede autorização.
- Ausência de Secrets/configuração, assinatura inválida, expiração, recurso trocado ou policy incompatível mantém LOCK.
- API não registra candidatos nem persiste respostas. Contato limita payload/campos e não confirma envio sem backend configurado.
- Texto remoto é escapado; links e artwork validados; APIs de escrita validam origem/método.
- PROFESSIONAL não monta anime, Games, Discord, Spotify ou redes pessoais; PERSONAL não monta LinkedIn/currículo/identidade civil.
- Conteúdo profissional adicional fica separado do payload comum; isso reduz exposição acidental, sem tornar dado público secreto.
- EntrySource/rota não é autenticação. Professional é uma rota pública; challenge não impede descobrir perfil GitHub publicamente conhecido.
- Cache de dados públicos e tema são isolados de grants; nenhum token privado de GitHub é necessário.
- Serviços opcionais permanecem desligados sem configuração; política de privacidade precisa refletir o que foi de fato ativado.

## Estado da verificação

Revisão documental e arquitetura alvo realizadas. Testes Worker/client, DOM das audiências e deploy V3 ainda precisam de evidências atuais em `v3-requirements-checklist.md`. A aprovação histórica do client-side V2 não cobre a fronteira de servidor.

## Limites explícitos

HIDDEN é regra de apresentação. Conteúdo do repositório público, API pública, LinkedIn e GitHub permanece encontrável externamente. Cloudflare e serviços externos aplicam seus próprios logs. Rate-limit simples não substitui proteção dedicada nem prova operação distribuída sem configuração real.