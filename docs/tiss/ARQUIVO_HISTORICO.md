# Cópias compactadas do histórico TISS (piloto)

O objetivo é medir a viabilidade de arquivar respostas técnicas antigas mantendo os XMLs originais, os registros da fila e os registros dos anexos. A função interna `tiss-archive-pilot` aceita os modos de cópia e verificação `copy_pilot`, `verify` e `check_restore`, e os modos de movimentação limitada descritos abaixo e valida a chave interna de sincronização pelo RPC existente. Não recebe IDs de tenant para exportação arbitrária, não transmite TISS e não altera documentos de origem.

- Até 40 itens por tipo de piloto, todos do mesmo tenant, anteriores a 30 dias, coletados automaticamente sem ação humana pendente; somente status processado ou demonstrativo ignorado classificado sem dados.
- O anexo precisa ser do mesmo tenant e caminho automático, sem vínculos clínicos/financeiros diretos, com hash SHA-256 e tamanho idênticos aos bytes originais.
- Arquivo JSON gzip v1 com registro completo de mensagem, registro completo do anexo, tipo do objeto e bytes XML base64. Bucket `medsync-tiss-archive` privado, não abrangido pelas políticas do bucket de anexos original.
- Após upload, a função baixa o objeto persistido, valida os hashes do contêiner e payload, descompacta e verifica o hash de cada XML. Só então grava manifesto com IDs, contagens e tamanhos em `medsync_tiss_archive_batches`, protegida por RLS e ACL de service role.
- As respostas da função contêm somente métricas e o identificador do lote. Uma segunda chamada por tipo revalida o piloto existente. Não há rotina automática de expurgo.

**A cópia isolada não remove originais.** O índice `medsync_tiss_archive_items` permite localizar cada mensagem usando a política de tenant da fila original. A Caixa de Retornos possui o modo Arquivo histórico e a função protegida `tiss-archive-read` verifica JWT, RLS e hashes antes de devolver os detalhes ou bytes do XML. A visualização do arquivo é somente leitura, sem reprocessamento. Os itens do piloto têm estado 'copiado', indicando que o original permanece disponível. Antes de retirar originais, ainda é necessário verificar toda a dependência de cada registro (inclusive metadados e chaves estrangeiras), implementar movimentação transacional e limitada, e validar a interface autenticada e a recuperação completa em ambiente isolado. Não remover objetos por SQL em `storage.objects`: utilizar API do Storage apenas após as salvaguardas.

Testes locais: `node --test tests/tissArchiveBundle.test.mjs`. Nenhum dado ou segredo real é incluído neste repositório.


## Recuperação e deduplicação (sem expurgo)
- A migração de recuperação acrescenta RPC com acesso exclusivo ao serviço interno. A função compara os tipos e a totalidade das colunas com a cópia, exige manifesto verificado, mesmo tenant/hash/IDs, e não substitui registros existentes divergentes.
- A função só reinsere os dois registros com IDs e status originais quando o índice está explicitamente no estado `arquivado` e ambos estão ausentes. Uma falha reverte a transação. O trigger rejeita nova inserção de hash histórico ainda arquivado.
- O helper verifica os hashes do gzip, payload e XML, restaura o caminho privado original sem sobrescrever, baixa novamente os bytes e só então conclui a restauração em SQL. Repetir a operação retorna o mesmo identificador.
- As duas rotas de persistência TISS consultam arquivos históricos em caso de ausência de retorno ativo. A restauração de uma resposta técnica não executa aplicação financeira nem muda seu estado de processamento.
- `check_restore` confere os registros de um lote e a integridade dos XMLs originais; não escreve ou exclui dados. A movimentação é limitada ao piloto de pagamento vazio descrito abaixo.
- `TESTE_RESTAURACAO_SQL.sql` verifica restauração, idempotência e bloqueio de duplicação com dados sintéticos e rollback obrigatório. Testes de unitário: `node --test tests/tissArchiveRecovery.test.mjs tests/tissArchiveBundle.test.mjs tests/tissArchiveRead.test.mjs tests/tissQueuePersistence.test.mjs`.


