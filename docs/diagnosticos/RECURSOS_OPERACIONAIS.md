# Recursos operacionais e disponibilidade — sandbox

Menu **Controle → Recursos e disponibilidade**. O cadastro é separado da Clínica e Conciliação. A sessão inicia com os recursos fictícios conhecidos; novos registros recebem identificadores sintéticos. Não informar nomes reais, credenciais, números de série, registros profissionais ou dados de pacientes.

## Cadastros e operação
- Salas: nome fictício, situação ativa/inativa, capacidade simultânea de 1 a 4 e expediente semanal.
- Profissionais/equipes: nome fictício, situação e expediente semanal; uma reserva por intervalo para cada identificador.
- Equipamentos/recursos: setor, modalidade de imagem quando aplicável, sala e equipe associadas, situação e expediente. Equipamento/recurso é exclusivo por intervalo. Uma sala pode acomodar exames simultâneos somente com capacidade suficiente e com pacientes, recursos e equipes distintos.
- Disponibilidade: interseção dos expedientes de recurso, sala e equipe; um intervalo por dia selecionado, comum aos dias da semana. As sementes anteriores têm expediente diário de 00:00 a 23:59 para preservar o cenário de teste; novos registros iniciam em 07:00–19:00.
- Manutenção/bloqueios: destino (sala, equipe ou equipamento), início e fim em São Paulo, motivo fictício, confirmação e histórico de liberação. Intervalos podem atravessar dias; conflitos usam intervalos semiabertos. A agenda mostra bloqueios ativos do período e marcadores no calendário.
- Capacidade: a concorrência é avaliada por sobreposição de intervalos. Horários adjacentes não conflitam. Não há regra de duração/quantidade baseada em equipamento real; toda capacidade é demonstrativa.

## Integridade
Ações de configuração exigem contexto administrativo simulado, tenant e unidade, revisão atual, confirmação e evento cronológico. Agendar/remarcar exige revisão atual do registro de recursos e validação de disponibilidade. Não são aceitas alterações que tornem reservas existentes incompatíveis com expediente, estado, capacidade, modalidade ou vínculos. Cancelar libera recurso e conserva histórico. Renomear não altera os snapshots históricos; filtros e conflitos usam identificadores estáveis.

Configuração mantém eventos com estado anterior/posterior, ator e data. Bloqueios liberados não são excluídos. Reservas executadas são conservadas e também impedem alterações incompatíveis nesta sessão, deliberadamente conservador. Nenhum servidor, banco, Supabase, hospital, integração DICOM ou transmissão é acionado.

## Teste manual
1. No Preview, abra Recursos e disponibilidade. Cadastre uma sala com capacidade 2, uma equipe fictícia e um recurso vinculado ao setor correto.
2. Na agenda, agende exame dentro e fora do expediente; confirme a rejeição do segundo. Crie outro recurso na mesma sala com equipe distinta e valide capacidade; mesmo paciente, recurso ou profissional não pode sobrepor.
3. Cadastre bloqueio de manutenção fora de reservas existentes; veja o marcador na semana/mês. Tente reservar durante o bloqueio, libere-o e tente novamente.
4. Tente inativar sala, reduzir capacidade ou bloquear horário já reservado. Deve recusar sem apagar reservas. Remarque/cancele previamente quando permitido.
5. Consulte histórico das alterações. Recarregue: toda configuração e reserva volta ao estado inicial da demonstração.

## Pendências para operação real
Persistência segregada, autenticação e autorização por unidade/perfil no servidor, concorrência transacional, calendário por dia com múltiplos turnos e feriados, vínculo com cadastros profissionais e inventário, indisponibilidade real, avaliação técnica da capacidade, rastreabilidade de manutenção, integração com dispositivos e testes com equipe institucional. A implementação não certifica segurança operacional ou conformidade clínica.
