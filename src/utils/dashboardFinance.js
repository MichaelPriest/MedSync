const MS_DIA = 1000 * 60 * 60 * 24

const numero = (valor) => {
  if (valor === null || valor === undefined || valor === '') return 0
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0

  const texto = String(valor).trim().replace(/R\$\s?/gi, '')
  const normalizado = texto.includes(',')
    ? texto.replace(/\./g, '').replace(',', '.')
    : texto
  const parsed = Number(normalizado)
  return Number.isFinite(parsed) ? parsed : 0
}

const dataValida = (valor) => {
  if (!valor) return null
  const data = new Date(valor)
  return Number.isNaN(data.getTime()) ? null : data
}

const dataBr = (valor) => {
  const data = dataValida(valor)
  if (!data) return ''
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(data)
}

const moedaCsv = (valor) => numero(valor).toFixed(2).replace('.', ',')

const textoSeguroCsv = (valor) => {
  const texto = valor === null || valor === undefined ? '' : String(valor)
  const semQuebra = texto.replace(/\r?\n/g, ' ').trim()
  // Evita formula injection ao abrir o CSV no Excel/LibreOffice.
  if (/^[=+\-@]/.test(semQuebra)) return `'${semQuebra}`
  return semQuebra
}

const campoCsv = (valor) => `"${textoSeguroCsv(valor).replace(/"/g, '""')}"`

export const calcularTempoMedioPagamentoRealizado = (conciliacoes = []) => {
  const diasValidos = (conciliacoes || []).flatMap((conciliacao) => {
    const processamento = dataValida(conciliacao?.data_processamento)
    const pagamentoReal = dataValida(conciliacao?.data_pagamento_realizada)
    if (!processamento || !pagamentoReal) return []

    const diferenca = pagamentoReal.getTime() - processamento.getTime()
    if (diferenca < 0) return []
    return [Math.ceil(diferenca / MS_DIA)]
  })

  if (!diasValidos.length) return 0
  return diasValidos.reduce((total, dias) => total + dias, 0) / diasValidos.length
}

export const gerarCsvDashboard = (conciliacoes = []) => {
  const cabecalho = [
    'Lote',
    'Protocolo',
    'Unidade',
    'Convênio',
    'Competência',
    'Status',
    'Valor cobrado',
    'Valor pago',
    'Glosa',
    'Recurso',
    'Previsão de pagamento',
    'Data efetiva do pagamento',
  ]

  const linhas = (conciliacoes || []).map((conciliacao) => [
    conciliacao?.numero_lote,
    conciliacao?.protocolo,
    conciliacao?.unidades?.nome,
    conciliacao?.convenios?.nome,
    dataBr(conciliacao?.data_competencia),
    conciliacao?.status,
    moedaCsv(conciliacao?.valor_cobrado),
    moedaCsv(conciliacao?.valor_pago),
    moedaCsv(conciliacao?.valor_glosa),
    moedaCsv(conciliacao?.valor_recurso),
    dataBr(conciliacao?.data_pagamento),
    dataBr(conciliacao?.data_pagamento_realizada),
  ])

  return [cabecalho, ...linhas]
    .map((linha) => linha.map(campoCsv).join(';'))
    .join('\r\n')
}

export const nomeArquivoDashboard = ({ ano, mes, unidadeNome } = {}) => {
  const anoSeguro = Number.isInteger(Number(ano)) ? String(ano) : 'periodo'
  const mesNumero = Number(mes)
  const mesSeguro = Number.isInteger(mesNumero) && mesNumero >= 0 && mesNumero <= 11
    ? String(mesNumero + 1).padStart(2, '0')
    : 'todos'
  const unidade = textoSeguroCsv(unidadeNome || 'todas-unidades')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'todas-unidades'

  return `dashboard-conciliacao_${anoSeguro}-${mesSeguro}_${unidade}.csv`
}
