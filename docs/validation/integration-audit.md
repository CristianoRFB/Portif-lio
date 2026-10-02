# Auditoria de integrações V3

A revisão abaixo descreve o contrato presente no código em 2026-10-02. Execução por fixture, API externa e render no deploy são evidências diferentes; não declarar uma a partir de outra. Resultados correntes finais em `v3-requirements-checklist.md`.

| Integração | Implementação corrente / fronteira | Configuração e fallback | Verificação V3 |
|---|---|---|---|
| GitHub público | Worker same-origin; perfil + curadoria + evento recente real; Professional OPEN, social/híbrido requer grant GitHub | Sem token privado; timeout 4s, cache edge 5min; frontend conserva conteúdo local se 502/timeout | SOURCE_REVIEW; runtime/testes finais pendentes |
| Repositórios/cases | Quatro selecionados: Sistema de Banca, Açaí Mais Sabor, LearnMathK/Kei Study e landing page clínica | Só metadata/fatos públicos; casos não comprovados omitidos; não listar todos os repos | Fontes na seção abaixo; enriquecimento runtime pendente |
| LinkedIn | Destino público conhecido no módulo Worker; OPEN HYBRID/PROFESSIONAL, HIDDEN PERSONAL | Sem token/scraping/OAuth; policy não depende da disponibilidade HTTP | Preservado; destino HTTP corrente não validado |
| TikTok | Href real legado preservado | Mapeamento histórico alternativo UNKNOWN, requer confirmação | Sem substituir por suposição |
| YouTube | Link do canal relacionado preservado, provider Worker desacoplado | API desativada/503; nenhuma chave inventada | Link HTTP corrente não validado |
| Lanyard/Spotify | Worker opcional com status/game/Spotify sanitizados | Sem ID consentido/habilitação: desativado; sem faixa real: nada inventado; Professional 404 | SOURCE_REVIEW; configuração real ausente |
| Counter | GET/POST Worker e migração D1 | Desativado sem DB/habilitação/assinatura; nenhuma contagem inventada; cookie24h dedupe | SOURCE_REVIEW; DB real ausente |
| Contact | POST Worker profissional, validate/honeypot/rate-limit e insert D1 | Desativado; 201 só após armazenamento aceito; sem encaminhamento automático | SOURCE_REVIEW; DB real ausente |
| Instagram/Discord | Instagram sem URL, Discord URL via configuração real | Não inventar destinos; Discord HYBRID LOCK, Professional HIDDEN | SOURCE_REVIEW; inputs ausentes |
| Currículo | Página OPEN factual Professional | Sem PDF/download real até fornecimento | Runtime V3 pendente |

## Fontes dos projetos curados

- [Sistema de Banca](https://github.com/CristianoRFB/sistema-de-banca): README/código descrevem catálogo, reservas, consignação, OCR local, React/TS/Worker/Firestore/PWA. Configuração/deploy operacional são pendentes na fonte; não apresentar como implantação confirmada.
- [Açaí Mais Sabor — Acaiteria](https://github.com/CristianoRFB/Acaiteria): código/documentação de montagem, checkout, tracking, catálogo/pedidos, caixa/finanças/entregas; React/TS/Firebase/Cloud Functions/Tailwind. Sem métricas ou operação comercial inferida.
- [LearnMathK / Kei Study](https://github.com/learnmathk/learnmathk.github.io): nome corrente documentado Kei Study, TS/IndexedDB/PWA, revisão/exercícios/offline. Contribuições públicas CristianoRFB nos commits [f39b39f](https://github.com/learnmathk/learnmathk.github.io/commit/f39b39ff3a062495be6bcc60c1b2082b8962f49e) e [59fa1c2](https://github.com/learnmathk/learnmathk.github.io/commit/59fa1c285e78de7f4843ebc67fb8f0e4ddd449a2); isso não atribui autoria exclusiva.
- [Landing page clínica](https://github.com/CristianoRFB/landing-page-clinica-estetica): HTML/CSS/JS, SEO/a11y, tratamentos e CTA WhatsApp; checklist de conteúdo/publicação preservado.

JARVIS Local, SuperMine, Pixel Arts e Google Ads/Roganti não tiveram repo/fonte comprovados nesta curadoria e foram omitidos. Para incluí-los, fornecer origem verificável e informação de participação/escopo.

## Links legados: evidência histórica

O inventário histórico tem 30 anchors: 9 VALID_URL e 21 PLACEHOLDER. A V2 abriu GitHub e deixou oito destinos NOT_RUNTIME_VALIDATED. Nenhum foi declarado BROKEN pela falta de resposta do ambiente. A recuperação de YouTube/LinkedIn está fora das 30 ocorrências; a divergência TikTok permanece UNKNOWN.

Rechecagem V3 em 2026-10-02: nove GETs públicos foram tentados com HttpClient. Todas as conexões falharam no proxy local `127.0.0.1:9`, antes de observar resposta HTTP do destino. Resultado corrente dos nove: `NOT_RUNTIME_VALIDATED`, nenhum declarado BROKEN. O inventário preserva o resultado histórico e registra essa nova tentativa em `v3HttpRecheck`; classificações/hrefs não foram alterados.
