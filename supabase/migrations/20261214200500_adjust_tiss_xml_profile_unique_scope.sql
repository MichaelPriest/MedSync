alter table private.tiss_xml_configuracoes drop constraint if exists tiss_xml_config_scope_unique;
alter table private.tiss_xml_configuracoes add constraint tiss_xml_config_scope_unique
  unique nulls not distinct (tenant_id,convenio_id,unidade_id,versao_tiss,tipo_guia,canal,nome,vigencia_inicio,vigencia_fim);