## Movimentação limitada de pagamento vazio
- `check_empty_move` é apenas conferência. `move_empty` exige identificador exato do lote e da mensagem, autenticado pela chave interna. Exclui da movimentação todos os status de protocolo e análises de conta, inclusive os que registram aplicação financeira.
- Apenas demonstrativo de pagamento ignorado, automático, com mais de 30 dias, sem protocolo, número de demonstrativo, dados de guias/valores no XML, conciliação criada ou aplicada, e sem referências operacionais verificadas é elegível. A RPC valida manifesto, snapshot completo e hash; bloqueia referências FK presentes inclusive cascatas, arrays de notificação, vínculos de metadados conhecidos e caminhos de anexos clínicos.
- A transição de `copiado` para `movendo` e a retirada das duas linhas originais são transacionais. O XML original é removido exclusivamente pela API de Storage, depois de conferir a cópia compactada e o hash do objeto original. O estado `arquivado` só é marcado após conferência da ausência do objeto original. Uma reivindicação com validade de 15 minutos impede a corrida entre a limpeza e a restauração.
- Enquanto o item está sendo movimentado, a leitura do arquivo histórico continua disponível. A restauração aguarda a conclusão da limpeza; falha na limpeza mantém o estado `movendo`, sem perder a cópia. `restore_empty_pilot` permite testar a reconstituição exata; um item restaurado permanece retido, evitando ciclos.
- Não automatizar em escala sem concluir o piloto e analisar as referências indiretas. Os 40 status copiados incluem atualizações de guias e confirmações de pagamento, portanto não se qualificam para este modo. Não há transmissão real de TISS.

## Cópia de lotes explícitos de pagamentos vazios

O modo interno `copy_empty_batch` aceita entre um e 40 IDs distintos de mensagens, do mesmo tenant. Rejeita o lote completo se qualquer fonte for recente, indexada, clínica, financeira, alterada ou apresentar campos de negócio no XML. A leitura, hash e verificação do gzip permanecem obrigatórias. A RPC `medsync_tiss_archive_register_empty_copy` registra manifesto e índice em uma única transação, compara snapshots completos das linhas originais e rejeita sobreposição por chave única. A cópia não movimenta originais; cada retirada ainda depende da verificação independente dos vínculos e da RPC de movimentação. Não há expurgo agendado. Se o registro falhar, conserva-se o gzip verificado até reconciliação; a rota de cópia nunca remove objetos. 

## Movimentação transacional por lote

Os modos internos `check_empty_batch_move` e `move_empty_batch` recebem o manifesto e IDs explícitos (1–40). Todos os XMLs originais são baixados e verificados novamente. A RPC de lote adquire locks ordenados, compara snapshots/schema/manifesto, e verifica todas as FKs, referências de caminho e metadados clínico-financeiros, incluindo vínculos entre candidatos do próprio lote. A procura por UUIDs e SHA-256 em metadados é feita conjuntamente, em vez de repetir a leitura para cada XML. Qualquer divergência, vínculo ou timeout impede a movimentação integral. O timeout é específico desta RPC; as consultas normais mantêm seus limites. Após as linhas passarem atomicamente para `movendo`, a API Storage retira apenas os caminhos reivindicados; cada item é confirmado pela RPC de finalização. Falhas de Storage não descartam o gzip e deixam a reivindicação recuperável pelo fluxo individual após o prazo de 15 minutos. Não há rotina automática de remoção de registros financeiros ou de status de protocolo.

## Janela de manutenção limitada

