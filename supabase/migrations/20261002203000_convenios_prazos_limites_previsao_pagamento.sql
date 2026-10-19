-- Prazos e limites contratuais compartilhados no cadastro geral de convênios.
-- A previsão de pagamento das novas conciliações é preenchida automaticamente
-- quando o convênio possui prazo_pagamento_dias configurado.

alter table public.convenios
  add column if not exists prazo_pagamento_dias integer,
  add column if not exists prazo_faturamento_dias integer,
  add column if not exists prazo_recurso_glosa_dias integer,
  add column if not exists tolerancia_atraso_dias integer not null default 0,
  add column if not exists limite_glosa_percentual numeric(5,2),
  add column if not exists limite_diferenca_pagamento_percentual numeric(5,2);

do $$
begin
  if not exists (select 1 from pg_constraint where conname='convenios_prazo_pagamento_dias_check') then
    alter table public.convenios add constraint convenios_prazo_pagamento_dias_check
      check (prazo_pagamento_dias is null or prazo_pagamento_dias between 0 and 3650);
  end if;
  if not exists (select 1 from pg_constraint where conname='convenios_prazo_faturamento_dias_check') then
    alter table public.convenios add constraint convenios_prazo_faturamento_dias_check
      check (prazo_faturamento_dias is null or prazo_faturamento_dias between 0 and 3650);
  end if;
  if not exists (select 1 from pg_constraint where conname='convenios_prazo_recurso_glosa_dias_check') then
    alter table public.convenios add constraint convenios_prazo_recurso_glosa_dias_check
      check (prazo_recurso_glosa_dias is null or prazo_recurso_glosa_dias between 0 and 3650);
  end if;
  if not exists (select 1 from pg_constraint where conname='convenios_tolerancia_atraso_dias_check') then
    alter table public.convenios add constraint convenios_tolerancia_atraso_dias_check
      check (tolerancia_atraso_dias between 0 and 3650);
  end if;
  if not exists (select 1 from pg_constraint where conname='convenios_limite_glosa_percentual_check') then
    alter table public.convenios add constraint convenios_limite_glosa_percentual_check
      check (limite_glosa_percentual is null or limite_glosa_percentual between 0 and 100);
  end if;
  if not exists (select 1 from pg_constraint where conname='convenios_limite_diferenca_pagamento_percentual_check') then
    alter table public.convenios add constraint convenios_limite_diferenca_pagamento_percentual_check
      check (limite_diferenca_pagamento_percentual is null or limite_diferenca_pagamento_percentual between 0 and 100);
  end if;
end
$$;

update public.convenios c
set prazo_pagamento_dias = coalesce(c.prazo_pagamento_dias, cfg.prazo_pagamento_dias),
    prazo_faturamento_dias = coalesce(c.prazo_faturamento_dias, cfg.prazo_faturamento_dias),
    prazo_recurso_glosa_dias = coalesce(c.prazo_recurso_glosa_dias, cfg.prazo_recurso_glosa_dias)
from public.clinica_convenio_configuracoes cfg
where cfg.convenio_id=c.id
  and cfg.tenant_id=c.tenant_id
  and (
    c.prazo_pagamento_dias is null
    or c.prazo_faturamento_dias is null
    or c.prazo_recurso_glosa_dias is null
  );

create or replace function public.conciliacao_aplicar_regras_convenio()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_convenio public.convenios%rowtype;
  v_base date;
  v_recalcular boolean := false;
  v_origem_anterior text;
begin
  if new.convenio_id is null or new.tenant_id is null then return new; end if;

  select * into v_convenio
  from public.convenios c
  where c.id=new.convenio_id and c.tenant_id=new.tenant_id;

  if not found then return new; end if;

  v_base := coalesce(new.data_processamento, new.data_protocolo, new.data_competencia, current_date);

  if tg_op='INSERT' then
    v_recalcular := new.data_pagamento is null and coalesce(v_convenio.prazo_pagamento_dias,0) > 0;
  else
    v_origem_anterior := coalesce(old.metadata->>'previsao_pagamento_origem','');
    if new.data_pagamento is distinct from old.data_pagamento then
      if new.data_pagamento is not null then
        new.metadata := coalesce(new.metadata,'{}'::jsonb)
          || jsonb_build_object('previsao_pagamento_origem','manual');
      end if;
    elsif (new.convenio_id is distinct from old.convenio_id
       or new.data_processamento is distinct from old.data_processamento
       or new.data_protocolo is distinct from old.data_protocolo)
      and (new.data_pagamento is null or v_origem_anterior='convenio_automatico') then
      v_recalcular := coalesce(v_convenio.prazo_pagamento_dias,0) > 0;
    end if;
  end if;

  if v_recalcular then
    new.data_pagamento := v_base + v_convenio.prazo_pagamento_dias;
    new.metadata := coalesce(new.metadata,'{}'::jsonb)
      || jsonb_build_object(
        'previsao_pagamento_origem','convenio_automatico',
        'previsao_pagamento_base',v_base,
        'previsao_pagamento_prazo_dias',v_convenio.prazo_pagamento_dias
      );
  end if;

  new.metadata := coalesce(new.metadata,'{}'::jsonb)
    || jsonb_build_object(
      'regras_convenio_snapshot',
      jsonb_build_object(
        'prazo_pagamento_dias', v_convenio.prazo_pagamento_dias,
        'prazo_faturamento_dias', v_convenio.prazo_faturamento_dias,
        'prazo_recurso_glosa_dias', v_convenio.prazo_recurso_glosa_dias,
        'tolerancia_atraso_dias', v_convenio.tolerancia_atraso_dias,
        'limite_glosa_percentual', v_convenio.limite_glosa_percentual,
        'limite_diferenca_pagamento_percentual', v_convenio.limite_diferenca_pagamento_percentual,
        'capturado_em', now()
      )
    );

  return new;
end
$$;

drop trigger if exists trg_conciliacao_aplicar_regras_convenio on public.conciliacoes;
create trigger trg_conciliacao_aplicar_regras_convenio
before insert or update of convenio_id, data_processamento, data_protocolo, data_pagamento
on public.conciliacoes
for each row execute function public.conciliacao_aplicar_regras_convenio();

revoke all on function public.conciliacao_aplicar_regras_convenio()
from public, anon, authenticated;
