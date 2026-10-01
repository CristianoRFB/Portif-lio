# Auditoria de performance e resposta

- Conteúdo estático tem primeiro render sem rede; JavaScript é ES module local.
- CSS e ícones são locais; fontes Open Sans locais usam `font-display: swap`.
- Ícone principal é pré-carregado; galeria carrega lazy; layout tem dimensões de mídia.
- GitHub e Lanyard têm timeout/AbortController e não bloqueiam HTML inicial; GitHub usa cache curto e fallback estático.
- Motion tier respeita capacidade/touch/largura e degradador por amostragem de frames. Reduced motion desliga transições e GIF.
- Em telas estreitas, grade cai para coluna e links têm alvo de toque amplo.
- Preview local inspecionado visualmente em 360, 390, 768, 1280 e 1440 px; no render observado não houve corte de conteúdo ou barra horizontal visível. Em 360 px, a navegação quebra em duas linhas sem ocultar itens.
- Modal de acesso observado em 390 px; cabe na viewport e mantém foco em um controle disponível. Sem verifier, resposta e envio ficam desativados e o recurso continua bloqueado.
- Rotas verificadas no preview: Home PERSONAL, About PERSONAL, Projects, detalhe de projeto, Games, Links, Home/Links HYBRID, Home/Resume PROFESSIONAL, estado do gate e carregamento inicial.
- O Professional foi inspecionado em 390, 1280 e 1440 px; avatar do GitHub separado do banner pessoal e tema frio discreto. PERSONAL/HYBRID foram inspecionados em 360, 390 e 768 px.

Não há coleta remota de métricas; Lighthouse, throttling de rede, teste físico em dispositivos e medição numérica de contraste não foram executados. A tela de erro foi revisada no código, mas não houve falha forçada no preview.
