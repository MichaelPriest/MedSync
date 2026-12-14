alter table private.tiss_xml_configuracoes enable row level security;
alter table private.tiss_xml_config_auditoria enable row level security;
revoke all on table private.tiss_xml_configuracoes from anon, authenticated;
revoke all on table private.tiss_xml_config_auditoria from anon, authenticated;
