# Autorizações, período de cobertura e baixa sequencial

Revisão: 24/11/2026. Escopo: MedSync Clínica ambulatorial. [Manual operacional](MANUAL_OPERACIONAL_CLINICA.md).

## 1. Cadastrar a autorização

1. Em Clínica → Pacientes, abra o paciente e selecione Financeiro → Autorizações ou Solicitações e renovações. Alternativamente, em Clínica → Autorizações, abra Solicitações e autorizações antecipadas e escolha o paciente e a unidade.
2. Selecione o plano cadastrado (quando único ativo, o formulário o sugere). Confira carteira, convênio e unidade.
3. Use Nova solicitação para acompanhar um pedido; Cadastrar autorização para registrar uma concessão já recebida.
4. Informe data efetiva da solicitação e do retorno, número da guia da operadora, senha e validade conforme o documento real.
5. Em Período de cobertura dos atendimentos, selecione Período específico e informe Cobertura de e Cobertura até (datas inclusivas). Se a operadora não definiu intervalo adicional, mantenha Sem período adicional informado. Não invente datas.
6. Inclua procedimentos: pesquise por código ou descrição no contrato (00 e 22) ou catálogo TUSS. O seletor preenche código, tabela e descrição. Código externo deve ser informado somente quando constar do documento real. Informe quantidade solicitada e efetivamente concedida por procedimento.
7. Salve. O registro é versionado. Retorno parcial conserva a quantidade concedida; negativa não gera saldo. Para renovar, registre uma nova solicitação e as novas datas; não reaproveite automaticamente as antigas.

### Datas e saldo são conceitos distintos

| Campo | Significado |
|---|---|
| Data da autorização | Data efetiva de concessão/retorno |
| Validade da senha | Limite informado pela operadora |
| Cobertura de / até | Intervalo adicional de datas de atendimento contempladas por toda a autorização |
| Quantidade autorizada | Total efetivamente concedido para o procedimento |
| Utilizada | Quantidade efetivamente consumida no faturamento |
| Reservada | Sessões vinculadas ainda não materializadas |
| Saldo livre | Autorizada menos utilizada e reservada |

Exemplo fictício: concessão 01/11/2026, validade 31/12/2026 e cobertura de 01/11 a 30/11/2026. Uma sessão de dezembro não pode usar a autorização mesmo com senha válida e saldo. A data da concessão também continua sendo validada; não há cobertura retroativa automática.

### Autorizações TISS existentes

Na Central de Autorizações, abra a guia. Informe a data real da autorização, validade e cobertura. Para autorização operacional já existente, use **Salvar somente período** quando aplicável. A edição é restrita ao administrador e não pode excluir sessões reservadas ou procedimentos autorizados, alterar guia fechada ou modificar o período originado de uma prévia vinculada. Autorizações anteriores sem cobertura explícita não recebem datas fictícias.

## 2. Selecionar o paciente e os atendimentos

Caminho: **Clínica → Agenda → Baixa sequencial para faturamento** (administradores autorizados).
1. Confirme competência e unidade. A competência inicial segue o calendário aberto.
2. Selecione o paciente uma única vez; a grade lista todos os agendamentos da competência no escopo atual, inclusive consultas, avulsos, faltas, cancelados, futuros e já lançados.
3. Use os filtros Todos, Elegíveis, Já lançadas e autorizadas, Com vínculo ou Sem vínculo/pendentes. Confira data, profissional, especialidade, código/tabela, convênio, unidade e status.
4. Marque apenas sessões efetivamente realizadas para a baixa. Não há seleção automática de todos por padrão. A seleção múltipla não mistura pacientes.
5. Nos cartões Autorizações por grupo selecionado, escolha a autorização adequada. Os grupos preservam série, beneficiário, unidade, convênio, código/tabela, contexto TISS e vínculo existente; lotes de processamento têm até 100 sessões por grupo.

A grade é unificada, mas o fluxo de baixa sequencial continua destinado a sessões de terapia em série com dados de cobrança completos e horário encerrado. Avulsos e outros tipos seguem o fluxo individual. Sessões futuras, faltas, canceladas e já lançadas/autorizadas não podem ser baixadas novamente. Selecionar um grupo não comprova presença real.

