# Grupo 3 — Orquestração do worker TISS

> **Estado documental — 30/10/2026:** Registro histórico das invariantes de orquestração. O worker deve manter etapas auditáveis, mas uma etapa com erro técnico não autoriza inferir pagamento nem descartar retorno válido posterior. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/tiss-sync-worker/` e `supabase/functions/processar-tiss-retorno/`.

## Objetivo

Tornar explícita e auditável a ordem de sincronização automática sem transformar status técnicos em evidência financeira e sem bloquear demonstrativos válidos por causa de uma etapa anterior em revisão.

## Ordem das etapas

O `tiss-sync-worker` executa, quando habilitadas, as etapas nesta ordem:

1. `analise_conta` — demonstrativo de análise, materialização segura de guias e glosas;
2. `pagamento` — demonstrativo de pagamento, única etapa que pode materializar recebimento quando houver evidência TISS válida;
3. `recurso_glosa` — consulta e aplicação do retorno de recursos já protocolados.

A ordem é definida em `TISS_SYNC_STAGE_ORDER` e usada pelo worker. Uma etapa é aguardada antes da próxima.

## Revisão não bloqueia evidência válida posterior

Uma análise que ficou em revisão humana não bloqueia automaticamente a consulta de pagamento. Isso é intencional: um demonstrativo de pagamento válido é evidência própria e pode chegar independentemente de uma ambiguidade da análise. O sistema continua impedindo vínculo financeiro por aproximação.

## Estados da sincronização

- `sucesso`: etapas executadas sem erro interno, revisão pendente ou identidade de prestador ausente;
- `atencao`: a chamada terminou, mas há mensagem em revisão, erro de processamento de retorno ou item sem identidade única de prestador;
- `erro`: uma exceção interrompeu a execução do convênio, como falha de transporte, autenticação interna ou erro não recuperável.

O resumo é persistido em `ultima_sincronizacao_detalhes.resumo_sincronizacao`, incluindo etapas executadas e contadores de atenção.

## Integridade financeira

- status de protocolo não comprova pagamento;
- análise de contas não escreve `valor_pago`;
- previsão de pagamento não vira recebimento;
- somente demonstrativo de pagamento processado com vínculo seguro pode atualizar valores pagos;
- ambiguidades permanecem para revisão humana;
- o worker não escolhe código de prestador quando há mais de uma possibilidade.


## Complemento de revisão — 16/12/2026

A revisão 68 do processador foi publicada em dezembro, mas não houve novo inventário do worker nesta revisão. Confirmar versão efetiva de cada função que importa módulos compartilhados. Não repetir transmissão incerta como se fosse consulta de leitura.
