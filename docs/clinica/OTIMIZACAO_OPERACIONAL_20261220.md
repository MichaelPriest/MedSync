# Clínica — desempenho e integridade financeira (20/12/2026)

Primeiro ciclo da revisão operacional. Escopo ambulatorial, sem migrações de banco, mudanças em saldos, guias, cadastros ou envio real TISS.

## Entregas

- Ciclo financeiro: leitura por cursor de ID até esgotar cada consulta, inclusive glosas e recursos por conciliação. Retirada do limite fixo de 5000 guias. Recursos aninhados passam a vir da mesma coleção paginada, não da expansão potencialmente truncada da relação.
- Escopo financeiro por unidade oficial da conciliação nas telas Financeiro e Glosas e Recursos. Uma guia histórica pode possuir unidade diferente; mantemos a conciliação como fonte autoritativa. Erros e consultas em andamento não são exibidos como saldo zero. Respostas antigas são descartadas ao trocar organização/unidade.
- Agenda: cache em memória por usuário/tenant/unidade com validade de 60 segundos; consulta do período sempre atualizada. Botão Atualizar agenda invalida o cache. Cadastros e disponibilidade real continuam sujeitos às regras do servidor. Consulta de opções da baixa com até três grupos simultâneos (cada grupo consulta dois RPCs); descartada se a seleção mudar. Nenhuma mudança na confirmação transacional, reserva, saldo ou baixa.
- Visão geral: série restrita aos últimos sete dias no calendário de São Paulo e cinco guias em aberto na prévia. Contagem de guias em aberto vem do resumo, não da amostra. Soma do valor pronto para faturamento considera todas as páginas. Agendamentos/guias cancelados não entram na série.

## Regressão

`node --test tests/clinicaConsultasDesempenho.test.mjs tests/clinicaFinanceiroTabelasExistentes.test.mjs`

Fixtures sintéticas: mais de 5000 guias; teto de API de 113 linhas, mais de 1000 glosas e recursos no mesmo lote; organização e unidade; erro intermediário; concorrência e cache; virada de ano em São Paulo. A leitura é paginada, não uma transação/snapshot financeiro global; movimentos concorrentes podem exigir atualização. Sem consulta a pacientes reais nestes testes.

## Próximos passos

- Homologação autenticada e medição de latência p50/p95 com volume representativo, antes de afirmar melhora quantitativa ou eliminar timeouts.
- Avaliar consultas agregadas/RPCs específicas, índices por tenant/unidade/ID, filtros de competência e carregamento sob demanda. Não alterar RLS nem timeout global.
- Auditar correspondência glosa–guia e conciliações mistas: os totais continuam representando as conciliações vinculadas à Clínica, não rateio por guia. Não aplicar rateios automáticos sem regra financeira aprovada.
- Evoluir auditoria pré-faturamento, rastreabilidade contratual e central de pendências operacionais.
