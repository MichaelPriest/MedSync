# Cópias compactadas do histórico TISS (piloto)

O objetivo é medir a viabilidade de arquivar respostas técnicas antigas mantendo os XMLs originais, os registros da fila e os registros dos anexos. A função interna `tiss-archive-pilot` aceita somente `copy_pilot`, `verify` e `check_restore` e valida a chave interna de sincronização pelo RPC existente. Não recebe IDs de tenant para exportação arbitrária, não transmite TISS e não altera documentos de origem.

- Até 40 itens por tipo de piloto, todos do mesmo tenant, anteriores a 30 dias, coletados automaticamente sem ação humana pendente; somente status processado ou demonstrativo ignorado classificado sem dados.
- O anexo precisa ser do mesmo tenant e caminho automático, sem vínculos clínicos/financeiros diretos, com hash SHA-256 e tamanho idênticos aos bytes originais.
- Arquivo JSON gzip v1 com registro completo de mensagem, registro completo do anexo, tipo do objeto e bytes XML base64. Bucket `medsync-tiss-archive` privado, não abrangido pelas políticas do bucket de anexos original.
- Após upload, a função baixa o objeto persistido, valida os hashes do contêiner e payload, descompacta e verifica o hash de cada XML. Só então grava manifesto com IDs, contagens e tamanhos em `medsync_tiss_archive_batches`, protegida por RLS e ACL de service role.
- As respostas da função contêm somente métricas e o identificador do lote. Uma segunda chamada por tipo revalida o piloto existente. Não há rotina automática ou modo de expurgo.

**Ainda não é arquivamento destrutivo.** O índice `medsync_tiss_archive_items` permite localizar cada mensagem usando a política de tenant da fila original. A Caixa de Retornos possui o modo Arquivo histórico e a função protegida `tiss-archive-read` verifica JWT, RLS e hashes antes de devolver os detalhes ou bytes do XML. A visualização do arquivo é somente leitura, sem reprocessamento. Os itens do piloto têm estado 'copiado', indicando que o original permanece disponível. Antes de retirar originais, ainda é necessário verificar toda a dependência de cada registro (inclusive metadados e chaves estrangeiras), implementar movimentação transacional e limitada, e validar a interface autenticada e a recuperação completa em ambiente isolado. Não remover objetos por SQL em `storage.objects`: utilizar API do Storage apenas após as salvaguardas.

Testes locais: `node --test tests/tissArchiveBundle.test.mjs`. Nenhum dado ou segredo real é incluído neste repositório.


## Recuperação e deduplicação (sem expurgo)
- A migração de recuperação acrescenta RPC com acesso exclusivo ao serviço interno. A função compara os tipos e a totalidade das colunas com a cópia, exige manifesto verificado, mesmo tenant/hash/IDs, e não substitui registros existentes divergentes.
- A função só reinsere os dois registros com IDs e status originais quando o índice está explicitamente no estado `arquivado` e ambos estão ausentes. Uma falha reverte a transação. O trigger rejeita nova inserção de hash histórico ainda arquivado.
- O helper verifica os hashes do gzip, payload e XML, restaura o caminho privado original sem sobrescrever, baixa novamente os bytes e só então conclui a restauração em SQL. Repetir a operação retorna o mesmo identificador.
- As duas rotas de persistência TISS consultam arquivos históricos em caso de ausência de retorno ativo. A restauração de uma resposta técnica não executa aplicação financeira nem muda seu estado de processamento.
- `check_restore` confere os registros de um lote e a integridade dos XMLs originais; não escreve ou exclui dados. A remoção de originais **continua desabilitada**: é necessária análise de referências, inclusive `demonstrativo_vazio_mensagem_id`, arrays de notificações e chaves estrangeiras.
- `TESTE_RESTAURACAO_SQL.sql` verifica restauração, idempotência e bloqueio de duplicação com dados sintéticos e rollback obrigatório. Testes de unitário: `node --test tests/tissArchiveRecovery.test.mjs tests/tissArchiveBundle.test.mjs tests/tissArchiveRead.test.mjs tests/tissQueuePersistence.test.mjs`.
