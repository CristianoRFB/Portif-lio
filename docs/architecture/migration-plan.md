# Plano de migração

1. Substituir a página estática antiga por shell PT-BR e carregamento de módulos sem build.
2. Migrar os nove hrefs HTTPS antigos para o catálogo central, com as policies aplicadas antes de renderizar.
3. Retirar de navegação 21 placeholders `#`; mantê-los no inventário para recuperação se o proprietário fornecer destinos.
4. Agrupar entradas em hashes `#discord`, `#tiktok`, `#instagram` e `#professional`; detalhes e páginas mantêm o contexto.
5. Adicionar assets fornecidos localmente e preservar as imagens pessoais nos contextos social/híbrido.
6. Manter conteúdo e aparência sem dependência de rede; GitHub/Lanyard são enriquecimento opcional.
7. Comparar mudanças com a source of truth, executar a suíte arquitetural e revisar diff antes de publicar.

Estado: código local implementado; implantação não executada porque a identidade autenticada tem acesso de leitura apenas. Publicação deve ocorrer após conceder Write/Maintain/Admin ou usar uma conta autorizada.
