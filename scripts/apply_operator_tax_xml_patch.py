from pathlib import Path
import re

IMPORTER = Path('src/pages/app/ImportarDemonstrativo.jsx')
REPORT = Path('src/pages/app/Relatorios.jsx')

imp = IMPORTER.read_text(encoding='utf-8')
rep = REPORT.read_text(encoding='utf-8')

anchor_import = "import { calcularEstadoGuiaAposPagamentoRecurso, classificarTipoPagamentoTiss, criarIndicesPagamentoTiss, localizarConciliacaoPagamentoTiss } from '../../utils/tissPagamento';"
new_import = anchor_import + "\nimport { calcularTributosOperadora, ratearValorEmCentavos } from '../../utils/tissTributos';"
if "../../utils/tissTributos" not in imp:
    if anchor_import not in imp:
        raise SystemExit('anchor import tissPagamento not found')
    imp = imp.replace(anchor_import, new_import, 1)

pattern = re.compile(r"const calcularTributos = \(\{ totalDebitos, debitosCreditos \}\) => \{.*?\n\};\n\nconst formatarData =", re.S)
replacement = """const calcularTributos = ({ totalDebitos, debitosCreditos }) => {
  const resultado = calcularTributosOperadora(debitosCreditos);
  const tributosDetalhados = (Array.isArray(debitosCreditos) ? debitosCreditos : []).filter(item => {
    const indicador = String(item?.indicador || '').trim().toUpperCase();
    const tipo = String(item?.tipo_debito_credito || '').trim();
    return ['D', '1', 'DEBITO', 'DÉBITO'].includes(indicador) && ['01', '02', '03', '04', '05', '06'].includes(tipo);
  });

  return {
    valor_total_tributos: resultado.total,
    total_debitos: parseMoney(totalDebitos),
    total_debitos_creditos: Number((Array.isArray(debitosCreditos) ? debitosCreditos : []).reduce((sum, item) => sum + (Number(item?.valor) || 0), 0).toFixed(2)),
    fonte: resultado.fonte,
    observacao: resultado.total > 0
      ? `Tributos/retencoes TISS: R$ ${resultado.total.toFixed(2)}`
      : 'Nenhum tributo TISS identificado no XML.',
    tributos_detalhados: tributosDetalhados.map(t => ({
      tipo: t.tipo_debito_credito,
      descricao: t.descricao || '',
      valor: Number(t.valor) || 0
    }))
  };
};

const formatarData ="""
imp, count = pattern.subn(replacement, imp, count=1)
if count != 1:
    raise SystemExit(f'calcularTributos replacement count={count}')

old_protocol = """      const totalBaseRateioData = protocolosComValores.reduce((sum, item) => sum + item.valorBaseRateio, 0);

      const detalhesLotes = [];

      for (const protocoloInfo of protocolosComValores) {
        const { protocolo, numeroProtocolo, valorBaseRateio, valorLiberadoProtocolo, valorProcessadoProtocolo, valorGlosaProtocolo } = protocoloInfo;"""
new_protocol = """      const tributosProtocolos = ratearValorEmCentavos(
        tributosPorData.valor_total_tributos,
        protocolosComValores.map(item => item.valorBaseRateio)
      );

      const detalhesLotes = [];

      for (let protocoloIndex = 0; protocoloIndex < protocolosComValores.length; protocoloIndex += 1) {
        const protocoloInfo = protocolosComValores[protocoloIndex];
        const { protocolo, numeroProtocolo, valorLiberadoProtocolo, valorProcessadoProtocolo, valorGlosaProtocolo } = protocoloInfo;"""
if old_protocol not in imp:
    raise SystemExit('protocol loop anchor not found')
imp = imp.replace(old_protocol, new_protocol, 1)

old_protocol_tax = """        const fatorRateioProtocolo = totalBaseRateioData > 0 ? valorBaseRateio / totalBaseRateioData : 1 / protocolosComValores.length;
        const tributosProtocolo = Number((tributosPorData.valor_total_tributos * fatorRateioProtocolo).toFixed(2));"""
