const apontar = (texto, manualId, opcoes = {}) => ({ texto, alvo: { manualId, ...opcoes } })
const explicar = (texto) => ({ texto, alvo: { apontar: false } })

export const manualCapitulos = [
  {
    id: 'dashboard',
    grupo: 'Primeiros passos',
    titulo: 'Dashboard',
    rota: '/dashboard',
    resumo: 'Acompanhe indicadores financeiros e operacionais do ciclo pós-faturamento.',
    passos: [
      apontar('Escolha o mês e o ano no filtro de período.', 'dashboard-mes', { zoom: 1.12 }),
      apontar('Clique em Filtrar para atualizar os indicadores.', 'dashboard-filtrar', { zoom: 1.12 }),
      apontar('Use os cartões e gráficos para identificar valores apresentados, recebimentos, glosas e evolução do faturamento.', 'dashboard-indicadores', { zoom: 1.04, cursorAnchor: { x: 0.3, y: 0.35 } }),
      apontar('Abra os atalhos e detalhes quando precisar investigar um indicador.', 'dashboard-indicadores', { zoom: 1.06, cursorAnchor: { x: 0.18, y: 0.5 } }),
      apontar('Use as opções de exportação/impressão quando precisar compartilhar a visão do período.', 'dashboard-exportar', { zoom: 1.12 })
    ],
    dicas: ['O dashboard considera o período selecionado; confirme mês e ano antes de comparar valores.']
  },
  {
    id: 'unidades',
    grupo: 'Cadastros',
    titulo: 'Unidades',
    rota: '/unidades',
    resumo: 'Cadastre e mantenha as unidades usadas no vínculo das conciliações e integrações.',
    passos: [
      apontar('Acesse Unidades e use Nova Unidade para iniciar um cadastro.', 'unidades-nova', { zoom: 1.12 }),
      apontar('Use a busca para localizar uma unidade existente quando precisar editar.', 'unidades-busca', { zoom: 1.1 }),
      explicar('Ao abrir o cadastro, preencha os dados da unidade e mantenha o CNPJ correto quando aplicável.'),
      explicar('Salve o cadastro e confirme se a unidade ficou com o status desejado.'),
      explicar('Revise o cadastro antes de configurar integrações TISS específicas por unidade.')
    ]
  },
  {
    id: 'convenios',
    grupo: 'Cadastros',
    titulo: 'Convênios',
    rota: '/convenios',
    resumo: 'Cadastre operadoras e mantenha os parâmetros usados no ciclo de conciliação.',
    passos: [
      apontar('Acesse Convênios e use Novo Convênio para cadastrar uma operadora.', 'convenios-novo', { zoom: 1.12 }),
      apontar('Use a busca para localizar a operadora quando precisar revisar ou editar o cadastro.', 'convenios-busca', { zoom: 1.1 }),
      explicar('No cadastro, informe nome, CNPJ e registro/código ANS quando aplicável.'),
      explicar('Mantenha o convênio ativo para que apareça nos fluxos operacionais.'),
      explicar('Depois do cadastro, configure a integração TISS separadamente quando houver WebService homologado.')
    ]
  },
  {
    id: 'nova-conciliacao',
    grupo: 'Conciliação',
    titulo: 'Criar uma nova conciliação',
    rota: '/conciliacao/nova',
    resumo: 'Registre uma conta já faturada/apresentada e inicie o acompanhamento financeiro.',
    passos: [
      explicar('A tela Nova Conciliação reúne os dados necessários para iniciar o acompanhamento pós-faturamento.'),
      explicar('Na importação de faturamento por XML, selecione um ou vários arquivos, confira os dados e totais de cada lote e acompanhe o resultado individual. Reimporte somente falhas após conferir se o lote já existe.'),
      apontar('Selecione unidade e convênio.', 'nova-conciliacao-convenio', { zoom: 1.14 }),
      apontar('Informe lote/pré-nota, protocolo, competência e demais identificadores disponíveis.', 'nova-conciliacao-lote', { zoom: 1.14 }),
      apontar('Informe o valor cobrado/apresentado.', 'nova-conciliacao-valor', { zoom: 1.14 }),
      apontar('Quando houver integração TISS ativa, confira o protocolo usado para a consulta e valide se o retorno corresponde exatamente ao lote informado.', 'nova-conciliacao-protocolo', { zoom: 1.14 }),
      apontar('Revise os dados e salve a conciliação.', 'nova-conciliacao-salvar', { zoom: 1.12 }),
      explicar('Após salvar, anexe documentos e acompanhe recebimento, glosas e recursos pela conciliação criada.')
    ],
    alertas: ['O MedSync acompanha o pós-faturamento; ele não substitui o faturamento assistencial.']
  },
  {
    id: 'conciliacoes',
    grupo: 'Conciliação',
    titulo: 'Lista de conciliações',
    rota: '/conciliacao',
    resumo: 'Localize contas, filtre pendências e acesse as ações operacionais de cada conciliação.',
    passos: [
      apontar('Use a busca e os filtros para localizar a conta desejada.', 'conciliacao-busca', { zoom: 1.12 }),
      apontar('Alterne entre as visualizações disponíveis quando isso facilitar a análise.', 'conciliacao-visualizacoes', { zoom: 1.08, cursorAnchor: { x: 0.22, y: 0.5 } }),
      apontar('Confira Cobrado, Recebido evidenciado, Apresentação, Previsão, Pagamento real, Competência e Status.', 'conciliacao-tabela', { zoom: 1.04, cursorAnchor: { x: 0.55, y: 0.22 } }),
      apontar('Use a visualização rápida para confirmar os principais dados sem sair da lista.', 'conciliacao-tabela', { zoom: 1.05, cursorAnchor: { x: 0.88, y: 0.35 } }),
      apontar('Abra Detalhes para consultar histórico, documentos e situação financeira completa.', 'conciliacao-tabela', { zoom: 1.05, cursorAnchor: { x: 0.9, y: 0.5 } }),
      explicar('Use as ações da linha somente depois de confirmar que está trabalhando na conta correta.')
    ],
    dicas: ['Valor pago isolado não comprova recebimento; o sistema diferencia previsão de pagamento e pagamento real evidenciado.']
  },
  {
    id: 'recebimentos',
    grupo: 'Conciliação',
    titulo: 'Registrar recebimentos e tributos',
    rota: '/conciliacao',
    resumo: 'Registre o pagamento efetivamente recebido e suas retenções, mantendo histórico de pagamentos parciais.',
    passos: [
      apontar('Localize a conciliação correspondente ao crédito recebido.', 'conciliacao-busca', { zoom: 1.1 }),
      apontar('Acesse a ação de Recebimento na linha da conciliação.', 'conciliacao-acao-recebimento', { zoom: 1.18 }),
      explicar('Na tela de recebimento, informe a data efetiva do pagamento e o valor conforme a evidência disponível.'),
      explicar('Preencha tributos e retenções nos campos correspondentes quando existirem.'),
      explicar('Salve o recebimento e confira o histórico financeiro da conciliação.'),
      explicar('Em pagamento parcial, mantenha os eventos separados até que o saldo seja tratado.')
    ],
    alertas: ['A previsão de pagamento não deve ser usada como data efetiva de recebimento.']
  },
  {
    id: 'documentos',
    grupo: 'Conciliação',
    titulo: 'Documentos da conciliação',
    rota: '/conciliacao',
    resumo: 'Organize protocolo, nota fiscal, XML e demais evidências vinculadas à conciliação.',
    passos: [
      apontar('Localize a conciliação que receberá o documento.', 'conciliacao-busca', { zoom: 1.1 }),
      apontar('Use a ação de Nota Fiscal quando o documento for a NF da conciliação.', 'conciliacao-acao-nota', { zoom: 1.18 }),
      apontar('Use a ação de Protocolo quando precisar anexar ou substituir o protocolo.', 'conciliacao-acao-protocolo', { zoom: 1.18 }),
      apontar('Use a ação de XML para anexar ou substituir o arquivo XML correspondente.', 'conciliacao-acao-xml', { zoom: 1.18 }),
      explicar('Confirme sempre se o documento foi vinculado à conciliação correta e mantenha os anexos como evidência do processo.')
    ]
  },
  {
    id: 'glosas-recursos',
    grupo: 'Glosas e recursos',
    titulo: 'Central de Glosas e Recursos',
    rota: '/conciliacao/glosas-recursos',
    resumo: 'Acompanhe glosas já registradas, recursos, prazos e retorno financeiro dos recursos.',
    passos: [
      explicar('A Central de Glosas e Recursos consolida as glosas e o andamento dos recursos.'),
      apontar('Use filtros para localizar convênio, conciliação ou situação do recurso.', 'glosas-recursos-busca', { zoom: 1.12 }),
      apontar('Confirme a glosa registrada e o valor associado antes de abrir o recurso.', 'glosas-recursos-tabela', { zoom: 1.05, cursorAnchor: { x: 0.48, y: 0.3 } }),
      apontar('Quando a glosa já estiver disponível no pagamento, análise de contas ou importação anterior, utilize o registro existente em vez de exigir nova importação.', 'glosas-recursos-tabela', { zoom: 1.05, cursorAnchor: { x: 0.3, y: 0.45 } }),
      apontar('Registre/protocole o recurso e acompanhe o status até o retorno.', 'glosas-recursos-tabela', { zoom: 1.05, cursorAnchor: { x: 0.72, y: 0.45 } }),
      apontar('Diferencie deferimento de recebimento efetivo. Antes de registrar pagamento de recurso, confira o histórico para não duplicar crédito já importado.', 'glosas-recursos-tabela', { zoom: 1.05, cursorAnchor: { x: 0.8, y: 0.55 } })
    ],
    dicas: ['O saldo a receber considera também valores de recurso ainda sem retorno, conforme a situação financeira da conciliação.']
  },
  {
    id: 'importar-demonstrativo',
    grupo: 'Glosas e recursos',
    titulo: 'Importar demonstrativo',
    rota: '/conciliacao/importar-demonstrativo',
    resumo: 'Importe demonstrativos recebidos para atualizar análise, pagamentos, glosas e recursos.',
    passos: [
      explicar('Abra Importar Demonstrativo para processar os retornos recebidos da operadora.'),
      apontar('Selecione os arquivos XML suportados recebidos da operadora.', 'demonstrativo-selecionar', { zoom: 1.12 }),
      explicar('Confira os arquivos selecionados e a identificação do demonstrativo antes de processar.'),
      explicar('Revise o vínculo proposto com convênio, unidade, lote e protocolo; vínculos ambíguos não devem ser aplicados automaticamente.'),
      apontar('Quando estiver seguro do vínculo, use Processar e Salvar.', 'demonstrativo-processar', { zoom: 1.14 }),
      explicar('Após a importação, confira o resumo e os valores refletidos nas conciliações, glosas e recursos.')
    ],
    alertas: ['Retornos ambíguos devem permanecer para revisão; o sistema não deve vincular por aproximação.']
  },
  {
    id: 'conferencia',
    grupo: 'Conferência e fechamento',
    titulo: 'Conferência e Fechamento',
    rota: '/conciliacao/revisao',
    resumo: 'Analise diferenças financeiras, justifique divergências e conclua o gate de fechamento.',
    passos: [
      explicar('A Conferência Financeira mostra apenas casos que exigem decisão humana.'),
      apontar('Use as filas para separar glosas, recursos, diferenças e casos resolvidos.', 'conferencia-filas', { zoom: 1.06, cursorAnchor: { x: 0.25, y: 0.5 } }),
      apontar('Use a busca para localizar lote, protocolo, convênio, guia ou código de glosa.', 'conferencia-busca', { zoom: 1.12 }),
      apontar('Filtre também pela origem Manual ou TISS/Webservice quando necessário.', 'conferencia-origem', { zoom: 1.12 }),
      apontar('Revise o caso exibido e compare os valores antes de tomar uma decisão.', 'conferencia-casos', { zoom: 1.05, cursorAnchor: { x: 0.45, y: 0.25 } }),
      explicar('Glosas e recursos continuam sendo tratados no módulo oficial correspondente; esta tela organiza a decisão.'),
      explicar('Quando não existir diferença financeira nem recurso aberto, o fluxo pode seguir para encerramento.')
    ],
    alertas: ['Recurso aberto ou diferença financeira sem tratamento bloqueia o fechamento final.']
  },
  {
    id: 'pendencias',
    grupo: 'Conferência e fechamento',
    titulo: 'Central de Pendências',
    rota: '/conciliacao/pendencias',
    resumo: 'Concentre casos que precisam de ação operacional antes do encerramento.',
    passos: [
      explicar('A Central de Pendências concentra casos que ainda precisam de ação operacional.'),
      apontar('Use a busca para localizar lote, protocolo, convênio, unidade ou tipo de pendência.', 'pendencias-busca', { zoom: 1.12 }),
      apontar('Filtre pela prioridade para separar os casos mais urgentes.', 'pendencias-prioridade', { zoom: 1.12 }),
      apontar('Revise a tabela para identificar a origem e a ação necessária.', 'pendencias-tabela', { zoom: 1.05, cursorAnchor: { x: 0.45, y: 0.3 } }),
      explicar('Execute a correção no módulo correspondente e depois confirme se a pendência deixou de ser aplicável.')
    ]
  },
  {
    id: 'bancaria',
    grupo: 'Conferência e fechamento',
    titulo: 'Conciliação Bancária',
    rota: '/conciliacao/bancaria',
    resumo: 'Confronte créditos bancários com recebimentos que possuem evidência financeira.',
    passos: [
      explicar('A Conciliação Bancária confronta movimentos do extrato com recebimentos do MedSync sem alterar pagamentos automaticamente.'),
      apontar('Importe o extrato bancário na área indicada.', 'bancaria-importar', { zoom: 1.1 }),
      apontar('Use a busca para localizar um movimento específico.', 'bancaria-busca', { zoom: 1.12 }),
      explicar('Compare valor, data e referência da sugestão antes de confirmar qualquer correspondência.'),
      apontar('Quando a sugestão estiver correta, confirme o vínculo apenas para revisão.', 'bancaria-confirmar', { zoom: 1.16 }),
      explicar('Itens sem evidência suficiente devem permanecer sem correspondência até a revisão humana.')
    ]
  },
  {
    id: 'fechamento-mensal',
    grupo: 'Conferência e fechamento',
    titulo: 'Fechamento Mensal',
    rota: '/conciliacao/fechamento-mensal',
    resumo: 'Revise o período e identifique o que ainda impede o encerramento mensal.',
    passos: [
      explicar('O Fechamento Mensal apresenta a posição operacional agrupada por competência.'),
      apontar('Use a tabela para localizar a competência que deseja revisar.', 'fechamento-tabela', { zoom: 1.06, cursorAnchor: { x: 0.3, y: 0.3 } }),
      explicar('Revise conciliações abertas, diferenças, glosas e recursos pendentes daquela competência.'),
      explicar('Confirme que os recebimentos considerados possuem evidência real e não apenas previsão de pagamento.'),
      explicar('Este painel é somente leitura; trate os bloqueios nos módulos operacionais correspondentes antes do encerramento.')
    ]
  },
  {
    id: 'dashboard-executivo',
    grupo: 'Gestão',
    titulo: 'Dashboard Executivo',
    rota: '/conciliacao/dashboard-executivo',
    resumo: 'Acompanhe a visão consolidada do desempenho financeiro e das pendências.',
    passos: [
      explicar('O Dashboard Executivo consolida a situação financeira atual sem executar baixas.'),
      apontar('Leia os indicadores principais de apresentado, recebido com evidência, glosa e saldo operacional.', 'executivo-indicadores', { zoom: 1.05, cursorAnchor: { x: 0.25, y: 0.45 } }),
      apontar('Use a área de Performance por convênio para comparar operadoras e pesquisar detalhes.', 'executivo-convenios', { zoom: 1.06, cursorAnchor: { x: 0.35, y: 0.25 } }),
      explicar('Abra os módulos operacionais correspondentes quando algum indicador exigir investigação ou correção.')
    ]
  },
  {
    id: 'relatorios',
    grupo: 'Gestão',
    titulo: 'Relatórios',
    rota: '/relatorios',
    resumo: 'Gere análises de pagamentos, saldos, glosas, recursos e comparativos de nota fiscal.',
    passos: [
      apontar('Abra Relatórios e escolha o tipo de relatório.', 'relatorios-central', { zoom: 1.05, cursorAnchor: { x: 0.25, y: 0.45 } }),
      apontar('Defina período, unidade, convênio e demais filtros aplicáveis.', 'relatorios-filtros', { zoom: 1.07, cursorAnchor: { x: 0.3, y: 0.5 } }),
      explicar('No detalhamento por data de pagamento, confira o valor sem desconto de tributos e os valores efetivamente recebidos.'),
      explicar('Use a coluna Valor com desc. tributos NF para comparar o valor da nota após tributos com o realizado.'),
      explicar('Confira a coluna Saldo considerando o total ainda a receber, inclusive recursos ainda sem retorno quando aplicável.'),
      explicar('Exporte ou imprima somente depois de revisar filtros e totais.')
    ]
  },
  {
    id: 'retornos-tiss',
    grupo: 'TISS',
    titulo: 'Retornos TISS',
    rota: '/integracoes/tiss/retornos',
    resumo: 'Audite as mensagens recebidas, o vínculo com conciliações e o processamento financeiro.',
    passos: [
      explicar('A Caixa de Retornos TISS reúne mensagens recebidas e o resultado do processamento.'),
      apontar('Use a busca para localizar protocolo, demonstrativo, lote, classificação, operadora ou hash.', 'retornos-busca', { zoom: 1.12 }),
      apontar('Filtre pelo status quando precisar restringir a fila.', 'retornos-status', { zoom: 1.12 }),
      apontar('Alterne entre a visão de ação e a visão de auditoria conforme o objetivo da análise.', 'retornos-modo-acao', { zoom: 1.1 }),
      apontar('Revise a tabela para conferir tipo de mensagem, versão TISS, vínculo e situação do processamento.', 'retornos-tabela', { zoom: 1.05, cursorAnchor: { x: 0.45, y: 0.25 } }),
      explicar('Reprocesse somente depois de corrigir a causa da exceção e mantenha retornos ambíguos para revisão humana.')
    ],
    alertas: ['Análise de conta não deve ser convertida em pagamento por inferência.']
  },
  {
    id: 'automacao-tiss',
    grupo: 'TISS',
    titulo: 'Automação e atualização TISS',
    rota: '/integracoes/tiss/automacao',
    resumo: 'Acompanhe o estado da automação e as sincronizações de demonstrativos.',
    passos: [
      explicar('Automação TISS é um painel somente leitura do estado das sincronizações já configuradas.'),
      apontar('Confira o resumo de integrações automáticas, devidas e com erro.', 'automacao-resumo', { zoom: 1.06, cursorAnchor: { x: 0.35, y: 0.45 } }),
      apontar('Revise cada integração, a última sincronização e a próxima referência prevista.', 'automacao-integracoes', { zoom: 1.06, cursorAnchor: { x: 0.35, y: 0.25 } }),
      explicar('A sincronização automática só deve estar habilitada após a homologação do WebService da operadora.'),
      explicar('Em caso de falha, consulte Retornos TISS e a configuração da integração antes de repetir qualquer processamento.')
    ]
  },
  {
    id: 'configuracao-tiss',
    grupo: 'TISS',
    titulo: 'Configurar integração TISS',
    rota: '/configuracoes/integracao',
    resumo: 'Configure WebService, autenticação, identidade do prestador, versões e sincronização por convênio/unidade.',
    passos: [
      apontar('Selecione o convênio e, quando necessário, a unidade.', 'tiss-config-convenio', { zoom: 1.12 }),
      explicar('Defina o provedor/canal de integração e o ambiente conforme o contrato e a homologação da operadora.'),
      apontar('Configure endpoints suportados pela operadora.', 'tiss-config-url-base', { zoom: 1.12 }),
      apontar('Informe o método de autenticação e as credenciais nos campos protegidos.', 'tiss-config-auth', { zoom: 1.12 }),
      apontar('Configure corretamente a identidade do prestador: CNPJ ou código do prestador na operadora conforme o contrato.', 'tiss-config-codigo-prestador', { zoom: 1.12 }),
      apontar('Selecione a versão TISS suportada pela integração.', 'tiss-config-versao', { zoom: 1.12 }),
      apontar('Teste uma operação segura antes de ativar a sincronização automática.', 'tiss-config-testar', { zoom: 1.12 }),
      apontar('Salve e confira o status da última sincronização.', 'tiss-config-salvar', { zoom: 1.12 })
    ],
    alertas: ['Não reutilize homologação de uma operadora como evidência para outra operadora ou outro registro ANS.']
  },
  {
    id: 'configuracoes',
    grupo: 'Administração',
    titulo: 'Configurações do Sistema',
    rota: '/configuracoes/sistema',
    resumo: 'Administre empresa, perfil, usuários, segurança, notificações, aparência e integrações.',
    passos: [
      apontar('Use o menu lateral para escolher a área de configuração desejada.', 'config-tab-empresa', { zoom: 1.08 }),
      apontar('Em Usuários, revise perfil e status para evitar acessos indevidos.', 'config-tab-usuarios', { zoom: 1.1 }),
      apontar('Em Segurança, mantenha as opções de acesso e autenticação de acordo com a política da organização.', 'config-tab-seguranca', { zoom: 1.1 }),
      apontar('Em Notificações, ajuste as preferências compatíveis com o fluxo da equipe.', 'config-tab-notificacoes', { zoom: 1.1 }),
      apontar('Em Aparência, personalize tema e preferências visuais.', 'config-tab-aparencia', { zoom: 1.1 }),
      apontar('Em Integrações, consulte as conexões disponíveis para o ambiente.', 'config-tab-integracoes', { zoom: 1.1 })
    ],
    permissao: 'Algumas opções exigem perfil administrador.'
  },
  {
    id: 'notificacoes',
    grupo: 'Administração',
    titulo: 'Notificações',
    rota: '/notificacoes',
    resumo: 'Acompanhe avisos operacionais e atualizações relevantes do MedSync.',
    passos: [
      apontar('Use a busca para localizar uma notificação pelo título ou pela mensagem.', 'notificacoes-busca', { zoom: 1.12 }),
      apontar('Filtre por tipo e prioridade quando houver muitos eventos.', 'notificacoes-tipo', { zoom: 1.12 }),
      apontar('Clique em Aplicar para atualizar a lista com os filtros escolhidos.', 'notificacoes-aplicar', { zoom: 1.12 }),
      apontar('Revise a lista de notificações e abra o item relacionado quando houver ação operacional.', 'notificacoes-lista', { zoom: 1.05, cursorAnchor: { x: 0.35, y: 0.25 } }),
      apontar('Quando apropriado, marque todas as notificações pendentes como lidas.', 'notificacoes-marcar-todas', { zoom: 1.12 })
    ]
  },
  {
    id: 'clinica-inicio',
    grupo: 'Clínica — primeiros passos',
    titulo: 'Visão geral da Clínica',
    rota: '/clinica',
    resumo: 'Conheça o fluxo assistencial ambulatorial e os indicadores da unidade.',
    passos: [
      explicar('O produto Clínica é ambulatorial e reúne agenda, atendimento, prontuário, autorizações, guias TISS e operações administrativas.'),
      explicar('Confirme a unidade ativa antes de interpretar agenda, indicadores, guias e valores.'),
      explicar('Use os atalhos da Clínica para chegar ao módulo desejado. O acesso depende do plano, do tenant e das permissões.'),
      explicar("Use a Central do Paciente como ponto de referência e os atalhos contextuais para Agenda, Atendimento, Prontuário, Autorizações e Faturamento, conforme as permissões."),
      explicar('O painel não substitui a revisão da autorização, a documentação clínica ou a conferência de faturamento.')
    ]
  },
  {
    id: 'clinica-pacientes',
    grupo: 'Clínica — cadastros',
    titulo: 'Pacientes e profissionais',
    rota: '/clinica/pacientes',
    resumo: 'Mantenha cadastros com atenção à identificação e ao sigilo dos dados assistenciais.',
    passos: [
      explicar('Pesquise o paciente antes de criar outro cadastro, evitando duplicidade de dados e guias.'),
      explicar('Confirme identificação, dados de contato, convênio e beneficiário somente com informações verificadas.'),
      explicar('Acesse Profissionais em /clinica/profissionais para conferir conselho, CBO, especialidade e vínculo quando aplicável.'),
      explicar("Abra o paciente para acessar os menus Dados pessoais, Anamneses, PIC, Mapa de horas, Atendimentos, Evolução, Financeiro, Conteúdos, Faltas e NPS."),
      explicar("Use os seletores de profissionais, especialidades, CBO, planos e procedimentos cadastrados. Confira o vínculo; não repita cadastros já existentes."),
      explicar("No Mapa de horas, registre disponibilidade e padrão semanal. Compare com a agenda efetiva; o padrão não gera sessões nem reserva saldo automaticamente."),
      explicar('Respeite as permissões, não compartilhe fichas ou documentos de pacientes fora do ambiente autorizado.')
    ],
    alertas: ['Dados pessoais e de saúde são sensíveis. Utilize apenas informações necessárias ao atendimento.']
  },
  {
    id: 'clinica-agenda',
    grupo: 'Clínica — assistência',
    titulo: 'Agenda, recepção e chamadas',
    rota: '/clinica/agenda',
    resumo: 'Organize os agendamentos e acompanhe o ingresso do paciente no atendimento.',
    passos: [
      explicar('Abra a Agenda e filtre pelo período, unidade e profissional conforme os controles disponíveis.'),
      explicar('Confira conflitos e disponibilidade antes de confirmar ou reagendar horários.'),
      explicar("Alterne entre dia, semana e mês; clique em horário ocupado para consultar sessões simultâneas. No mês, + X agendamento(s) abre todos os agendamentos da data nos filtros atuais."),
      explicar("Ao agendar, selecione paciente, plano, profissional, especialidade/CBO, procedimento previsto e horário. Confira recorrência, datas personalizadas e conflitos."),
      explicar('Use Recepção e o Painel de Chamadas para acompanhar a chegada e o fluxo operacional do paciente.'),
      explicar('Confirme o vínculo correto entre paciente, profissional, horário e atendimento antes de avançar.')
    ]
  },
  {
    id: 'clinica-prontuario',
    grupo: 'Clínica — assistência',
    titulo: 'Atendimentos e prontuário',
    rota: '/clinica/atendimentos',
    resumo: 'Registre o atendimento ambulatorial e seus documentos clínicos.',
    passos: [
      explicar('Localize o atendimento do paciente e confira os dados do episódio e a unidade.'),
      explicar('Acesse Prontuário em /clinica/prontuario conforme o perfil autorizado.'),
      explicar('Registre história clínica, evolução, hipóteses, prescrições, exames e anexos somente quando aplicável ao atendimento.'),
      explicar('Confira profissional responsável, data, assinatura e status antes de concluir; registros assinados não devem ser alterados indevidamente.'),
      explicar('Antes de finalizar, revise pendências clínicas e requisitos para emissão da guia.'),
      explicar("No Atendimento, registre a execução do PIC somente no episódio correspondente e com plano ativo. Informe tentativas e acertos reais e consulte Performance PIC."),
      explicar("Na conclusão de sessão com procedimento previsto, confira se a execução foi materializada em item faturável; não repita lançamento manualmente sem verificar.")
    ],
    alertas: ['Não inclua dados reais de pacientes em capturas ou exemplos de suporte não autorizados.']
  },
  {
    id: 'clinica-autorizacoes',
    grupo: 'Clínica — faturamento TISS',
    titulo: 'Autorizações e elegibilidade',
    rota: '/clinica/autorizacoes',
    resumo: 'Confirme a situação da cobertura e das autorizações antes de faturar.',
    passos: [
      explicar('Selecione o atendimento e o convênio corretos antes de consultar o status de autorização ou elegibilidade.'),
      explicar('Confirme número de guia, prestador, beneficiário, período e itens/quantidades quando o retorno permitir.'),
      explicar("Para cadastrar concessão antecipada, abra Pacientes → Financeiro → Autorizações ou Central TISS → Solicitações e autorizações antecipadas."),
      explicar("Selecione o plano, informe número, senha, datas efetivas, validade e quantidades realmente concedidas. Busque procedimentos do contrato (00/22) ou catálogo TUSS."),
      explicar("Em Período de cobertura dos atendimentos, escolha Período específico e preencha Cobertura de/até conforme a operadora. A validade da senha e a data de concessão continuam sendo validadas."),
      explicar("Para autorização TISS existente, use Salvar somente período quando aplicável; alterações que excluem reservas ou consumo são bloqueadas. Renove por novo registro, sem reutilizar datas automaticamente."),
      explicar('Não interprete ausência de erro técnico como autorização concedida.'),
      explicar('Em caso de negativa, ambiguidade ou retorno incompleto, mantenha a pendência e revise o contrato/portal da operadora.')
    ]
  },
  {
    id: 'clinica-pic',
    grupo: "Clínica — assistência",
    titulo: "PIC, protocolos e performance",
    rota: '/clinica/pacientes',
    resumo: "Planeje metas e registre resultados do atendimento real.",
    passos: [
      explicar("Abra Central do Paciente → PIC → Plano de intervenção comportamental. Cadastre objetivos, estratégias, metas, critérios e alvo percentual."),
      explicar("Salve rascunho e valide com profissional autorizado, vinculado ao usuário e com conselho cadastrado. O histórico conserva versões; revisão em rascunho pode suspender a execução até validação."),
      explicar("No Atendimento → Execução PIC, registre tentativas e acertos da meta no episódio real selecionado; acertos não podem exceder tentativas."),
      explicar("Consulte Performance PIC no Atendimento, Prontuário ou Central do Paciente. Os indicadores refletem as execuções registradas, sem interpretação clínica automática.")
    ],
    alertas: ["A validação do PIC não equivale a assinatura digital certificada. O PIC não gera cobrança."]
  },
  {
    id: 'clinica-baixa-sequencial',
    grupo: "Clínica — faturamento TISS",
    titulo: "Baixa sequencial e vínculo de autorizações",
    rota: '/clinica/agenda',
    resumo: "Consulte todos os agendamentos do paciente e reserve ou consuma saldo por procedimento.",
    passos: [
      explicar("Na Agenda, clique Baixa sequencial para faturamento, confirme competência e unidade e selecione o paciente. A grade mostra todos os agendamentos, inclusive faltas, cancelados, futuros e já lançados."),
      explicar("Filtre e marque as sessões elegíveis. Avulsos e outros tipos seguem o fluxo individual. Não marque como realizada uma sessão apenas porque o horário terminou."),
      explicar("Em Autorizações por grupo selecionado, confira o procedimento, plano, cobertura, validade, saldo autorizado, utilizado e reservado. Escolha uma autorização compatível para cada grupo."),
      explicar("Vincular autorizações (sem baixa) reserva saldo TISS existente em sessões sem check-in, sem concluir atendimento nem criar cobrança."),
      explicar("Concluir baixa exige declaração de realização efetiva. Uma autorização antecipada é ativada na primeira sessão real; as seguintes compatíveis podem usar a mesma guia SP/SADT."),
      explicar("Se não houver autorização compatível, encaminhe expressamente para conferência quando disponível. Não crie saldo fictício."),
      explicar("Cada grupo de baixa é transacional. Em caso de falha, grupos anteriores concluídos permanecem e os seguintes não são iniciados. Atualize a grade antes de repetir."),
      explicar("Confira os lançamentos no Faturamento TISS. Baixa não transmite à operadora nem comprova pagamento.")
    ],
    alertas: ["A cobertura deve abranger as datas de execução, além da concessão, validade e saldo. Sem vínculo não significa autorização concedida."]
  },
  {
    id: 'clinica-guias-lotes',
    grupo: 'Clínica — faturamento TISS',
    titulo: 'Guias e lotes ambulatoriais',
    rota: '/clinica/faturamento-tiss',
    resumo: 'Revise procedimentos, preços e prontidão da guia antes de organizar lotes.',
    passos: [
      explicar('Localize as guias geradas pelos atendimentos e confira beneficiário, prestador, convênio e unidade.'),
      explicar('Valide códigos TUSS, procedimentos e outras despesas, quantidades, itens executados e regras contratuais aplicáveis.'),
      explicar("Confira itens materializados pela Agenda e Baixa sequencial, data original, profissional, CBO, preço contratado e vínculo de autorização."),
      explicar("Edite detalhes ou quantidades apenas quando a guia e a origem do item permitirem; não duplique procedimento executado nem altere item assistencial consolidado."),
      explicar('Confira exigências de autorização e pendências antes de permitir o envio.'),
      explicar('Em /clinica/lotes-tiss, confirme a competência, operadora e versão TISS do lote antes da transmissão.'),
      explicar('O retorno financeiro pós-faturamento deve seguir para a Conciliação sem duplicar pagamentos ou glosas.')
    ],
    alertas: ['Ter um XML gerado não significa que a operadora aceitou o lote nem que a conta foi paga.']
  },
  {
    id: 'clinica-financeiro-estoque',
    grupo: 'Clínica — gestão',
    titulo: 'Financeiro, compras e estoque',
    rota: '/clinica/financeiro',
    resumo: 'Acompanhe registros financeiros e a cadeia de suprimentos com rastreabilidade.',
    passos: [
      explicar('No Financeiro da Clínica, confira período, unidade, origem e status antes de analisar valores.'),
      explicar('Não trate previsão de pagamento, cobrança ou lançamento assistencial como recebimento comprovado.'),
      explicar('Em /clinica/compras-estoque, siga as etapas de solicitação, aprovação, pedido e conferência de recebimento previstas para sua função.'),
      explicar('Registre entradas, saídas e transferências com unidade e justificativa corretas; mantenha o inventário auditável.'),
      explicar('Use relatórios da Clínica para revisão administrativa, preservando o sigilo e as permissões.')
    ]
  }
]

export const manualGrupos = [...new Set(manualCapitulos.map((item) => item.grupo))]
