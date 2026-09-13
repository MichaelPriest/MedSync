import { ratearTributosPersistiveis, somarValoresMonetarios } from './tissTributos.js'

const baseFinanceira = (item = {}) => Number(
  item?.valorLiberado ?? item?.valor_liberado ?? item?.valorProcessado ?? item?.valor_processado ?? item?.valorInformado ?? item?.valor_informado ?? 0
) || 0

const guiasDoProtocolo = (protocolo = {}) => protocolo?.guias || protocolo?.guiasDoLote || []

const somaPorCampo = (itens = [], campo) => somarValoresMonetarios(
  itens.map((item) => item?.tributos?.[campo] ?? item?.[campo])
)

export const ratearTributosMovimento = (resultadoTributos = {}, protocolos = []) => {
  const listaProtocolos = Array.isArray(protocolos) ? protocolos : []
  if (!listaProtocolos.length) return []

  const rateioProtocolos = ratearTributosPersistiveis(
    resultadoTributos,
    listaProtocolos.map(baseFinanceira),
  )

  return listaProtocolos.map((protocolo, protocoloIndex) => {
    const tributosProtocolo = rateioProtocolos[protocoloIndex] || {}
    const guias = guiasDoProtocolo(protocolo)
    const rateioGuias = guias.length
      ? ratearTributosPersistiveis({
          detalhamentoPersistivel: {
            irrf: tributosProtocolo.valor_irrf,
            iss: tributosProtocolo.valor_iss,
            inss: tributosProtocolo.valor_inss,
            pis: tributosProtocolo.valor_pis,
            cofins: tributosProtocolo.valor_cofins,
            csll: tributosProtocolo.valor_csll,
          },
          naturezasPresentes: ['irrf', 'iss', 'inss', 'pis', 'cofins', 'csll'].filter(
            (natureza) => tributosProtocolo[`valor_${natureza}`] !== null && tributosProtocolo[`valor_${natureza}`] !== undefined,
          ),
        }, guias.map(baseFinanceira))
      : []

    return {
      protocolo,
      tributos: tributosProtocolo,
      guias: guias.map((guia, guiaIndex) => ({
        guia,
        tributos: rateioGuias[guiaIndex] || {},
      })),
    }
  })
}

export const validarFechamentoTributosMovimento = (resultadoTributos = {}, rateio = []) => {
  const campos = ['valor_irrf', 'valor_iss', 'valor_inss', 'valor_pis', 'valor_cofins', 'valor_csll']
  const totaisEsperados = {}
  const totaisRateados = {}

  for (const campo of campos) {
    const natureza = campo.replace('valor_', '')
    const presente = Array.isArray(resultadoTributos?.naturezasPresentes)
      && resultadoTributos.naturezasPresentes.includes(natureza)
    totaisEsperados[campo] = presente
      ? Number(resultadoTributos?.detalhamentoPersistivel?.[natureza] || 0)
      : null
    totaisRateados[campo] = presente ? somaPorCampo(rateio, campo) : null
  }

  totaisEsperados.valor_tributos = campos.some((campo) => totaisEsperados[campo] !== null)
    ? somarValoresMonetarios(campos.map((campo) => totaisEsperados[campo]))
    : null
  totaisRateados.valor_tributos = campos.some((campo) => totaisRateados[campo] !== null)
    ? somarValoresMonetarios(campos.map((campo) => totaisRateados[campo]))
    : null

  return {
    ok: campos.concat('valor_tributos').every((campo) => totaisEsperados[campo] === totaisRateados[campo]),
    esperados: totaisEsperados,
    rateados: totaisRateados,
  }
}
