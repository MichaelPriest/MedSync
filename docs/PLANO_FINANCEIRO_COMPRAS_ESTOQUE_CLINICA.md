# MedSync Clínica — Plano técnico: Financeiro, Compras, Estoque e Fornecedores

## Escopo
Módulo ambulatorial multi-tenant, com estoque central e por unidade, transferências rastreáveis e integração financeira controlada à Conciliação TISS.

## Princípios de arquitetura
- Manter as tabelas clínicas aditivas e o isolamento por `tenant_id` com RLS.
- Reutilizar `conciliacoes`, `guias_tiss`, `glosas` e `recursos` como fontes autoritativas das receitas de convênio. Não criar títulos paralelos para receitas TISS.
- Registrar despesas de compras no financeiro somente após aprovação e recebimento documentado, com vínculo único à compra e nota fiscal.
- Controlar saldo por produto, unidade, lote e validade; transferências devem gerar saída e entrada vinculadas ao mesmo documento.
- Registrar ator, horário, operação e estado anterior/novo em trilha de auditoria; não permitir alteração da trilha pela aplicação.
- Nunca misturar tenants ou unidades em operações; validar referências e quantidades no banco, não apenas no frontend.

## Entidades propostas
- Fornecedores: dados cadastrais, documento, contato, status e dados de pagamento com acesso restrito.
- Produtos: SKU, categoria, unidade de medida, lote/validade, estoque mínimo e custo médio.
- Saldos e movimentos: saldo por unidade/lote, livro de movimentos, origem e custo.
- Compras e itens: solicitação, cotação, aprovação, pedido, recebimento parcial/total, NF/chave e itens com quantidade recebida.
- Transferências: origem, destino, itens, despacho e recebimento.
- Auditoria: trilha append-only para mutações dos módulos.

## Fases de implementação
1. Fundação de banco: tabelas, índices, RLS, grants e auditoria (migration aditiva).
2. Serviços e interface: fornecedores, catálogo, compras e recebimentos, visão de estoque, ajustes controlados e transferências.
3. Integração financeira: criação idempotente de conta a pagar de fornecedor após recebimento confirmado; conciliação TISS somente leitura para receitas de convênio.
4. Testes: isolamento entre tenants, RLS, permissões, duplicidade de recebimento, saldos negativos, transferência entre unidades, idempotência da conta a pagar e regressão TISS.
5. Homologação: aplicar migration apenas em tenant/banco de teste, validar consultas e build; não publicar em produção sem revisão.

## Limites da primeira migration
A migration adiciona o esquema e políticas sem inserir dados fictícios, alterar tabelas TISS existentes, apagar históricos ou aplicar mudanças diretamente no banco. Antes de habilitar recebimentos e transferências operacionais, acrescentar RPCs transacionais que validem tenant/unidade, evitem saldo negativo e garantam que movimento, saldo, auditoria e título financeiro sejam confirmados juntos.
