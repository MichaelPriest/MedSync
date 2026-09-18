const numero = (valor) => {
  const convertido = Number(valor)
  return Number.isFinite(convertido) ? convertido : 0
}

const centavos = (valor) => Math.round((numero(valor) + Number.EPSILON) * 100)
const moeda = (valor) => centavos(valor) / 100

const TIPOS_TRIBUTARIOS = new Set(['01', '02', '03', '04', '05', '06'])
const TIPOS_NORMALIZACAO_RETENCAO = new Set(['retencao_repetida_operadora', 'retencao_compartilhada_operadora'])

const normalizarIndicadorDebito = (valor) => {
  const indicador = String(valor ?? '').trim().toUpperCase()
  return indicador === '1' || indicador === 'D' || indicador === 'DEBITO' || indicador === 'DÉBITO'
}

export const criarAssinaturaRetencaoOperadora = (debitosCreditos = []) => {
  const itens = (Array.isArray(debitosCreditos) ? debitosCreditos : [])
    .filter((item) => normalizarIndicadorDebito(item?.indicador))
    .map((item) => ({
      tipo: String(item?.tipo_debito_credito || item?.tipoDebitoCredito || '').trim().padStart(2, '0'),
      valor: centavos(item?.valor ?? item?.valorDbCr ?? 0)
    }))
    .filter((item) => TIPOS_TRIBUTARIOS.has(item.tipo))
    .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.valor - b.valor)

  if (itens.length === 0) return ''
  return itens.map((item) => `${item.tipo}:${item.valor}`).join('|')
}

export const totalRetencaoDaAssinatura = (debitosCreditos = []) => moeda(
  (Array.isArray(debitosCreditos) ? debitosCreditos : [])
    .filter((item) => normalizarIndicadorDebito(item?.indicador))
    .filter((item) => TIPOS_TRIBUTARIOS.has(String(item?.tipo_debito_credito || item?.tipoDebitoCredito || '').trim().padStart(2, '0')))
    .reduce((total, item) => total + numero(item?.valor ?? item?.valorDbCr ?? 0), 0)
)

const chaveEscopo = (item, assinatura) => {
  const data = String(item?.data || item?.dataPagamento || '').trim()
  const unidade = String(item?.unidadeId || item?.unidade || '').trim().toLowerCase()
  const convenio = String(item?.convenioId || item?.convenio_id || item?.convenio || '').trim().toLowerCase()
  const ans = String(item?.registroANS || item?.registro_ans || '').trim()
  return `${data}|${unidade}|${convenio}|${ans}|${assinatura}`
}

const numeroDemonstrativo = (item) => String(item?.numeroDemonstrativo || item?.numero_demonstrativo || '').trim()

const quaseIgualCentavos = (a, b) => Math.abs(centavos(a) - centavos(b)) <= 1

/**
 * Mantém o valor documental exatamente como veio da operadora e cria uma camada
 * financeira paralela para evitar somar retenções repetidas entre demonstrativos.
 *
 * A normalização só é aplicada quando:
 * - mesma data/unidade/ANS;
 * - assinatura tributária completa idêntica;
 * - demonstrativos diferentes;
 * - cada demonstrativo fecha, isoladamente, com o mesmo total da assinatura;
 * - os demonstrativos possuem totais brutos diferentes (reduz falso positivo).
 */
