import { HttpError } from './auth.ts'
import { requestClinicalAuthorizationSadt, requestClinicalCancellation, requestClinicalDocument } from './tissClinicalServiceRequests.ts'
import { requestDemonstrative, requestEligibility, requestStatusAuthorization, requestStatusProtocol, requestStatusResource } from './tissRequests.ts'
import { buildResourceGlosaRequest } from './tissResourceRequest.ts'
import { buildClinicalLotTissXml } from './tissClinicalLotRequest.ts'
import { assertTissPayloadBeforeTransport } from './tissSchemaValidation.ts'
import { tissServiceMetadata } from './tissWebserviceCatalog.mjs'

export const simulateClinicalWebservice = (version: string, service: string) => {
  const metadata = tissServiceMetadata(version, service)
  if (!metadata?.xsdPackaged) throw new HttpError(400, 'XSD oficial indisponível para esta versão.')
  // Synthetic identifiers only; never read production credentials or real patient records.
  const config = { versao_padrao: version, integration_provider: 'DIRECT', auth_type: 'NONE', codigo_prestador_operadora: '123456', nome_prestador: 'Prestador fictício' }
  const ans = '000000'
  const guide = 'TESTE-001'
  let xml: string
  switch (service) {
    case 'elegibilidade': xml = requestEligibility(config, ans, { numero_carteira: 'TESTE123', nome_beneficiario: 'Paciente fictício' }); break
    case 'status_autorizacao': xml = requestStatusAuthorization(config, ans, { numero_guia_prestador: guide, numero_carteira: 'TESTE123', atendimento_rn: 'N', nome_beneficiario: 'Paciente fictício' }); break
    case 'solicitacao_demonstrativo_retorno': xml = requestDemonstrative(config, ans, { tipo: 'ANALISE_CONTA', protocolos: ['1234567890'] }).xml; break
    case 'status_recurso_glosa': xml = requestStatusResource(config, ans, '1234567890'); break
    case 'recurso_glosa': xml = buildResourceGlosaRequest(config, ans, {
      nomeOperadora: 'Operadora fictícia', numeroProtocoloGlosa: '1234567890', numeroLoteRecurso: '1', numeroGuiaRecGlosaPrestador: '1', dataRecurso: '2026-01-01',
      itens: [{ numeroGuiaOrigem: 'TESTE001', numeroGuiaOperadora: 'TESTE002', sequencialItem: '1', dataInicio: '2026-01-01', codigoTabela: '22', codigoProcedimento: '10101012', descricaoProcedimento: 'Procedimento fictício', codigoGlosa: '1001', valorRecursado: 10, justificativa: 'Simulação sem transmissão', loteCobrancaOrigem: '1' }],
    }).xml; break
    case 'lote_guias': xml = buildClinicalLotTissXml({
      config, operatorAns: ans, lot: { numero_lote: '1', versao_tiss: version }, channel: 'webservice',
      guides: [{
        guide: { tipo_guia: 'CONSULTA', numero_guia_prestador: guide, versao_tiss: version },
        attendance: { tiss_indicador_acidente: '9', tiss_regime_atendimento: '01', tiss_tipo_consulta: '1', data_entrada: '2026-01-01' },
        beneficiary: { numero_carteira: 'TESTE123', atendimento_rn: false },
        professional: { nome: 'Profissional fictício', codigo_conselho_ans: '06', numero_conselho: '12345', uf_conselho: 'SP', cbo: '225125' },
        authorization: null, unit: { nome: 'Prestador fictício', cnes: '1234567' },
        items: [{ tipo_lancamento: 'procedimento', codigo_tabela: '22', codigo_procedimento: '10101012', descricao: 'Procedimento fictício', data_execucao: '2026-01-01', quantidade: 1, valor_unitario: 100, valor_total: 100 }],
      }],
    }).xml; break
    case 'status_protocolo': xml = requestStatusProtocol(config, ans, '1234567890'); break
    case 'cancelamento_guia': xml = requestClinicalCancellation(config, ans, { guias: [{ tipo_guia: '2', numero_guia_prestador: guide }] }); break
    case 'envio_documentos': xml = requestClinicalDocument(config, ans, { numero_guia_prestador: guide, numero_documento: 'TESTE-DOC', natureza_guia: '2', formato_documento: '03', tipo_documento: '04', documento_base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==' }); break
    case 'solicitacao_procedimento': xml = requestClinicalAuthorizationSadt(config, ans, {
      numero_guia_prestador: guide, numero_carteira: 'TESTE123', etapa_autorizacao: '1', nome_contratado_solicitante: 'Prestador fictício', profissional: { nome: 'Profissional fictício', conselho: '06', numero_conselho: '12345', uf_ans: '35', cbo: '225125' }, carater_atendimento: '1', data_solicitacao: '2026-01-01', procedimentos: [{ codigo_tabela: '22', codigo_procedimento: '10101012', descricao: 'Procedimento fictício', quantidade: 1 }],
    }); break
    default: throw new HttpError(400, 'Simulador de geração ainda não disponível para este serviço. Utilize a validação de XML existente.')
  }
  const validation = assertTissPayloadBeforeTransport(config, xml)
  if (String(validation.root || '').split(':').pop() !== metadata.requestRoot) throw new HttpError(500, 'Raiz gerada divergente do catálogo.')
  return { ...validation, servico: service, modo_teste: true, transmitido: false, xml }
}
