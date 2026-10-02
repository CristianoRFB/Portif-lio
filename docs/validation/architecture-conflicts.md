# Configuração ausente e decisões V3

| Item | Evidência/decisão | Comportamento |
|---|---|---|
| Remoto principal | V3 usa CristianoRFB/Portif-lio; remoto GitHub Pages antigo é histórico | Avaliar acesso/deploy corrente, sem reciclar READ/403 antigo |
| Produção | Worker existente portif-lio.acai-mais-sabor.workers.dev | Manter Worker/subdomínio; custom domain futuro sem DNS de outros sistemas |
| Instagram/Discord | Anchors antigos eram placeholders; URL real ausente | Não inferir destino; OPEN sem URL não cria card inerte; HYBRID Discord continua LOCK |
| LinkedIn | Link público recuperado do GitHub | OPEN em HYBRID/PROFESSIONAL; não scraping/OAuth |
| YouTube | Canal recuperado do histórico além dos 30 anchors | Link simples preservado; API sem chave fica desativada |
| TikTok divergente | HTML legado e contexto antigo apontam perfis diferentes | Preservar href legado; alternativa UNKNOWN até confirmação |
| Currículo | PDF não fornecido | Página OPEN profissional factual; sem download inventado |
| Challenges | Secrets reais não fornecidos | Worker fail-closed; nenhum grant até configuração privada válida |
| Lanyard | Discord User ID consentido ausente | Sem chamada; nenhum status, jogo ou música inventado |
| Counter/contact | Armazenamento/configuração opcional ainda requer ativação real | API preparada; sem contador fictício ou confirmação falsa de envio |
| Cases e skills | Repositórios reais são fontes; participação/métricas não inferidas | Curar e exibir apenas fatos comprovados; omitir campos sem evidência |

Ausência de dado não altera OPEN/LOCK/HIDDEN. Inputs opcionais não precisam bloquear o frontend, mas sua integração não pode ser declarada funcionando antes de configuração/teste. Estado de auth/deploy deve ser registrado pela validação corrente.