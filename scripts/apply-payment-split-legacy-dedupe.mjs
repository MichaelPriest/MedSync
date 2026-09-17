import fs from 'node:fs'

const path = 'src/utils/pagamentoPorData.js'
let source = fs.readFileSync(path, 'utf8')

const replaceRequired = (before, after, label) => {
  if (!source.includes(before)) throw new Error(`Trecho não encontrado: ${label}`)
  source = source.replace(before, after)
}

replaceRequired(
  "    return { ...demo, numero_lote: loteContexto }",
  "    return { ...demo, numero_lote: loteContexto, __lote_contexto_inferido: true }",
  'marcador de lote inferido'
)

const helper = `
const legadoAgregadoInferido = (demo = {}) => {
  const protocolo = String(demo?.numero_protocolo || demo?.numeroProtocolo || '').trim()
  const tipo = String(demo?.tipo_pagamento_tiss || demo?.tipoPagamentoTiss || '').trim()
  const temLiberado = possuiValorLiberadoExplicito(demo)
  return Boolean(demo?.__lote_contexto_inferido) && !protocolo && !tipo && !temLiberado
}

const ehDemonstrativoDetalhadoAtual = (demo = {}) => {
  const numeroDemonstrativo = String(demo?.numero_demonstrativo || demo?.numeroDemonstrativo || '').trim()
  const lote = normalizarLoteContexto(demo?.numero_lote || demo?.numeroLote)
  const guias = Array.isArray(demo?.guias_movimento) ? demo.guias_movimento.filter(Boolean) : []
  return Boolean(numeroDemonstrativo && lote && possuiValorLiberadoExplicito(demo) && guias.length > 0)
}

const timestampFinanceiro = (demo = {}) => {
  const valor = demo?.data_emissao || demo?.dataEmissao || demo?.data_processamento || demo?.updated_at || ''
  if (!valor) return 0
  const timestamp = Date.parse(String(valor).includes('T') ? String(valor) : \`${'${valor}'}T00:00:00\`)
  return Number.isFinite(timestamp) ? timestamp : 0
}

const emCentavos = (valor) => Math.round(arredondarCentavos(valor) * 100)

const agregadoRepresentadoPorDetalhes = (legado = {}, detalhados = []) => {
  const alvoBruto = emCentavos(obterValorFinanceiroDemonstrativo(legado))
  const alvoTributos = emCentavos(legado?.valor_tributos ?? legado?.valorTributos)
  const alvoGuias = numero(legado?.total_guias ?? legado?.totalGuias)
  const qtdOriginalLegado = numero(legado?.qtd_contas_original ?? legado?.qtdContasOriginal)
  const timestampLegado = timestampFinanceiro(legado)

  if (alvoBruto <= 0 || alvoGuias <= 0) return false

  const candidatos = detalhados.filter((demo) => {
    const bruto = emCentavos(obterValorFinanceiroDemonstrativo(demo))
    const tributos = emCentavos(demo?.valor_tributos ?? demo?.valorTributos)
    const guias = numero(demo?.total_guias ?? demo?.totalGuias)
    const qtdOriginal = numero(demo?.qtd_contas_original ?? demo?.qtdContasOriginal)
    const timestamp = timestampFinanceiro(demo)

    if (bruto <= 0 || bruto > alvoBruto || tributos > alvoTributos || guias <= 0 || guias > alvoGuias) return false
    if (qtdOriginalLegado > 0 && qtdOriginal > 0 && qtdOriginal !== qtdOriginalLegado) return false
    if (timestampLegado > 0 && timestamp > 0 && timestamp < timestampLegado) return false
    return true
  })

  if (candidatos.length < 2) return false

  let estados = new Map([['0|0|0', 0]])

  for (const demo of candidatos) {
    const bruto = emCentavos(obterValorFinanceiroDemonstrativo(demo))
    const tributos = emCentavos(demo?.valor_tributos ?? demo?.valorTributos)
    const guias = numero(demo?.total_guias ?? demo?.totalGuias)
    const proximos = new Map(estados)

    for (const [chave, quantidade] of estados.entries()) {
      const [somaBruto, somaTributos, somaGuias] = chave.split('|').map(Number)
      const novoBruto = somaBruto + bruto
      const novoTributos = somaTributos + tributos
      const novasGuias = somaGuias + guias
      if (novoBruto > alvoBruto || novoTributos > alvoTributos || novasGuias > alvoGuias) continue

      const novaQuantidade = quantidade + 1
      if (novoBruto === alvoBruto && novoTributos === alvoTributos && novasGuias === alvoGuias && novaQuantidade >= 2) return true

      const novaChave = \`${'${novoBruto}'}|${'${novoTributos}'}|${'${novasGuias}'}\`
      const quantidadeAnterior = proximos.get(novaChave) || 0
      if (novaQuantidade > quantidadeAnterior) proximos.set(novaChave, novaQuantidade)
    }

    estados = proximos
  }

  return false
}

const removerAgregadosLegadosDistribuidos = (lista = []) => {
  const demonstrativos = Array.isArray(lista) ? lista : []
  const detalhados = demonstrativos.filter(ehDemonstrativoDetalhadoAtual)
  if (detalhados.length < 2) return demonstrativos

  const lotesDetalhados = [...new Set(detalhados.map((demo) => normalizarLoteContexto(demo?.numero_lote || demo?.numeroLote)).filter(Boolean))]
  if (lotesDetalhados.length !== 1) return demonstrativos

  return demonstrativos.filter((demo) => {
    if (!legadoAgregadoInferido(demo)) return true
    return !agregadoRepresentadoPorDetalhes(demo, detalhados)
  })
}
`

replaceRequired(
  "\nexport const extrairPagamentosPorDemonstrativo = (metadata) => {",
  `${helper}\nexport const extrairPagamentosPorDemonstrativo = (metadata) => {`,
  'inserção da deduplicação de agregado distribuído'
)

replaceRequired(
  "  const demonstrativos = deduplicarCompatibilidadeLegada(deduplicarDemonstrativos(preparados))",
  "  const demonstrativosBase = deduplicarCompatibilidadeLegada(deduplicarDemonstrativos(preparados))\n  const demonstrativos = removerAgregadosLegadosDistribuidos(demonstrativosBase)",
  'aplicação da deduplicação de agregado distribuído'
)

fs.writeFileSync(path, source)
console.log('Pagamentos por Data atualizado para remover agregados legados repartidos por datas atuais.')
