const TRIBUTOS_TISS = new Set(['01', '02', '03', '04', '05', '06'])

export const parseMoneyTiss = (valor) => {
  if (valor === null || valor === undefined || valor === '') return 0
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0

  const texto = String(valor).trim()
  if (!texto) return 0

  // TISS normalmente usa ponto decimal. Também tolera valor brasileiro.
  const normalizado = texto.includes(',')
    ? texto.replace(/\./g, '').replace(',', '.')
    : texto

  const numero = Number.parseFloat(normalizado)
  return Number.isFinite(numero) ? numero : 0
}

export const arredondarTiss = (valor) => Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100

export const extrairNumeroDemonstrativo = ({ numero_demonstrativo, numeroDemonstrativo, arquivo } = {}) => {
  const explicito = String(numero_demonstrativo || numeroDemonstrativo || '').trim()
  if (explicito) return explicito

  const nome = String(arquivo || '').split('/').pop() || ''
  const semExtensao = nome.replace(/\.xml$/i, '')

  // Ex.: 005711_519030904.xml -> 519030904
  const partes = semExtensao.split(/[_-]/).filter(Boolean)
  if (partes.length > 1) {
    const candidato = [...partes].reverse().find((parte) => /^\d{4,}$/.test(parte))
    if (candidato) return candidato
  }

  const numeros = semExtensao.match(/\d{4,}/g)
  return numeros?.at(-1) || ''
}

export const calcularTributosOperadora = (debitosCreditos = []) => arredondarTiss(
  debitosCreditos.reduce((total, item) => {
    const indicador = String(item?.indicador || '').trim().toUpperCase()
    const tipo = String(item?.tipo_debito_credito || item?.tipoDebitoCredito || '').trim()
    const ehDebito = ['D', '1', 'DEBITO', 'DÉBITO'].includes(indicador)
    return ehDebito && TRIBUTOS_TISS.has(tipo)
      ? total + Math.max(0, parseMoneyTiss(item?.valor))
      : total
  }, 0)
)

export const calcularTotaisDebitosCreditos = (itens = []) => itens.reduce((totais, item) => {
  const indicador = String(item?.indicador || '').trim().toUpperCase()
  const valor = Math.max(0, parseMoneyTiss(item?.valor))

  if (['D', '1', 'DEBITO', 'DÉBITO'].includes(indicador)) totais.debitos += valor
  if (['C', '2', 'CREDITO', 'CRÉDITO'].includes(indicador)) totais.creditos += valor

  totais.debitos = arredondarTiss(totais.debitos)
  totais.creditos = arredondarTiss(totais.creditos)
  return totais
}, { debitos: 0, creditos: 0 })

export const calcularStatusDemonstrativo = ({ valorInformado = 0, valorLiberado = 0, valorGlosa = 0 } = {}) => {
  const informado = Math.max(0, parseMoneyTiss(valorInformado))
  const liberado = Math.max(0, parseMoneyTiss(valorLiberado))
  const glosa = Math.max(0, parseMoneyTiss(valorGlosa))

  if (glosa > 0 && liberado <= 0) return 'conciliada_com_glosa'
  if (glosa > 0) return 'conciliada_com_glosa'
  if (informado > 0 && liberado >= informado) return 'conciliada'
  if (liberado > 0 && liberado < informado) return 'parcial'
  return 'pendente'
}

export const chaveDemonstrativo = ({
  numero_demonstrativo,
  numeroDemonstrativo,
  arquivo,
  numero_protocolo,
  numeroProtocolo,
  numero_lote,
  numeroLote,
  data_pagamento,
  dataPagamento,
} = {}) => [
  extrairNumeroDemonstrativo({ numero_demonstrativo, numeroDemonstrativo, arquivo }),
  String(numero_protocolo || numeroProtocolo || '').trim(),
  String(numero_lote || numeroLote || '').trim(),
  String(data_pagamento || dataPagamento || '').trim(),
].join('|')

export const upsertDemonstrativo = (lista = [], demonstrativo = {}) => {
  const chaveNova = chaveDemonstrativo(demonstrativo)
  const resultado = Array.isArray(lista) ? [...lista] : []
  const indice = resultado.findIndex((item) => chaveDemonstrativo(item) === chaveNova)

  const normalizado = {
    ...demonstrativo,
    numero_demonstrativo: extrairNumeroDemonstrativo(demonstrativo),
  }

  if (indice >= 0) resultado[indice] = { ...resultado[indice], ...normalizado }
  else resultado.push(normalizado)

  return resultado
}

export const somarDemonstrativosUnicos = (lista = []) => {
  const unicos = new Map()
  for (const item of Array.isArray(lista) ? lista : []) {
    unicos.set(chaveDemonstrativo(item), item)
  }

  return [...unicos.values()].reduce((total, item) => {
    total.valorApresentado += parseMoneyTiss(item.valor_informado ?? item.valorApresentado)
    total.valorGlosa += parseMoneyTiss(item.valor_glosa ?? item.valorGlosa)
    total.tributosOperadora += parseMoneyTiss(item.valor_tributos ?? item.tributosOperadora)
    total.valorLiberado += parseMoneyTiss(item.valor_liberado ?? item.valorLiberado)
    return total
  }, { valorApresentado: 0, valorGlosa: 0, tributosOperadora: 0, valorLiberado: 0 })
}
