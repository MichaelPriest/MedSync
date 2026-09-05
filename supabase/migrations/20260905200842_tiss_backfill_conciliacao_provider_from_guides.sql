with codigos as (
  select g.conciliacao_id,
         count(distinct regexp_replace(g.codigo_prestador_operadora,'\D','','g')) filter (where coalesce(g.codigo_prestador_operadora,'') <> '') as qtd_codigos,
         min(regexp_replace(g.codigo_prestador_operadora,'\D','','g')) filter (where coalesce(g.codigo_prestador_operadora,'') <> '') as codigo
  from public.guias_tiss g
  where g.conciliacao_id is not null
  group by g.conciliacao_id
), seguros as (
  select c.id, x.codigo
  from public.conciliacoes c
  join codigos x on x.conciliacao_id = c.id
  where x.qtd_codigos = 1
    and x.codigo is not null
    and coalesce(regexp_replace(c.codigo_prestador_operadora,'\D','','g'),'') = ''
)
update public.conciliacoes c
set codigo_prestador_operadora = s.codigo,
    updated_at = now()
from seguros s
where c.id = s.id;
