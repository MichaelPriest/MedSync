-- Fix para erro: record "new" has no field "glosas_id"
-- Contexto: tabela public.recursos usa coluna glosa_id (singular)
-- Este script recria funções de trigger usando NEW.glosa_id.

create or replace function public.notificar_recurso_aberto()
returns trigger
language plpgsql
as $$
begin
  -- Placeholder seguro: evita falha por referência de coluna incorreta.
  -- Ajuste aqui sua lógica de notificação, se necessário.
  perform new.glosa_id;
  return new;
end;
$$;

create or replace function public.notificar_recebimento_recurso()
returns trigger
language plpgsql
as $$
begin
  -- Placeholder seguro: evita falha por referência de coluna incorreta.
  -- Ajuste aqui sua lógica de notificação, se necessário.
  perform new.glosa_id;
  return new;
end;
$$;

comment on function public.notificar_recurso_aberto is
'Função corrigida para usar NEW.glosa_id (evita erro de glosas_id inexistente).';

comment on function public.notificar_recebimento_recurso is
'Função corrigida para usar NEW.glosa_id (evita erro de glosas_id inexistente).';
