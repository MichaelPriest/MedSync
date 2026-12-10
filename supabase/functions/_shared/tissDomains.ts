export const TISS_STATUS_PROTOCOLO = Object.freeze({
  '1': { label: 'Recebido', terminal: false, success: true, analysisFinalized: false },
  '2': { label: 'Em análise', terminal: false, success: true, analysisFinalized: false },
  '3': { label: 'Liberado para pagamento', terminal: false, success: true, analysisFinalized: true },
  '4': { label: 'Encerrado sem pagamento', terminal: true, success: false, analysisFinalized: true },
  '5': { label: 'Analisado e aguardando liberação para o pagamento', terminal: false, success: true, analysisFinalized: true },
  '6': { label: 'Pagamento efetuado', terminal: true, success: true, analysisFinalized: true },
  '7': { label: 'Não localizado', terminal: true, success: false, analysisFinalized: false },
  '8': { label: 'Aguardando informação complementar', terminal: false, success: true, analysisFinalized: false },
  '9': { label: 'Cancelado', terminal: true, success: false, analysisFinalized: false },
  '10': { label: 'Bloqueio judicial – prestador', terminal: false, success: false, analysisFinalized: false },
})

export const TISS_TIPO_DEMONSTRATIVO = Object.freeze({
  '1': { key: 'PAGAMENTO', messageType: 'DEMONSTRATIVO_PAGAMENTO', label: 'Demonstrativo de pagamento' },
  '2': { key: 'ANALISE_CONTA', messageType: 'DEMONSTRATIVO_ANALISE_CONTA', label: 'Demonstrativo de análise de conta' },
  '3': { key: 'PAGAMENTO_ODONTOLOGICO', messageType: 'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO', label: 'Demonstrativo de pagamento odontológico' },
})

export const isTissAnalysisFinalized = (value: unknown) => {
  const code = String(value ?? '').trim()
  return Boolean(TISS_STATUS_PROTOCOLO[code as keyof typeof TISS_STATUS_PROTOCOLO]?.analysisFinalized)
}

export const normalizeTissProtocolStatus = (value: unknown) => {
  const code = String(value ?? '').trim()
  return { code, ...(TISS_STATUS_PROTOCOLO[code as keyof typeof TISS_STATUS_PROTOCOLO] || { label: code || 'Desconhecido', terminal: false, success: false }) }
}

export const normalizeTissDemonstrativeType = (value: unknown) => {
  const code = String(value ?? '').trim()
  return { code, ...(TISS_TIPO_DEMONSTRATIVO[code as keyof typeof TISS_TIPO_DEMONSTRATIVO] || { key: 'DESCONHECIDO', messageType: 'DEMONSTRATIVO_DESCONHECIDO', label: code || 'Desconhecido' }) }
}

export const tissDemonstrativeCodeForKind = (value: unknown) => {
  const kind = String(value ?? '').trim().toUpperCase()
  if (kind === 'PAGAMENTO') return '1'
  if (kind === 'ANALISE_CONTA') return '2'
  if (kind === 'PAGAMENTO_ODONTOLOGICO') return '3'
  return ''
}
