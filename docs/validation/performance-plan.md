# Performance, motion e auditoria visual V3

## Gates

O primeiro render é estático; APIs com timeout/cache/fallback enriquecem depois. Assets têm proporção reservada; abaixo da dobra usam lazy loading. Banner GIF e avatar têm funções distintas; reduced motion remove reprodução decorativa. Fontes usam fallback local e carregamento sem bloquear texto.

MotionManager implementa efeitos reais; PerformanceManager limita HIGH/MEDIUM/LOW. Ponteiro deve usar requestAnimationFrame, leitura de geometria isolada e transforms; touch não instala efeitos de mouse. Reduced motion desliga assinatura, parallax e reveal animado; degradação remove decoração antes de interação.

## Cobertura obrigatória corrente

| Largura | PERSONAL Home/About/Projects/Links | HYBRID Home/Links | PROFESSIONAL Home/Projects/Resume/Contact | Modal/fallback |
|---:|---|---|---|---|
| 360 | PENDING | PENDING | PENDING | PENDING |
| 390 | PENDING | PENDING | PENDING | PENDING |
| 430 | PENDING | PENDING | PENDING | PENDING |
| 768 | PENDING | PENDING | PENDING | PENDING |
| 1280 | PENDING | PENDING | PENDING | PENDING |
| 1440 | PENDING | PENDING | PENDING | PENDING |

Para cada render: registrar screenshot/inspeção real, overflow, corte, texto, alvos de toque, navegação, banner/avatar, contraste, HIDDEN e console. Modal precisa caber no viewport, manter foco e restaurá-lo. Fallback externo deve ser forçado/observado, não inferido só pelo catch.

Lighthouse, CLS numérico, contraste calculado e dispositivo físico só podem ser alegados se executados. Ausência visual de salto não prova CLS zero.

## Evidência histórica

A V2 registrou observação local em cinco larguras (sem 430), gate a 390 e 23 testes. Essa evidência está preservada como histórico e não preenche a tabela V3.