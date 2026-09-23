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
      'Acesse Unidades pelo menu principal.',
      'Crie uma nova unidade ou abra uma existente para edição.',
      'Preencha os dados cadastrais e, quando aplicável, o CNPJ da unidade.',
      'Salve e confirme se a unidade aparece como ativa.',
      'Revise o cadastro antes de configurar integrações TISS por unidade.'
    ]
  },
  {
    id: 'convenios',
    grupo: 'Cadastros',
    titulo: 'Convênios',
    rota: '/convenios',
    resumo: 'Cadastre operadoras e mantenha os parâmetros usados no ciclo de conciliação.',
    passos: [
      'Acesse Convênios.',
      'Crie ou edite a operadora desejada.',
      'Informe nome e registro/código ANS quando aplicável.',
      'Mantenha o convênio ativo para que apareça nos fluxos operacionais.',
      'Depois do cadastro, configure a integração TISS separadamente quando houver WebService homologado.'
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
      'Localize e abra a conciliação correspondente ao crédito recebido.',
      'Acesse a ação de recebimento.',
      'Informe a data efetiva do pagamento e o valor recebido conforme a evidência disponível.',
      'Preencha tributos e retenções nos campos correspondentes quando existirem.',
      'Salve o recebimento e confira o histórico financeiro da conciliação.',
      'Em pagamento parcial, mantenha os eventos separados até que o saldo seja tratado.'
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
      'Abra a conciliação.',
      'Use as ações de upload para protocolo, nota fiscal ou XML conforme o documento.',
      'Confirme se o arquivo foi vinculado à conciliação correta.',
      'Revise os metadados extraídos ou informados.',
      'Mantenha os anexos como evidência do processo de conferência e fechamento.'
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
      apontar('Quando houver deferimento ou pagamento do recurso, registre o valor recebido e confira o reflexo no saldo da conciliação.', 'glosas-recursos-tabela', { zoom: 1.05, cursorAnchor: { x: 0.8, y: 0.55 } })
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
      'Abra Importar Demonstrativo.',
      'Selecione o arquivo suportado recebido da operadora.',
      'Confira a identificação do demonstrativo antes de processar.',
      'Revise o vínculo proposto com convênio, unidade, lote e protocolo.',
      'Processe somente quando o vínculo for determinístico.',
      'Após a importação, confira os valores aplicados na conciliação e a existência de glosas/recursos.'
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
      'Abra Conferência e Fechamento.',
      'Selecione a conciliação que possui recebimento ou diferença a revisar.',
      'Compare valor cobrado, recebimentos evidenciados, retenções, glosas e recursos.',
      'Classifique a divergência quando ela exigir tratamento.',
      'Registre a justificativa e as evidências necessárias.',
      'Resolva diferenças financeiras e aguarde recursos ainda abertos.',
      'Quando não houver pendência, conclua ou envie para liberação conforme o perfil.',
      'O aprovador pode liberar ou devolver o caso para ajuste.'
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
      'Abra a Central de Pendências.',
      'Filtre pelo tipo de pendência e prioridade operacional.',
      'Abra o caso para identificar a origem da pendência.',
      'Execute a correção na área correspondente.',
      'Retorne à Central e confirme se a pendência deixou de ser aplicável.'
    ]
  },
  {
    id: 'bancaria',
    grupo: 'Conferência e fechamento',
    titulo: 'Conciliação Bancária',
    rota: '/conciliacao/bancaria',
    resumo: 'Confronte créditos bancários com recebimentos que possuem evidência financeira.',
    passos: [
      'Abra Conciliação Bancária.',
      'Carregue ou selecione o período/extrato conforme as opções disponíveis.',
      'Compare créditos bancários com os recebimentos do MedSync.',
      'Valide valor, data e referência antes de confirmar um vínculo.',
      'Mantenha itens sem correspondência na fila de análise até existir evidência suficiente.'
    ]
  },
  {
    id: 'fechamento-mensal',
    grupo: 'Conferência e fechamento',
    titulo: 'Fechamento Mensal',
    rota: '/conciliacao/fechamento-mensal',
    resumo: 'Revise o período e identifique o que ainda impede o encerramento mensal.',
    passos: [
      'Selecione a competência/período de fechamento.',
      'Revise conciliações abertas, diferenças, glosas e recursos pendentes.',
      'Confirme se os recebimentos possuem evidência adequada.',
      'Trate as exceções apontadas pelo sistema.',
      'Finalize o período apenas quando os bloqueios operacionais e financeiros estiverem resolvidos.'
    ]
  },
  {
    id: 'dashboard-executivo',
    grupo: 'Gestão',
    titulo: 'Dashboard Executivo',
    rota: '/conciliacao/dashboard-executivo',
    resumo: 'Acompanhe a visão consolidada do desempenho financeiro e das pendências.',
    passos: [
      'Selecione o período desejado.',
      'Leia os indicadores de recebimento, glosa, recurso, pendências e fechamento.',
      'Use os recortes por unidade e convênio quando disponíveis.',
      'Abra os detalhes operacionais para investigar desvios relevantes.'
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
      'Abra Retornos TISS.',
      'Use filtros para localizar mensagem, protocolo, demonstrativo ou status.',
      'Confira tipo de mensagem, versão TISS e conciliação vinculada.',
      'Abra Detalhes para revisar a leitura humana e o conteúdo técnico.',
      'Reprocesse somente quando a causa da exceção estiver corrigida.',
      'Mantenha mensagens ambíguas ou sem vínculo seguro na fila de revisão.'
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
      'Abra Automação TISS para consultar o estado das integrações.',
      'Verifique convênios habilitados, última sincronização e eventuais falhas.',
      'Use Atualização TISS quando precisar acompanhar ou executar o fluxo suportado pela configuração.',
      'Antes de ativar sincronização automática, confirme que o WebService da operadora foi homologado.',
      'Em falha, consulte Retornos TISS e o diagnóstico antes de repetir o processamento.'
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
      'Abra Configurações do Sistema.',
      'Use o menu lateral para escolher Empresa, Unidades, Convênios, Perfil, Usuários, Segurança, Notificações, Aparência ou Integrações.',
      'Altere somente os campos necessários e revise antes de salvar.',
      'Em Usuários, confirme perfil e status para evitar acessos indevidos.',
      'Em Aparência, ajuste tema, fonte e preferências visuais.',
      'Em Notificações, mantenha as preferências compatíveis com o fluxo operacional da equipe.'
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
      'Abra Notificações.',
      'Leia os eventos recentes e identifique a conciliação ou processo relacionado.',
      'Abra o item correspondente quando houver ação operacional.',
      'Marque como lido conforme o fluxo da equipe.'
    ]
  }
]

export const manualGrupos = [...new Set(manualCapitulos.map((item) => item.grupo))]