`private.medsync_tiss_archive_maintenance_start(project_url, 400)` inicia somente por operação explícita de administrador uma janela de até 400 candidatos pequenos, antigos e vazios, de um único tenant, em até dez lotes. A cada três minutos um job de banco processa no máximo uma etapa: copia para o Storage privado, verifica o manifesto e o índice exatos, movimenta com a RPC transacional, confere originais ausentes e gzip presente. A próxima etapa não inicia antes do retorno anterior. O primeiro erro, timeout, divergência ou movimentação pendente bloqueia o restante e cancela o job. Ao terminar ou ultrapassar três horas, encerra-se automaticamente. A URL deve corresponder a uma URL de projeto Supabase já usada por uma rotina ativa do próprio banco; não existe destino de produção embutido na migração. A migração não inicia nenhum job. Para suspender, remover o job da série `medsync-tiss-archive-<run_id>` via `cron.unschedule`; uma requisição já disparada pode concluir. Não há acesso dessa tabela ou funções por usuários da aplicação, nem exclusão direta generalizada. O estado permite conferir o resultado de cada lote.

## Consultas históricas integradas

A Atualização TISS usa uma página consistente (`medsync_tiss_monitor_history`, security invoker com as políticas RLS existentes) para datas elegíveis ao arquivo: mescla a fila ativa e os IDs efetivamente movimentados, ordena e limita antes de buscar metadados. O modo autenticado `messages` de `tiss-archive-read` recebe até 40 IDs explícitos, exige que todos sejam visíveis pela RLS do tenant, verifica cada manifesto/hash e lê cada gzip uma única vez. Não devolve XML nesse modo e falha diante de qualquer registro ausente/divergente, evitando indicadores e exportações financeiros incompletos. A rotina automática de 15 segundos só funciona para o dia corrente; dias anteriores são atualizados manualmente. Os detalhes abrem a versão somente leitura. O diagnóstico interno também pode ler a resposta original arquivada, depois da autenticação existente, sem restaurar ou reprocessar. Notificações e recursos de glosa continuam protegidos pelas FKs e vínculos de movimentação; nenhuma regra financeira é alterada.

### Pré-validação restrita de status processados antigos

A modalidade interna `check_zero_status_batch_move` aceita até 10 IDs já
copiados e verificados no mesmo manifesto de status. Reconfere os bytes
originais e exige status automático com mais de 30 dias, valores monetários
e inserções/atualizações de pagamento zerados na aplicação, nenhuma
demonstração aplicada e nenhuma chave de aplicação desconhecida. Confirma
uma observação recente do mesmo tenant, convênio, unidade, protocolo,
endpoint e versão, as conciliações de saída e as referências de entrada.
Uma falha mantém todo o lote intacto. Esta pré-validação não contém caminho
de movimentação, exclusão de XML ou alteração de estado. Resultado `ready`
é somente evidência para planejar o próximo piloto; não autoriza descarte.

### Simulação e cópia adicional de status

Na função interna tiss-archive-pilot, use preview_zero_status_batch com message_ids
de 1 a 10 UUIDs distintos, ainda sem cópia, da mesma empresa. A simulação lê
os XMLs, confere a aplicação financeira zerada e executa a compactação e a
leitura em memória. Não grava arquivos. copy_zero_status_batch repete a validação
e guarda a cópia privada, o manifesto e o índice. Em caso de falha parcial,
conferir os objetos e os manifestos antes de repetir a operação. A publicação
dessas rotas não agenda execuções. Nenhuma delas remove originais ou reaplica
retornos. Os vínculos com conciliações são preservados dentro do pacote.
Para avaliar referências e observação recente, use a pré-validação separada
check_zero_status_batch_move. A redução do tamanho do pacote inclui JSON,
anexo e XML em base64. A cópia adicional consome Storage e espaço para o índice.

## XMLs ativos em GZIP v2

