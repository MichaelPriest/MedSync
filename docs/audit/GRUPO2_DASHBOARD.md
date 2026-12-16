# Grupo 2 — Dashboard: integridade de métricas e exportação

> **Estado documental — 30/10/2026:** Registro de correções/auditoria do Dashboard. Preservar como histórico, verificando regressões no código atual; previsões de pagamento não constituem evidência de recebimento. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `src/pages/app/Dashboard.jsx`, `src/utils/dashboardFinance.js` e testes da pasta `tests/`.

Este pacote corrige comportamentos funcionais do Dashboard Financeiro sem alterar valores persistidos.

## Tempo médio de pagamento

`data_pagamento` é previsão e não pode ser usada como evidência de recebimento. A métrica **Tempo Médio Pagamento** passa a considerar exclusivamente conciliações com `data_processamento` e `data_pagamento_realizada` válidas.

Cronologias em que a data efetiva aparece antes do processamento são ignoradas, em vez de serem convertidas artificialmente em um intervalo positivo com valor absoluto.

## Exportação

O botão **Exportar** deixou de exibir uma mensagem de sucesso sem gerar arquivo. Ele agora baixa um CSV UTF-8 do período/unidade selecionados contendo somente dados operacionais da conciliação:

- lote;
- protocolo;
- unidade;
- convênio;
- competência;
- status;
- valor cobrado;
- valor pago;
- glosa;
- recurso;
- previsão de pagamento;
- data efetiva do pagamento.

O arquivo não contém paciente, carteira, CNS ou XML. Campos textuais iniciados por `=`, `+`, `-` ou `@` são neutralizados antes da exportação para evitar execução de fórmulas ao abrir o CSV em planilhas.

## Gráfico anual

O componente do gráfico mensal não chama mais `setAnoSelecionado()` durante a renderização quando o ano escolhido não possui dados. O estado continua sendo controlado pelos eventos/effects do Dashboard e o gráfico apresenta o estado vazio correspondente ao ano selecionado.

## Regressões

`tests/dashboardFinance.test.mjs` cobre:

- previsão de pagamento não participando da média;
- uso exclusivo de pagamento efetivo;
- cronologia inválida ignorada;
- preservação de casas decimais numéricas/textuais no CSV;
- proteção contra formula injection;
- separação entre previsão e data efetiva;
- integração das funções no `Dashboard.jsx`;
- ausência do antigo `alert()` de exportação e da mutação de estado durante renderização.


## Complemento de revisão — 16/12/2026

Revalidar indicadores após pagamentos de recurso: crédito já materializado não deve ser somado novamente quando o recurso individual for conciliado. A auditoria de dezembro não constitui novo teste do Dashboard.
