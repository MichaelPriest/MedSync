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
