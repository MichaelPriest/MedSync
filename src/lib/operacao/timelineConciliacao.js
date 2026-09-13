const dataValida = (value) => {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const adicionar = (eventos, evento) => {
  const data = dataValida(evento.data)
  if (!data) return
  eventos.push({ ...evento, data: data.toISOString() })
}

export const montarTimelineConciliacao = (row = {}) => {
  const eventos = []

  adicionar(eventos, { tipo: 'criacao', titulo: 'Conciliação criada', descricao: 'Registro criado no MedSync.', data: row.created_at, origem: 'sistema' })

  const protocolos = Array.isArray(row?.metadata?.protocolos) ? row.metadata.protocolos : []
  protocolos.forEach((item) => adicionar(eventos, {
    tipo: 'protocolo',
    titulo: `Protocolo ${item?.numero || item?.protocolo || row.protocolo || ''}`.trim(),
    descricao: item?.lote ? `Lote ${item.lote}` : 'Protocolo vinculado à conciliação.',
    data: item?.data_protocolo || item?.data_upload || item?.created_at,
    origem: item?.origem || 'documento'
  }))

  if (!protocolos.length && row.protocolo) adicionar(eventos, {
    tipo: 'protocolo', titulo: `Protocolo ${row.protocolo}`, descricao: row.numero_lote ? `Lote ${row.numero_lote}` : 'Protocolo da conciliação.', data: row.updated_at || row.created_at, origem: 'cadastro'
  })

  const demonstrativos = Array.isArray(row?.metadata?.demonstrativos_pagamento) ? row.metadata.demonstrativos_pagamento : []
  demonstrativos.forEach((item) => adicionar(eventos, {
    tipo: 'demonstrativo', titulo: 'Demonstrativo de pagamento recebido', descricao: item?.numero_demonstrativo ? `Demonstrativo ${item.numero_demonstrativo}` : 'Documento TISS vinculado.', data: item?.data_emissao || item?.created_at, origem: item?.origem || 'TISS'
  }))

  if (Number(row.valor_glosa || 0) > 0) adicionar(eventos, {
    tipo: 'glosa', titulo: 'Glosa registrada', descricao: `Valor de glosa registrado: ${Number(row.valor_glosa).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.`, data: row.updated_at, origem: 'conciliação'
  })

  ;(Array.isArray(row.recursos) ? row.recursos : []).forEach((item) => adicionar(eventos, {
    tipo: 'recurso', titulo: 'Recurso de glosa', descricao: `Status: ${item?.status || 'não informado'}.`, data: item?.data_recurso || item?.created_at || item?.updated_at, origem: 'recurso'
  }))

  const nf = row?.metadata?.nota_fiscal
  if (nf) adicionar(eventos, {
    tipo: 'nota_fiscal', titulo: `Nota fiscal${typeof nf === 'object' && nf.numero ? ` ${nf.numero}` : ''}`, descricao: 'Nota fiscal vinculada à conciliação.', data: typeof nf === 'object' ? (nf.data_emissao || nf.data_upload) : row.updated_at, origem: typeof nf === 'object' ? (nf.origem || 'documento') : 'cadastro'
  })

  const pagamentos = Array.isArray(row?.metadata?.historico_pagamentos) ? row.metadata.historico_pagamentos : []
  pagamentos.forEach((item) => adicionar(eventos, {
    tipo: 'pagamento', titulo: 'Pagamento confirmado', descricao: Number(item?.valor || item?.valor_pago || 0) > 0 ? `Valor: ${Number(item.valor || item.valor_pago).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.` : 'Pagamento com evidência registrada.', data: item?.data_pagamento || item?.data || item?.created_at, origem: item?.origem || 'evidência'
  }))

  if (!pagamentos.length && row.data_pagamento_realizada) adicionar(eventos, {
    tipo: 'pagamento', titulo: 'Pagamento confirmado', descricao: Number(row.valor_pago || 0) > 0 ? `Valor: ${Number(row.valor_pago).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.` : 'Data efetiva de pagamento registrada.', data: row.data_pagamento_realizada, origem: 'conciliação'
  })

  return eventos.sort((a, b) => new Date(b.data) - new Date(a.data))
}
