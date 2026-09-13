import { ratearTributosMovimento, validarFechamentoTributosMovimento } from './tissTributosMovimento.js'

export const CAMPOS_TRIBUTOS_TISS = [
  'valor_irrf',
  'valor_iss',
  'valor_inss',
  'valor_pis',
  'valor_cofins',
  'valor_csll',
  'valor_tributos',
]

const valorOuNull = (valor) => {
  if (valor === null || valor === undefined || valor === '') return null
  const numero = Number(valor)
  return Number.isFinite(numero) ? numero : null
}

export const selecionarTributosPersistiveis = (tributos = {}) => Object.fromEntries(
  CAMPOS_TRIBUTOS_TISS.map((campo) => [campo, valorOuNull(tributos?.[campo])]),
)

export const mesclarTributosNoPayload = (payload = {}, tributos = {}) => ({
  ...payload,
  ...selecionarTributosPersistiveis(tributos),
})

const numeroProtocolo = (protocolo = {}) => protocolo?.numeroProtocolo ?? protocolo?.numero_protocolo ?? null
const numeroLote = (protocolo = {}) => protocolo?.numeroLote ?? protocolo?.numero_lote ?? null
const numeroGuiaPrestador = (guia = {}) => guia?.numeroGuiaPrestador ?? guia?.numero_guia_prestador ?? null
const numeroGuiaOperadora = (guia = {}) => guia?.numeroGuiaOperadora ?? guia?.numero_guia_operadora ?? null

export const prepararPersistenciaTributosMovimento = (resultadoTributos = {}, protocolos = []) => {
  const rateio = ratearTributosMovimento(resultadoTributos, protocolos)
  const fechamento = validarFechamentoTributosMovimento(resultadoTributos, rateio)

  if (!fechamento.ok) {
    throw new Error('Rateio tributário não fecha com os valores do demonstrativo.')
  }

  return {
    fonte: resultadoTributos?.fonte || null,
    fechamento,
    protocolos: rateio.map(({ protocolo, tributos, guias }) => ({
      numero_protocolo: numeroProtocolo(protocolo),
      numero_lote: numeroLote(protocolo),
      tributos: selecionarTributosPersistiveis(tributos),
      guias: guias.map(({ guia, tributos: tributosGuia }) => ({
        numero_guia_prestador: numeroGuiaPrestador(guia),
        numero_guia_operadora: numeroGuiaOperadora(guia),
        tributos: selecionarTributosPersistiveis(tributosGuia),
      })),
    })),
  }
}
