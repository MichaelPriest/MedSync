from pathlib import Path

IMP = Path('src/pages/app/ImportarDemonstrativo.jsx')
REL = Path('src/pages/app/Relatorios.jsx')

imp = IMP.read_text(encoding='utf-8')
rel = REL.read_text(encoding='utf-8')


def replace_once(text, old, new, label):
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f'{label}: esperado 1 bloco, encontrado {count}')
    return text.replace(old, new, 1)


imp = replace_once(
    imp,
    "const calcularTributos = ({ valorLiberadoBruto, valorLiberadoLiquido, totalDebitos, debitosCreditos, valorInformado = 0 }) => {",
    "const calcularTributos = ({ totalDebitos, debitosCreditos }) => {",
    'assinatura calcularTributos'
)

imp = replace_once(
    imp,
    """  // 🔥 Se não encontrou tributos, calcular como 6.15% do valor informado
  if (valorTributos === 0 && valorInformado > 0) {
    valorTributos = Number((valorInformado * 0.0615).toFixed(2));
  }
  
  // 🔥 Fallback: usar diferença entre bruto e líquido
  if (valorTributos === 0 && valorLiberadoBruto > 0 && valorLiberadoLiquido > 0) {
    const diff = Math.max(0, Number(valorLiberadoBruto) - Number(valorLiberadoLiquido));
    if (diff > 0) {
      valorTributos = Number(diff.toFixed(2));
    }
  }
""",
    """  // Tributos da operadora são fonte TISS: somente débitos tributários explícitos
  // (IRRF, ISS, INSS, PIS, COFINS e CSLL). Nunca estimar 6,15% aqui e nunca
  // inferir pela diferença bruto x líquido, pois ela pode conter outros débitos.
""",
    'fallback indevido de tributos'
)

rel = replace_once(
    rel,
    """        valor_informado: Number(demo.valor_informado) || 0,
        valor_glosa: Number(demo.valor_glosa) || 0,
        valor_tributos: Number(demo.valor_tributos) || 0
""",
    """        valor_informado: Number(demo.valor_informado) || 0,
        valor_glosa: Number(demo.valor_glosa) || 0,
        valor_tributos: Number(demo.valor_tributos) || 0,
        valor_liberado: demo.valor_liberado === null || demo.valor_liberado === undefined || demo.valor_liberado === ''
          ? null
          : (Number(demo.valor_liberado) || 0)
""",
    'normalizacao valor_liberado'
)

rel = replace_once(
    rel,
    """    const valorInformado = demo.valor_informado || 0
    const valorGlosa = demo.valor_glosa || 0
    const valorTributos = demo.valor_tributos || 0
    
    const valorBruto = Math.max(0, valorInformado - valorGlosa)
    const valorLiquido = Math.max(0, valorBruto - valorTributos)
""",
    """    const valorInformado = demo.valor_informado || 0
    const valorGlosa = demo.valor_glosa || 0
    const valorTributos = demo.valor_tributos || 0
    const possuiValorLiberado = demo.valor_liberado !== null && demo.valor_liberado !== undefined && demo.valor_liberado !== ''

    // No Demonstrativo de Pagamento, o bruto efetivamente pago é valorLiberado.
    // valorInformado - glosa fica apenas como fallback para registros legados.
    const valorBruto = possuiValorLiberado
      ? Math.max(0, Number(demo.valor_liberado) || 0)
      : Math.max(0, valorInformado - valorGlosa)
    const valorLiquido = Math.max(0, valorBruto - valorTributos)
""",
    'valor bruto do demonstrativo'
)

