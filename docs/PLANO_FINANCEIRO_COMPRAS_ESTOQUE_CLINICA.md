# MedSync Clínica — Plano técnico: Financeiro, Compras, Estoque e Fornecedores

> **Estado documental — 30/10/2026:** Plano técnico de Clínica Ambulatorial. Separar requisitos propostos dos recursos efetivamente implementados: confirmar tabelas, RPCs, telas, transições e permissões na versão/ambiente de destino antes de declarar conclusão. [Índice de documentação](README.md).
>
> **Rastreabilidade:** `src/pages/app/clinica/`, `src/services/` e migrations `clinica_*`.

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

## Estado da implementação
1. **Fundação de banco:** tabelas, índices, RLS, grants e auditoria adicionados em migrations aditivas.
2. **Solicitação e cotação:** RPCs para criar solicitações com itens e registrar cotações por fornecedor.
3. **Aprovação e pedido:** transições de status controladas por RPC; aprovação exige cotação e usuário diferente do solicitante. A alçada baseada em perfis específicos ainda precisa ser conectada ao modelo de permissões existente.
4. **Recebimento:** RPC transacional para recebimento parcial/total, validação de quantidade, lote e validade, atualização de saldo e livro de movimentos.
5. **Financeiro:** ao completar o recebimento, criar/vincular conta a pagar idempotente de fornecedor. A receita de convênios permanece fora deste fluxo e continua vinculada à Conciliação TISS.
6. **Interface:** tela já apresenta solicitação, cotação, aprovação, emissão do pedido, recebimento e histórico de eventos.
7. **Transferências entre unidades:** RPCs transacionais para solicitação, envio e recebimento; débito na origem, crédito no destino, movimentos vinculados ao mesmo documento, bloqueio de saldo negativo e auditoria.
8. **Ainda pendente:** ajustes de estoque, alçadas por função/perfil e testes integrados de banco em homologação.

## Operações transacionais
- Todas as mutações de transferência passam por RPCs transacionais; o cliente não tem permissão de escrita direta nas tabelas de transferência.
- O envio bloqueia saldo insuficiente antes de debitar a origem; o recebimento só é permitido quando a transferência está em trânsito.
- A migration ainda precisa ser aplicada e validada em homologação antes de uso real.

## Limites de validação
As migrations permanecem apenas no branch. O build frontend está sendo executado no CI; o Quality Gate ainda precisa concluir. Não há dados fictícios, merge, deploy de produção ou aplicação de migration no Supabase. Antes de habilitar em ambiente real, validar as migrations em banco de homologação e executar testes de concorrência, idempotência, isolamento entre tenants e regressão TISS.


## Complemento de revisão — 16/12/2026

Manter este documento como plano e registro histórico. A validação de dezembro das PRs #220 e #221 não comprova conclusão de compras/estoque. Antes de atualizar a matriz de implementação, confrontar RPCs, migrations, alçadas e testes de concorrência no ambiente alvo.
