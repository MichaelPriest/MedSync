# Manual operacional — MedSync Clínica

## Checkpoint — 21/12/2026

As PRs recentes até #243 incluem conferência contratual, fechamento, auditoria de prazo, dashboard gerencial e matriz offline TISS. Consulte [standby e evidências](../STANDBY_20261221.md). A existência das PRs não confirma ativação ou homologação. As rotinas atuais permanecem disponíveis conforme permissões e implantação; novas evoluções congeladas, exceto correções críticas.

## Complemento — Lotes TISS (16/12/2026)

A elaboração lista guias prontas para envio e exclui vínculos com lotes ativos. A listagem dos lotes e das guias possui tratamento independente de falhas. Se houver erro, confira a mensagem e atualize antes de criar outro lote; não duplique guias. [Desempenho e validação](../ATUALIZACOES_20261216.md).


**Revisão:** 24/11/2026. **Escopo:** Clínica ambulatorial, branch main. A disponibilidade depende das permissões, unidade, plano, migrations e publicação. Os exemplos são fictícios.

[Índice de documentação](../README.md) · [Baixa sequencial e autorizações](BAIXA_SEQUENCIAL_AUTORIZACOES.md) · [Central de Ajuda](../../src/data/manualUsuario.js)

## 1. Preparação e cadastros

1. Confirme organização e unidade ativas.
2. Confira convênio, contrato vigente, de/para da tabela comercial (inclusive tabela própria 00), código de procedimento, valores e parâmetros TISS.
3. Cadastre profissionais ativos, conselho, número, UF, CBO e especialidades. Um profissional pode ter mais de uma especialidade; escolha a especialidade da sessão, sem alterar a identidade profissional. Parametrize o código de cobrança por convênio, unidade, CBO e tipo de agendamento.
4. Pesquise o paciente antes de criar outro cadastro. Confirme o beneficiário, carteira, plano, validade e unidade. Elegibilidade não equivale a autorização de procedimento.
5. Use seletores de cadastros existentes em vez de repetir texto livre. Código e descrição de procedimento vêm do contrato ou do catálogo TUSS; preço e cobertura são verificações distintas.

## 2. Central do paciente

Caminho: **Clínica → Pacientes → abrir paciente**. Os painéis laterais são ampliados e responsivos. Os atalhos entre módulos mantêm o contexto do paciente e respeitam os recursos habilitados.

| Grupo | Uso |
|---|---|
| Dados pessoais | Identificação, responsáveis, escola, plano, equipe de referência, unidades, documentos, resumo, contratos, laudos e consentimentos |
| Anamneses | Resumo clínico, pré-anamnese, anamnese geral/clínica e referências externas |
| PIC | Plano de intervenção comportamental e protocolos |
| Mapa de horas | Padrão semanal e disponibilidade do paciente |
| Atendimentos | Histórico, execuções de programa e performance dos protocolos |
| Evolução | Registros assistenciais |
| Financeiro | Referências contratuais, autorizações, solicitações e renovações, padrão de autorizações, guias, notas e títulos |
| Conteúdos, faltas e NPS | Registros internos, consulta de faltas e avaliação de satisfação |

Os registros complementares são administrativos e versionados. Não equivalem automaticamente a documentos assinados, contratos comerciais, autorizações concedidas ou publicações em portal. Anamnese geral/clínica pode compartilhar a fonte longitudinal existente. A consulta de notas fiscais não significa emissão fiscal implementada.

## 3. Mapa de horas e agenda

Na Central do Paciente → Mapa de horas, registre disponibilidade e padrão semanal por unidade, dia, início, fim, profissional e especialidade. Confira o mapa de horas planejado e a semana efetivamente agendada. O padrão semanal não cria automaticamente sessões nem reserva saldo.

Na **Agenda**:
- Use visualização diária, semanal ou mensal, navegação por data e filtros. A busca e os filtros determinam os registros exibidos.
- Clique em um horário ocupado para consultar sessões simultâneas. Na visão mensal, clique em **+ X agendamento(s)** para abrir o modal de todos os registros daquela data nos filtros atuais, inclusive os visíveis no calendário.
- Para agendar, escolha paciente, plano/beneficiário, unidade, profissional, especialidade/CBO, tipo, horário, sala e recorrência/datas personalizadas. Confira o procedimento previsto e conflitos.
- Confirme a sessão e registre check-in quando o paciente chegar. Conclua somente atendimento realmente executado. Faltas e cancelamentos têm status próprios e não devem gerar cobrança.
- Para autorizações operacionais existentes, vincule sessões compatíveis antes do check-in. A vinculação reserva saldo; o consumo ocorre no lançamento efetivo. Consulte o [manual de autorizações e baixa](BAIXA_SEQUENCIAL_AUTORIZACOES.md).

## 4. Atendimento, prontuário e PIC

No Atendimento, selecione o episódio correto. Registre a assistência e seus documentos conforme a competência do profissional. O prontuário longitudinal reúne os registros do paciente; não confunda dados de episódios distintos.

### Workspace assistencial e prontuário

