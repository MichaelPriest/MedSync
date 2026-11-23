// Endpoints fornecidos pelo prestador para Care Plus - TISS 4.03.00.
// O endereço informado é de produção; NÃO temos endpoint de homologação.
// Credenciais são configuradas separadamente no backend e nunca são embutidas aqui.
const trim = (value: unknown) => String(value ?? '').trim()
const upper = (value: unknown) => trim(value).toUpperCase()

export type CarePlusEndpointKind =
  | 'lote_anexo'
  | 'lote_guias'
  | 'status_protocolo'
  | 'cancelamento'
  | 'solicitacao_demonstrativo'
  | 'recurso_glosa'
  | 'status_recurso_glosa'

const BASE = 'https://ws.careplus.com.br/tiss3/'
export const CARE_PLUS_ENDPOINTS_40300: Readonly<Record<CarePlusEndpointKind,string>> = Object.freeze({
  lote_anexo: BASE + 'tissLoteAnexoV4_03_00.svc',
  lote_guias: BASE + 'tissLoteGuiasV4_03_00.svc',
  status_protocolo: BASE + 'tissSolicitacaoStatusProtocoloV4_03_00.svc',
  cancelamento: BASE + 'tissCancelaGuiaV4_03_00.svc',
  solicitacao_demonstrativo: BASE + 'tissSolicitacaoDemonstrativoRetornoV4_03_00.svc',
  recurso_glosa: BASE + 'tissRecursoGlosaV4_03_00.svc',
  status_recurso_glosa: BASE + 'tissSolicitacaoStatusRecursoGlosaV4_03_00.svc',
})

export const isCarePlusProvider = (config: any) => {
  if (['CAREPLUS','CARE_PLUS'].includes(upper(config?.integration_provider))) return true
  return [config?.url_base,config?.url_lote_guias,config?.url_status_protocolo]
    .some((item) => {
      try { return new URL(trim(item)).hostname.toLowerCase() === 'ws.careplus.com.br' }
      catch { return false }
    })
}

export const isManagedCarePlusEndpoint = (value: unknown) => {
  try {
    const url = new URL(trim(value))
    return url.protocol === 'https:' && url.hostname.toLowerCase() === 'ws.careplus.com.br'
  } catch { return false }
}

export const carePlusEndpointPreset = (
  versionInput: unknown,
  environmentInput: unknown,
  kind: CarePlusEndpointKind,
) => {
  if (trim(versionInput) !== '4.03.00') {
    throw Object.assign(new Error('Os endpoints Care Plus fornecidos são exclusivos do TISS 4.03.00.'), { status: 400 })
  }
  if (upper(environmentInput) !== 'PRODUCTION') {
    throw Object.assign(new Error('A Care Plus forneceu somente endpoints de produção. Homologação não está configurada.'), { status: 400 })
  }
  const url = CARE_PLUS_ENDPOINTS_40300[kind]
  if (!url) throw Object.assign(new Error('Operação não documentada para a Care Plus.'), { status: 400 })
  return url
}

export const carePlusBaseUrl = () => BASE
