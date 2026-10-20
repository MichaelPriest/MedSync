-- Otimiza índices de chaves estrangeiras e políticas RLS da estrutura física.
begin;

create index if not exists clinica_andares_created_by_idx on public.clinica_andares(created_by);
create index if not exists clinica_andares_predio_id_idx on public.clinica_andares(predio_id);
create index if not exists clinica_andares_unidade_id_idx on public.clinica_andares(unidade_id);

create index if not exists clinica_compra_cotacoes_compra_id_idx on public.clinica_compra_cotacoes(compra_id);
create index if not exists clinica_compra_cotacoes_fornecedor_id_idx on public.clinica_compra_cotacoes(fornecedor_id);
create index if not exists clinica_compra_cotacoes_registrada_por_idx on public.clinica_compra_cotacoes(registrada_por);
create index if not exists clinica_compra_eventos_ator_id_idx on public.clinica_compra_eventos(ator_id);
create index if not exists clinica_compra_eventos_compra_id_idx on public.clinica_compra_eventos(compra_id);
create index if not exists clinica_compra_itens_compra_id_idx on public.clinica_compra_itens(compra_id);
create index if not exists clinica_compra_itens_produto_id_idx on public.clinica_compra_itens(produto_id);

create index if not exists clinica_compras_aprovado_por_idx on public.clinica_compras(aprovado_por);
create index if not exists clinica_compras_created_by_idx on public.clinica_compras(created_by);
create index if not exists clinica_compras_financeiro_titulo_id_idx on public.clinica_compras(financeiro_titulo_id);
create index if not exists clinica_compras_fornecedor_id_idx on public.clinica_compras(fornecedor_id);
create index if not exists clinica_compras_unidade_id_idx on public.clinica_compras(unidade_id);

create index if not exists clinica_compras_alcadas_created_by_idx on public.clinica_compras_alcadas(created_by);
create index if not exists clinica_compras_alcadas_unidade_id_idx on public.clinica_compras_alcadas(unidade_id);
create index if not exists clinica_compras_alcadas_updated_by_idx on public.clinica_compras_alcadas(updated_by);
create index if not exists clinica_compras_alcadas_usuario_id_idx on public.clinica_compras_alcadas(usuario_id);

create index if not exists clinica_estoque_ajustes_produto_id_idx on public.clinica_estoque_ajustes(produto_id);
create index if not exists clinica_estoque_ajustes_unidade_id_idx on public.clinica_estoque_ajustes(unidade_id);
create index if not exists clinica_estoque_minimos_unidade_produto_id_idx on public.clinica_estoque_minimos_unidade(produto_id);
create index if not exists clinica_estoque_minimos_unidade_unidade_id_idx on public.clinica_estoque_minimos_unidade(unidade_id);

create index if not exists clinica_estoque_movimentos_created_by_idx on public.clinica_estoque_movimentos(created_by);
create index if not exists clinica_estoque_movimentos_produto_id_idx on public.clinica_estoque_movimentos(produto_id);
create index if not exists clinica_estoque_movimentos_unidade_id_idx on public.clinica_estoque_movimentos(unidade_id);
create index if not exists clinica_estoque_produtos_created_by_idx on public.clinica_estoque_produtos(created_by);
create index if not exists clinica_estoque_saldos_produto_id_idx on public.clinica_estoque_saldos(produto_id);
create index if not exists clinica_estoque_saldos_unidade_id_idx on public.clinica_estoque_saldos(unidade_id);
create index if not exists clinica_estoque_transferencia_itens_produto_id_idx on public.clinica_estoque_transferencia_itens(produto_id);
create index if not exists clinica_estoque_transferencia_itens_transferencia_id_idx on public.clinica_estoque_transferencia_itens(transferencia_id);
create index if not exists clinica_estoque_transferencias_created_by_idx on public.clinica_estoque_transferencias(created_by);
create index if not exists clinica_estoque_transferencias_destino_unidade_id_idx on public.clinica_estoque_transferencias(destino_unidade_id);
create index if not exists clinica_estoque_transferencias_origem_unidade_id_idx on public.clinica_estoque_transferencias(origem_unidade_id);
create index if not exists clinica_estoque_transferencias_recebido_por_idx on public.clinica_estoque_transferencias(recebido_por);
create index if not exists clinica_estoque_transferencias_tenant_id_idx on public.clinica_estoque_transferencias(tenant_id);
create index if not exists clinica_financeiro_auditoria_ator_id_idx on public.clinica_financeiro_auditoria(ator_id);
create index if not exists clinica_fornecedores_created_by_idx on public.clinica_fornecedores(created_by);
create index if not exists clinica_predios_created_by_idx on public.clinica_predios(created_by);
create index if not exists clinica_predios_unidade_id_idx on public.clinica_predios(unidade_id);
create index if not exists clinica_salas_andar_id_idx on public.clinica_salas(andar_id);
create index if not exists clinica_salas_created_by_idx on public.clinica_salas(created_by);
create index if not exists clinica_salas_setor_id_idx on public.clinica_salas(setor_id);
create index if not exists clinica_salas_unidade_id_idx on public.clinica_salas(unidade_id);
create index if not exists clinica_setores_fisicos_andar_id_idx on public.clinica_setores_fisicos(andar_id);
create index if not exists clinica_setores_fisicos_created_by_idx on public.clinica_setores_fisicos(created_by);
create index if not exists clinica_setores_fisicos_unidade_id_idx on public.clinica_setores_fisicos(unidade_id);
create index if not exists clinica_agenda_sala_id_idx on public.clinica_agenda(sala_id) where sala_id is not null;

-- Recria as políticas físicas com auth.uid() avaliado uma vez por consulta,
-- mantendo exatamente o mesmo isolamento por tenant e as mesmas permissões.
do $$
declare
  v_table text;
begin
  foreach v_table in array array['clinica_predios','clinica_andares','clinica_setores_fisicos','clinica_salas'] loop
    execute format('drop policy if exists %I on public.%I', v_table || '_select_tenant', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_insert_tenant', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_update_tenant', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_delete_tenant', v_table);

    execute format(
      'create policy %I on public.%I for select to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      v_table || '_select_tenant', v_table, v_table
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      v_table || '_insert_tenant', v_table, v_table
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id)) with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      v_table || '_update_tenant', v_table, v_table, v_table
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      v_table || '_delete_tenant', v_table, v_table
    );
  end loop;
end $$;

commit;
