-- Regras contratuais podem variar por unidade para o mesmo convênio.
-- NULL no vínculo herda a configuração padrão cadastrada em public.convenios.

alter table public.convenios_unidades
  add column if not exists faturamento_minimo_mensal numeric,
  add column if not exists procedimentos_fora_faturamento_minimo text[];

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'convenios_unidades_faturamento_minimo_mensal_check'
  ) then
    alter table public.convenios_unidades
      add constraint convenios_unidades_faturamento_minimo_mensal_check
      check (faturamento_minimo_mensal is null or faturamento_minimo_mensal >= 0);
  end if;
end $$;

comment on column public.convenios_unidades.faturamento_minimo_mensal is
  'Override por unidade do faturamento mínimo mensal; null herda o valor padrão do convênio.';
comment on column public.convenios_unidades.procedimentos_fora_faturamento_minimo is
  'Override por unidade dos procedimentos fora do mínimo; null herda a lista padrão do convênio.';

-- Unimed Salto/Itu - regras específicas do tenant Bloomy.
update public.convenios_unidades cu
set faturamento_minimo_mensal = 200000
from public.unidades u, public.convenios c
where u.id = cu.unidade_id
  and c.id = cu.convenio_id
  and u.tenant_id = cu.tenant_id
  and c.tenant_id = cu.tenant_id
  and regexp_replace(coalesce(c.cnpj, ''), '[^0-9]', '', 'g') = '58837188000107'
  and regexp_replace(coalesce(u.cnpj, ''), '[^0-9]', '', 'g') = '20384928000558';

update public.convenios_unidades cu
set faturamento_minimo_mensal = 400000
from public.unidades u, public.convenios c
where u.id = cu.unidade_id
  and c.id = cu.convenio_id
  and u.tenant_id = cu.tenant_id
  and c.tenant_id = cu.tenant_id
  and regexp_replace(coalesce(c.cnpj, ''), '[^0-9]', '', 'g') = '58837188000107'
  and regexp_replace(coalesce(u.cnpj, ''), '[^0-9]', '', 'g') = '20384928000396';


-- O snapshot persistido na conciliação também deve refletir o override da unidade.
create or replace function public.conciliacao_aplicar_regras_convenio()
returns trigger
language plpgsql
set search_path to 'public', 'pg_catalog'
as $function$
declare
  v_convenio public.convenios%rowtype;
  v_unidade public.convenios_unidades%rowtype;
  v_base date;
  v_recalcular boolean := false;
  v_origem_anterior text;
  v_minimo numeric;
  v_procedimentos text[];
  v_minimo_origem text := 'convenio';
  v_procedimentos_origem text := 'convenio';
begin
  if new.convenio_id is null or new.tenant_id is null then return new; end if;

  select * into v_convenio
  from public.convenios c
  where c.id=new.convenio_id and c.tenant_id=new.tenant_id;

  if not found then return new; end if;

  if new.unidade_id is not null then
    select * into v_unidade
    from public.convenios_unidades cu
    where cu.tenant_id=new.tenant_id
      and cu.convenio_id=new.convenio_id
      and cu.unidade_id=new.unidade_id
    limit 1;
  end if;

  v_minimo := v_convenio.faturamento_minimo_mensal;
  v_procedimentos := v_convenio.procedimentos_fora_faturamento_minimo;

  if v_unidade.faturamento_minimo_mensal is not null then
    v_minimo := v_unidade.faturamento_minimo_mensal;
    v_minimo_origem := 'unidade';
  end if;

  if v_unidade.procedimentos_fora_faturamento_minimo is not null then
    v_procedimentos := v_unidade.procedimentos_fora_faturamento_minimo;
    v_procedimentos_origem := 'unidade';
  end if;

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
       or new.unidade_id is distinct from old.unidade_id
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
        'convenio_id', v_convenio.id,
        'unidade_id', new.unidade_id,
        'prazo_pagamento_dias', v_convenio.prazo_pagamento_dias,
        'prazo_faturamento_dias', v_convenio.prazo_faturamento_dias,
        'prazo_recurso_glosa_dias', v_convenio.prazo_recurso_glosa_dias,
        'tolerancia_atraso_dias', v_convenio.tolerancia_atraso_dias,
        'limite_glosa_percentual', v_convenio.limite_glosa_percentual,
        'limite_diferenca_pagamento_percentual', v_convenio.limite_diferenca_pagamento_percentual,
        'faturamento_minimo_mensal', v_minimo,
        'faturamento_minimo_origem', v_minimo_origem,
        'procedimentos_fora_faturamento_minimo', coalesce(to_jsonb(v_procedimentos), '[]'::jsonb),
        'procedimentos_fora_minimo_origem', v_procedimentos_origem,
        'capturado_em', now()
      )
    );

  return new;
end
$function$;