## 3. Vincular sem baixa

Selecione sessões elegíveis sem check-in e uma autorização TISS operacional compatível para cada grupo. Clique **Vincular autorizações (sem baixa)**. O banco valida novamente os vínculos e o saldo, reserva as quantidades e preserva os status assistenciais. Não gera cobrança ou confirma presença. A operação de vínculo em lote é atômica (até 500 sessões / 100 grupos, com até 100 sessões por grupo).

Autorizações antecipadas ainda sem guia TISS não podem ser reservadas por esta ação; serão ativadas na baixa da primeira sessão real. A vinculação individual de sessões futuras pode ser feita no agendamento, quando compatível, pelo fluxo existente.

## 4. Concluir baixa

- Selecione uma autorização existente ou antecipada compatível. Confira data de concessão, cobertura, validade, procedimento, saldo e reservas.
- Quando não houver autorização válida, escolha expressamente Sem vínculo — conferir cobertura no faturamento, se disponível. Não cria autorização artificial e não libera a guia para transmissão.
- Marque a declaração de realização efetiva e confirme Concluir baixa.

O processamento registra confirmação, check-in e conclusão quando necessários, preserva a data/horário assistencial original e registra o horário administrativo real. A primeira sessão efetivamente realizada pode criar a guia principal e ativar a autorização antecipada, transferindo os procedimentos, quantidades, datas e cobertura para TISS e preservando histórico. As sessões compatíveis seguintes lançam itens na mesma guia SP/SADT, sem duplicar a autorização.

O servidor confere cada grupo de forma transacional. Se um grupo falhar, ele é revertido, grupos anteriores concluídos permanecem e os seguintes não são iniciados. A grade é atualizada após processamento; confira o resultado antes de repetir. Não há transmissão à operadora nesta operação.

## 5. Conferência no faturamento

Abra Clínica → Faturamento TISS e pesquise as guias do paciente. Confira:
- uma linha de execução por sessão compatível, data/horário original, código/tabela, profissional/CBO, quantidade e preço contratado;
- autorização, saldo utilizado, reservas restantes, validade e cobertura;
- pendências de autorização, materialização ou preço. Regularize com evidência da operadora; não aumente quantidade concedida para contornar falta de saldo.

Envio de lote, retorno TISS e conciliação são fluxos posteriores. Não confunda guia criada com guia transmitida, aceita ou paga.

## 6. Diagnóstico operacional

| Sintoma | Conferência |
|---|---|
| Nenhuma autorização disponível | Plano, beneficiário, unidade, procedimento/tabela, data de concessão, cobertura, validade, saldo, status e guia operacional editável |
| Seleção não aceita autorização | Reduza o grupo às datas compatíveis; escolha outra autorização real ou regularize cobertura |
| Sessão desabilitada | Motivo exibido na grade: futuro, cancelado, falta, avulso, dados incompletos ou já autorizada |
| Sem opção de vínculo antecipado | Ative na primeira sessão real; não crie atendimento fictício |
| Procedimento executado sem item | Confira erro de materialização, parametrização e preço; atualize antes de reprocessar |
| Erro em um grupo | Confira grupos concluídos; não repita cegamente toda a seleção |

## 7. Evidências e limites

Testes SQL com reversão: baixa individual pendente sem duplicação, ativação antecipada com consumo de duas entre três unidades, concessão parcial, vínculo sem baixa e reserva, bloqueio de seleção duplicada, bloqueio de sessão fora do período mesmo com saldo, preservação da cobertura no histórico. Não houve persistência de registros de teste. A compilação, navegação real e homologação por operadora precisam de evidência própria. Nenhuma transmissão real foi feita nesses testes.


## Complemento de revisão — 16/12/2026

Requisitos operacionais de dezembro: excluir sessões canceladas e já baixadas da seleção; permitir conferência de múltiplas autorizações elegíveis e distinguir vínculo antecipado de consumo efetivo. Para estagiários supervisionados, conferir identificação do supervisor no XML conforme contrato e XSD. A validade sugerida de 60 dias não substitui a validade real concedida. Validar esses cenários antes de declarar homologação.
