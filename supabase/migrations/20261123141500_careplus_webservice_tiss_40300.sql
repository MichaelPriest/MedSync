-- Care Plus TISS 4.03.00: sete endpoints recebidos do prestador.
-- NÃO cadastrar senha criptografada/MD5, login, certificados ou outros segredos no Git.
-- A integração é criada INATIVA e sem sincronização automática.
-- O canal clínico portal_xml existente permanece inalterado até teste autenticado.
alter table public.convenios_integracao
  drop constraint if exists convenios_integracao_provider_check;

alter table public.convenios_integracao
  add constraint convenios_integracao_provider_check
    check (upper(integration_provider) in ('DIRECT','ORIZON','SULAMERICA','CAREPLUS'));

insert into public.convenios_integracao (
  convenio_id,url_base,url_lote_anexo,url_lote_guias,url_status_protocolo,
  url_cancelamento,url_solicitacao_demonstrativo,url_recurso_glosa,url_status_recurso_glosa,
  integration_provider,integration_environment,versao_padrao,versoes_aceitas,
  auth_type,basic_auth_mode,ativo,sincronizacao_automatica,timeout_segundos,updated_at
)
select c.id,
  'https://ws.careplus.com.br/tiss3/',
  'https://ws.careplus.com.br/tiss3/tissLoteAnexoV4_03_00.svc',
  'https://ws.careplus.com.br/tiss3/tissLoteGuiasV4_03_00.svc',
  'https://ws.careplus.com.br/tiss3/tissSolicitacaoStatusProtocoloV4_03_00.svc',
  'https://ws.careplus.com.br/tiss3/tissCancelaGuiaV4_03_00.svc',
  'https://ws.careplus.com.br/tiss3/tissSolicitacaoDemonstrativoRetornoV4_03_00.svc',
  'https://ws.careplus.com.br/tiss3/tissRecursoGlosaV4_03_00.svc',
  'https://ws.careplus.com.br/tiss3/tissSolicitacaoStatusRecursoGlosaV4_03_00.svc',
  'CAREPLUS','PRODUCTION','4.03.00',array['4.03.00']::text[],
  'BASIC','TISS_HEADER',false,false,60,now()
from public.convenios c
where regexp_replace(coalesce(c.registro_ans,c.codigo_ans,''),'[^0-9]','','g')='379956'
  and upper(c.nome) like '%CARE PLUS%'
on conflict (convenio_id) do nothing;

comment on constraint convenios_integracao_provider_check on public.convenios_integracao
  is 'Providers TISS controlados: DIRECT, ORIZON, SULAMERICA, CAREPLUS.';
