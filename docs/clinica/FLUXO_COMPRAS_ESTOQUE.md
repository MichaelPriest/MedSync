# Fluxo operacional de Compras e Estoque — Clínica MedSync

> **Estado documental — 30/10/2026:** Fluxo de negócio da Clínica Ambulatorial. Estados e controles descritos devem ser conferidos contra as transições transacionais, estoque por unidade e permissões efetivamente aplicadas; o documento não substitui o teste de recebimento e movimentação. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `src/pages/app/clinica/ComprasEstoqueClinica.jsx`, serviços de Clínica e migrations.

## Objetivo

Toda compra deve percorrer um processo rastreável, desde a necessidade da unidade até o recebimento conferido e a atualização do estoque. Cadastro de fornecedor/produto e consulta de saldo não substituem esse fluxo.

## Fluxo principal

1. **Necessidade / solicitação (rascunho)** — solicitante, unidade, centro de custo, justificativa, itens, quantidades e prazo desejado. Rascunho pode ser editado pelo solicitante.
2. **Solicitada** — solicitação enviada para avaliação; itens e quantidades ficam registrados. Alterações posteriores devem gerar histórico.
3. **Cotação** — registrar fornecedor(es), preços unitários, frete, tributos, prazo, condição de pagamento e validade da proposta. Comparar o custo total e manter as propostas para auditoria.
4. **Aprovação** — apresentar comparativo, total, justificativa e alçada necessária. A pessoa que aprova deve ser identificada; a aprovação não pode ser feita silenciosamente pelo solicitante da compra. Rejeição devolve para ajuste com motivo.
5. **Pedido emitido** — compra aprovada vinculada ao fornecedor escolhido; registrar número/documento do pedido, previsão e condições acordadas.
6. **Recebimento parcial ou total** — conferir documento fiscal, itens, quantidade recebida, divergências, lote e validade quando aplicável. Quantidade recebida não pode ultrapassar a quantidade pedida; divergências precisam de justificativa.
7. **Estoque atualizado** — em uma única transação, registrar movimento de entrada e atualizar saldo por tenant, unidade, produto, lote e validade. Não permitir saldo inconsistente ou lançamento duplicado do mesmo recebimento.
8. **Financeiro / conta a pagar** — após recebimento documentado, criar ou atualizar de forma idempotente o título a pagar do fornecedor, associado à compra e documento fiscal. O título deve usar as tabelas financeiras existentes, sem gerar receita de convênio.
9. **Encerrada** — recebimento concluído, itens conciliados, documentos vinculados e trilha completa disponível para consulta.

## Estados e transições

- `rascunho → solicitada → em_cotacao → aguardando_aprovacao → aprovada → pedido_emitido → recebimento_parcial → recebida`
- Uma cotação pode retornar para ajuste antes da aprovação.
- Rejeição registra motivo e retorna à etapa de cotação/solicitação conforme a decisão.
- Cancelamento só é permitido antes do recebimento; após movimentação física, usar devolução/estorno auditado, nunca apagar o histórico.
- Recebimento parcial mantém a compra aberta e permite receber o saldo restante. Recebimento repetido com o mesmo identificador deve ser idempotente.

## Controles obrigatórios

- Isolamento por tenant e validação de que unidade, fornecedor e produto pertencem ao mesmo tenant.
- Permissões por etapa; solicitante, aprovador, comprador e recebedor devem ser identificáveis. A aprovação deve obedecer à alçada configurada.
- Histórico append-only com ator, horário, ação, status anterior/novo e justificativa.
- Validação transacional no banco/RPC; a interface não pode ser a única barreira de integridade.
- Lote e validade obrigatórios para produtos que os controlam; alertas para validade vencida/próxima e estoque abaixo do mínimo.
- Transferência entre unidades como fluxo separado: solicitação → aprovação (quando exigida) → envio/baixa na origem → recebimento/entrada no destino.
- Conta a pagar criada somente uma vez, após recebimento documentado, sem duplicação em tentativas/reprocessamentos.
- A receita de convênios continua tendo a conciliação TISS e suas evidências como fonte autoritativa. Compras registram despesas, nunca uma segunda receita TISS.
- Escopo estritamente ambulatorial; não introduzir internação, leitos hospitalares ou UTI.

## Critérios de aceite

- É possível criar, editar e enviar uma solicitação real com vários itens.
- A compra não pode ser aprovada sem cotação e fornecedor selecionado.
- Usuário sem permissão não consegue aprovar ou registrar recebimento nem chamando RPC diretamente.
- Recebimento parcial/total atualiza itens, saldo e movimento atomicamente.
- Repetir o mesmo recebimento não duplica saldo, movimento ou conta a pagar.
- Divergência de unidade/tenant, quantidade excedida, lote/validade inválidos e saldo inconsistente são bloqueados no banco.
- Cada transição deixa trilha auditável; cancelamentos não apagam registros.
- Testes cobrem as transições permitidas e proibidas, isolamento, idempotência, concorrência e regressão TISS.


## Complemento de revisão — 16/12/2026

Critérios de regressão: recebimento parcial concorrente, repetição da mesma NF, transferência entre unidades autorizadas, rejeição de quantidade excedente e reversão auditada. Conferir saldo e título a pagar após cada operação. Não houve execução desses cenários nesta revisão.
