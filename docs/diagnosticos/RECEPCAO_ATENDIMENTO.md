# Central de recepção — protótipo (21/12/2026)

A navegação do sandbox usa [sidebar própria](NAVEGACAO.md) e separa visão geral, pacientes, novo atendimento, fila de atendimentos, agenda universal, agenda RIS, setores, laudos, estimativas e catálogo/modelos. As métricas do cabeçalho são calculadas dos registros em memória: atendimentos, exames, documentos pendentes e revisões demonstrativas; não representam produção.

## Formulário disponível
- Seleção de pacientes fictícios ativos (três iniciais e novos cadastros gerados pelo [cadastro demonstrativo](PACIENTES_E_AGENDA.md)), identificação, prontuário, nascimento e documento, conferência de identidade obrigatória.
- Unidade demonstrativa fixa, data do atendimento, origem, prioridade administrativa e solicitante fictício com registro.
- Filtro por setor e nome do exame; carrinho multi-itens com pagadores independentes. Particular mostra tabela/orçamento, Convênio plano e carteira fictícios, SUS CNS/regulação fictícios. Não há elegibilidade/guia/senha ou autorização oficial.
- Estado documental por exame. Pendência pode existir no pedido e na agenda, mas bloqueia recepção/triagem até conferência fictícia por recepção. Registra ator e horário, incrementa revisão e rejeita escopo ou revisões incompatíveis. Não é autorização de cobrança nem confirmação clínica.
- Resumo antes de registrar; fila com paciente/atendimento, data, origem, exames e pendências. Abrir registro reusa o fluxo de execução, LIS, RIS e formulários existentes. Sem escrita em banco, sem integração real.
- Mantém rascunho do formulário ao alternar abas; recarregar a página perde toda a sessão.

## Teste manual
1. Selecione paciente e solicitante, confira identidade, origem e data.
2. Inclua exames de três pagadores; confira contadores e remova um item.
3. Registre atendimento; abra na fila, confirme documentos fictícios, escolha recurso e horário na agenda universal e siga o fluxo existente.
4. Registre outro paciente e valide a identificação e fila. Teste que pendência bloqueia triagem.
5. Teste em viewport estreita e ampla; revise teclado, legibilidade e contraste.
6. Para uso real ainda são necessários cadastro compartilhado de pacientes, atendimento persistente, identificação documental, regras específicas de cobertura e autorização, RBAC/RLS servidor e validação institucional.