- Na fila de Atendimentos, utilize os filtros de data, profissional e situação. As preferências gerais permanecem na sessão do navegador, separadas por usuário, organização e unidade. O atalho Agenda abre a data selecionada.
- Confirme o nome do paciente e o número do episódio antes de registrar informações. Os atalhos Atendimentos e Prontuário mantêm o episódio quando abertos a partir da identificação do atendimento.
- Verifique os alertas longitudinais ativos. A mensagem de erro de carregamento não significa ausência de alertas; recarregue antes de prosseguir.
- Em Evoluções, o profissional responsável vinculado ao login, com acesso ao módulo de prontuário, pode registrar SOAP, salvar rascunho, revisar e editar os próprios registros SOAP não assinados. A assinatura é uma ação separada e usa a validação do servidor. O prontuário longitudinal permanece em modo de consulta.
- Em Prescrições e exames, confira os itens e a posologia registrados. O profissional responsável pode assinar sua própria prescrição em rascunho, quando permitido pelo servidor. Não interprete uma solicitação de exame como procedimento executado.
- Utilize os painéis laterais de triagem, anamnese, sinais vitais, prescrições, exames, laudos, documentos, avaliações e adendos. Documentos são criados como rascunhos; a assinatura preserva a imutabilidade conforme o tipo de registro.
- Consulte Pendências do atendimento: os atalhos levam à evolução/anamnese, prescrições ou documentos que exigem conferência. O percentual é apenas um indicador de preenchimento; não substitui a validação de encerramento. Resolva também os dados TISS necessários. Não encerre episódios fictícios nem utilize assinatura de terceiros.
- As evoluções SOAP operacionais têm salvamento explícito do rascunho. Não confundir com o autosave já existente no editor de anamnese. Ao mudar de episódio, os formulários operacionais são reinicializados.

### Roteiro de homologação do redesign (pendente de execução)

Usar tenant de teste e dados fictícios, sem transmitir guias às operadoras.

| Cenário | Resultado esperado |
|---|---|
| Filtros, agenda e navegação entre páginas | Data selecionada e episódio correto; contadores coerentes |
| Troca rápida de dois pacientes | Nenhum conteúdo clínico do episódio anterior aparece no novo |
| SOAP vazio, rascunho, edição e assinatura | Vazio rejeitado; rascunho persistido; registro assinado não editável |
| Prescrição em rascunho | Itens, autoria e situação visíveis; assinatura pelo profissional habilitado |
| Acesso de outro profissional e de outro tenant | Nenhuma ampliação de acesso; validações de servidor mantidas |
| Alertas ativos e erro de carregamento | Alertas exibidos; erro não confundido com ausência de alertas |
| Laudo e documento | Vínculo com exame/prescrição do episódio atual; assinatura e imutabilidade |
| Encerramento | Bloqueios reais, validação TISS e encaminhamento correto para faturamento |
| PIC, autorização e procedimentos | Fluxos anteriores preservados; sem baixa ou cobrança duplicada |
| Desktop, tablet, mobile | Painéis utilizáveis, rodapés acessíveis e ausência de sobreposição |

PIC: na Central do Paciente → PIC, cadastre o plano, objetivos, estratégias, metas, critérios, alvo percentual e revisão prevista. Salve como rascunho e solicite validação por profissional habilitado, vinculado ao usuário e com conselho cadastrado. O plano validado fica ativo. Revisões mantêm versões; um novo rascunho pode suspender a execução até validação. Encerramento também deve ser realizado conforme o fluxo autorizado.

Em Atendimento → Execução PIC, use somente o episódio real aberto/selecionado e as metas do plano ativo. Informe tentativas e acertos efetivos (acertos não podem superar tentativas). A performance apresenta resultados registrados por meta, não diagnóstico nem inferência clínica automática. O PIC não gera cobrança e sua validação não equivale a assinatura digital certificada. Use Prontuário → PIC e metas / Performance PIC para consultar o contexto longitudinal conforme as permissões.

## 5. Autorizações e faturamento

A autorização antecipada é registrada em Central do Paciente → Financeiro → Autorizações / Solicitações e renovações, ou Central TISS → Solicitações e autorizações antecipadas. Cadastre o retorno real, número, senha, datas, período de cobertura quando houver, procedimento e quantidades. Não crie autorização artificial para completar uma baixa.

Na conclusão de sessão com procedimento previsto, o sistema registra o procedimento executado e tenta materializá-lo no faturamento conforme o fluxo. Confira sempre o item, quantidade, data de execução e valor contratado. Sem autorização compatível, o item fica para conferência; erro de materialização exige investigação e reprocessamento seguro, não lançamento duplicado.

No Faturamento TISS, abra a guia e revise os lançamentos, código/tabela, data, profissional, quantidade, preço e situação da autorização. Alterações técnicas e de quantidade somente quando a guia e a origem do item permitirem. Não altere item assistencial consolidado ou materializado para simular sessões inexistentes. Guia com pendência deve permanecer em conferência. A baixa não transmite lote, não confirma pagamento, nem encerra conciliação.

## 6. Financeiro, estoque e suporte

Conferir títulos, notas/consultas, guias e retornos dentro da unidade. Para compras e estoque siga [o fluxo próprio](FLUXO_COMPRAS_ESTOQUE.md). Não confunda faturado, autorizado, deferido e recebido.

Se houver falha, registre módulo, unidade, código de erro, identificador da guia e horário, sem divulgar credenciais nem informações clínicas desnecessárias. Antes de repetir, atualize a tela e confira se o item ou grupo anterior foi processado.

## 7. Limites e validação

- Portal de responsáveis, geração automática de agenda a partir do padrão semanal, emissão fiscal e assinatura digital certificada do PIC não são tratados como entregues neste manual.
- A cobertura explícita é adicional à data de concessão, validade e saldo. Não presume cobertura retroativa.
- O vínculo sem baixa utiliza autorização TISS operacional; uma antecipada é ativada na primeira sessão efetivamente realizada. Consulte os limites do fluxo de série no manual específico.
- Testes SQL controlados de materialização, saldo, vínculo, autorização parcial e cobertura foram executados com reversão das simulações. A validação visual, build e homologação com operadoras são etapas distintas. Consultar [status e validação](../STATUS_E_VALIDACAO.md).
