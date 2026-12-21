# Diagnósticos — layout e navegação independente

O módulo não é uma área da Clínica ou Conciliação. O route guard existente de administrador da plataforma protege a árvore experimental `/diagnosticos/sandbox/*`, registrada fora do AppLayout. Autenticação e contexto de organização seguem compartilhados. O gate de build permanece restrito ao ambiente local de desenvolvimento ou Preview Git da branch de Diagnósticos. Em produção não há rota habilitada.

## Sidebar própria
- Gestão: visão geral (dashboard da sessão).
- Atendimento: pacientes, novo atendimento, fila de atendimentos, agenda universal, agenda de imagem RIS.
- Setores: laboratório LIS, imagem e PACS, anatomia patológica, cardiologia, métodos gráficos, endoscopia, especializados.
- Controle: autorizações e orçamentos, fila de laudos, estimativas de cobrança, catálogo e modelos, recursos e disponibilidade.

Cada item possui rota interna navegável no histórico e seletor ativo. A sidebar é recolhível em desktop e expansível em telas pequenas. O estado de cadastros, pedidos, agenda e rascunho continua em memória enquanto se navega dentro do módulo; sair para a conta, atualizar ou trocar de sessão descarta os dados. Setores agrupam exames por especialidade e abrem o fluxo existente, não constituem bancadas específicas completas. A fila de laudos mostra itens executados/rascunhados/revisados. Estimativas agregam o motor de cobrança simulado por pagador, não constituem contas faturadas.

## Aceitação
1. Abrir URL base como administrador da plataforma no preview permitido: visão geral, sem sidebar dos produtos existentes.
2. Acessar Novo atendimento, registrar pedido fictício com exames de setores diferentes.
3. Abrir setores e confirmar que cada um lista apenas seus exames; Abrir exame navega para o fluxo de atendimento selecionado.
4. Navegar entre áreas, voltar/avançar via histórico e retomar o rascunho. Confirmar perda de registros ao recarregar/sair.
5. Validar sidebar desktop e mobile e acesso direto às rotas internas.
6. Garantir que builds de produção não habilitam as rotas. Sem pacientes, laudos ou transmissões reais.

Pendentes antes da liberação: autorização granular por produto/setor no servidor e por unidade, seleção de unidade habilitada, banco isolado, bancadas completas, agendas e disponibilidade persistentes por setor, PACS/visualizador real homologado, portal e produção financeira. Não confundir a presença do menu com conclusão do setor.

## Identidade visual MedSync
Sidebar e cabeçalho próprios seguem os padrões existentes de Clínica/Conciliação: fundo branco, logo MedSync, azul/índigo, item ativo com faixa lateral, ícones MedSync, tema salvo, busca de áreas internas e unidade demonstrativa. O adaptador visual DiagnosticsUI reaproveita ClinicPage, ClinicPageHeader, ClinicMetricCard, ClinicPanel e classes de campos/botões do design existente. Não importa serviços clínicos nem AppHeader/AppSidebar; nenhuma operação de outro produto é carregada pelo layout. O dashboard concentra os KPIs na visão geral, e o formulário utiliza painéis comuns. A unidade mostrada é fictícia e não é um seletor de unidade de produção.
