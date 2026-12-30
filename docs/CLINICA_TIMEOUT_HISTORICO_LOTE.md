# Correção do timeout do histórico de Lotes TISS

Em 30/12/2026 os logs do Primary mostraram SQLSTATE 57014 ao consultar
tiss_mensagens_recebidas por tenant, metadata.clinica_lote_id e storage_path.
A consulta PostgREST parametrizava a chave JSON e o plano genérico não usava
o índice funcional existente. Sob RLS, o plano também fazia varredura
sequencial: check_tenant_access(tenant_id) consultava o perfil por linha.

A migration 20261230174013 cria uma RPC de leitura SECURITY INVOKER com
chave literal, tenant e unidade verificados e acesso apenas authenticated.
A migration 20261230174117 mantém a mesma semântica da política SELECT,
mas avalia auth.uid() e get_current_tenant_id() uma vez por consulta.
Não altera registros, não aumenta timeout, não desabilita RLS e não faz
transmissão TISS. Ambas as migrations foram aplicadas no Primary antes
da mudança de frontend.

Validação SQL com role authenticated e contexto de perfil autorizado:
4 retornos em 18.075 s antes da otimização da política e 0.865 s depois.
A consulta direta original após a correção demorou 0.793 s (mesmos 4
retornos). A varredura sob RLS ainda existe; estes tempos são de uma amostra
e não garantem latência idêntica sob carga. Com tenant/lote inválidos e
perfil de outra unidade, a RPC retornou zero registros. Anon sem EXECUTE.
Nenhum dado retornado fora do escopo. Verificar novos logs após deploy.
