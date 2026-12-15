import {
  normalizarVersaoTiss,
  TISS_VERSAO_PREFERENCIAL_ATUAL,
  TISS_VERSOES_SUPORTADAS,
} from './tissVersionRegistry.js'

import { TISS_WEBSERVICE_IDS, tissServiceMetadata } from '../../supabase/functions/_shared/tissWebserviceCatalog.mjs'

export const TISS_SERVICOS_WEBSERVICE = TISS_WEBSERVICE_IDS

export const obterWsdlTiss = (value, servico) => {
  const versao = normalizarVersaoTiss(value)
  return versao ? tissServiceMetadata(versao, servico)?.wsdl || null : null
}

export const versaoTissSuportaServico = (value, servico) => {
  const versao = normalizarVersaoTiss(value)
  return Boolean(versao && tissServiceMetadata(versao, servico))
}

export const obterCapacidadesVersaoTiss = (value) => {
  const versao = normalizarVersaoTiss(value)
  if (!versao) return null

  const servicos = Object.values(TISS_SERVICOS_WEBSERVICE).reduce((acc, servico) => {
    acc[servico] = {
      suportado: versaoTissSuportaServico(versao, servico),
      wsdl: obterWsdlTiss(versao, servico),
      ...tissServiceMetadata(versao, servico),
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
