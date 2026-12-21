# Cadastro de pacientes e agenda universal — demonstração isolada

## Cadastro
- O sandbox começa com três cadastros fictícios. A recepção pode criar outros, selecionando apenas nascimento e sexo cadastral predefinidos. Nome, prontuário, documento, CNS, carteira, contato e endereço são gerados com identificadores deliberadamente fictícios. Não há campo de identidade livre ou consulta externa.
- Busca, filtros ativo/inativo, dados cadastrais, histórico de atendimentos desta sessão e eventos de cadastro (ator/horário). A inativação bloqueia novos pedidos; não apaga pedidos anteriores. Reativação é uma nova operação revisionada. Limite de 200 pacientes por sessão.
- Atalho Novo atendimento seleciona o cadastro; o formulário exige nova conferência de identidade e reinicia a conferência documental dos itens já presentes no carrinho. O cadastro é usado para a referência de Convênio e SUS por exame. Particular continua independente.
- Acesso simulado por tenant, unidade, papel de recepção e revisão otimista. Não corresponde a autenticação/autorização de servidor. Não compartilhar dados de paciente real.

## Agenda universal
- Abrange os sete setores; mantém a agenda RIS específica e suas etapas de preparo/worklist/PACS. Recursos fixos demonstrativos possuem sala e profissional derivados de registro, não de dados arbitrários enviados no comando.
- Cada reserva exige data do pedido, horário local de São Paulo, duração explícita entre 15 e 180 minutos e recurso compatível. A conversão usa UTC-03:00 e valida o round-trip de data/hora em America/Sao_Paulo; horários de um futuro regime de fuso diferente são rejeitados até implementação de conversão completa.
- Intervalos são semiabertos: permite término de um exame coincidindo com início de outro. Rejeita sobreposição na unidade para paciente, recurso, sala ou profissional, inclusive entre pedidos e setores. Não existe garantia intersessão/concor­rência real, capacidade multi-paciente ou expediente configurado.
- A visão de agenda lista solicitações sem reserva e exames com horário, incluindo data, setor, sala, recurso, profissional, status e pagador. Filtros por data, setor, situação, recurso e profissional, contadores e ação Agendar/Abrir exame.
- Não altera a data do pedido, não cancela nem remarca reserva nesta etapa. Os intervalos reservados permanecem na sessão mesmo após execução. Durações são parâmetros de teste, não recomendações clínicas.
- O setor não tem integração com agendas reais, sistemas de regulação, equipamentos ou fornecedores. Uso administrativo demonstrativo apenas.

## Teste manual na branch
1. Acesse Pacientes, crie um cadastro fictício, abra e selecione Novo atendimento.
2. Inclua exames Particular, Convênio e SUS, confirme identidade e registre; confira o histórico do cadastro.
3. Abra Agenda universal, selecione um exame pendente, escolha horário e recurso; observe data e sala, profissional e status.
4. Registre outro exame no mesmo horário para o mesmo paciente, ou para paciente diferente com recurso/profissional coincidente. Confirme o bloqueio e agende em intervalo adjacente.
5. Consulte cada setor e RIS; confira filtros. Inative o paciente, verifique que não é possível novo atendimento, e reative.
6. Recarregue; os dados fictícios voltam ao estado inicial, sem banco ou transmissão.

## Gate para persistência futura
Cadastro compartilhado com regras de identidade e deduplicação, escopo e direitos do titular, cadastro de salas/equipamentos/equipes e disponibilidade, bloqueios e capacidade, reagendamento/cancelamento versionados, conflito transacional no servidor, auditoria imutável, controle de acesso, banco de homologação separado e testes concorrentes/integração. Revisão institucional antes de tratamento de dados reais.
