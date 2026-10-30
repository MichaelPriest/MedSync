# Gap analysis — HIS-MEDSYNC × MedSync Clínica (somente ambulatorial)

> **Estado documental — 30/10/2026:** **Snapshot de gap analysis de 24/09/2026**, elaborado para uma branch de Clínica. A tabela descreve progresso e pendências daquele momento, não um diagnóstico automático da `main` em 30/10; conferir se os gaps permanecem abertos. O escopo continua exclusivamente ambulatorial. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `src/App.jsx`, `src/pages/app/clinica/`, `src/services/clinica*` e migrations `clinica_*`.

Data da análise: 2026-09-24  
Branch alvo: `feat/clinica-tiss-core`  
Referências funcionais: `MichaelPriest/HIS-MEDSYNC` e `MichaelPriest/FaturamentoTiss/tiss-faturamento`

## Regra de escopo

O MedSync Clínica é um produto ambulatorial. Esta análise exclui deliberadamente qualquer funcionalidade exclusiva de internação hospitalar, incluindo leitos, enfermarias, UTI, centro cirúrgico hospitalar, diárias, censo, conta de internação, alta hospitalar e transferências de leito.

Elementos do HIS-MEDSYNC ligados a esses contextos não devem ser portados para a Clínica.

## Resumo executivo

A Clínica já possuía uma base TISS e assistencial relevante antes desta análise: pacientes/beneficiários, profissionais/CBO, agenda, atendimentos, autorizações, guias e itens TISS, prontuário por evolução, sinais vitais, prescrições, exames, anexos, lotes, faturamento, configurações, unidades/convênios compartilhados e ponte com Conciliação.

O principal gap encontrado não era somente de banco. Parte importante da estrutura assistencial complementar já existia nas tabelas `clinica_*`, mas ainda não estava consolidada em um workspace de prontuário ambulatorial completo.

O HIS-MEDSYNC trouxe boas referências para:
- evolução estruturada/SOAP;
- proteção e assinatura de registros clínicos;
- alertas longitudinais do paciente;
- diagnósticos/hipóteses;
- fechamento transacional do atendimento ambulatorial;
- elegibilidade vinculada à carteira;
- lifecycle operacional de agenda;
- documentos/laudos no prontuário;
- validação pré-faturamento e prevenção de glosa.

## Matriz de gaps

