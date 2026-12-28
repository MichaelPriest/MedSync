import { supabase } from '../lib/supabase/client'
import { tissFunctionError } from '../utils/tissFunctionError.js'

export const TISS_STATUS_LABELS = Object.freeze({
  pendente: 'Pendente', processando: 'Processando', processado: 'Processado', ignorado: 'Ignorado', erro: 'Erro',
})

export const TISS_CLASSIFICACAO_LABELS = Object.freeze({
  financeiro_valido: 'Retorno financeiro válido',
  tecnico_informativo: 'Retorno técnico / informativo',
  sem_dados: 'Nenhum dado disponível',
  erro_operadora: 'Erro da operadora',
  revisao: 'Exige revisão',
})

export const TISS_TIPO_LABELS = Object.freeze({
  DEMONSTRATIVO_ANALISE_CONTA: 'Demonstrativo de Análise / Glosas',
  DEMONSTRATIVO_PAGAMENTO: 'Demonstrativo de Pagamento',
  DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO: 'Demonstrativo de Pagamento Odontológico',
  SITUACAO_DEMONSTRATIVO_RETORNO: 'Situação do Demonstrativo de Retorno',
  STATUS_PROTOCOLO: 'Consulta de Situação do Protocolo',
  RETORNO_RECURSO_GLOSA: 'Retorno de Recurso de Glosa',
  STATUS_RECURSO_GLOSA: 'Status de Recurso de Glosa',
  RETORNO_TECNICO_INFORMATIVO: 'Recibo / retorno operacional TISS',
  ERRO_NEGOCIO: 'Erro de negócio da operadora',
  RECURSO_GLOSA: 'Recurso de Glosa',
  DEMONSTRATIVOS_RETORNO: 'Demonstrativos de Retorno',
  DESCONHECIDO: 'Mensagem não classificada',
})

const BASE_SELECT = `
  id, tenant_id, convenio_id, conciliacao_id, origem, tipo_mensagem, versao_tiss,
  numero_protocolo, numero_demonstrativo, hash_sha256, storage_path, status_processamento,
  tentativas, recebido_em, processado_em, erro_processamento, metadata, created_at, updated_at,
  convenios ( id, nome, registro_ans, codigo_ans ),
  conciliacoes ( id, numero_lote, protocolo, status )
`

const texto = (value) => String(value ?? '').trim()

const ehRegistroTesteIgnorado = (item = {}) => {
  const metadata = item.metadata || {}
  return metadata.registro_teste === true || String(metadata.classificacao_retorno || '') === 'teste_ignorado'
}

const ehRetornoOrfaoSemReferencia = (item = {}) => (
  !texto(item.numero_protocolo) &&
  !texto(item.numero_demonstrativo) &&
  !texto(item.conciliacao_id)
)

const exigeAcaoHumana = (item = {}) => {
  const metadata = item.metadata || {}
  const classificacao = String(metadata.classificacao_retorno || '')
  if (metadata.requer_acao_humana === true) return true
  // Retornos financeiros pedidos manualmente não passam pelo worker automático.
  // Enquanto estiverem pendentes, precisam continuar visíveis para processamento,
  // mesmo quando a operadora não repete protocolo/demonstrativo no envelope.
  if (item.status_processamento === 'pendente' && classificacao === 'financeiro_valido') return true
  // Respostas técnicas órfãs não têm como ser trabalhadas na fila operacional.
  // Continuam preservadas na Auditoria técnica, mas não voltam a poluir Ação necessária.
  if (ehRetornoOrfaoSemReferencia(item)) return false
  if (item.status_processamento === 'erro' && classificacao !== 'erro_operadora') return true
  if (classificacao) return false
  return ['pendente', 'erro'].includes(item.status_processamento)
}

export async function listarMensagensTiss({ tenantId, limit = 100, modo = 'acao', pagina = 0, comPaginacao = false } = {}) {
  if (!tenantId) return comPaginacao ? { registros: [], temProxima: false } : []
  // A tabela possui dezenas de milhares de retornos. Filtrar no PostgreSQL
  // ANTES da paginação: buscar apenas os últimos retornos de qualquer status
  // escondia as pendências antigas e podia exceder o statement_timeout.
  const tamanho = Math.max(1, Math.min(100, Math.floor(Number(limit) || 100)))
  const indice = Math.max(0, Math.floor(Number(pagina) || 0))
  if (modo === 'arquivo') {
    const { data, error } = await supabase.from('medsync_tiss_archive_items')
      .select('id:message_id,tenant_id,convenio_id,tipo_mensagem,status_processamento,versao_tiss,numero_protocolo,numero_demonstrativo,hash_sha256,recebido_em,processado_em,classificacao_retorno,arquivo_estado')
      .eq('tenant_id', tenantId).order('recebido_em', { ascending: false })
      .order('message_id', { ascending: false }).range(indice * tamanho, (indice + 1) * tamanho - 1)
    if (error) throw error
    const ids = [...new Set((data || []).map(item => item.convenio_id).filter(Boolean))]
    const operadoras = ids.length ? await supabase.from('convenios').select('id,nome,registro_ans,codigo_ans').in('id', ids) : { data: [] }
    const nomes = new Map((operadoras.data || []).map(item => [item.id, item]))
    const registros = (data || []).map(item => ({
      ...item, convenios: nomes.get(item.convenio_id) || null,
      metadata: { classificacao_retorno: item.classificacao_retorno, requer_acao_humana: false },
      arquivo_historico: true,
    }))
    return comPaginacao ? { registros, temProxima: registros.length === tamanho } : registros
  }
  let query = supabase.from('tiss_mensagens_recebidas')
    .select(BASE_SELECT)
    .eq('tenant_id', tenantId)
  if (modo !== 'auditoria') {
    // O worker registra revisão operacional como pendente ou erro. Mensagens
    // processadas e ignoradas continuam acessíveis em Auditoria técnica.
    query = query.in('status_processamento', ['pendente', 'erro'])
  }
  const { data, error } = await query
    .order('recebido_em', { ascending: false })
    .order('id', { ascending: false })
    .range(indice * tamanho, (indice + 1) * tamanho - 1)
  if (error) throw error
  const rows = (data || []).filter((item) => !ehRegistroTesteIgnorado(item))
  const registros = modo === 'auditoria' ? rows : rows.filter(exigeAcaoHumana)
  // A página bruta pode estar cheia mesmo que nenhuma linha passe no filtro local.
  return comPaginacao ? { registros, temProxima: (data || []).length === tamanho } : registros
}

