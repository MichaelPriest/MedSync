# Guia operacional — Conciliação e Clínica

## Checkpoint — 21/12/2026

Novas evoluções da Clínica e Conciliação estão em [standby](STANDBY_20261221.md); fluxos existentes não são desativados. Diagnósticos é experimental, sem uso assistencial/financeiro. [Escopo futuro](diagnosticos/README.md).

## Complemento operacional — 16/12/2026

Na Nova Conciliação, selecione múltiplos XMLs de faturamento, confira os dados e totais de cada lote e acompanhe o resultado individual. Reimporte somente arquivos com falha após conferir o registro existente. Em Lotes TISS, falhas na listagem de guias não impedem a exibição dos lotes quando a consulta destes termina com sucesso. Consulte [notas e limites](ATUALIZACOES_20261216.md).


Revisão: 24/11/2026. Os fluxos abaixo são orientações; a disponibilidade efetiva depende de tenant, papéis, entitlements, configurações, banco e liberação em produção.

## 1. Conciliação pós-faturamento

1. **Cadastrar base:** garantir convênio, unidade e identidade do prestador; validar dados do lote/protocolo externo.
2. **Registrar/consultar:** abrir `/conciliacao/nova` ou localizar uma conciliação existente em `/conciliacao`. A consulta assistida TISS somente pré-preenche quando identidade e protocolo/lote são determinísticos.
3. **Conferir análise:** importar/consultar o demonstrativo de análise em `/conciliacao/importar-demonstrativo` ou pela caixa de Retornos TISS. Conferir guias, valor informado, processado, liberado e glosa.
4. **Conferir pagamento:** usar o demonstrativo de pagamento e evidência real de recebimento; distinguir retenções/tributos, data prevista e data efetiva. Não lançar recebimento só pelo status da análise.
5. **Tratar glosas:** avaliar motivo, vincular guia/item e prazo, elaborar recurso quando cabível e conferir retorno do recurso. Não contabilizar deferimento como pagamento já ocorrido.
6. **Investigar pendências:** consultar `/conciliacao/pendencias`, dashboard e relatórios. Conferir divergências de valor, lote e identidade antes de qualquer ajuste.
7. **Conferência/fechamento:** só concluir quando os pagamentos efetivos, glosas e recursos estiverem conciliados segundo a regra financeira. Um crédito bancário isolado não liquida automaticamente a conta.

### TISS, retorno vazio e ambiguidade

As telas `/integracoes/tiss/retornos` e `/integracoes/tiss/atualizacao` permitem investigar respostas e solicitar atualizações. Erros técnicos, lotes sem correspondência, protocolo divergente, prestador ambíguo e XML sem dados aplicáveis devem ficar em revisão, **sem escrever valores financeiros por aproximação**. Retorno reemitido com novo identificador técnico não deve duplicar glosa ou pagamento.

### Regras rápidas

- `data_pagamento`: previsão; `data_pagamento_realizada`: data real quando sustentada por evidência.
- Demonstrativo de análise: não confirma recebimento.
- Demonstrativo de pagamento: fonte operacional do recebimento TISS.
- Glosa, recurso e recuperação: estágios financeiros distintos.
- Acesso a documentos privados: URL assinada, nunca tornar `anexos` público.

## 2. Clínica ambulatorial

1. Manter os cadastros de unidade, convênio, profissionais e pacientes conforme as permissões.
2. Utilizar `/clinica/agenda`, recepção e `/clinica/atendimentos` para o fluxo assistencial autorizado.
3. Registrar o prontuário em `/clinica/prontuario`, respeitando confidencialidade, identidade do profissional, assinatura e regras de imutabilidade quando aplicáveis.
4. Verificar elegibilidade e autorização antes de executar/faturar itens que as exijam.
5. Conferir procedimentos, outras despesas, preços contratuais e estado de guia em `/clinica/faturamento-tiss`.
6. Usar `/clinica/lotes-tiss` para organizar o envio somente após prontidão e validação da operadora/versão TISS.
7. Acompanhar retornos, glosas e recursos por vínculo com a Conciliação, evitando duplicar lançamentos financeiros.
8. Para compras/estoque, seguir solicitação → aprovação → pedido → recebimento conferido → movimentação, conforme o [fluxo específico](clinica/FLUXO_COMPRAS_ESTOQUE.md).

### Fluxo integrado atualizado

- Central do Paciente: cadastros, disponibilidade e mapa semanal, PIC versionado, execuções/performance, autorizações e atalhos contextuais.
- Agenda: visões dia/semana/mês, consulta de sessões simultâneas e modal de todos os agendamentos da data.
- Autorizações: retorno real, tabela 00/22, quantidade concedida, validade e período de cobertura adicional; vínculo TISS e consumo somente conforme saldo.
- Baixa sequencial: seleção por paciente, grade completa da competência, escolha de autorização por grupo; vínculo sem baixa reserva saldo. A baixa de terapia em série exige realização efetiva e processa cada grupo atomicamente, sem transmitir lote.
- Faturamento: conferir materialização, valores contratuais e pendências; não repetir lançamento sem verificar.

Consulte o [manual operacional completo da Clínica](clinica/MANUAL_OPERACIONAL_CLINICA.md) e o [manual de autorizações e baixa sequencial](clinica/BAIXA_SEQUENCIAL_AUTORIZACOES.md).

A Clínica é **ambulatorial**; não documentar internação hospitalar como funcionalidade entregue deste produto.

## 3. Gestão e suporte

- `/ajuda` contém a Central de Ajuda; os capítulos operacionais são definidos em `src/data/manualUsuario.js`.
- Módulos de backoffice SaaS são restritos a acesso de plataforma; `admin_grupo` não equivale a platform admin.
- Incidente financeiro: registrar tenant, unidade, convênio, protocolo/lote, tipo da mensagem TISS, horário e código de erro **sem anexar segredo ou dados pessoais desnecessários**.
- Antes de habilitar automação de uma operadora: confirmar contrato, WSDL/versão, ambiente, credenciais, identidade por unidade, testes seguros e evidência de retorno real.

Detalhes: [documentação TISS](tiss/README.md), [invariantes V2](operacao/FINANCEIRO_V2.md), [status de liberação](STATUS_E_VALIDACAO.md).