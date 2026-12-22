# Cadastro de pacientes e agenda universal — demonstração isolada

## Cadastro
- O sandbox começa com três cadastros fictícios. A recepção pode criar outros, selecionando apenas nascimento e sexo cadastral predefinidos. Nome, prontuário, documento, CNS, carteira, contato e endereço são gerados com identificadores deliberadamente fictícios. Não há campo de identidade livre ou consulta externa.
- Busca, filtros ativo/inativo, dados cadastrais, histórico de atendimentos desta sessão e eventos de cadastro (ator/horário). A inativação bloqueia novos pedidos; não apaga pedidos anteriores. Reativação é uma nova operação revisionada. Limite de 200 pacientes por sessão.
- Atalho Novo atendimento seleciona o cadastro; o formulário exige nova conferência de identidade e reinicia a conferência documental dos itens já presentes no carrinho. O cadastro é usado para a referência de Convênio e SUS por exame. Particular continua independente.
- Acesso simulado por tenant, unidade, papel de recepção e revisão otimista. Não corresponde a autenticação/autorização de servidor. Não compartilhar dados de paciente real.

## Agenda universal
- Abrange os sete setores; mantém a agenda RIS específica e suas etapas de preparo/worklist/PACS. [Recursos configuráveis demonstrativos](RECURSOS_OPERACIONAIS.md) possuem sala e profissional derivados de registro, não de dados arbitrários enviados no comando.
- Cada reserva exige uma data de realização (inicialmente a do pedido, mas editável), horário local de São Paulo, duração explícita entre 15 e 180 minutos e recurso compatível. A conversão usa UTC-03:00 e valida o round-trip de data/hora em America/Sao_Paulo; horários de um futuro regime de fuso diferente são rejeitados até implementação de conversão completa.
- Intervalos são semiabertos: permite término de um exame coincidindo com início de outro. Rejeita sobreposição na unidade para paciente, recurso ou profissional, inclusive entre pedidos e setores; permite simultaneidade de sala apenas dentro da capacidade configurada, com recursos/equipes distintos. Valida expediente e bloqueios de sala, equipe e recurso. Não existe garantia intersessão/concorrência real.
- A visão de agenda lista solicitações sem reserva e exames com horário, incluindo data, setor, sala, recurso, profissional, status e pagador. Visões diária (lista), semanal e mensal em calendário, e lista sem limite de período. Navegação Hoje/anterior/próximo, filtros por período, setor, pagador, situação, recurso, profissional e busca de paciente/exame; contadores e ação Agendar/Abrir exame.
- Remarcação e cancelamento exigem motivo demonstrativo, confirmação, papel de recepção, escopo, revisão e horário de evento válido. Somente exames solicitados/agendados sem coleta, preparo, aquisição ou trabalho técnico podem ser alterados. Remarcação exige reserva prévia, nova data/horário/recurso e validação de conflito; o evento anterior é preservado e perde vigência. Cancelamento é terminal, libera o horário, mantém histórico e exclui o item de estimativas ativas e pendências documentais.
- Data administrativa do pedido e snapshot de estimativa original permanecem imutáveis. Agendamento para data diferente e remarcação invalidam conferência documental anterior, guardando-a no evento. A estimativa não é recalculada automaticamente nem permite cobrança; para uso real seria necessário validar vigência de tabela, cobertura e autorização na data de execução. Reservas executadas permanecem no histórico e bloqueiam sobreposição na sessão. Durações são parâmetros de teste, não recomendações clínicas.
- O setor não tem integração com agendas reais, sistemas de regulação, equipamentos ou fornecedores. Uso administrativo demonstrativo apenas.

## Teste manual na branch
1. Acesse Pacientes, crie um cadastro fictício, abra e selecione Novo atendimento.
2. Inclua exames Particular, Convênio e SUS, confirme identidade e registre; confira o histórico do cadastro.
3. Abra Agenda universal, selecione um exame pendente, escolha horário e recurso; observe data e sala, profissional e status.
4. Registre outro exame no mesmo horário para o mesmo paciente, ou para paciente diferente com recurso/profissional coincidente. Confirme o bloqueio e agende em intervalo adjacente.
5. Consulte cada setor e RIS; confira filtros. Inative o paciente, verifique que não é possível novo atendimento, e reative.
6. Use Semana/Mês e abra um dia. Remarque uma reserva antes de iniciar preparo/coleta; confira a liberação do intervalo anterior, filtros da nova data e rastreabilidade. Cancele um item ainda não iniciado; confira retirada da reserva e estimativa. Inicie preparo/coleta de outro e confirme o bloqueio de alteração.
7. Recarregue; os dados fictícios voltam ao estado inicial, sem banco ou transmissão.

## Gate para persistência futura
Cadastro compartilhado com regras de identidade e deduplicação, escopo e direitos do titular, cadastro persistente de salas/equipamentos/equipes e disponibilidade, bloqueios e capacidade, reagendamento/cancelamento persistentes e políticas de reversão, conflito transacional no servidor, auditoria imutável, controle de acesso, banco de homologação separado e testes concorrentes/integração. Revisão institucional antes de tratamento de dados reais.
