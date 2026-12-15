import { buildTissHeader, buildTissWebServiceEnvelope, escapeXml, providerContractXml } from './tiss.ts'
import { HttpError } from './auth.ts'
import { assertTissPayloadBeforeTransport } from './tissSchemaValidation.ts'

type Field = [string, string]
const trim = (value: unknown) => String(value ?? '').trim()
const field = (name: string, value: unknown, max: number, required = true): Field => {
  const text = trim(value)
  if ((!text && required) || Array.from(text).length > max) throw new HttpError(400, `Campo ${name} inválido ou excede ${max} caracteres.`)
  return [name, text]
}
const choice = (name: string, value: unknown, allowed: string[]): Field => {
  const text = trim(value)
  if (!allowed.includes(text)) throw new HttpError(400, `Valor inválido para ${name}.`)
  return [name, text]
}
const xml = (fields: Field[]) => fields.filter(([, value]) => value !== '').map(([name, value]) => `<tiss:${name}>${escapeXml(value)}</tiss:${name}>`).join('')
const values = (fields: Field[]) => fields.filter(([, value]) => value !== '').map(([, value]) => value)
const wrap = (name: string, content: string) => `<tiss:${name}>${content}</tiss:${name}>`
const checked = (config: any, envelope: string) => {
  assertTissPayloadBeforeTransport(config, envelope)
  return envelope
}

export function requestClinicalCancellation(config: any, operatorAns: string, input: any) {
  const provider = providerContractXml(config)
  const lot = trim(input?.numero_lote)
  const guides = Array.isArray(input?.guias) ? input.guias : []
  if (Boolean(lot) === Boolean(guides.length) || guides.length > 100) throw new HttpError(400, 'Informe um lote ou de 1 a 100 guias para cancelamento, nunca ambos.')
  const blocks: Field[][] = lot ? [[
    field('numeroLote', lot, 12),
    field('numeroProtocolo', input?.numero_protocolo, 12, false),
  ]] : guides.map((guide: any) => [
    choice('tipoGuia', guide?.tipo_guia, ['1', '2', '3']),
    field('numeroGuiaPrestador', guide?.numero_guia_prestador, 20),
    field('numeroGuiaOperadora', guide?.numero_guia_operadora, 20, false),
    field('numeroProtocolo', guide?.numero_protocolo, 12, false),
  ])
  const body = provider.xml + wrap('tipoCancelamento', blocks.map(fields => wrap(lot ? 'tipoCancelamentoLote' : 'tipoCancelamentoGuia', xml(fields))).join(''))
  return checked(config, buildTissWebServiceEnvelope({
    wrapper: 'cancelaGuiaWS', bodyElement: 'cancelaGuia', bodyXml: body,
    bodyValues: [...provider.values, ...blocks.flatMap(values)],
    header: buildTissHeader(config, operatorAns, 'CANCELA_GUIA'),
  }))
}

export function requestClinicalDocument(config: any, operatorAns: string, input: any) {
  const content = trim(input?.documento_base64).replace(/\s+/g, '')
  if (!content || content.length > 16 * 1024 * 1024 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(content)) {
    throw new HttpError(400, 'Documento deve conter Base64 válido, sem prefixo data URI, até 16 MiB codificados.')
  }
  const refs: Field[] = [
    field('numeroLote', input?.numero_lote, 12, false),
    field('numeroProtocolo', input?.numero_protocolo, 12, false),
    field('numeroGuiaPrestador', input?.numero_guia_prestador, 20, false),
    field('numeroGuiaOperadora', input?.numero_guia_operadora, 20, false),
  ]
  if (!values(refs).length) throw new HttpError(400, 'Informe a referência ao lote, protocolo ou guia do documento.')
  const fields: Field[] = [
    ...refs, field('numeroDocumento', input?.numero_documento, 20),
    choice('naturezaGuia', input?.natureza_guia, ['1', '2', '3']),
    choice('formatoDocumento', input?.formato_documento, ['01', '02', '03', '04', '05', '06', '07', '08', '09']),
    field('seqReferenciaItem', input?.seq_referencia_item, 4, false),
    ['documento', content],
    field('tipoDocumento', input?.tipo_documento, 2),
    field('observacao', input?.observacao, 500, false),
  ]
  // The capital O in envioDOcumento is intentional: it matches the official WS schema.
  return checked(config, buildTissWebServiceEnvelope({
    wrapper: 'envioDocumentoWS', bodyElement: 'envioDOcumento', bodyXml: xml(fields), bodyValues: values(fields),
    header: buildTissHeader(config, operatorAns, 'ENVIO_DOCUMENTO'),
  }))
}