| Área | Clínica antes da análise | Referência útil no HIS-MEDSYNC | Situação após este passe | Próximo passo |
| --- | --- | --- | --- | --- |
| Paciente/beneficiário | Cadastro, carteirinha, convênio, CNS/CPF e prontidão TISS | Responsáveis, consentimentos, alertas, elegibilidade e regras anti-glosa | Alertas e campos de elegibilidade adicionados | Responsáveis/consentimentos e fluxo real de elegibilidade |
| Profissionais/CBO | Cadastro próprio, conselho, CBO, especialidade, prontidão TISS | Domínios regulatórios, busca operacional, prontidão | Mantido | Busca CBO/TISS assistida e regras por convênio |
| Agenda | Agendamento básico e confirmação | Agenda operacional e check-in | Lifecycle corrigido, check-in transacional/idempotente, DataTable, bloqueio transacional de conflito e recorrência semanal/quinzenal atômica | Disponibilidade por grade/horário de trabalho e exceções de agenda |
| Atendimento | Episódio ambulatorial com status e tipo de guia | Admissão transacional e snapshots TISS | Handoff de encerramento para `pronto_faturar` | Snapshot TISS completo na abertura e regras de retorno |
| Prontuário | Evolução textual simples | SOAP, múltiplas avaliações, assinatura, histórico | Workspace integrado com triagem, anamnese, SOAP, avaliações interprofissionais, documentos, laudos, histórico longitudinal e assinatura imutável | Templates por especialidade, autosave e versionamento de rascunho |
| Sinais vitais | Tabela e formulário no atendimento | Triagem estruturada | Integrado ao prontuário e à triagem ambulatorial | Curvas/histórico e alertas de valores fora de faixa configuráveis |
| Alertas | Não havia estrutura clínica própria | Alergia, comorbidade e alertas longitudinais | `clinica_paciente_alertas` criada e exibida no prontuário | Gestão longitudinal no cadastro do paciente |
| Diagnósticos | Não havia estrutura clínica própria | Avaliação clínica estruturada | `clinica_diagnosticos` criada, CID/CIAP preparado | Pesquisa por catálogo CID/CIAP e vínculo com TISS quando aplicável |
| Prescrições | Estrutura e criação simples | Prescrição e documentos médicos longitudinais | Integrada ao prontuário; documentos clínicos podem ser vinculados à prescrição | Múltiplos itens avançados, impressão e regras regulatórias específicas |
| Exames | Solicitação e resultado básico | Solicitações + laudos liberados/GED | Solicitação, resultado, laudo e assinatura imutável integrados ao prontuário | Anexos privados e ligação automática com autorização/TUSS |
| Anexos | Metadados de anexos privados | GED e laudos liberados | Upload privado em bucket `anexos`, metadata em `clinica_anexos`, leitura por URL assinada em Atendimentos/Prontuário | Categorias avançadas, assinatura documental e auditoria específica por arquivo |
| Encerramento | Status manual do atendimento | Fechamento transacional do episódio | Encerramento ambulatorial próprio com snapshot antiglosa e handoff para `pronto_faturar` | Checklist configurável e criação/atualização automática da guia |
| Elegibilidade | Integração TISS existente, sem estado longitudinal da carteira | Estado/protocolo/mensagem por convênio do paciente | Campos adicionados em beneficiário | Ação de consultar elegibilidade, histórico/auditoria e bloqueios configuráveis |
| Autorizações | Central TISS e consulta | Auditoria unificada e autorização detalhada | Base por item criada com quantidade solicitada/autorizada/utilizada e validação de saldo | Alimentar itens a partir da resposta real da operadora, validade, auditoria e anexos |
| TUSS | Itens de guia e código de procedimento | Busca TUSS e de/para contratual | Busca TUSS 22 local + ANS/OCL, TUSS 18/19/20 para outras despesas e de-para/precificação contratual | Expandir autocomplete para solicitações de exames e demais pontos clínicos que ainda aceitam código livre |
| TISS | Catálogo 3.05.00+, runtime, pacote→schema, lotes e integração | Validador, snapshots e críticas de guia | Base atual preservada; prontidão antiglosa valida prestador, beneficiário, guia e dados clínicos | XSD oficial real e builder/validação por versão e tipo de guia |
| Faturamento | Guias, itens, lotes e ponte Conciliação | Conta/lançamentos/validações transacionais | Guia materializada no encerramento, lançamentos separados em Procedimentos/Outras despesas, preço autoritativo no backend e DataTable | Completar montagem automática dos itens executados a partir do atendimento quando houver fonte assistencial estruturada |
| Glosas | Integração com Conciliação existente | Recurso/retorno e trilha | Compartilhamento preservado | Exibir vínculo da guia Clínica com glosa/recurso sem duplicar motor da Conciliação |
| Configurações/tabelas | Configurações clínicas e tabelas auxiliares já iniciadas | Regras de convênio, catálogo e máscaras | Base atual preservada | Máscaras de carteirinha, exigências por plano, tabelas/preços/de-para |

## Implementado nesta análise

### Prontuário ambulatorial
- triagem ambulatorial estruturada;
- anamnese própria, assinável e imutável;
- evolução estruturada em SOAP;
- evolução em texto livre;
- múltiplas avaliações/interconsultas no mesmo episódio;
- assinatura com hash/snapshot dos registros aplicáveis;
- bloqueio de alteração após assinatura;
- timeline do episódio e histórico longitudinal do paciente;
- sinais vitais;
- prescrições;
- exames, resultados e laudos;
- receituários, orientações, atestados, declarações e relatórios clínicos;
- diagnósticos;
- alertas ativos do paciente;
- anexos já vinculados ao atendimento;
- encerramento do episódio com snapshot antiglosa.

### Encerramento e faturamento
O encerramento:
- aceita apenas `conclusao`, `retorno_programado` ou `encaminhamento_externo`;
- exige orientação;
- exige registro clínico assinado;
- bloqueia se houver prescrição ou documento clínico em rascunho;
- gera e preserva snapshot de prontidão antiglosa;
- grava o encerramento do episódio;
- muda o atendimento para `pronto_faturar`.

Não existe criação de internação, leito, alta hospitalar ou conta hospitalar nesse fluxo.

### Agenda
O fluxo foi alinhado ao constraint real de `clinica_agenda`:
- `agendado`;
- `confirmado`;
- `presente`;
- `atendido`;
- `cancelado`;
- `faltou`.

Também foram preparados timestamps de confirmação, check-in, atendimento e cancelamento.

## Referência adicional — FaturamentoTiss

O repositório `MichaelPriest/FaturamentoTiss/tiss-faturamento` foi analisado somente como referência funcional. Foram aproveitados conceitos aplicáveis ao ambulatório:

