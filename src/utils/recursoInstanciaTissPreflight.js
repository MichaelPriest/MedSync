// Pré-checagem de IDENTIFICAÇÃO para preparação de recurso TISS.
// NÃO valida XSD, não gera/enfileira XML e não autoriza reapresentação.
const campo = (obj, ...nomes) => {
  for (const key of nomes) {
    const value = obj?.[key]
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

export function conferirDadosTissReanalise({ recurso = {}, glosa = {}, instancia = {}, guia = {} } = {}) {
  const rm = recurso.metadata || {}
  const gm = glosa.metadata || {}
  const campos = [
    { id:'protocoloCobranca', nome:'Protocolo da cobrança/glosa original', valor: campo(recurso, 'numero_protocolo_origem') || campo(rm,'numero_protocolo_origem','protocolo_glosa') || campo(gm,'numero_protocolo','protocolo') },
    { id:'protocoloAnterior', nome:'Protocolo da instância anterior', valor: campo(instancia,'protocolo_anterior') },
    { id:'numeroGuiaOrigem', nome:'Número da guia de origem', valor: campo(rm,'numero_guia_origem') || campo(gm,'numero_guia_prestador','numero_guia') || campo(guia,'numero_guia_prestador') },
    { id:'numeroGuiaOperadora', nome:'Número da guia da operadora', valor: campo(rm,'numero_guia_operadora') || campo(gm,'numero_guia_operadora') || campo(guia,'numero_guia_operadora') },
    { id:'loteCobranca', nome:'Lote de cobrança original', valor: campo(rm,'numero_lote_origem','numero_lote_cobranca') || campo(gm,'numero_lote') || campo(guia,'numero_lote_prestador','numero_lote') },
    { id:'dataRealizacao', nome:'Data da realização/início', valor: campo(rm,'data_realizacao') || campo(gm,'data_realizacao') || campo(guia,'data_inicio_fat') },
    { id:'codigoTabela', nome:'Código da tabela TISS', valor: campo(rm,'codigo_tabela') || campo(gm,'codigo_tabela') },
    { id:'codigoProcedimento', nome:'Código do procedimento', valor: campo(rm,'codigo_procedimento') || campo(gm,'codigo_procedimento') },
    { id:'codigoGlosa', nome:'Código de glosa TISS', valor: campo(rm,'cod_glosa','codigo_glosa') || campo(glosa,'codigo_glosa') },
    { id:'justificativa', nome:'Justificativa da instância', valor: campo(instancia,'justificativa') },
    { id:'valor', nome:'Valor contestado positivo', valor: Number(instancia.valor_contestado) > 0 ? String(instancia.valor_contestado) : '' },
  ].map((c) => ({ ...c, preenchido: Boolean(c.valor) }))
  const faltantes = campos.filter((c) => !c.preenchido)
  return {
    campos, faltantes, completo: faltantes.length === 0,
    observacoes: [
      'Pré-checagem documental. Não é validação de conformidade do XML XSD TISS.',
      'A operadora deve autorizar expressamente a réplica/tréplica e o canal de apresentação.',
      'O protocolo da instância anterior NÃO substitui automaticamente o protocolo da cobrança/glosa.',
      'Versão TISS, identidade do prestador, registro ANS e consistência do lote devem ser validados pelo motor de envio.',
    ],
  }
}