export function requestClinicalAuthorizationSadt(config: any, operatorAns: string, input: any) {
  const provider = providerContractXml(config)
  const cab: Field[] = [field('registroANS', operatorAns, 6), field('numeroGuiaPrestador', input?.numero_guia_prestador, 20)]
  const principal: Field[] = [field('numeroGuiaPrincipal', input?.numero_guia_principal, 20, false), choice('tipoEtapaAutorizacao', input?.etapa_autorizacao, ['1', '2'])]
  const beneficiary: Field[] = [field('numeroCarteira', input?.numero_carteira, 20), choice('atendimentoRN', input?.atendimento_rn || 'N', ['S', 'N'])]
  const requester: Field[] = [field('nomeContratadoSolicitante', input?.nome_contratado_solicitante, 70)]
  const professional = input?.profissional || {}
  const prof: Field[] = [
    field('nomeProfissional', professional.nome, 70, false),
    field('conselhoProfissional', professional.conselho, 2),
    field('numeroConselhoProfissional', professional.numero_conselho, 15),
    field('UF', professional.uf_ans, 2),
    field('CBOS', professional.cbo, 6),
  ]
  const clinical: Field[] = [
    choice('caraterAtendimento', input?.carater_atendimento, ['1', '2']),
    field('dataSolicitacao', input?.data_solicitacao, 10),
    field('indicacaoClinica', input?.indicacao_clinica, 500, false),
  ]
  const procedures = Array.isArray(input?.procedimentos) ? input.procedimentos : []
  if (!procedures.length || procedures.length > 100) throw new HttpError(400, 'Informe de 1 a 100 procedimentos solicitados.')
  const items = procedures.map((p: any) => {
    const quantity = Number(p?.quantidade)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) throw new HttpError(400, 'Quantidade solicitada deve ser inteira entre 1 e 999.')
    const fields: Field[] = [field('codigoTabela', p?.codigo_tabela, 2), field('codigoProcedimento', p?.codigo_procedimento, 10), field('descricaoProcedimento', p?.descricao, 150)]
    return { xml: wrap('procedimentosSolicitados', wrap('procedimento', xml(fields)) + wrap('quantidadeSolicitada', String(quantity))), values: [...values(fields), String(quantity)] }
  })
  const providerInner = provider.xml.replace(/^<tiss:dadosPrestador>|<\/tiss:dadosPrestador>$/g, '')
  const body = wrap('solicitacaoSP-SADT', wrap('cabecalhoSolicitacao', xml(cab)) + xml(principal) + wrap('dadosBeneficiario', xml(beneficiary)) + wrap('dadosSolicitante', wrap('contratadoSolicitante', providerInner) + xml(requester) + wrap('profissionalSolicitante', xml(prof))) + xml(clinical) + items.map((item: {xml: string}) => item.xml).join(''))
  return checked(config, buildTissWebServiceEnvelope({
    wrapper: 'solicitacaoProcedimentoWS', bodyElement: 'solicitacaoProcedimento', bodyXml: body,
    bodyValues: [...values(cab), ...values(principal), ...values(beneficiary), ...provider.values, ...values(requester), ...values(prof), ...values(clinical), ...items.flatMap((item: {values: string[]}) => item.values)],
    header: buildTissHeader(config, operatorAns, 'SOLICITACAO_PROCEDIMENTOS'),
  }))
}
