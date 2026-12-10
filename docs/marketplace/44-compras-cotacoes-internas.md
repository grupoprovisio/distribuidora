# Compras e Cotações internas
1. Em **Administração → Acessos e empresas**, cadastre a organização como fornecedora, se ainda não existir. Pode ficar com status pendente. Não convide nem homologue uma empresa apenas para guardar a cotação.
2. Em **Compras e Cotações**, cadastre o mesmo produto uma vez. Use a unidade de comparação (unidade, kg ou litro). Abra o produto para anexar foto e registrar uma cotação para cada fornecedor. Foto, custo e revenda simulada não entram na vitrine.
3. Informe o preço da embalagem e quantas unidades/kg/litros ela contém. Registre CEP, data, validade e fonte; use valores confirmados, não invente mínimo, prazo, estoque ou frete. Cotações sem validade ficam no histórico até confirmação. Arquivar preserva a cotação original.
4. Compare o valor das embalagens inteiras, respeitando o mínimo por item, e escolha uma cotação vigente. A lista compartilhada agrupa por fornecedor e CEP, usa um frete total por grupo, invalida esse frete ao mudar a composição e não declara total final se faltarem condições. Para trocar fornecedor, reabra o produto e compare o novo total com frete.
5. A margem de contribuição estimada desconta a compra das embalagens, frete e outros custos informados da receita prevista da quantidade necessária. Sobras não viram receita por padrão. Isso é planejamento, não emissão de pedido ou compra. Não há importação em massa de cotação nesta versão.

## Segurança e teste
- Requer administração da plataforma, segundo fator e sessão ativa; regras nas tabelas e no armazenamento. Não modifica ofertas de venda, estoque, pedidos, pagamentos ou a política do catálogo público.
- Migração única e aditiva `0048_compras_cotacoes_privadas.sql`. Aplicar e verificar antes de liberar o código. Em caso de reversão do código, mantenha tabelas/arquivos privados e intactos; não apague dados para reverter uma interface.
- `node --test scripts/procurement-check.mjs` (Node 24), `scripts/sql-test/procurement-private.sql` no PostgreSQL de teste, e `tests/e2e/procurement-private.spec.mjs` com Supabase descartável. Nunca rodar fixtures contra produção.
