const CODIGOS_TRIBUTOS_OPERADORA = new Set(['01', '02', '03', '04', '05', '06'])

export const NATUREZAS_TRIBUTOS_TISS = Object.freeze({
  '01': 'irrf',
  '02': 'iss',
  '03': 'inss',
  '04': 'pis',
  '05': 'cofins',
  '06': 'csll'
})

const normalizarNumero = (valor) => {
  const numero = Number(valor)
  return Number.isFinite(numero) ? numero : 0
}

const arredondarCentavos = (valor) => Number(normalizarNumero(valor).toFixed(2))

const criarDetalhamentoVazio = () => ({
  irrf: 0,
  iss: 0,
  inss: 0,
  pis: 0,
  cofins: 0,
  csll: 0
})

const criarDetalhamentoPersistivelVazio = () => ({
  irrf: null,
  iss: null,
  inss: null,
  pis: null,
  cofins: null,
  csll: null
})

export const calcularTributosOperadora = (debitosCreditos = []) => {
  const detalhamento = {}
  const detalhamentoPorNatureza = criarDetalhamentoVazio()
  const detalhamentoPersistivel = criarDetalhamentoPersistivelVazio()
  const naturezasPresentes = new Set()
  let total = 0

  for (const item of Array.isArray(debitosCreditos) ? debitosCreditos : []) {
    const indicador = String(item?.indicador || '').trim().toUpperCase()
    const tipo = String(item?.tipo_debito_credito || item?.tipoDebitoCredito || '').trim()
    if (!['D', '1', 'DEBITO', 'DÉBITO'].includes(indicador)) continue
    if (!CODIGOS_TRIBUTOS_OPERADORA.has(tipo)) continue

    const valor = Math.max(0, normalizarNumero(item?.valor))
    detalhamento[tipo] = arredondarCentavos((detalhamento[tipo] || 0) + valor)
    const natureza = NATUREZAS_TRIBUTOS_TISS[tipo]
    naturezasPresentes.add(natureza)
    detalhamentoPorNatureza[natureza] = arredondarCentavos(detalhamentoPorNatureza[natureza] + valor)
    detalhamentoPersistivel[natureza] = arredondarCentavos(
      normalizarNumero(detalhamentoPersistivel[natureza]) + valor
    )
    total += valor
  }

  return {
    total: arredondarCentavos(total),
    detalhamento,
    detalhamentoPorNatureza,
    detalhamentoPersistivel,
    naturezasPresentes: [...naturezasPresentes],
    fonte: 'xml_debitos_creditos'
  }
}

export const criarPayloadTributosPersistiveis = (resultado = {}) => {
  const detalhamento = resultado?.detalhamentoPersistivel || criarDetalhamentoPersistivelVazio()
  const presentes = new Set(Array.isArray(resultado?.naturezasPresentes) ? resultado.naturezasPresentes : [])
  const payload = {}

  for (const natureza of Object.values(NATUREZAS_TRIBUTOS_TISS)) {
    payload[`valor_${natureza}`] = presentes.has(natureza)
      ? arredondarCentavos(detalhamento[natureza])
      : null
  }

  payload.valor_tributos = presentes.size > 0
    ? arredondarCentavos(Object.values(NATUREZAS_TRIBUTOS_TISS).reduce(
      (soma, natureza) => soma + normalizarNumero(payload[`valor_${natureza}`]),
      0
    ))
    : null

  return payload
}

export const obterBaseRateioPagamento = ({
  valorLiberado = 0,
  valorProcessado = 0,
  valorInformado = 0,
  possuiValorLiberado = false
} = {}) => {
  // Em demonstrativo de pagamento, valorLiberado=0 explícito significa que
  // aquele protocolo/guia não recebeu pagamento. Não podemos usar o valor
  // processado como fallback nesse caso, pois isso desloca retenções para
  // lotes integralmente glosados.
  if (possuiValorLiberado) return arredondarCentavos(Math.max(0, normalizarNumero(valorLiberado)))

  const processado = Math.max(0, normalizarNumero(valorProcessado))
  if (processado > 0) return arredondarCentavos(processado)
  return arredondarCentavos(Math.max(0, normalizarNumero(valorInformado)))
}

export const ratearValorEmCentavos = (total, bases = []) => {
  const totalCentavos = Math.round(Math.max(0, normalizarNumero(total)) * 100)
  const valoresBase = (Array.isArray(bases) ? bases : []).map(valor => Math.max(0, normalizarNumero(valor)))
  if (valoresBase.length === 0) return []
  if (totalCentavos === 0) return valoresBase.map(() => 0)

  const somaBases = valoresBase.reduce((soma, valor) => soma + valor, 0)
  const pesos = somaBases > 0 ? valoresBase.map(valor => valor / somaBases) : valoresBase.map(() => 1 / valoresBase.length)
  const exatos = pesos.map(peso => totalCentavos * peso)
  const centavos = exatos.map(valor => Math.floor(valor))
  let restante = totalCentavos - centavos.reduce((soma, valor) => soma + valor, 0)

  const ordem = exatos
    .map((valor, indice) => ({ indice, fracao: valor - Math.floor(valor) }))
    .sort((a, b) => b.fracao - a.fracao || a.indice - b.indice)

  for (let i = 0; i < restante; i += 1) {
    centavos[ordem[i % ordem.length].indice] += 1
  }

  return centavos.map(valor => Number((valor / 100).toFixed(2)))
}

export const ratearTributosPorNatureza = (tributos = {}, bases = []) => {
  const resultado = (Array.isArray(bases) ? bases : []).map(() => criarDetalhamentoVazio())
  if (resultado.length === 0) return []

  for (const natureza of Object.values(NATUREZAS_TRIBUTOS_TISS)) {
    const rateio = ratearValorEmCentavos(tributos?.[natureza] || 0, bases)
    rateio.forEach((valor, indice) => {
      resultado[indice][natureza] = valor
    })
  }

  return resultado.map(item => ({
    ...item,
    valor_tributos: arredondarCentavos(Object.values(item).reduce((soma, valor) => soma + normalizarNumero(valor), 0))
  }))
}

export const ratearTributosPersistiveis = (resultado = {}, bases = []) => {
  const presentes = new Set(Array.isArray(resultado?.naturezasPresentes) ? resultado.naturezasPresentes : [])
  const detalhamento = resultado?.detalhamentoPersistivel || criarDetalhamentoPersistivelVazio()
  const totais = criarDetalhamentoVazio()

  for (const natureza of Object.values(NATUREZAS_TRIBUTOS_TISS)) {
    totais[natureza] = presentes.has(natureza) ? normalizarNumero(detalhamento[natureza]) : 0
  }

  return ratearTributosPorNatureza(totais, bases).map((rateio) => {
    const payload = {}
    for (const natureza of Object.values(NATUREZAS_TRIBUTOS_TISS)) {
      payload[`valor_${natureza}`] = presentes.has(natureza)
        ? arredondarCentavos(rateio[natureza])
        : null
    }
    payload.valor_tributos = presentes.size > 0
      ? arredondarCentavos(Object.values(NATUREZAS_TRIBUTOS_TISS).reduce(
        (soma, natureza) => soma + normalizarNumero(payload[`valor_${natureza}`]),
        0
      ))
      : null
    return payload
  })
}

export const somarValoresMonetarios = (valores = []) => arredondarCentavos(
  (Array.isArray(valores) ? valores : []).reduce((soma, valor) => soma + normalizarNumero(valor), 0)
)
