# Aplicação dos retornos TISS na conciliação

## Complemento — pagamentos e reprocessamento (16/12/2026)

Distinguir `tipoPagamento=1` (produção) e `tipoPagamento=2` (recurso de glosa) no fluxo Bradesco auditado. Não somar novamente crédito já registrado. A auditoria de nove lotes confirmou um movimento por lote e ausência de duplicidade no total recebido; a atualização dos recursos individuais ainda requer validação e correção. A reutilização de XML armazenado exige conferência de hash. A correspondência alternativa por lote e guias exige unicidade e deve ser revisada quanto ao escopo de operadora. [Registro de evidências](../ATUALIZACOES_20261216.md).


> **Estado documental — 30/10/2026:** Contrato financeiro do processamento de retorno TISS. Análise materializa guias/glosas, demonstrativo de pagamento evidencia recebimento e retorno de recurso atualiza seu estágio; reemissões não somam valores de novo. Ambiguidade suspende escrita financeira. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/processar-tiss-retorno/`, `supabase/functions/_shared/tissAutoConciliation.ts` e testes TISS.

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

O retorno é vinculado pelo protocolo do recurso e atualiza os itens correspondentes do próprio recurso. Um mesmo protocolo pode possuir vários itens/guias e isso não é, por si só, ambiguidade. Quando o retorno contém detalhe, a associação é feita por protocolo do recurso + guia + procedimento/sequencial disponível. Depois, os totais da conciliação são recalculados:

- valor solicitado;
- valor deferido;
- valor indeferido;
- valor ainda em aberto.

A resposta de recurso **não aumenta `valor_pago`**. Recuperação financeira só é reconhecida quando chegar no demonstrativo de pagamento.

## 7. Segurança de vínculo

Nenhum retorno financeiro pode ser aplicado quando houver ambiguidade de tenant, convênio, unidade, prestador, protocolo, lote, guia ou item. O sistema deve preferir revisão humana a um lançamento aproximado.

## 8. Caso de referência da Unimed Seguradora

O protocolo `1148441958` demonstrou duas falhas que originaram a regressão da PR 54:

- o normalizador reconhecia uma guia e R$ 275,00 liberados, mas o processador não criava/atualizava `guias_tiss`;
- a conciliação tinha pagamento previsto para `2026-08-20`, mas o worker em setembro solicitava apenas a competência `2026-09`.

O comportamento esperado após a correção é:

`retorno de análise → guia materializada + resumo analisado/liberado + glosa se houver → consulta da competência de pagamento pendente → demonstrativo de pagamento → valor_pago/data efetiva`.

## 9. Demonstrativos agregados com vários lotes/protocolos

Operadoras podem devolver um único XML contendo vários movimentos de negócio. O total do demonstrativo é apenas uma conferência global; ele nunca deve ser aplicado integralmente à primeira conciliação encontrada.

### Análise de contas

Cada `dadosConta`/`dadosProtocolo` é normalizado como um grupo independente, preservando `numeroProtocolo`, `numeroLotePrestador`, totais, guias e glosas daquele grupo. Cada grupo é então resolvido contra sua própria conciliação por protocolo+lote.

### Pagamento

Cada `pagamentosPorData` e cada `relacaoProtocolos` geram movimentos independentes, preservando data de pagamento, protocolo, lote, valores e guias. Se um demonstrativo totaliza R$ 18.780,00 porque contém dois lotes de R$ 9.390,00, cada conciliação recebe somente seu movimento de R$ 9.390,00.

Caso de referência PortoMed, demonstrativo `15695324`:

- protocolo `20138568`, lote `87`/`AMB/87`, pagamento `2026-05-05`: R$ 9.390,00;
- protocolo `20177452`, lote `95`/`AMB/95`, pagamento `2026-05-25`: R$ 9.390,00;
- total do demonstrativo: R$ 18.780,00, usado apenas para conferência global.

### Recursos de glosa

Retornos agregados são separados pelo protocolo do recurso. Dentro de cada protocolo, itens são vinculados à guia e ao procedimento/sequencial quando presentes. Se o retorno não trouxer detalhe suficiente para distribuir valores entre vários itens, o processamento vai para revisão em vez de ratear ou escolher um item arbitrariamente.

### Reprocessamento e reparo

Correções de dados históricos devem reutilizar o XML original preservado no Storage, manter registro de auditoria e só alterar registros cujo vínculo possa ser comprovado por protocolo+lote+guia. Registros corretos de outros lotes não devem ser apagados ou movidos por aproximação.

## 10. Diagnóstico interno antes do reparo histórico

O runtime inclui `tiss-return-diagnostic`, uma função interna e somente leitura usada para inspecionar retornos já preservados no Storage antes de qualquer reparo. Ela exige a mesma chave interna de sincronização validada no banco e não é uma API de usuário.

O diagnóstico devolve somente a estrutura normalizada necessária para auditoria: tipo/versão, demonstrativo, totais, grupos de análise, movimentos de pagamento e grupos de recurso com protocolo, lote, datas, valores e identificadores técnicos de guia/procedimento. O XML bruto, credenciais, certificados, dados bancários e dados pessoais não são devolvidos.

Nenhum reparo histórico de retorno agregado deve ser executado sem que todos os grupos relevantes possam ser ligados de forma determinística às conciliações/recursos existentes. Se um único grupo permanecer ambíguo, ele fica fora do reparo automático e segue para revisão.


## 11. Situação TISS, glosa explícita e validação do retorno

O processador valida o XML recebido pelo XSD oficial antes de qualquer aplicação. Para as versões com pacote oficial empacotado no runtime, a validação é bloqueante: XML inválido não atualiza conciliação, guia, glosa, recurso ou pagamento.

A situação do protocolo não é um valor financeiro. Os códigos `1`, `2`, `7`, `8`, `9` e `10` não materializam glosa. Os códigos finais `3`, `4`, `5` e `6` permitem concluir a análise, mas nenhum deles, inclusive `6 — Pagamento efetuado`, aumenta `valor_pago` sem um demonstrativo de pagamento.

O normalizador não calcula glosa por `valor informado - valor liberado`. O valor de glosa deve vir de campo explícito do demonstrativo. Se o total do protocolo, a soma das guias, os itens ou o total geral do demonstrativo divergirem, a aplicação financeira da glosa é suspensa e o retorno segue para revisão. Os motivos são extraídos de `GlosaProtocolo`, `motivoGlosaGuia` e `detalhesGuia/relacaoGlosa`. Se o total for informado sem motivo/código ou detalhe suficiente para identificar a origem, o valor fica sinalizado para revisão e não é convertido em item genérico de recurso.

No retorno agregado, cada `dadosProtocolo` mantém sua própria situação, guias e totais. Uma guia aguardando informação complementar não deve ser tratada como glosa definitiva. O sistema pode reter a aplicação do grupo inteiro quando não for possível separar com segurança guias pendentes e finalizadas.

### Famílias de retorno

- `demonstrativoAnaliseConta`: análise e glosa explícita;
- `demonstrativoPagamento` e `demonstrativoPagamentoOdonto`: movimentos de pagamento;
- `situacaoDemonstrativoRetorno` e `situacaoProtocolo`: somente status operacional;
- `respostaRecursoGlosa/reciboGlosa` e `reciboGlosaOdonto`: decisão de recurso;
- `respostaRecursoGlosa/reciboGlosaStatus`: situação do protocolo do recurso, sem deferir/indeferir valores;
- recibos de lote/anexo/recurso, cancelamento, comunicação, documentos, elegibilidade e autorização: somente protocolo/auditoria;
- `mensagemErro`: erro de negócio, sem mutação financeira.

### Compatibilidade por versão

O runtime possui validação XSD oficial automática para `4.01.00` e `4.03.00`. Versões reconhecidas pelo normalizador mas sem bundle XSD no runtime permanecem em revisão e não alteram valores financeiros. A inclusão de versão adicional exige bundle XSD oficial, validação de mensagem e WebService e regressão para todas as famílias de retorno.