- pré-validação do contexto TISS antes de transmissão;
- saldo de quantidade autorizada por procedimento;
- vínculo de autorização por item;
- período/validade da autorização;
- protocolo e rastreabilidade da integração;
- associação de glosas aos itens/guias para o próximo passe de integração com Conciliação.

Não foi copiado o modelo hospitalar do projeto. Estruturas como internações, contas hospitalares e demais fluxos de hospital permanecem fora da Clínica. Também não foi adotada a lista fixa de versões 4.x daquele projeto: o MedSync Clínica preserva seu catálogo próprio desde TISS 3.05.00 até a versão atual suportada.

Implementação incorporada a partir dessa análise:
- lançamento de procedimento com verificação transacional de saldo autorizado;
- regularização de autorização para item já lançado, sem dupla utilização;
- metadata antiglosa no item da guia;
- bloqueio de `pronta_envio` quando houver autorização explicitamente pendente, negada ou cancelada;
- visualização e edição de quantidade solicitada, autorizada, utilizada, saldo, validade e status na Central de Autorizações.

## Itens do HIS-MEDSYNC explicitamente excluídos

Não portar:
- `internacao/*`;
- transferências interunidades ligadas à internação;
- leitos e movimentações;
- enfermaria;
- UTI;
- centro cirúrgico hospitalar;
- diárias;
- contas parciais/finais de internação;
- censo hospitalar;
- alta hospitalar;
- faturamento hospitalar dependente de episódio de internação.

A funcionalidade de “alta médica ambulatorial” do HIS foi usada apenas como referência conceitual e adaptada para **encerramento ambulatorial**, sem qualquer dependência de internação.

## Prioridade de implementação seguinte

### P0 — completar fluxo assistencial
1. Validar visualmente o workspace completo no preview com o tenant de teste.
2. **Parcialmente concluído:** conflito e recorrência semanal/quinzenal já estão transacionais; falta disponibilidade por grade/horário de trabalho e exceções.
3. **Concluído:** upload privado e abertura por URL assinada em Atendimentos e Prontuário.
4. Melhorar prescrição para múltiplos itens avançados, impressão e assinatura quando aplicável.
5. Adicionar templates por especialidade e autosave/versionamento de rascunho.

### P1 — TISS/TUSS e autorização
1. **Concluído neste passe:** busca/autocomplete da TUSS 22 usa a API oficial ANS/OCL por Edge Function autenticada (`tuss-catalogo`), com debounce, busca por código/nome e preenchimento automático de código + descrição; o lançamento pela UI exige selecionar um resultado oficial.
2. **Concluído neste passe:** `clinica_guias_tiss` captura snapshot regulatório na criação/edição enquanto a guia está em elaboração e congela dados cadastrais/TISS após a liberação; reabertura regulatória, alteração de número de guia e edição direta do snapshot são bloqueadas no banco.
3. **Concluído neste passe:** elegibilidade real por beneficiário usa a integração TISS existente por uma Edge Function exclusiva da Clínica (`clinica-elegibilidade`), grava histórico imutável por carteirinha, atualiza status/protocolo/validade do beneficiário de forma atômica e exibe o histórico no drawer do paciente.
4. **Parcialmente concluído:** `clinica_autorizacao_itens` já controla item, quantidade solicitada/autorizada/utilizada, validade e saldo; a Central de Autorizações permite regularização por procedimento. Falta popular automaticamente esses itens quando o adapter da operadora devolver resposta estruturada por procedimento.
5. **Concluído neste passe:** saldo autorizado é aplicado de forma transacional ao lançamento/execução. Lançamento sem autorização fica marcado como pendente; excesso de saldo é bloqueado; regularização posterior evita dupla contabilização; guia com item pendente/negado/cancelado não pode ser liberada para lote.
6. **Pendente:** incorporar XSD oficiais e validar XML real para cada versão suportada.

### P2 — faturamento e conciliação
1. Gerar/atualizar itens da guia a partir do que foi executado no atendimento.
2. **Concluído:** lançamento usa `clinica_calcular_valor_procedimento` como autoridade, sem valor manual; bloqueia item sem preço vigente e grava snapshot da precificação.
3. **Concluído na base atual:** lotes validam operadora, versão TISS, competência e estado das guias; transmissão mantém XML por versão vigente.
4. Expor protocolo/retorno/glosa da Conciliação dentro da Clínica sem duplicar o motor financeiro.
5. Honorários somente quando aplicáveis ao ambulatório.

### P3 — cadastros/configuração
1. Responsáveis legais/financeiros.
2. Consentimentos de comunicação.
3. Regras por plano/carteirinha.
4. Templates clínicos por especialidade.
5. Tabelas auxiliares clínicas e regulatórias.
