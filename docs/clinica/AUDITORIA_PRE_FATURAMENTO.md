# Central de Auditoria Pré-Faturamento

Acesso: Clínica > Faturamento TISS > Auditoria pré-faturamento. Mesmo escopo/permissão do faturamento; filtros por guia/paciente, convênio, situação e categoria. Filas e indicadores consideram exclusivamente guias abertas (rascunho, pendência e pronta para envio); o histórico de guias enviadas pode ser consultado explicitamente para cruzamento. Não modifica guia, saldo, contrato, prontuário nem lote. Nenhuma operação de transmissão.

## Conferências

- Validador de cabeçalho existente `avaliarPendenciasGuia`, com leitura real dos lançamentos.
- Itens: código, quantidade, execução, autorização pendente/negada/cancelada, outras despesas em SP/SADT, categoria/unidade TUSS 60, total da guia, possível duplicidade dentro da mesma guia. Valores zerados e possíveis duplicidades são sugestões de revisão.
- A consulta detalhada é explícita e limitada a três cálculos simultâneos por guia. Reutiliza o motor de preço contratado, com data de execução e fator; comparação indicativa da configuração hoje disponível, sem regravar valores históricos.
- Evidência da autorização **explicitamente vinculada**: senha presente (não expõe valor), status, validade, cobertura, quantidade autorizada/utilizada/saldo por item. Alerta quando execução ultrapassa período/validade ou utilização supera autorização; saldo zero por consumo da própria guia não implica glosa.
- Duplicidades entre guias abertas: compara beneficiário, unidade, convênio, tabela/código, horário, executante, tipo, categoria e quantidade. Alerta de revisão, sem cruzar organizações, sem inferir por nome. A opção de cruzamento histórico compara as mesmas chaves com guias em situação enviada/enviada_lote, por beneficiário e instante de execução, em consultas paginadas. Exibe quantidade de referências únicas e até 20 números de guia/lote/protocolo. Não confirma pagamento nem detecta toda forma de duplicidade.
- Consolidado: agrupa guias abertas filtradas por unidade, convênio, lote e mês(es) de execução, sem duplicar o valor de guias que abrangem mais de um mês. Mês de execução não é competência fiscal.
- Valores: o detalhamento separa diferenças acima/abaixo da referência contratual em centavos, sem compensá-las entre si. Itens inconclusivos ficam fora dos totais. As diferenças não representam receita garantida ou previsão de glosa.
- CBO por procedimento: confronta com as associações ativas atuais do convênio e unidade (inclui gerais), sem assumir que a tabela é exaustiva ou histórica. Ausência de referência não significa cobrança inválida.
- Condições documentais: lista regras ativas textuais dos contratos atualmente ativos com vigência na execução e escopo correspondente; múltiplos candidatos são apresentados sem escolher automaticamente.
- Documentos: reutiliza a leitura de anexos da guia, inclusive origens consolidadas, sem baixar o conteúdo.
- Abrir guia leva ao editor existente; atualizar análise reconsulta os dados. Painel não autoriza liberação, não substitui XSD ou controles transacionais.

## Limites

Sem alerta inicial não significa conformidade integral. A conferência aprofundada é sob demanda e não altera os indicadores iniciais. Não inferimos autorização obrigatória sem regra específica, nem ausência de documento obrigatório a partir de contagem. Elegibilidade, cruzamento com guias fora dos estados históricos explícitos, avaliação automatizada de requisitos documentais estruturados e homologação XSD/operadora continuam fora desta etapa. O total de guias com pendência não é previsão de glosa. Consultas paginadas não constituem snapshot transacional; atualizar antes de faturar.

Testes sintéticos: `node --test tests/clinicaAuditoriaPreFaturamento.test.mjs`. Não acessam produção.
