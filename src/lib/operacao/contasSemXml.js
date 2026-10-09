const normalizar = (valor) => String(valor ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '')

const ALIASES = {
  numero_guia_operadora: ['guiaoperadora', 'numeroguiaoperadora', 'conta', 'numeroconta', 'contaoperadora'],
  numero_guia_prestador: ['guiaprestador', 'numeroguiaprestador', 'guiainterna', 'numeroguia', 'guia'],
  numero_carteira: ['carteira', 'numerocarteira', 'matricula', 'numerobeneficiario'],
  nome_beneficiario: ['paciente', 'beneficiario', 'nomebeneficiario', 'nomepaciente'],
  data_inicio_fat: ['dataatendimento', 'dataprocedimento', 'dataexecucao', 'datainiciofat', 'data'],
  valor: ['valor', 'valorcobrado', 'valorapresentado', 'valortotal', 'valorconta', 'total'],
  observacoes: ['observacoes', 'observacao', 'descricao', 'notas'],
}

export const MAX_CONTAS_SEM_XML = 500

export const parseValorConta = (valor) => {
  if (typeof valor === 'number') return Number.isFinite(valor) ? Math.round(valor * 100) / 100 : NaN
  let texto = String(valor ?? '').replace(/R\$|\s/g, '').replace(/[^0-9,.-]/g, '')
  if (!texto || texto === '-') return NaN
  const ultimaVirgula = texto.lastIndexOf(',')
  const ultimoPonto = texto.lastIndexOf('.')
  if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
    const separadorDecimal = ultimaVirgula > ultimoPonto ? ',' : '.'
    texto = texto.replace(new RegExp('\\' + (separadorDecimal === ',' ? '.' : ','), 'g'), '')
    if (separadorDecimal === ',') texto = texto.replace(',', '.')
  } else if (ultimaVirgula >= 0) {
    texto = texto.replace(/\./g, '').replace(',', '.')
  } else if ((texto.match(/\./g) || []).length > 1 || /^\d{1,3}(\.\d{3})+$/.test(texto)) {
    texto = texto.replace(/\./g, '')
  }
  const numero = Number(texto)
  return Number.isFinite(numero) ? Math.round(numero * 100) / 100 : NaN
}

export const normalizarDataConta = (valor) => {
  if (!valor) return ''
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return [valor.getFullYear(), String(valor.getMonth() + 1).padStart(2, '0'), String(valor.getDate()).padStart(2, '0')].join('-')
  }
  const texto = String(valor).trim()
  let iso = ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) iso = texto
  const br = texto.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/)
  if (br) iso = br[3] + '-' + br[2] + '-' + br[1]
  if (!iso) return ''
  const [ano, mes, dia] = iso.split('-').map(Number)
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  return data.getUTCFullYear() === ano && data.getUTCMonth() + 1 === mes && data.getUTCDate() === dia ? iso : ''
}

export const novaContaVazia = () => ({
  numero_guia_operadora: '',
  numero_guia_prestador: '',
  numero_carteira: '',
  nome_beneficiario: '',
  data_inicio_fat: '',
  valor: '',
  observacoes: '',
})

export const lerLinhasContas = (linhas) => {
  if (!Array.isArray(linhas) || !linhas.length) throw new Error('A planilha está vazia.')
  const colunas = Object.keys(linhas[0])
  const mapa = Object.fromEntries(Object.entries(ALIASES).map(([campo, aliases]) => [
    campo, colunas.find((coluna) => aliases.includes(normalizar(coluna))) || null,
  ]))
  if (!mapa.valor || (!mapa.numero_guia_operadora && !mapa.numero_guia_prestador)) {
    throw new Error('Planilha precisa ter a coluna Valor e uma coluna Guia Operadora ou Guia Prestador.')
  }
  const contas = linhas.map((linha) => Object.fromEntries(Object.keys(ALIASES).map((campo) => {
    const bruto = mapa[campo] ? linha[mapa[campo]] : ''
    return [campo, campo === 'data_inicio_fat' ? normalizarDataConta(bruto) : String(bruto ?? '').trim()]
  }))).filter((conta) => Object.values(conta).some(Boolean))
  if (!contas.length) throw new Error('Nenhuma conta válida foi encontrada na planilha.')
  if (contas.length > MAX_CONTAS_SEM_XML) throw new Error('A planilha excede 500 contas. Divida-a em mais de um lote.')
  return contas
}

export const validarContasSemXml = (contas) => {
  if (!Array.isArray(contas) || !contas.length) return { erros: ['Inclua pelo menos uma conta.'], totalCentavos: 0, quantidade: 0 }
  if (contas.length > MAX_CONTAS_SEM_XML) return { erros: ['Limite de 500 contas por lote.'], totalCentavos: 0, quantidade: contas.length }
  const erros = []
  const guiasOperadora = new Set()
  const guiasPrestador = new Set()
  let totalCentavos = 0
  contas.forEach((conta, indice) => {
    const op = String(conta.numero_guia_operadora ?? '').trim()
    const prest = String(conta.numero_guia_prestador ?? '').trim()
    const num = indice + 1
    if (!op && !prest) erros.push('Conta ' + num + ': informe ao menos um número de guia.')
    for (const [identidade, tipo, conjunto] of [[op, 'operadora', guiasOperadora], [prest, 'prestador', guiasPrestador]]) {
      if (!identidade) continue
      if (conjunto.has(identidade)) erros.push('Conta ' + num + ': guia do ' + tipo + ' duplicada (' + identidade + ').')
      conjunto.add(identidade)
    }
    const valor = parseValorConta(conta.valor)
    if (!Number.isFinite(valor) || valor <= 0 || valor > 999999999) erros.push('Conta ' + num + ': valor inválido ou zerado.')
    else totalCentavos += Math.round(valor * 100)
    if (conta.data_inicio_fat && !normalizarDataConta(conta.data_inicio_fat)) erros.push('Conta ' + num + ': data de atendimento inválida.')
  })
  return { erros, totalCentavos, quantidade: contas.length }
}
