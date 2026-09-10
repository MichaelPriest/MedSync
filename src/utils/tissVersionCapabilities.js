import {
  normalizarVersaoTiss,
  TISS_VERSAO_PREFERENCIAL_ATUAL,
  TISS_VERSOES_SUPORTADAS,
} from './tissVersionRegistry.js'

export const TISS_SERVICOS_WEBSERVICE = Object.freeze({
  RECURSO_GLOSA: 'recurso_glosa',
  SOLICITACAO_DEMONSTRATIVO_RETORNO: 'solicitacao_demonstrativo_retorno',
  STATUS_RECURSO_GLOSA: 'status_recurso_glosa',
})

const WSDL_BASE = Object.freeze({
  [TISS_SERVICOS_WEBSERVICE.RECURSO_GLOSA]: 'tissRecursoGlosa',
  [TISS_SERVICOS_WEBSERVICE.SOLICITACAO_DEMONSTRATIVO_RETORNO]: 'tissSolicitacaoDemonstrativoRetorno',
  [TISS_SERVICOS_WEBSERVICE.STATUS_RECURSO_GLOSA]: 'tissSolicitacaoStatusRecursoGlosa',
})

const tokenVersao = (versao) => `V${versao.replaceAll('.', '_')}`

export const obterWsdlTiss = (value, servico) => {
  const versao = normalizarVersaoTiss(value)
  const base = WSDL_BASE[servico]
  if (!versao || !base) return null
  return `${base}${tokenVersao(versao)}.wsdl`
}

export const versaoTissSuportaServico = (value, servico) => {
  const versao = normalizarVersaoTiss(value)
  return Boolean(versao && WSDL_BASE[servico] && TISS_VERSOES_SUPORTADAS.includes(versao))
}

export const obterCapacidadesVersaoTiss = (value) => {
  const versao = normalizarVersaoTiss(value)
  if (!versao) return null

  const servicos = Object.values(TISS_SERVICOS_WEBSERVICE).reduce((acc, servico) => {
    acc[servico] = {
      suportado: versaoTissSuportaServico(versao, servico),
      wsdl: obterWsdlTiss(versao, servico),
    }
    return acc
  }, {})

  return {
    versao,
    perfil: versao === TISS_VERSAO_PREFERENCIAL_ATUAL
      ? 'vigente'
      : (versao.startsWith('3.') ? 'legado' : 'compatibilidade'),
    servicos,
  }
}

export const MATRIZ_COMPATIBILIDADE_TISS = Object.freeze(
  TISS_VERSOES_SUPORTADAS.map((versao) => obterCapacidadesVersaoTiss(versao)),
)