rel = replace_once(
    rel,
    """      if (pagamentosPorDemonstrativo.length > 0) {
        const brutoDemonstrativos = pagamentosPorDemonstrativo.reduce((total, item) => total + item.valorBruto, 0)
        const limitePagoBruto = Math.max(0, valor - valorGlosado)
        const brutoReal = Math.min(brutoDemonstrativos, limitePagoBruto)
        const fatorCorrecao = brutoDemonstrativos > 0 ? brutoReal / brutoDemonstrativos : 0

        pagamentosPorDemonstrativo.forEach(item => {
          const valorBrutoCorrigido = Number((item.valorBruto * fatorCorrecao).toFixed(2))
          const valorTributosCorrigido = Number((item.valorTributos * fatorCorrecao).toFixed(2))
          const valorLiquidoCorrigido = Math.max(0, valorBrutoCorrigido - valorTributosCorrigido)

          valorPago += valorLiquidoCorrigido
          valorPagoBruto += valorBrutoCorrigido

          // Cada demonstrativo permanece uma linha independente. Agrupar apenas por data
          // fazia demonstrativos distintos perderem Valor Apresentado, Glosa e Status.
          pagamentosPorData.push({
            data: item.data,
            datas: [item.data],
            valorLiquido: valorLiquidoCorrigido,
            valorBruto: valorBrutoCorrigido,
            valorTributos: valorTributosCorrigido,
            numeroDemonstrativo: item.numeroDemonstrativo || '',
            valorInformado: Number(item.valorInformado) || 0,
            valorGlosa: Number(item.valorGlosa) || 0,
            status_calculado: item.status_calculado || '',
            arquivo: item.arquivo || ''
          })
        })

        valorPagoBruto = brutoReal
      } else {
""",
    """      if (pagamentosPorDemonstrativo.length > 0) {
        pagamentosPorDemonstrativo.forEach(item => {
          // O Demonstrativo TISS é a fonte financeira. Não reduzir proporcionalmente
          // valores/tributos para caber no valor da conciliação.
          const valorBrutoXml = Number(item.valorBruto) || 0
          const valorTributosXml = Number(item.valorTributos) || 0
          const valorLiquidoXml = Math.max(0, valorBrutoXml - valorTributosXml)

          valorPago += valorLiquidoXml
          valorPagoBruto += valorBrutoXml

          pagamentosPorData.push({
            data: item.data,
            datas: [item.data],
            valorLiquido: valorLiquidoXml,
            valorBruto: valorBrutoXml,
            valorTributos: valorTributosXml,
            numeroDemonstrativo: item.numeroDemonstrativo || '',
            valorInformado: Number(item.valorInformado) || 0,
            valorGlosa: Number(item.valorGlosa) || 0,
            status_calculado: item.status_calculado || '',
            arquivo: item.arquivo || ''
          })
        })
      } else {
""",
    'rateio proporcional do relatorio'
)

rel = replace_once(
    rel,
    """        valorPagoBruto = Math.min(valorPagoInformado, Math.max(0, valor - valorGlosado))
        valorPago = Math.max(0, valorPagoBruto - tributos - tributosNF)
        
        const datas = obterDatasPagamento(c)
        if (datas.length > 0) {
          const valorPorData = Number((valorPago / datas.length).toFixed(2))
          const valorBrutoPorData = Number((valorPagoBruto / datas.length).toFixed(2))
          const valorTributosPorData = Number(((tributos + tributosNF) / datas.length).toFixed(2))
""",
    """        valorPagoBruto = Math.min(valorPagoInformado, Math.max(0, valor - valorGlosado))
        // Líquido da operadora desconta apenas retenções reais da operadora.
        // Tributos NF (6,15%) são um cenário comparativo do relatório.
        valorPago = Math.max(0, valorPagoBruto - tributos)
        
        const datas = obterDatasPagamento(c)
        if (datas.length > 0) {
          const valorPorData = Number((valorPago / datas.length).toFixed(2))
          const valorBrutoPorData = Number((valorPagoBruto / datas.length).toFixed(2))
          const valorTributosPorData = Number((tributos / datas.length).toFixed(2))
""",
    'fallback sem demonstrativo'
)

rel = replace_once(
    rel,
    "tributosFinal = Number(((tributos + tributosNF) - somaTributosAnterior).toFixed(2))",
    "tributosFinal = Number((tributos - somaTributosAnterior).toFixed(2))",
    'ultima parcela de tributos'
)

if 'fatorCorrecao' in rel:
    raise RuntimeError('Ainda existe fatorCorrecao no Relatorios.jsx')
if 'valorInformado * 0.0615' in imp:
    raise RuntimeError('Ainda existe fallback 6,15% no importador')

IMP.write_text(imp, encoding='utf-8')
REL.write_text(rel, encoding='utf-8')
print('Patch TISS/tributos aplicado com sucesso.')