A fila ativa mantém mensagem, anexo, identificadores, caminho lógico, hash e vínculos.
O arquivo histórico v1 continua atendendo os documentos já indexados. A tarefa v2
agrupa no máximo 160 mensagens da mesma empresa em cada pacote privado. A lista
de IDs não duplica o histórico financeiro. O formato inclui um tamanho de quatro
bytes em big-endian, um diretório JSON UTF-8 e os XMLs originais concatenados.
A compactação GZIP preserva os bytes, inclusive a codificação original.

Em Caixa de Retornos, abra um resultado e use **Abrir XML** ou **Baixar XML
original**. A leitura só entrega o XML solicitado. O servidor valida o usuário,
a empresa, o perfil, a permissão sobre a mensagem e os hashes. O navegador
confere o hash novamente e exibe texto. A seção Arquivo histórico mostra o
andamento da fila ativa em separado. O processamento, o diagnóstico e a
consulta de glosas usam a mesma leitura. Ao integrar outro consumidor,
use readTissXml em vez de acessar o caminho lógico diretamente pelo Storage.

### Operação controlada

A migração não inicia tarefas. Apenas postgres pode criar o inventário em
private.medsync_xml_plan e acionar private.medsync_xml_tick com o ID da execução
e a URL conferida do próprio projeto. Uma agenda temporária, se usada, deve ter
o nome xml-pack- seguido do UUID da execução. Ela se encerra ao finalizar os lotes
ou atingir os limites de segurança. A tarefa ignora mensagens já inventariadas.
Acompanhe state, failure, verified_at e packed_at em medsync_tiss_xml_packs.
Para interromper novos envios, desative a agenda correspondente e deixe concluir
as requisições em curso. Não modifique as linhas do Storage por SQL.

A primeira fase mantém os objetos individuais. Antes de aprovar a substituição,
verifique o leitor implantado, teste o modo interno probe_xml_pack, confirme
as contagens e examine os eventuais bloqueios. Apenas uma aprovação explícita
de approved no conjunto examinado permite consolidar. Cada lote consolidado tem
dois objetos GZIP privados no mesmo bucket. Essa redundância não substitui
backup externo. O processo relê as duas cópias completas, valida todos os hashes
e compara as versões no Storage antes de remover as cópias individuais pela API.
Um objeto alterado bloqueia o lote. As operações de consolidação são retomáveis
após uma resposta parcial. Um XML pode ser extraído individualmente por
Baixar XML original. A leitura não reaplica guias, glosas ou pagamentos.
O tamanho dos pacotes não equivale à redução física do banco PostgreSQL.

### Compatibilidade das rotinas

Os dois inventários compartilham o bloqueio de planejamento. Um lote já reservado
para GZIP não volta a ser solicitado pela manutenção dos demonstrativos vazios.
Quando um arquivo já estava em transição durante a implantação, só se reconhece
a ausência do original com índice histórico arquivado, identificador da mesma
empresa, manifesto e objeto privado verificados, movimentação finalizada, hash
e caminho idênticos e ausência do XML individual. O leitor da fila também usa o
GZIP v1 quando uma mensagem copiada ou restaurada já possui XML verificado.

Cada plano representa uma fotografia da fila. Mensagens novas continuam
legíveis pelo caminho individual até serem incluídas em outro plano. Os dois
tipos de pacote podem conter uma mesma mensagem durante a transição. Considere
os identificadores distintos ao comparar totais e some os bytes das duas
réplicas ao medir o espaço de Storage efetivamente ocupado.

### Proteção da operação

A tarefa processa no máximo dois pacotes simultâneos por execução e cede
prioridade às consultas do aplicativo. Durante manutenção dos objetos,
bloqueios ou consultas demoradas, o despachante aguarda outro ciclo.
A conferência de tarefas em curso ocorre antes dessa pausa. Se uma resposta
expirar, confira o manifesto, as duas réplicas e a existência dos objetos
individuais. Quando o erro ocorrer depois da substituição, a nova verificação
deve passar pelo leitor e pelo fluxo de consolidação sem sobrescrever os
GZIP já verificados. Não marque um pacote como concluído manualmente.
