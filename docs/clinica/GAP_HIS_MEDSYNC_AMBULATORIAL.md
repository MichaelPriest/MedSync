# Gap analysis — HIS-MEDSYNC × MedSync Clínica (somente ambulatorial)

Data da análise: 2026-09-24  
Branch alvo: `feat/clinica-tiss-core`  
Referência funcional: `MichaelPriest/HIS-MEDSYNC`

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
| Agenda | Agendamento básico e confirmação | Agenda operacional e check-in | Lifecycle corrigido: agendado → confirmado → presente → atendido; falta/cancelamento e timestamps | Conflito de agenda, disponibilidade, recorrência e geração de atendimento no check-in |
| Atendimento | Episódio ambulatorial com status e tipo de guia | Admissão transacional e snapshots TISS | Handoff de encerramento para `pronto_faturar` | Snapshot TISS completo na abertura e regras de retorno |
| Prontuário | Evolução textual simples | SOAP, múltiplas avaliações, assinatura, histórico | Workspace completo com SOAP, texto livre, assinatura imutável e timeline integrada | Templates por especialidade, autosave e versionamento de rascunho |
| Sinais vitais | Tabela e formulário no atendimento | Triagem estruturada | Integrado ao prontuário | Curvas/histórico e alertas de valores fora de faixa configuráveis |
| Alertas | Não havia estrutura clínica própria | Alergia, comorbidade e alertas longitudinais | `clinica_paciente_alertas` criada e exibida no prontuário | Gestão longitudinal no cadastro do paciente |
| Diagnósticos | Não havia estrutura clínica própria | Avaliação clínica estruturada | `clinica_diagnosticos` criada, CID/CIAP preparado | Pesquisa por catálogo CID/CIAP e vínculo com TISS quando aplicável |
| Prescrições | Estrutura e criação simples | Prescrição e documentos médicos longitudinais | Integrada ao prontuário | Múltiplos itens, assinatura, impressão/receituário e regras regulatórias específicas |
| Exames | Solicitação e resultado básico | Solicitações + laudos liberados/GED | Integrado ao prontuário | Workflow de resultado/laudo, anexos privados e ligação com autorização/TUSS |
| Anexos | Metadados de anexos privados | GED e laudos liberados | Leitura integrada no prontuário | Upload/download privado, categorias, assinatura e auditoria |
| Encerramento | Status manual do atendimento | Alta ambulatorial transacional | Encerramento ambulatorial próprio, sem semântica hospitalar | Checklist configurável e criação automática da guia/faturamento |
| Elegibilidade | Integração TISS existente, sem estado longitudinal da carteira | Estado/protocolo/mensagem por convênio do paciente | Campos adicionados em beneficiário | Ação de consultar elegibilidade, histórico/auditoria e bloqueios configuráveis |
| Autorizações | Central TISS e consulta | Auditoria unificada e autorização detalhada | Já funcional em nível básico | Autorização por item/procedimento, quantidade, validade, auditoria e anexos |
| TUSS | Itens de guia e código de procedimento | Busca TUSS e de/para contratual | Parcial | Autocomplete TUSS em atendimento/exame/procedimento e de/para por convênio |
| TISS | Catálogo 3.05.00+, runtime, pacote→schema, lotes e integração | Validador, snapshots e críticas de guia | Base atual preservada | XSD oficial real, críticas anti-glosa e builder por versão/tipo de guia |
| Faturamento | Guias, itens, lotes e ponte Conciliação | Conta/lançamentos/validações transacionais | Base atual preservada | Montagem automática a partir do atendimento e validação de prontidão |
| Glosas | Integração com Conciliação existente | Recurso/retorno e trilha | Compartilhamento preservado | Exibir vínculo da guia Clínica com glosa/recurso sem duplicar motor da Conciliação |
| Configurações/tabelas | Configurações clínicas e tabelas auxiliares já iniciadas | Regras de convênio, catálogo e máscaras | Base atual preservada | Máscaras de carteirinha, exigências por plano, tabelas/preços/de-para |

## Implementado nesta análise

### Prontuário ambulatorial
- evolução estruturada em SOAP;
- evolução em texto livre;
- assinatura com hash e snapshot do profissional;
- bloqueio de edição/exclusão após assinatura;
- timeline integrada;
- sinais vitais;
- prescrições;
- exames;
- diagnósticos;
- alertas ativos do paciente;
- anexos já vinculados ao atendimento;
- encerramento do episódio ambulatorial.

### Encerramento e faturamento
O encerramento:
- aceita apenas `alta`, `retorno_programado` ou `encaminhamento_externo`;
- exige orientação;
- exige registro clínico assinado;
- bloqueia se houver prescrição em rascunho;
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
1. Aplicar/validar a migration do prontuário no ambiente de preview.
2. Validar build/lint da nova UI.
3. Ligar check-in da agenda à abertura/localização do atendimento.
4. Completar upload privado de anexos e laudos.
5. Completar resultado/laudo de exames.
6. Melhorar prescrição para múltiplos itens e assinatura.

### P1 — TISS/TUSS e autorização
1. Busca/autocomplete TUSS por procedimento.
2. Snapshot regulatório no atendimento/guia.
3. Elegibilidade real por beneficiário com histórico.
4. Autorização por procedimento/item.
5. Validador de prontidão anti-glosa antes de marcar guia como pronta.
6. Incorporar XSD oficiais e validar XML real para cada versão suportada.

### P2 — faturamento e conciliação
1. Gerar/atualizar itens da guia a partir do que foi executado no atendimento.
2. Aplicar tabela/preço/de-para do convênio.
3. Montar lotes por operadora, versão TISS e tipo de guia.
4. Expor protocolo/retorno/glosa da Conciliação dentro da Clínica sem duplicar o motor financeiro.
5. Honorários somente quando aplicáveis ao ambulatório.

### P3 — cadastros/configuração
1. Responsáveis legais/financeiros.
2. Consentimentos de comunicação.
3. Regras por plano/carteirinha.
4. Templates clínicos por especialidade.
5. Tabelas auxiliares clínicas e regulatórias.
