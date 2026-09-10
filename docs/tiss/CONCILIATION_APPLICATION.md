# Aplicação dos retornos TISS na conciliação

Este documento define como o MedSync deve transformar retornos TISS em dados operacionais da conciliação. A ordem e as fronteiras abaixo são parte do contrato funcional do sistema.

## 1. Status do protocolo

A consulta de status confirma o estágio técnico do protocolo, mas não altera valores financeiros. Um status como `6 — Pagamento efetuado` é um sinal para buscar o demonstrativo correspondente; não é prova suficiente para lançar `valor_pago` sem o demonstrativo financeiro.

## 2. Demonstrativo de análise de conta

O retorno de análise pode atualizar:

- resumo informado/processado/liberado/glosado;
- `valor_glosa` da conciliação;
- `guias_tiss` da conciliação;
- glosas detalhadas;
- metadata/auditoria do demonstrativo.

Ele **não** atualiza `valor_pago`.

### Materialização de guias

Uma guia é identificada pelos campos disponíveis, nesta ordem lógica:

- número da guia do prestador;
- número da guia da operadora.

Se ambos apontarem para registros diferentes dentro da mesma conciliação, o retorno é considerado ambíguo e o processamento deve falhar para revisão em vez de escolher um registro.

Se a guia já existir, os valores de análise são atualizados. Se não existir, é criada com tenant, unidade, convênio, conciliação e identidade do prestador herdida da conciliação.

### Glosas

Quando a glosa está dentro do bloco da guia, o normalizador preserva os números da guia no item de glosa. O processador então resolve `guia_tiss_id` e grava a glosa vinculada à guia.

A chave semântica da glosa usa protocolo, guia, sequencial, código/procedimento e valor. O ID técnico da mensagem não participa da identidade da glosa, evitando duplicação quando a operadora reemite o mesmo conteúdo.

### Reemissão do mesmo demonstrativo

A operadora pode gerar um novo `numeroDemonstrativo` para o mesmo protocolo e os mesmos totais. O histórico de análise é deduplicado por conteúdo financeiro do protocolo, não pelo ID da mensagem ou número técnico do demonstrativo.

## 3. Demonstrativo de pagamento

Somente este estágio pode aumentar:

- `valor_pago`;
- `valor_pago_sem_recurso`;
- data efetiva do pagamento;
- histórico de pagamentos;
- valores pagos por guia quando o retorno contém detalhe de guia.

A identidade semântica de um movimento de pagamento usa protocolo, lote, data, tipo de pagamento e valor liberado. O número do demonstrativo não é usado como identidade exclusiva, porque pode mudar em uma reemissão equivalente.

## 4. Competência consultada pelo worker

O worker identifica conciliações ainda não integralmente pagas. Para cada identidade de prestador:

1. calcula o valor esperado como `valor_cobrado - valor_glosa`;
2. ignora conciliações cujo `valor_pago` já alcançou o esperado;
3. usa o mês de `data_pagamento` como primeira opção;
4. usa `data_competencia` somente como fallback;
5. limita o número de competências históricas consultadas por ciclo;
6. se não houver pendência identificável, mantém uma consulta de compatibilidade para o mês corrente.

Isso evita perder pagamentos previstos em mês anterior apenas porque a data atual avançou para outro mês.

## 5. Situação de demonstrativo

`SITUACAO_DEMONSTRATIVO_RETORNO` atualiza somente histórico técnico e metadata. Não deve lançar recebimento ou glosa.

## 6. Retorno de recurso de glosa

O retorno é vinculado pelo protocolo do recurso e atualiza o próprio recurso. Depois, os totais da conciliação são recalculados:

- valor deferido;
- valor indeferido;
- valor ainda em aberto.

## 7. Segurança de vínculo

Nenhum retorno financeiro pode ser aplicado quando houver ambiguidade de tenant, convênio, unidade, prestador, protocolo ou lote. O sistema deve preferir revisão humana a um lançamento aproximado.

## 8. Caso de referência da Unimed Seguradora

O protocolo `1148441958` demonstrou duas falhas que originaram a regressão da PR 54:

- o normalizador reconhecia uma guia e R$ 275,00 liberados, mas o processador não criava/atualizava `guias_tiss`;
- a conciliação tinha pagamento previsto para `2026-08-20`, mas o worker em setembro solicitava apenas a competência `2026-09`.

O comportamento esperado após a correção é:

`retorno de análise → guia materializada + resumo analisado/liberado + glosa se houver → consulta da competência de pagamento pendente → demonstrativo de pagamento → valor_pago/data efetiva`.
