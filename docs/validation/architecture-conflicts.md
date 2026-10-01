# Entradas ainda ausentes e conflitos identificados

| Item | Evidência revisada | Tratamento local |
|---|---|---|
| Permissão remota | A primeira implementação registrou `READ` e um push dry-run recusado. Nesta segunda passada, conforme a instrução atual, nenhuma permissão ou estado remoto foi consultado. | Trabalho permanece local; nenhum push, PR ou publicação foi tentado. |
| Instagram e Discord | Os 30 anchors antigos usam `#` para essas duas contas. | Não inventar destinos; card OPEN sem URL é omitido. Discord em HYBRID segue LOCK enquanto o verifier estiver ausente. |
| LinkedIn | Link atual associado ao perfil público GitHub foi localizado. | Destino configurado para HYBRID/PROFESSIONAL. Página de destino não validada via HTTP. |
| YouTube | Link de canal existe no mapeamento histórico `assistant_context.json`, embora o anchor legado fosse placeholder. | Link foi recuperado no catálogo Links; provider/API continua desativado e não usa chave. |
| TikTok | O href do HTML legado difere de um mapeamento histórico em `assistant_context.json`. | Preservado o href do HTML; a URL divergente está classificada UNKNOWN, não foi ativada e requer confirmação para trocar/exibir ambos. |
| PDF do currículo | Nenhum PDF foi fornecido ou encontrado. | A rota Currículo continua OPEN e mostra somente dados públicos do GitHub, projetos e linguagens detectadas; não há botão nem afirmação de PDF. |
| Challenge verifiers | Não há salt/digest fornecido para as duas perguntas. | Campos seguem vazios e configurados como false; nenhum grant pode ser obtido em runtime. |
| Discord User ID | Não fornecido/consentido para Lanyard. | Nenhuma requisição Lanyard é feita; Spotify mantém o estado de fallback sem inventar atividade. |
| Counter | Não há provider, endpoint, namespace ou chave configurados. | Nenhum request e nenhum contador são exibidos. |
| Instagram image/API | Usuário forneceu imagens pessoais, sem URL da conta. | Imagens aparecem nos módulos pessoais/híbridos; não inferem username nem ativam OAuth. |

Os detalhes auditáveis e as categorias dos 30 links estão em `legacy-link-inventory.json`. Estados ausentes não mudam a matriz central de policies.