async function consultarArquivoTiss(id, tenantId, mode) {
  const { data, error } = await supabase.functions.invoke('tiss-archive-read', { body: { mode, message_id: id, tenant_id: tenantId } })
  if (error) throw await tissFunctionError(error)
  if (!data?.success) throw new Error(data?.error || 'Não foi possível acessar o arquivo histórico.')
  return data
}

export async function obterMensagemTiss(id, tenantId, { arquivo = false } = {}) {
  if (!id || !tenantId) throw new Error('Mensagem TISS inválida.')
  if (arquivo) return (await consultarArquivoTiss(id, tenantId, 'message')).mensagem
  const { data, error } = await supabase.from('tiss_mensagens_recebidas').select(BASE_SELECT).eq('id', id).eq('tenant_id', tenantId).single()
  if (error?.code === 'PGRST116') return (await consultarArquivoTiss(id, tenantId, 'message')).mensagem
  if (error) throw error
  return data
}

// Read just this XML, whether the message is live, in the historical index or
// still being migrated. Never expose the pack or a signed URL for other XMLs.
export async function abrirXmlMensagemTiss(mensagem) {
  if (!mensagem?.id || !mensagem.tenant_id) throw new Error('Mensagem TISS inválida.')
  const arquivo = mensagem.arquivo_historico
    ? await consultarArquivoTiss(mensagem.id, mensagem.tenant_id, 'xml')
    : await consultarArquivoTiss(mensagem.id, mensagem.tenant_id, 'live_xml')
  const bytes = Uint8Array.from(atob(arquivo.xml_base64), value => value.charCodeAt(0))
  if (bytes.length !== arquivo.xml_bytes || arquivo.sha256 !== mensagem.hash_sha256) {
    throw new Error('O XML não corresponde ao retorno selecionado.')
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hash = Array.from(digest, value => value.toString(16).padStart(2, '0')).join('')
  if (hash !== arquivo.sha256) throw new Error('Falha na verificação do XML.')
  return { bytes, origem: arquivo.source || 'historico' }
}

export async function baixarXmlMensagemTiss(mensagem) {
  const { bytes } = await abrirXmlMensagemTiss(mensagem)
  const data = new Blob([bytes], { type: 'application/octet-stream' })
  const nome = `tiss_${String(mensagem.tipo_mensagem || 'retorno').toLowerCase()}_${String(mensagem.id).slice(0, 8)}.xml`
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export async function processarMensagemTiss({ mensagemId }) {
  if (!mensagemId) throw new Error('Mensagem TISS não informada.')
  const { data, error } = await supabase.functions.invoke('processar-tiss-retorno', { body: { mensagem_id: mensagemId } })
  if (error) throw await tissFunctionError(error)
  if (!data?.success) throw new Error(data?.error || 'Não foi possível processar o retorno TISS.')
  return data.data
}

export async function solicitarReprocessamentoMensagemTiss({ mensagemId, convenioId }) {
  const { data, error } = await supabase.functions.invoke('integracao-tiss', {
    body: { acao: 'reprocessar_mensagem_tiss', mensagem_id: mensagemId, convenio_id: convenioId },
  })
  if (error) throw await tissFunctionError(error)
  if (!data?.success) throw new Error(data?.error || 'Não foi possível solicitar o reprocessamento.')
  return data.data
}

export async function reativarEProcessarMensagemTiss({ mensagemId, convenioId }) {
  await solicitarReprocessamentoMensagemTiss({ mensagemId, convenioId })
  return processarMensagemTiss({ mensagemId })
}

export async function ignorarMensagemTiss({ mensagemId, convenioId }) {
  const { data, error } = await supabase.functions.invoke('integracao-tiss', {
    body: { acao: 'ignorar_mensagem_tiss', mensagem_id: mensagemId, convenio_id: convenioId },
  })
  if (error) throw await tissFunctionError(error)
  if (!data?.success) throw new Error(data?.error || 'Não foi possível ignorar a mensagem.')
  return data.data
}

export async function consultarResumoArquivoTiss(tenantId) {
  const { data, error } = await supabase.functions.invoke('tiss-archive-read', {
    body: { mode: 'summary', tenant_id: tenantId },
  })
  if (error || !data?.success || !data.summary) throw new Error('Resumo indisponível.')
  return data.summary
}