new_protocol_tax = """        const tributosProtocolo = Number(tributosProtocolos[protocoloIndex] || 0);"""
if old_protocol_tax not in imp:
    raise SystemExit('protocol tax anchor not found')
imp = imp.replace(old_protocol_tax, new_protocol_tax, 1)

old_guide_loop = """        const totalBaseRateioGuia = guiasComValores.reduce((sum, item) => sum + item.valorBaseRateioGuia, 0);

        for (const guiaInfo of guiasComValores) {
          const { guia, valorBaseRateioGuia, valorInformadoGuia, valorProcessadoGuia, valorLiberadoGuia, possuiValorLiberadoGuia, valorGlosaGuia } = guiaInfo;"""
new_guide_loop = """        const tributosGuias = ratearValorEmCentavos(
          tributosProtocolo,
          guiasComValores.map(item => item.valorBaseRateioGuia)
        );

        for (let guiaIndex = 0; guiaIndex < guiasComValores.length; guiaIndex += 1) {
          const guiaInfo = guiasComValores[guiaIndex];
          const { guia, valorInformadoGuia, valorProcessadoGuia, valorLiberadoGuia, possuiValorLiberadoGuia, valorGlosaGuia } = guiaInfo;"""
if old_guide_loop not in imp:
    raise SystemExit('guide loop anchor not found')
imp = imp.replace(old_guide_loop, new_guide_loop, 1)

old_guide_tax = """          const fatorRateioGuia = totalBaseRateioGuia > 0 ? valorBaseRateioGuia / totalBaseRateioGuia : 1 / guias.length;
          
          let tributosGuia = Number((tributosProtocolo * fatorRateioGuia).toFixed(2));
          if (tributosGuia === 0 && tributosProtocolo > 0) {
            tributosGuia = Number((tributosProtocolo / guias.length).toFixed(2));
          }"""
new_guide_tax = """          const tributosGuia = Number(tributosGuias[guiaIndex] || 0);"""
if old_guide_tax not in imp:
    raise SystemExit('guide tax anchor not found')
imp = imp.replace(old_guide_tax, new_guide_tax, 1)

old_report = """      if (pagamentosPorDemonstrativo.length > 0) {
        const brutoDemonstrativos = pagamentosPorDemonstrativo.reduce((total, item) => total + item.valorBruto, 0)
        const limitePagoBruto = Math.max(0, valor - valorGlosado)
        const brutoReal = Math.min(brutoDemonstrativos, limitePagoBruto)
        const fatorCorrecao = brutoDemonstrativos > 0 ? brutoReal / brutoDemonstrativos : 0

        pagamentosPorDemonstrativo.forEach(item => {
          const valorBrutoCorrigido = Number((item.valorBruto * fatorCorrecao).toFixed(2))
          const valorTributosCorrigido = Number((item.valorTributos * fatorCorrecao).toFixed(2))
          const valorLiquidoCorrigido = Math.max(0, valorBrutoCorrigido - valorTributosCorrigido)"""
new_report = """      if (pagamentosPorDemonstrativo.length > 0) {
        // Pagamentos por demonstrativo são movimentos financeiros efetivamente informados
        // pela operadora. Nunca reduzir bruto/tributos para "caber" no saldo atual da
        // conciliação: isso distorce pagamentos de recurso e os tributos TISS do XML.
        pagamentosPorDemonstrativo.forEach(item => {
          const valorBrutoCorrigido = Number(Number(item.valorBruto || 0).toFixed(2))
          const valorTributosCorrigido = Number(Number(item.valorTributos || 0).toFixed(2))
          const valorLiquidoCorrigido = Math.max(0, Number((valorBrutoCorrigido - valorTributosCorrigido).toFixed(2)))"""
if old_report not in rep:
    raise SystemExit('report correction factor anchor not found')
rep = rep.replace(old_report, new_report, 1)

IMPORTER.write_text(imp, encoding='utf-8')
REPORT.write_text(rep, encoding='utf-8')
print('Operator tax XML patch applied.')
