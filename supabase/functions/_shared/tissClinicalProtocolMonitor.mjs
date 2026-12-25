// Fail-closed prerequisites for potential clinical protocol polling.
// A successful diagnosis is not authorization to contact an operator.
const trim=v=>String(v??'').trim()
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v)
const terminal=new Set(['4','6','7','9'])
const supported=new Set(['4.01.00','4.02.00','4.03.00'])
const ok=()=>null
export const protocolMonitorReadinessLabels=Object.freeze({
 LOTE_FORA_DO_ESCOPO:'Lote sem unidade, convênio ou organização confirmada.',
 SITUACAO_INCOMPATIVEL:'Somente lote protocolado pode entrar na futura fila automática.',
 RESULTADO_INCERTO:'Tentativa anterior incerta; recuperar recibo antes de prosseguir.',
 PROTOCOLO_AUSENTE:'Protocolo ou número do lote ausente.',
 VERSAO_INDISPONIVEL:'Versão histórica sem suporte XSD confirmado.',
 SEM_RECIBO:'Recibo eletrônico validado não localizado.',
 RECIBO_DIVERGENTE:'Recibo arquivado não corresponde ao lote, protocolo, versão ou unidade.',
 SEM_IDENTIDADE_HISTORICA:'Recibo sem evidência de ambiente e identidade técnica; conferência manual necessária.',
 CONSULTA_TERMINAL:'Última consulta validada já possui situação terminal.',
 STATUS_DIVERGENTE:'Última consulta possui identificação ou situação incompatível.',
 INTEGRACAO_INATIVA:'Integração ativa e versão histórica precisam ser confirmadas.',
 CANAL_INCOMPATIVEL:'Canal WebService explícito não confirmado.',
 AMBIENTE_DIVERGENTE:'Ambiente atual diferente do envio original.',
 PRESTADOR_DIVERGENTE:'Identidade técnica atual diferente da registrada.',
 ENDPOINT_INCOMPATIVEL:'Endpoint de status explícito, HTTPS e compatível não confirmado.',
 COMPOSICAO_DIVERGENTE:'Não foi possível confirmar a composição do lote e a conciliação.',
 ARQUIVO_INCOMPATIVEL:'Recibo original indisponível ou não corresponde à composição e à operadora.',
 XSD_INCOMPATIVEL:'Consulta sintética local não passou pela validação XSD.',
 CONSULTA_INDISPONIVEL:'Não foi possível concluir a conferência de leitura.',
})
export function avaliarLoteMonitoramento(lote,escopo) {
 if(!trim(escopo?.tenant_id)||!trim(escopo?.convenio_id)||!trim(escopo?.unidade_id)||!trim(lote?.id)||lote.tenant_id!==escopo.tenant_id||lote.convenio_id!==escopo.convenio_id||lote.unidade_id!==escopo.unidade_id)return 'LOTE_FORA_DO_ESCOPO'
 const tentativa=lote.metadata?.envio_webservice
 if(tentativa?.estado==='resultado_incerto')return 'RESULTADO_INCERTO'
 if(lote.status!=='protocolado')return 'SITUACAO_INCOMPATIVEL'
 if(!trim(lote.protocolo)||!trim(lote.numero_lote))return 'PROTOCOLO_AUSENTE'
 if(!supported.has(lote.versao_tiss))return 'VERSAO_INDISPONIVEL'
 const recibo=lote.resposta_tiss?.recibo_lote
 if(tentativa?.estado!=='recibo_validado'||tentativa?.recuperado_manualmente===true||!trim(recibo?.mensagem_tiss_id)||recibo.validado_xsd!==true)return 'SEM_RECIBO'
 if(recibo.protocolo!==lote.protocolo||recibo.numero_lote!==lote.numero_lote||recibo.alteracao_financeira!==false||!Number.isInteger(recibo.quantidade_guias)||recibo.quantidade_guias<1||recibo.quantidade_guias>100)return 'RECIBO_DIVERGENTE'
 const status=lote.resposta_tiss?.status_protocolo
 if(status?.validado_xsd===true){
  if(status.protocolo!==lote.protocolo||status.numero_lote!==lote.numero_lote||!['1','2','3','4','5','6','7','8','9','10'].includes(status.situacao)||status.terminal!==terminal.has(status.situacao))return 'STATUS_DIVERGENTE'
  if(status.terminal)return 'CONSULTA_TERMINAL'
 }
 return ok()
}
export function avaliarReciboMonitoramento(lote,recibo) {
 const m=recibo?.metadata
 if(!recibo||recibo.id!==lote.resposta_tiss?.recibo_lote?.mensagem_tiss_id||recibo.tenant_id!==lote.tenant_id||recibo.convenio_id!==lote.convenio_id||recibo.numero_protocolo!==lote.protocolo||recibo.versao_tiss!==lote.versao_tiss||recibo.tipo_mensagem!=='RETORNO_TECNICO_INFORMATIVO'||m?.contexto!=='clinica'||m?.recibo_lote!==true||m?.clinica_lote_id!==lote.id||m?.clinica_numero_lote!==lote.numero_lote||m?.unidade_id!==lote.unidade_id||m?.origem_recebimento!=='webservice')return 'RECIBO_DIVERGENTE'
 if(!['HOMOLOG','PRODUCTION'].includes(m.ambiente)||!sha(m.identidade_prestador_sha256))return 'SEM_IDENTIDADE_HISTORICA'
 return ok()
}
export function endpointStatusMonitoramento(base,explicit,resolved) {
 try {
  if(!trim(explicit)||trim(explicit).startsWith('//')||/[\\?#]/.test(explicit))return null
  const root=new URL(base)
  if(root.protocol!=='https:'||root.username||root.password||root.hash||root.search)return null
  const resolve=v=>new URL(v,root.href.endsWith('/')?root.href:root.href+'/')
  const candidate=resolve(explicit),effective=resolve(resolved)
  if(candidate.protocol!=='https:'||candidate.origin!==root.origin||candidate.username||candidate.password||candidate.search||candidate.hash||candidate.pathname==='/'||candidate.href!==effective.href)return null
  return candidate.href
 }catch{return null}
}
export function avaliarConfiguracaoMonitoramento({lote,recibo,config,canal,identidade,endpoint}) {
 if(config?.ativo!==true||config.versao_padrao!==lote.versao_tiss||(Array.isArray(config.versoes_aceitas)&&!config.versoes_aceitas.includes(lote.versao_tiss)))return 'INTEGRACAO_INATIVA'
 if(canal!=='webservice')return 'CANAL_INCOMPATIVEL'
 if(config.integration_environment!==recibo.metadata.ambiente)return 'AMBIENTE_DIVERGENTE'
 if(!sha(identidade)||identidade!==recibo.metadata.identidade_prestador_sha256)return 'PRESTADOR_DIVERGENTE'
 if(!endpointStatusMonitoramento(config.url_base,config.url_status_protocolo,endpoint))return 'ENDPOINT_INCOMPATIVEL'
 return ok()
}
export function resultadoDiagnosticoMonitoramento(codigo=null) {
 return { apto_tecnicamente:codigo===null, codigo:codigo||'APTO_TECNICAMENTE',
  mensagem:codigo?protocolMonitorReadinessLabels[codigo]||protocolMonitorReadinessLabels.CONSULTA_INDISPONIVEL:'Conferências locais concluídas. Ainda depende de homologação e liberação específica.',
  monitoramento_habilitado:false, transmitido:false, alteracao_financeira:false, modo:'diagnostico_local' }
}
