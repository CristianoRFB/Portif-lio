# Auditoria de integrações

| Integração | Estado do código/destino | Validação observada nesta passada | Fallback e limites |
|---|---|---|---|
| GitHub profile público | REST pública; acionada pela policy profissional; sem token | Página pública abriu por HTTP; preview local carregou perfil e avatar; API, fallback e cache têm cobertura, incluindo limpeza de separador final na bio | 4 s, cache de 15 min, fallback local; rate limit/rede podem manter os dados estáticos |
| Repositórios GitHub | REST pública; profile README é excluído | Normalização e falha cobertas por fixtures; funcionamento no preview local foi observado na passada anterior | Fallback estático; metadados não provam uso, status ou métrica |
| GitHub (link) | OPEN em PROFESSIONAL; LOCK em PERSONAL/HYBRID | Perfil foi lido; grant challenge segue sem verifier e falha fechado | Não requer token privado; gate client-side é casual, não autenticação |
| LinkedIn | URL recuperada do link associado ao perfil público GitHub; OPEN em HYBRID e PROFESSIONAL | Fonte do link confirmada no perfil GitHub; página de destino não foi confirmada pelo fetch HTTP deste ambiente | Sem scraping, token ou OAuth; Instagram/Discord continuam sem URL |
| TikTok | HTML antigo mantém o destino configurado atual; fonte de contexto contém outro endereço histórico | Endereço do HTML preservado; endereço conflitante não foi validado nem ativado | Requer confirmação para substituir ou exibir ambos |
| YouTube | Link do canal recuperado de `assistant_context.json`; API/provider segue desativado | URL não foi confirmada pelo fetch HTTP do ambiente | Link simples não usa API key; sem API/atividade embutida |
| Lanyard / Spotify | Lanyard preparado e bloqueado enquanto não há Discord User ID consentido | Sem ID, o mock confirma zero chamadas; fallback neutro foi observado no preview local, sem expor a configuração técnica | Timeout de 3,5 s ao ativar; atividade e capa só aparecem quando vêm de faixa real |
| Spotify profile | Link do perfil legado configurado | A ferramenta HTTP do ambiente não carregou a página de destino | Card usa ícone e estado indisponível sem indicar configuração ausente; link do perfil continua em Links |
| Counter | Sem provider, endpoint ou namespace | Não implementado; nenhum request/contador é exibido | Sem contagem falsa |
| Instagram / Discord | Policies mantidas; URL externa ainda não cadastrada | Cards OPEN sem destino são omitidos; Discord HYBRID continua mostrando gate LOCK | Informar destino manualmente antes de criar links externos |
| Currículo | Rota PROFESSIONAL OPEN com resumo baseado em bio, repositórios e linguagens observadas | Fallback estático renderiza sem alegar existir PDF | PDF não fornecido; página não oferece download de arquivo |

## Verificação dos 9 hrefs do HTML antigo

A tentativa HTTP somente leitura abriu o perfil público do GitHub. A ferramenta do ambiente não confirmou Bluesky, Pinterest, Spotify, Steam, TikTok, Twitch, WhatsApp e MyAnimeList; esses oito ficam `NOT_RUNTIME_VALIDATED`, não `BROKEN`. A classificação no inventário distingue existência de href (`VALID_URL`) de disponibilidade HTTP atual. Os 21 `#` continuam `PLACEHOLDER` e não foram testados como destinos.

## Status

GitHub API não usa token. Falhas externas não bloqueiam o primeiro render. O site desta auditoria não foi publicado; nenhuma escrita remota foi feita.