export const normalizarRetencoesDuplicadasOperadora = (pagamentos = []) => {
  const lista = (Array.isArray(pagamentos) ? pagamentos : []).map((item) => {
    const tributosXml = numero(item?.tributosXml ?? item?.valorTributos ?? item?.tributosOperadora ?? 0)
    const valorLiquidoXml = numero(item?.valorLiquidoXml ?? item?.valorLiquido ?? item?.valorLiquidoOperadora ?? 0)
    const base = {
      ...item,
      tributosXml,
      valorLiquidoXml,
      tributosConsiderados: tributosXml,
      valorLiquidoConsiderado: valorLiquidoXml,
      divergenciaOperadora: false,
      tipoDivergencia: '',
      demonstrativoReferencia: '',
      impactoNormalizacao: 0,
      __normalizacaoPersistida: false
    }

    const normalizacao = item?.normalizacaoFinanceira || item?.normalizacao_financeira
    if (!normalizacao || !TIPOS_NORMALIZACAO_RETENCAO.has(String(normalizacao?.tipo || ''))) return base

    const possuiTributoConsiderado = Object.prototype.hasOwnProperty.call(normalizacao, 'tributo_considerado')
    const tributosConsiderados = possuiTributoConsiderado
      ? numero(normalizacao.tributo_considerado)
      : tributosXml
    const impacto = Object.prototype.hasOwnProperty.call(normalizacao, 'impacto')
      ? numero(normalizacao.impacto)
      : moeda(Math.max(0, tributosXml - tributosConsiderados))

    return {
      ...base,
      tributosConsiderados,
      valorLiquidoConsiderado: moeda(Math.max(0, numero(item?.valorBruto) - tributosConsiderados)),
      divergenciaOperadora: normalizacao?.divergencia_operadora !== false,
      tipoDivergencia: normalizacao?.tipo || 'retencao_repetida_operadora',
      demonstrativoReferencia: String(normalizacao?.demonstrativo_referencia || ''),
      impactoNormalizacao: impacto,
      __normalizacaoPersistida: true
    }
  })

  const grupos = new Map()

  lista.forEach((item, index) => {
    if (item.__normalizacaoPersistida) return
    const assinatura = criarAssinaturaRetencaoOperadora(item?.debitosCreditos || item?.debitos_creditos || [])
    const demonstrativo = numeroDemonstrativo(item)
    const data = String(item?.data || '').trim()
    if (!assinatura || !demonstrativo || !data) return

    const chave = chaveEscopo(item, assinatura)
    if (!grupos.has(chave)) grupos.set(chave, { assinatura, indices: [] })
    grupos.get(chave).indices.push(index)
  })

  grupos.forEach(({ indices }) => {
    const porDemonstrativo = new Map()

    indices.forEach((index) => {
      const item = lista[index]
      const demonstrativo = numeroDemonstrativo(item)
      if (!porDemonstrativo.has(demonstrativo)) {
        porDemonstrativo.set(demonstrativo, {
          numero: demonstrativo,
          indices: [],
          bruto: 0,
          tributosXml: 0,
          totalAssinatura: totalRetencaoDaAssinatura(item?.debitosCreditos || item?.debitos_creditos || [])
        })
      }
      const grupo = porDemonstrativo.get(demonstrativo)
      grupo.indices.push(index)
      grupo.bruto += numero(item?.valorBruto)
      grupo.tributosXml += numero(item?.tributosXml ?? item?.valorTributos ?? item?.tributosOperadora ?? 0)
    })

    const demonstrativos = [...porDemonstrativo.values()]
    if (demonstrativos.length < 2) return

    const elegiveis = demonstrativos.filter((grupo) =>
      grupo.totalAssinatura > 0 &&
      grupo.bruto > 0 &&
      quaseIgualCentavos(grupo.tributosXml, grupo.totalAssinatura)
    )

    if (elegiveis.length < 2) return

    const brutosDistintos = new Set(elegiveis.map((grupo) => centavos(grupo.bruto)))
    if (brutosDistintos.size < 2) return

    elegiveis.sort((a, b) => {
      const diferencaBruto = b.bruto - a.bruto
      if (Math.abs(diferencaBruto) > 0.009) return diferencaBruto
      return a.numero.localeCompare(b.numero, 'pt-BR', { numeric: true })
    })

    const referencia = elegiveis[0]

    elegiveis.slice(1).forEach((grupo) => {
      grupo.indices.forEach((index) => {
        const item = lista[index]
        const tributosXml = numero(item.tributosXml)
        item.tributosConsiderados = 0
        item.valorLiquidoConsiderado = moeda(numero(item.valorBruto))
        item.divergenciaOperadora = true
        item.tipoDivergencia = 'retencao_repetida_operadora'
        item.demonstrativoReferencia = referencia.numero
        item.impactoNormalizacao = moeda(tributosXml)
      })
    })
  })

  return lista.map(({ __normalizacaoPersistida: _persistida, ...item }) => item)
}
