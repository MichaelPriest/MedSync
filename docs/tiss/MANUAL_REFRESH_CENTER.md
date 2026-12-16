# Central de Atualização TISS via Webservice

> **Estado documental — 30/10/2026:** Guia do disparo manual de leitura TISS, que não substitui o worker de sincronização. Uma solicitação manual ou status de protocolo sem demonstrativo financeiro não deve alterar pagamentos/glosas por inferência. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `src/pages/app/AtualizacaoTiss.jsx`, `supabase/functions/integracao-tiss/` e `supabase/functions/processar-tiss-retorno/`.

A rota `/integracoes/tiss/atualizacao` permite solicitar manualmente atualizações ao webservice da operadora sem substituir o fluxo automático.

## Operações disponíveis

1. **Demonstrativo de pagamentos** — usa `SOLIC_DEMONSTRATIVO_RETORNO` com tipo TISS de pagamento e competência informada.
2. **Contas médicas / análise de conta** — solicita `DEMONSTRATIVO_ANALISE_CONTA` para o protocolo da operadora.
3. **Demonstrativo de glosas** — usa o mesmo Demonstrativo de Análise de Conta, pois as glosas são retornadas nesse documento no fluxo TISS; não existe um tipo sintético de demonstrativo criado pelo MedSync.
4. **Status de recurso de glosa** — usa a operação oficial de solicitação de status do recurso pelo protocolo informado.

## Escopo

A tela permite selecionar convênio, unidade e, opcionalmente, uma conciliação/lote. Quando uma conciliação é selecionada, o protocolo existente é usado para facilitar as consultas de análise/glosa e o backend resolve o código de prestador correspondente à conciliação.

A leitura inicial usa apenas os parâmetros públicos da integração necessários para habilitar a tela. Endpoints, credenciais e demais configurações administrativas permanecem no backend; a própria operação TISS valida no servidor se o serviço solicitado está disponível para o convênio.

## Segurança financeira

A tela apenas dispara operações já autenticadas na Edge Function `integracao-tiss`. O navegador não recebe credenciais da operadora.

Respostas de transporte, falhas de endpoint ou ausência de conteúdo financeiro não criam valores. Pagamento, glosa, guias e recursos só podem ser atualizados pelo processador TISS quando a resposta persistida contém evidência compatível com a operação recebida.

`data_pagamento` continua sendo previsão. Pagamento realizado depende de evidência real e dos campos/histórico de recebimento definidos pelo fluxo financeiro.

## Auditoria

Os XMLs recebidos seguem para a fila TISS existente e podem ser acompanhados na **Caixa de Retornos TISS** (`/integracoes/tiss/retornos`).


## Complemento de revisão — 16/12/2026

Antes de repetir atualização manual, conferir a Caixa TISS e o histórico de pagamento. Arquivo já armazenado pode ser reutilizado mediante hash idêntico; isso não autoriza novo lançamento financeiro. Erros de identidade exigem revisão, não troca arbitrária de operadora.
