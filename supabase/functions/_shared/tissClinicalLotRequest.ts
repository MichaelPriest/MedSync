import { HttpError } from './auth.ts'
import { formatTissClinicalDateTime, formatTissClinicalEndTime } from './clinicaTissDateTime.mjs'
import {
  buildTissHeader,
  buildTissWebServiceEnvelope,
  escapeXml,
  md5,
  providerContractXml,
  resolveProviderCodeByScope,
  withProviderCode,
} from './tiss.ts'
import { isOrizonProvider } from './tissProviders/orizon.ts'

const trim = (value: unknown) => String(value ?? '').trim()
const digits = (value: unknown) => String(value ?? '').replace(/\D/g, '')
const isoDate = (value: unknown) => {
  const text = trim(value)
  return text ? text.slice(0, 10) : ''
}
// data_execucao é timestamptz (UTC); hora_final no metadata é
// relógio local da agenda. Todos os horários da mesma guia devem
// ser exportados no fuso da unidade e validados antes de gerar o hash.
const compareClinicalItems = (left: any, right: any) => {
  const a = clinicalTissPeriod(left, 'lançamento')
  const b = clinicalTissPeriod(right, 'lançamento')
  const chronologicalA = `${a.date}T${a.start || '00:00:00'}`
  const chronologicalB = `${b.date}T${b.start || '00:00:00'}`
  const byDateTime = chronologicalA.localeCompare(chronologicalB)
  if (byDateTime) return byDateTime
  const seqA = Number(left?.sequencia)
  const seqB = Number(right?.sequencia)
  if (Number.isFinite(seqA) && Number.isFinite(seqB) && seqA !== seqB) return seqA - seqB
  return 0
}

const clinicalTissPeriod = (item: any, description: string) => {
  let execution: { date: string, time: string }
  let end: string
  try {
    execution = formatTissClinicalDateTime(item?.data_execucao)
    end = formatTissClinicalEndTime(item?.metadata?.hora_final)
  } catch (error) {
    throw new HttpError(409,
      `Pendência TISS: horário inválido no ${description} ${item?.sequencia || ''}: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (execution.time && end && end < execution.time) {
    throw new HttpError(409,
      `Pendência TISS: hora final ${end} anterior ao início ${execution.time} no ${description} ${item?.sequencia || ''}. Confira os registros da agenda.`)
  }
  return { date: execution.date, start: execution.time, end }
}

const money = (value: unknown) => Number(value || 0).toFixed(2)
const quantity = (value: unknown) => {
  const n = Number(value || 0)
  if (!Number.isFinite(n) || n <= 0) return ''
  return Number.isInteger(n) ? String(n) : String(n)
}

const formatAnsTissFileXml = (xml: string) => {
  const normalized = xml
    .replace(/xmlns:tiss=/g, 'xmlns:ans=')
    .replace(/<(\/?)tiss:/g, '<$1ans:')
    .replace(/>\s*</g, '><')
    .replace(/></g, '>\n<')

  let depth = 0
  return normalized.split('\n').map((token) => {
    const trimmed = token.trim()
    const closing = /^<\//.test(trimmed)
    const declaration = /^<\?/.test(trimmed)
    const selfClosing = /\/>$/.test(trimmed)
    const opensAndClosesSameLine = /^<[^!?/][^>]*>.*<\/[^>]+>$/.test(trimmed)
    const opening = /^<[^!?/][^>]*>$/.test(trimmed) && !selfClosing && !opensAndClosesSameLine

    if (closing) depth = Math.max(0, depth - 1)
    const line = `${'  '.repeat(depth)}${trimmed}`
    if (!closing && !declaration && opening) depth += 1
    return line
  }).join('\r\n')
}

const UF_CODES: Record<string, string> = {
  RO: '11', AC: '12', AM: '13', RR: '14', PA: '15', AP: '16', TO: '17',
  MA: '21', PI: '22', CE: '23', RN: '24', PB: '25', PE: '26', AL: '27',
  SE: '28', BA: '29', MG: '31', ES: '32', RJ: '33', SP: '35', PR: '41',
  SC: '42', RS: '43', MS: '50', MT: '51', GO: '52', DF: '53', EX: '98',
}

const required = (value: unknown, label: string) => {
  const text = trim(value)
  if (!text) throw new HttpError(409, `Pendência TISS: ${label}.`)
  return text
}

const tissLength = (value: unknown) => Array.from(trim(value)).length

// Tipos st_textoN do XSD ANS contam caracteres Unicode, não bytes.
// Campos descritivos podem ser reduzidos ao limite; identificadores não.
const tissDescription = (value: unknown, max: number, label: string) => {
  const normalized = trim(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ')
  const result = Array.from(normalized).slice(0, max).join('')
  if (!result) throw new HttpError(409, `Pendência TISS: ${label}.`)
  return result
}

const requiredTiss = (value: unknown, label: string, max: number) => {
  const result = required(value, label)
  const length = tissLength(result)
  if (length > max) {
    throw new HttpError(409, `Pendência TISS: ${label} excede o limite de ${max} caracteres do padrão ANS (recebido: ${length}). Ajuste o cadastro; o identificador não será truncado.`)
  }
  return result
}

const requiredNumericTiss = (value: unknown, label: string, max: number) => {
  const result = requiredTiss(value, label, max)
  if (!/^\d+$/.test(result)) throw new HttpError(409, `Pendência TISS: ${label} deve conter somente números.`)
  return result
}

const normalizeUf = (value: unknown) => {
  const raw = trim(value).toUpperCase()
  if (/^\d{2}$/.test(raw)) return raw
  return UF_CODES[raw] || ''
}

const normalizeYesNo = (value: unknown) => {
  if (value === true || ['S', 'SIM', '1', 'TRUE'].includes(trim(value).toUpperCase())) return 'S'
  return 'N'
}

const normalizeCarater = (value: unknown) => {
  const raw = trim(value).toUpperCase()
  if (raw === '1' || raw.includes('ELET')) return '1'
  if (raw === '2' || raw.includes('URG') || raw.includes('EMERG')) return '2'
  return ''
}

const providerBody = (config: any) => {
  const provider = providerContractXml(config)
  const identity = provider.values?.[0]
  if (identity && tissLength(identity) > 14) {
    throw new HttpError(409, 'Pendência TISS: código/CNPJ do contratado excede o limite de 14 caracteres do XSD ANS.')
  }
  const xml = provider.xml
    .replace(/^<tiss:dadosPrestador>/, '')
    .replace(/<\/tiss:dadosPrestador>$/, '')
  return { xml, values: provider.values }
}

const professionalXml = (professional: any, values: unknown[]) => {
  if (!professional) throw new HttpError(409, 'Pendência TISS: profissional executante não vinculado à guia.')
  const conselho = required(professional.codigo_conselho_ans, 'código ANS do conselho profissional')
  const numero = requiredTiss(professional.numero_conselho, 'número do conselho profissional', 15)
  const uf = required(normalizeUf(professional.uf_conselho), 'UF do conselho profissional')
  const cbo = required(professional.cbo, 'CBO do profissional')
  const nome = professional.nome ? tissDescription(professional.nome, 70, 'nome do profissional') : ''
  if (nome) values.push(nome)
  values.push(conselho, numero, uf, cbo)
  return `${nome ? `<tiss:nomeProfissional>${escapeXml(nome)}</tiss:nomeProfissional>` : ''}` +
    `<tiss:conselhoProfissional>${escapeXml(conselho)}</tiss:conselhoProfissional>` +
    `<tiss:numeroConselhoProfissional>${escapeXml(numero)}</tiss:numeroConselhoProfissional>` +
    `<tiss:UF>${escapeXml(uf)}</tiss:UF>` +
    `<tiss:CBOS>${escapeXml(cbo)}</tiss:CBOS>`
}

const honorariumProfessionalXml = (professional: any, values: unknown[]) => {
  if (!professional) throw new HttpError(409, 'Pendência TISS: profissional do honorário não informado.')
  const nome = tissDescription(required(professional.nome, 'nome do profissional do honorário'), 70, 'nome do profissional do honorário')
  const conselho = required(professional.codigo_conselho_ans, 'código ANS do conselho profissional')
  const numero = requiredTiss(professional.numero_conselho, 'número do conselho profissional', 15)
  const uf = required(normalizeUf(professional.uf_conselho), 'UF do conselho profissional')
  const cbo = required(professional.cbo, 'CBO do profissional')
  values.push(nome, conselho, numero, uf, cbo)
  return `<tiss:nomeProf>${escapeXml(nome)}</tiss:nomeProf>` +
    `<tiss:conselho>${escapeXml(conselho)}</tiss:conselho>` +
    `<tiss:numeroConselhoProfissional>${escapeXml(numero)}</tiss:numeroConselhoProfissional>` +
    `<tiss:UF>${escapeXml(uf)}</tiss:UF>` +
    `<tiss:CBOS>${escapeXml(cbo)}</tiss:CBOS>`
}

const guideHeaderXml = (operatorAns: string, guide: any, values: unknown[]) => {
  const number = requiredTiss(guide.numero_guia_prestador, 'número da guia do prestador', 20)
  values.push(operatorAns, number)
  return `<tiss:registroANS>${escapeXml(operatorAns)}</tiss:registroANS>` +
    `<tiss:numeroGuiaPrestador>${escapeXml(number)}</tiss:numeroGuiaPrestador>`
}

const beneficiaryXml = (beneficiary: any, attendance: any, values: unknown[]) => {
  const card = requiredTiss(beneficiary?.numero_carteira, 'número da carteira do beneficiário', 20)
  const rn = normalizeYesNo(attendance?.atendimento_rn ?? beneficiary?.atendimento_rn)
  values.push(card, rn)
  return `<tiss:numeroCarteira>${escapeXml(card)}</tiss:numeroCarteira>` +
    `<tiss:atendimentoRN>${rn}</tiss:atendimentoRN>`
}

const procedureDataXml = (item: any, values: unknown[]) => {
  const table = required(item?.codigo_tabela, 'código da tabela do procedimento')
  const code = requiredTiss(item?.codigo_procedimento, 'código do procedimento', 10)
  const description = tissDescription(required(item?.descricao, 'descrição do procedimento'), 150, 'descrição do procedimento')
  values.push(table, code, description)
  return `<tiss:codigoTabela>${escapeXml(table)}</tiss:codigoTabela>` +
    `<tiss:codigoProcedimento>${escapeXml(code)}</tiss:codigoProcedimento>` +
    `<tiss:descricaoProcedimento>${escapeXml(description)}</tiss:descricaoProcedimento>`
}

const consultationXml = ({
  config, operatorAns, guide, attendance, beneficiary, professional, unit, items,
}: any, values: unknown[]) => {
  if (!items.length) throw new HttpError(409, `Pendência TISS: guia ${guide.numero_guia_prestador} sem procedimento.`)
  if (items.some((item: any) => item?.tipo_lancamento === 'outra_despesa')) {
    throw new HttpError(409, `Pendência TISS: outras despesas não são permitidas na guia de consulta ${guide.numero_guia_prestador}.`)
  }
  if (items.length > 1) throw new HttpError(409, `Guia de consulta ${guide.numero_guia_prestador} possui mais de um procedimento. Separe os procedimentos conforme o tipo de guia TISS.`)
  const item = items[0]
  const provider = providerBody(config)
  const cnes = required(unit?.cnes || professional?.cnes, 'CNES do contratado executante')
  const accident = required(attendance?.tiss_indicador_acidente, 'indicador de acidente')
  const regime = required(attendance?.tiss_regime_atendimento, 'regime de atendimento')
  const type = required(attendance?.tiss_tipo_consulta, 'tipo de consulta')
  const date = required(isoDate(item?.data_execucao || attendance?.data_entrada), 'data do atendimento')
  const table = required(item?.codigo_tabela, 'código da tabela do procedimento')
  const code = required(item?.codigo_procedimento, 'código do procedimento')
  const value = money(item?.valor_total || item?.valor_unitario)
  const coverage = trim(attendance?.tiss_cobertura_especial)
  const occupational = trim(attendance?.tiss_saude_ocupacional)

  const parts: string[] = []
  parts.push(`<tiss:cabecalhoConsulta>${guideHeaderXml(operatorAns, guide, values)}</tiss:cabecalhoConsulta>`)
  if (trim(guide.numero_guia_operadora)) {
    values.push(trim(guide.numero_guia_operadora))
    parts.push(`<tiss:numeroGuiaOperadora>${escapeXml(trim(guide.numero_guia_operadora))}</tiss:numeroGuiaOperadora>`)
  }
  parts.push(`<tiss:dadosBeneficiario>${beneficiaryXml(beneficiary, attendance, values)}</tiss:dadosBeneficiario>`)
  values.push(...provider.values, cnes)
  parts.push(`<tiss:contratadoExecutante>${provider.xml}<tiss:CNES>${escapeXml(cnes)}</tiss:CNES></tiss:contratadoExecutante>`)
  parts.push(`<tiss:profissionalExecutante>${professionalXml(professional, values)}</tiss:profissionalExecutante>`)
  values.push(accident)
  parts.push(`<tiss:indicacaoAcidente>${escapeXml(accident)}</tiss:indicacaoAcidente>`)

  const attendanceParts: string[] = []
  if (coverage) { values.push(coverage); attendanceParts.push(`<tiss:coberturaEspecial>${escapeXml(coverage)}</tiss:coberturaEspecial>`) }
  values.push(regime)
  attendanceParts.push(`<tiss:regimeAtendimento>${escapeXml(regime)}</tiss:regimeAtendimento>`)
  if (occupational) { values.push(occupational); attendanceParts.push(`<tiss:saudeOcupacional>${escapeXml(occupational)}</tiss:saudeOcupacional>`) }
  values.push(date, type, table, code, value)
  attendanceParts.push(
    `<tiss:dataAtendimento>${date}</tiss:dataAtendimento>` +
    `<tiss:tipoConsulta>${escapeXml(type)}</tiss:tipoConsulta>` +
    `<tiss:procedimento><tiss:codigoTabela>${escapeXml(table)}</tiss:codigoTabela><tiss:codigoProcedimento>${escapeXml(code)}</tiss:codigoProcedimento><tiss:valorProcedimento>${value}</tiss:valorProcedimento></tiss:procedimento>`
  )
  parts.push(`<tiss:dadosAtendimento>${attendanceParts.join('')}</tiss:dadosAtendimento>`)
  return `<tiss:guiaConsulta>${parts.join('')}</tiss:guiaConsulta>`
}

const authorizationSadtXml = (authorization: any, guide: any, values: unknown[]) => {
  if (!authorization) return ''
  const operatorGuideRaw = trim(authorization.numero_guia_operadora || guide.numero_guia_operadora)
  const operatorGuide = operatorGuideRaw ? requiredTiss(operatorGuideRaw, 'número da guia da operadora', 20) : ''
  // A data da autorização é a concedida pela operadora, quando informada.
  // respondido_em representa apenas quando o usuário registrou a informação.
  const authDate = isoDate(
    authorization?.resposta?.data_autorizacao_informada
    || authorization.respondido_em || authorization.solicitado_em || authorization.created_at
  )
  if (!authDate) return ''
  const password = authorization.senha_autorizacao ? requiredTiss(authorization.senha_autorizacao, 'senha de autorização', 20) : ''
  const expiry = isoDate(authorization.validade_senha)
  if (operatorGuide) values.push(operatorGuide)
  values.push(authDate)
  if (password) values.push(password)
  if (expiry) values.push(expiry)
  return `<tiss:dadosAutorizacao>` +
    `${operatorGuide ? `<tiss:numeroGuiaOperadora>${escapeXml(operatorGuide)}</tiss:numeroGuiaOperadora>` : ''}` +
    `<tiss:dataAutorizacao>${authDate}</tiss:dataAutorizacao>` +
    `${password ? `<tiss:senha>${escapeXml(password)}</tiss:senha>` : ''}` +
    `${expiry ? `<tiss:dataValidadeSenha>${expiry}</tiss:dataValidadeSenha>` : ''}` +
    `</tiss:dadosAutorizacao>`
}

const sadtTeamXml = (item: any, values: unknown[]) => {
  const professional = item?.profissional_execucao
  if (!professional) throw new HttpError(409,
    `Guia consolidada: profissional não localizado para o item ${item?.sequencia}.`)
  const code = trim(professional.codigo_prestador) ? requiredTiss(professional.codigo_prestador, 'código do prestador na operadora', 14) : ''
  const cpf = digits(professional.cpf)
  const name = tissDescription(required(professional.nome, 'nome do profissional da equipe SADT'), 70, 'nome do profissional da equipe SADT')
  const council = required(professional.codigo_conselho_ans, 'conselho profissional da equipe SADT')
  const number = requiredTiss(professional.numero_conselho, 'número do conselho da equipe SADT', 15)
  const uf = required(normalizeUf(professional.uf_conselho), 'UF do conselho da equipe SADT')
  const cbo = required(professional.cbo, 'CBO do profissional da equipe SADT')
  if (!code && cpf.length !== 11) throw new HttpError(409,
    'Guia consolidada: CPF válido ou código na operadora obrigatório no profissional executante.')
  const degree = trim(item?.metadata?.grau_participacao || item?.metadata?.grauPart || '00')
  values.push(degree, code || cpf, name, council, number, uf, cbo)
  const identification = code
    ? `<tiss:codigoPrestadorNaOperadora>${escapeXml(code)}</tiss:codigoPrestadorNaOperadora>`
    : `<tiss:cpfContratado>${escapeXml(cpf)}</tiss:cpfContratado>`
  return `<tiss:equipeSadt>`
    + `<tiss:grauPart>${escapeXml(degree)}</tiss:grauPart>`
    + `<tiss:codProfissional>${identification}</tiss:codProfissional>`
    + `<tiss:nomeProf>${escapeXml(name)}</tiss:nomeProf>`
    + `<tiss:conselho>${escapeXml(council)}</tiss:conselho>`
    + `<tiss:numeroConselhoProfissional>${escapeXml(number)}</tiss:numeroConselhoProfissional>`
    + `<tiss:UF>${escapeXml(uf)}</tiss:UF>`
    + `<tiss:CBOS>${escapeXml(cbo)}</tiss:CBOS>`
    + `</tiss:equipeSadt>`
}

const sadtProcedureXml = (item: any, values: unknown[], consolidated = false) => {
  const seq = requiredNumericTiss(item?.sequencia, 'sequencial do item', 4)
  const { date: executionDate, start, end } = clinicalTissPeriod(item, 'procedimento')
  const date = required(executionDate, 'data de execução do procedimento')
  const qty = required(quantity(item?.quantidade), 'quantidade executada')
  const reduction = Number(item?.reducao_acrescimo ?? 1).toFixed(2)
  const unit = money(item?.valor_unitario)
  const total = money(item?.valor_total)
  values.push(seq, date)
  if (start) values.push(start)
  if (end) values.push(end)
  const procedureValues: unknown[] = []
  const procedure = procedureDataXml(item, procedureValues)
  values.push(...procedureValues, qty)
  const via = trim(item?.via_acesso)
  const technique = trim(item?.tecnica_utilizada)
  if (via) values.push(via)
  if (technique) values.push(technique)
  values.push(reduction, unit, total)
  const teamXml = consolidated ? sadtTeamXml(item, values) : ''
  return `<tiss:procedimentoExecutado>` +
    `<tiss:sequencialItem>${escapeXml(seq)}</tiss:sequencialItem>` +
    `<tiss:dataExecucao>${date}</tiss:dataExecucao>` +
    `${start ? `<tiss:horaInicial>${start}</tiss:horaInicial>` : ''}` +
    `${end ? `<tiss:horaFinal>${escapeXml(end)}</tiss:horaFinal>` : ''}` +
    `<tiss:procedimento>${procedure}</tiss:procedimento>` +
    `<tiss:quantidadeExecutada>${escapeXml(qty)}</tiss:quantidadeExecutada>` +
    `${via ? `<tiss:viaAcesso>${escapeXml(via)}</tiss:viaAcesso>` : ''}` +
    `${technique ? `<tiss:tecnicaUtilizada>${escapeXml(technique)}</tiss:tecnicaUtilizada>` : ''}` +
    `<tiss:reducaoAcrescimo>${reduction}</tiss:reducaoAcrescimo>` +
    `<tiss:valorUnitario>${unit}</tiss:valorUnitario>` +
    `<tiss:valorTotal>${total}</tiss:valorTotal>` +
    teamXml +
    `</tiss:procedimentoExecutado>`
}

const EXPENSE_CODE_BY_TYPE: Record<string, string> = {
  gases: '01',
  medicamento: '02',
  material: '03',
  diaria: '05',
  taxa: '07',
  taxa_aluguel: '07',
  opme: '08',
}

const sadtOtherExpenseXml = (item: any, values: unknown[]) => {
  const seq = requiredNumericTiss(item?.sequencia, 'sequencial da outra despesa', 4)
  const expenseCode = required(
    item?.codigo_despesa || EXPENSE_CODE_BY_TYPE[trim(item?.tipo_despesa)],
    'código TISS 25 da outra despesa'
  )
  const { date: executionDate, start, end } = clinicalTissPeriod(item, 'despesa')
  const date = required(executionDate, 'data de execução da outra despesa')
  const table = required(item?.codigo_tabela, 'tabela TUSS da outra despesa')
  const code = requiredTiss(item?.codigo_procedimento, 'código TUSS da outra despesa', 10)
  const qty = required(quantity(item?.quantidade), 'quantidade da outra despesa')
  const measure = required(item?.unidade_medida, 'unidade de medida TISS 60 da outra despesa')
  const reduction = Number(item?.reducao_acrescimo ?? 1).toFixed(2)
  const unitValue = money(item?.valor_unitario)
  const totalValue = money(item?.valor_total)
  const description = tissDescription(required(item?.descricao, 'descrição da outra despesa'), 150, 'descrição da outra despesa')
  const anvisa = item?.metadata?.registro_anvisa ? requiredTiss(item.metadata.registro_anvisa, 'registro ANVISA', 15) : ''
  const manufacturerRef = item?.metadata?.referencia_fabricante ? requiredTiss(item.metadata.referencia_fabricante, 'referência do fabricante', 60) : ''
  const operatingAuthorization = item?.metadata?.autorizacao_funcionamento ? requiredTiss(item.metadata.autorizacao_funcionamento, 'autorização de funcionamento', 30) : ''

  values.push(seq, expenseCode, date)
  if (start) values.push(start)
  if (end) values.push(end)
  values.push(table, code, qty, measure, reduction, unitValue, totalValue, description)
  if (anvisa) values.push(anvisa)
  if (manufacturerRef) values.push(manufacturerRef)
  if (operatingAuthorization) values.push(operatingAuthorization)

  return `<tiss:despesa>` +
    `<tiss:sequencialItem>${escapeXml(seq)}</tiss:sequencialItem>` +
    `<tiss:codigoDespesa>${escapeXml(expenseCode)}</tiss:codigoDespesa>` +
    `<tiss:servicosExecutados>` +
      `<tiss:dataExecucao>${date}</tiss:dataExecucao>` +
      `${start ? `<tiss:horaInicial>${start}</tiss:horaInicial>` : ''}` +
      `${end ? `<tiss:horaFinal>${escapeXml(end)}</tiss:horaFinal>` : ''}` +
      `<tiss:codigoTabela>${escapeXml(table)}</tiss:codigoTabela>` +
      `<tiss:codigoProcedimento>${escapeXml(code)}</tiss:codigoProcedimento>` +
      `<tiss:quantidadeExecutada>${escapeXml(qty)}</tiss:quantidadeExecutada>` +
      `<tiss:unidadeMedida>${escapeXml(measure)}</tiss:unidadeMedida>` +
      `<tiss:reducaoAcrescimo>${reduction}</tiss:reducaoAcrescimo>` +
      `<tiss:valorUnitario>${unitValue}</tiss:valorUnitario>` +
      `<tiss:valorTotal>${totalValue}</tiss:valorTotal>` +
      `<tiss:descricaoProcedimento>${escapeXml(description)}</tiss:descricaoProcedimento>` +
      `${anvisa ? `<tiss:registroANVISA>${escapeXml(anvisa)}</tiss:registroANVISA>` : ''}` +
      `${manufacturerRef ? `<tiss:codigoRefFabricante>${escapeXml(manufacturerRef)}</tiss:codigoRefFabricante>` : ''}` +
      `${operatingAuthorization ? `<tiss:autorizacaoFuncionamento>${escapeXml(operatingAuthorization)}</tiss:autorizacaoFuncionamento>` : ''}` +
    `</tiss:servicosExecutados>` +
  `</tiss:despesa>`
}

const sadtXml = ({
  config, operatorAns, guide, attendance, beneficiary, professional, authorization, unit, items,
}: any, values: unknown[]) => {
  if (!items.length) throw new HttpError(409, `Pendência TISS: guia ${guide.numero_guia_prestador} sem lançamentos executados.`)
  const chronologicalItems = [...items].sort(compareClinicalItems)
  const procedureItems = chronologicalItems.filter((item: any) => item?.tipo_lancamento !== 'outra_despesa')
  const expenseItems = chronologicalItems.filter((item: any) => item?.tipo_lancamento === 'outra_despesa')
  const provider = providerBody(config)
  const providerName = tissDescription(required(config?.nome_prestador || unit?.nome, 'nome do contratado'), 70, 'nome do contratado')
  const cnes = required(unit?.cnes || professional?.cnes, 'CNES do contratado executante')
  const character = required(normalizeCarater(attendance?.carater_atendimento || guide?.campos_tiss?.caraterAtendimento), 'caráter do atendimento')
  const type = required(attendance?.tiss_tipo_atendimento, 'tipo de atendimento')
  const accident = required(attendance?.tiss_indicador_acidente, 'indicador de acidente')
  const regime = required(attendance?.tiss_regime_atendimento, 'regime de atendimento')
  const requestDate = isoDate(attendance?.data_entrada)
  const indicationRaw = trim(attendance?.indicacao_clinica || guide?.campos_tiss?.indicacaoClinica)
  const indication = indicationRaw ? tissDescription(indicationRaw, 500, 'indicação clínica') : ''
  const coverage = trim(attendance?.tiss_cobertura_especial)
  const typeConsult = trim(attendance?.tiss_tipo_consulta)
  const closeReason = trim(attendance?.tiss_motivo_encerramento)
  const occupational = trim(attendance?.tiss_saude_ocupacional)

  const parts: string[] = []
  parts.push(`<tiss:cabecalhoGuia>${guideHeaderXml(operatorAns, guide, values)}</tiss:cabecalhoGuia>`)
  const authXml = authorizationSadtXml(authorization, guide, values)
  if (authXml) parts.push(authXml)
  parts.push(`<tiss:dadosBeneficiario>${beneficiaryXml(beneficiary, attendance, values)}</tiss:dadosBeneficiario>`)

  values.push(...provider.values, providerName)
  parts.push(`<tiss:dadosSolicitante><tiss:contratadoSolicitante>${provider.xml}</tiss:contratadoSolicitante><tiss:nomeContratadoSolicitante>${escapeXml(providerName)}</tiss:nomeContratadoSolicitante><tiss:profissionalSolicitante>${professionalXml(professional, values)}</tiss:profissionalSolicitante></tiss:dadosSolicitante>`)

  const requestParts: string[] = []
  if (requestDate) { values.push(requestDate); requestParts.push(`<tiss:dataSolicitacao>${requestDate}</tiss:dataSolicitacao>`) }
  values.push(character)
  requestParts.push(`<tiss:caraterAtendimento>${character}</tiss:caraterAtendimento>`)
  if (indication) { values.push(indication); requestParts.push(`<tiss:indicacaoClinica>${escapeXml(indication)}</tiss:indicacaoClinica>`) }
  if (coverage) { values.push(coverage); requestParts.push(`<tiss:indCobEspecial>${escapeXml(coverage)}</tiss:indCobEspecial>`) }
  parts.push(`<tiss:dadosSolicitacao>${requestParts.join('')}</tiss:dadosSolicitacao>`)

  values.push(...provider.values, cnes)
  parts.push(`<tiss:dadosExecutante><tiss:contratadoExecutante>${provider.xml}</tiss:contratadoExecutante><tiss:CNES>${escapeXml(cnes)}</tiss:CNES></tiss:dadosExecutante>`)

  const attendanceParts: string[] = []
  values.push(type, accident)
  attendanceParts.push(`<tiss:tipoAtendimento>${escapeXml(type)}</tiss:tipoAtendimento><tiss:indicacaoAcidente>${escapeXml(accident)}</tiss:indicacaoAcidente>`)
  if (typeConsult) { values.push(typeConsult); attendanceParts.push(`<tiss:tipoConsulta>${escapeXml(typeConsult)}</tiss:tipoConsulta>`) }
  if (closeReason) { values.push(closeReason); attendanceParts.push(`<tiss:motivoEncerramento>${escapeXml(closeReason)}</tiss:motivoEncerramento>`) }
  values.push(regime)
  attendanceParts.push(`<tiss:regimeAtendimento>${escapeXml(regime)}</tiss:regimeAtendimento>`)
  if (occupational) { values.push(occupational); attendanceParts.push(`<tiss:saudeOcupacional>${escapeXml(occupational)}</tiss:saudeOcupacional>`) }
  parts.push(`<tiss:dadosAtendimento>${attendanceParts.join('')}</tiss:dadosAtendimento>`)

  if (procedureItems.length) {
    parts.push(`<tiss:procedimentosExecutados>${procedureItems.map((item: any) =>
      sadtProcedureXml(item, values, Boolean(guide?.campos_tiss?.consolidacaoAutorizacao))
    ).join('')}</tiss:procedimentosExecutados>`)
  }
  if (expenseItems.length) {
    parts.push(`<tiss:outrasDespesas>${expenseItems.map((item: any) => sadtOtherExpenseXml(item, values)).join('')}</tiss:outrasDespesas>`)
  }

  const sumByExpenseCode = (code: string) => expenseItems
    .filter((item: any) => trim(item?.codigo_despesa || EXPENSE_CODE_BY_TYPE[trim(item?.tipo_despesa)]) === code)
    .reduce((sum: number, item: any) => sum + Number(item?.valor_total || 0), 0)

  const procedureTotal = procedureItems.reduce((sum: number, item: any) => sum + Number(item?.valor_total || 0), 0)
  const dailyTotal = sumByExpenseCode('05')
  const feeRentalTotal = sumByExpenseCode('07')
  const materialTotal = sumByExpenseCode('03')
  const medicineTotal = sumByExpenseCode('02')
  const opmeTotal = sumByExpenseCode('08')
  const gasTotal = sumByExpenseCode('01')
  const grandTotal = procedureTotal + dailyTotal + feeRentalTotal + materialTotal + medicineTotal + opmeTotal + gasTotal

  const totalParts: string[] = []
  if (procedureTotal > 0) { const value = money(procedureTotal); values.push(value); totalParts.push(`<tiss:valorProcedimentos>${value}</tiss:valorProcedimentos>`) }
  if (dailyTotal > 0) { const value = money(dailyTotal); values.push(value); totalParts.push(`<tiss:valorDiarias>${value}</tiss:valorDiarias>`) }
  if (feeRentalTotal > 0) { const value = money(feeRentalTotal); values.push(value); totalParts.push(`<tiss:valorTaxasAlugueis>${value}</tiss:valorTaxasAlugueis>`) }
  if (materialTotal > 0) { const value = money(materialTotal); values.push(value); totalParts.push(`<tiss:valorMateriais>${value}</tiss:valorMateriais>`) }
  if (medicineTotal > 0) { const value = money(medicineTotal); values.push(value); totalParts.push(`<tiss:valorMedicamentos>${value}</tiss:valorMedicamentos>`) }
  if (opmeTotal > 0) { const value = money(opmeTotal); values.push(value); totalParts.push(`<tiss:valorOPME>${value}</tiss:valorOPME>`) }
  if (gasTotal > 0) { const value = money(gasTotal); values.push(value); totalParts.push(`<tiss:valorGasesMedicinais>${value}</tiss:valorGasesMedicinais>`) }
  const total = money(grandTotal)
  values.push(total)
  totalParts.push(`<tiss:valorTotalGeral>${total}</tiss:valorTotalGeral>`)
  parts.push(`<tiss:valorTotal>${totalParts.join('')}</tiss:valorTotal>`)
  return `<tiss:guiaSP-SADT>${parts.join('')}</tiss:guiaSP-SADT>`
}

const honorariumXml = ({
  config, version, operatorAns, guide, attendance, beneficiary, professional, authorization, unit, items,
}: any, values: unknown[]) => {
  if (!items.length) throw new HttpError(409, `Pendência TISS: guia ${guide.numero_guia_prestador} sem honorários executados.`)
  if (items.some((item: any) => item?.tipo_lancamento === 'outra_despesa')) {
    throw new HttpError(409, `Pendência TISS: outras despesas não são permitidas na guia de honorários ${guide.numero_guia_prestador}.`)
  }
  const provider = providerBody(config)
  const providerName = tissDescription(required(config?.nome_prestador || unit?.nome, 'nome do contratado'), 70, 'nome do contratado')
  const cnes = required(unit?.cnes || professional?.cnes, 'CNES do local executante')
  const authGuide = requiredTiss(
    authorization?.numero_guia_operadora || guide?.numero_guia_operadora || guide?.campos_tiss?.guiaSolicInternacao,
    'número da guia de solicitação relacionado ao honorário', 20,
  )
  const startDate = required(isoDate(attendance?.data_entrada), 'data inicial do faturamento do honorário')
  const endDate = required(isoDate(attendance?.data_saida || attendance?.data_entrada), 'data final do faturamento do honorário')

  const parts: string[] = []
  parts.push(`<tiss:cabecalhoGuia>${guideHeaderXml(operatorAns, guide, values)}</tiss:cabecalhoGuia>`)
  values.push(authGuide)
  parts.push(`<tiss:guiaSolicInternacao>${escapeXml(authGuide)}</tiss:guiaSolicInternacao>`)
  const password = authorization?.senha_autorizacao ? requiredTiss(authorization.senha_autorizacao, 'senha de autorização', 20) : ''
  if (password) { values.push(password); parts.push(`<tiss:senha>${escapeXml(password)}</tiss:senha>`) }
  const operatorGuideRaw = trim(authorization?.numero_guia_operadora || guide?.numero_guia_operadora)
  const operatorGuide = operatorGuideRaw ? requiredTiss(operatorGuideRaw, 'número da guia da operadora', 20) : ''
  if (operatorGuide) { values.push(operatorGuide); parts.push(`<tiss:numeroGuiaOperadora>${escapeXml(operatorGuide)}</tiss:numeroGuiaOperadora>`) }
  parts.push(`<tiss:beneficiario>${beneficiaryXml(beneficiary, attendance, values)}</tiss:beneficiario>`)

  const codeMatch = provider.xml.match(/<tiss:codigoPrestadorNaOperadora>(.*?)<\/tiss:codigoPrestadorNaOperadora>/)
  const cnpjMatch = provider.xml.match(/<tiss:cnpjContratado>(.*?)<\/tiss:cnpjContratado>/)
  const localIdentity = codeMatch
    ? `<tiss:codigoNaOperadora>${codeMatch[1]}</tiss:codigoNaOperadora>`
    : `<tiss:cnpjLocalExecutante>${escapeXml(cnpjMatch?.[1] || digits(unit?.cnpj))}</tiss:cnpjLocalExecutante>`
  values.push(...provider.values, providerName, cnes)
  parts.push(`<tiss:localContratado><tiss:codigoContratado>${localIdentity}</tiss:codigoContratado><tiss:nomeContratado>${escapeXml(providerName)}</tiss:nomeContratado><tiss:cnes>${escapeXml(cnes)}</tiss:cnes></tiss:localContratado>`)

  const contractedCode = required(codeMatch?.[1] || professional?.codigo_prestador || config?.codigo_prestador_operadora, 'código do contratado executante na operadora para honorário individual')
  values.push(contractedCode, cnes)
  parts.push(`<tiss:dadosContratadoExecutante><tiss:codigonaOperadora>${escapeXml(contractedCode)}</tiss:codigonaOperadora><tiss:cnesContratadoExecutante>${escapeXml(cnes)}</tiss:cnesContratadoExecutante></tiss:dadosContratadoExecutante>`)

  const character = normalizeCarater(attendance?.carater_atendimento || guide?.campos_tiss?.caraterAtendimento)
  if (version === '4.03.00') {
    values.push(required(character, 'caráter do atendimento do honorário'))
    parts.push(`<tiss:dadosInternacao><tiss:caraterAtendimento>${character}</tiss:caraterAtendimento><tiss:dataInicioFaturamento>${startDate}</tiss:dataInicioFaturamento><tiss:dataFimFaturamento>${endDate}</tiss:dataFimFaturamento></tiss:dadosInternacao>`)
  } else {
    parts.push(`<tiss:dadosInternacao><tiss:dataInicioFaturamento>${startDate}</tiss:dataInicioFaturamento><tiss:dataFimFaturamento>${endDate}</tiss:dataFimFaturamento></tiss:dadosInternacao>`)
  }
  values.push(startDate, endDate)

  const procedures = [...items].sort(compareClinicalItems).map((item: any) => {
    const seq = requiredNumericTiss(item.sequencia, 'sequencial do honorário', 4)
    const date = required(isoDate(item.data_execucao), 'data de execução do honorário')
    const qty = required(quantity(item.quantidade), 'quantidade do honorário')
    const reduction = Number(item.reducao_acrescimo ?? 1).toFixed(2)
    const unitValue = money(item.valor_unitario)
    const totalValue = money(item.valor_total)
    values.push(seq, date)
    const procedureValues: unknown[] = []
    const procedure = procedureDataXml(item, procedureValues)
    values.push(...procedureValues, qty)
    const via = trim(item.via_acesso)
    const technique = trim(item.tecnica_utilizada)
    if (via) values.push(via)
    if (technique) values.push(technique)
    values.push(reduction, unitValue, totalValue, '00')
    const cpf = digits(professional?.cpf)
    const code = trim(professional?.codigo_prestador)
    if (!code && !cpf) throw new HttpError(409, 'Pendência TISS: CPF ou código do profissional executante para honorário individual.')
    if (code) values.push(code); else values.push(cpf)
    const teamValues: unknown[] = []
    const teamProfessional = honorariumProfessionalXml(professional, teamValues)
    values.push(...teamValues)
    return `<tiss:procedimentoRealizado><tiss:sequencialItem>${escapeXml(seq)}</tiss:sequencialItem><tiss:dataExecucao>${date}</tiss:dataExecucao>` +
      `<tiss:procedimento>${procedure}</tiss:procedimento><tiss:quantidadeExecutada>${escapeXml(qty)}</tiss:quantidadeExecutada>` +
      `${via ? `<tiss:viaAcesso>${escapeXml(via)}</tiss:viaAcesso>` : ''}${technique ? `<tiss:tecnicaUtilizada>${escapeXml(technique)}</tiss:tecnicaUtilizada>` : ''}` +
      `<tiss:reducaoAcrescimo>${reduction}</tiss:reducaoAcrescimo><tiss:valorUnitario>${unitValue}</tiss:valorUnitario><tiss:valorTotal>${totalValue}</tiss:valorTotal>` +
      `<tiss:profissionais><tiss:grauPart>00</tiss:grauPart><tiss:codProfissional>${code ? `<tiss:codigoPrestadorNaOperadora>${escapeXml(code)}</tiss:codigoPrestadorNaOperadora>` : `<tiss:cpfContratado>${cpf}</tiss:cpfContratado>`}</tiss:codProfissional>${teamProfessional}</tiss:profissionais></tiss:procedimentoRealizado>`
  }).join('')
  parts.push(`<tiss:procedimentosRealizados>${procedures}</tiss:procedimentosRealizados>`)
  const total = money(guide.valor_total || items.reduce((sum: number, item: any) => sum + Number(item.valor_total || 0), 0))
  const issued = isoDate(attendance?.data_saida || new Date().toISOString())
  values.push(total, issued)
  parts.push(`<tiss:valorTotalHonorarios>${total}</tiss:valorTotalHonorarios><tiss:dataEmissaoGuia>${issued}</tiss:dataEmissaoGuia>`)
  return `<tiss:guiaHonorarios>${parts.join('')}</tiss:guiaHonorarios>`
}

export type ClinicalLotBuildInput = {
  config: any
  operatorAns: string
  lot: any
  channel: 'webservice' | 'portal_xml'
  xmlConfiguration?: Record<string, any>
  providerRules?: Array<{
    codigo_procedimento: string
    papel: string
    codigo_prestador: string
    escopo?: string | null
  }>
  guides: Array<{
    guide: any
    attendance: any
    beneficiary: any
    professional: any
    authorization: any
    unit: any
    items: any[]
  }>
}

export const buildClinicalLotTissXml = (input: ClinicalLotBuildInput) => {
  const { config, lot, guides, channel } = input
  const xmlConfiguration = input.xmlConfiguration || {}
  const operatorAns = requiredNumericTiss(digits(input.operatorAns), 'registro ANS da operadora', 6)
  if (operatorAns.length !== 6) throw new HttpError(409, 'Pendência TISS: registro ANS da operadora deve conter 6 dígitos.')
  const version = required(lot?.versao_tiss, 'versão TISS do lote')
  if (!version.startsWith('4.')) {
    throw new HttpError(409, `A geração automática do lote clínico ainda exige um builder específico para TISS ${version}. Não será gerado XML incompatível.`)
  }
  if (!guides.length) throw new HttpError(409, 'O lote não possui guias.')
  if (guides.length > 100) throw new HttpError(409, 'O lote possui mais de 100 guias.')
  const types = [...new Set(guides.map((row) => trim(row.guide?.tipo_guia)))]
  if (types.length !== 1) throw new HttpError(409, 'O lote TISS deve conter apenas um tipo de guia.')

  // A classificação e o código do prestador são resolvidos pelas regras
  // cadastradas para a operadora, procedimento, unidade e vigência.
  const procedureCodes = [...new Set(guides.flatMap((row) =>
    (row.items || []).map((item: any) => digits(item?.codigo_procedimento)).filter(Boolean)
  ))]
  const activeRules = Array.isArray(input.providerRules) ? input.providerRules : []
  const rulesByCode = new Map<string, typeof activeRules>()
  for (const rule of activeRules) {
    const code = digits(rule?.codigo_procedimento)
    if (!code || !procedureCodes.includes(code)) continue
    const rows = rulesByCode.get(code) || []
    rows.push(rule)
    rulesByCode.set(code, rows)
  }
  const configuredScopes = new Set<string>()
  for (const [code, rows] of rulesByCode) {
    const scopes = [...new Set(rows.map((rule) => trim(rule?.escopo).toUpperCase()).filter(Boolean))]
    if (scopes.length > 1) {
      throw new HttpError(409, `Regras TISS conflitantes para o procedimento ${code}: ${scopes.join(', ')}.`)
    }
    if (scopes[0]) configuredScopes.add(scopes[0])
  }
  if (configuredScopes.size > 1) {
    throw new HttpError(409,
      'O lote mistura procedimentos com classificações TISS diferentes conforme as regras da operadora. Separe consultas e terapias em lotes distintos.')
  }
  const configuredScope = [...configuredScopes][0] || ''
  const originRules = [...rulesByCode.values()].flat().filter((rule) => rule.papel === 'ORIGEM')
  const originCodes = [...new Set(originRules.map((rule) => trim(rule.codigo_prestador)).filter(Boolean))]
  if (originCodes.length > 1) {
    throw new HttpError(409,
      'O lote contém procedimentos que exigem códigos de prestador diferentes na origem do XML. Separe os procedimentos em lotes distintos.')
  }
  const mappedOriginProcedures = new Set(
    [...rulesByCode.entries()].filter(([, rows]) => rows.some((rule) => rule.papel === 'ORIGEM' && trim(rule.codigo_prestador))).map(([code]) => code)
  )
  if (mappedOriginProcedures.size > 0 && mappedOriginProcedures.size !== procedureCodes.length) {
    const missing = procedureCodes.filter((code) => !mappedOriginProcedures.has(code))
    throw new HttpError(409,
      `Não há regra de código do prestador na origem para todos os procedimentos do lote. Sem regra para: ${missing.join(', ')}.`)
  }
  const providerScope = configuredScope || (types[0] === 'CONSULTA' ? 'CONSULTA' : types[0] === 'SP_SADT' ? 'TERAPIA' : '')
  const configuredOriginCode = originCodes[0] || ''
  const profileProviderCode = trim(xmlConfiguration?.prestador?.codigo_prestador_operadora)
  if (profileProviderCode && (Array.from(profileProviderCode).length > 14 || /[\\u0000-\\u001F<>]/.test(profileProviderCode))) throw new HttpError(409, 'Configuração XML inválida: código do prestador deve respeitar o limite de 14 caracteres e não pode conter caracteres de controle ou marcação.')
  const scopedProviderConfig = configuredOriginCode
    ? withProviderCode(config, configuredOriginCode)
    : profileProviderCode
      ? withProviderCode(config, profileProviderCode)
    : isOrizonProvider(config) && providerScope
      ? withProviderCode(config, resolveProviderCodeByScope(config, providerScope))
      : config

  // Arquivo de portal de operadoras diretas não leva credenciais de WebService.
  // Orizon/Fature, porém, exige a autenticação declarada no cabeçalho TISS:
  // Login + Chave de Transmissão (BASIC) ou o modo por certificado homologado.
  // Forçar NONE aqui fazia a geração do XML clínico Orizon falhar antes de salvar.
  const headerConfigBase = { ...scopedProviderConfig, ...(trim(xmlConfiguration?.prestador?.nome_prestador) ? { nome_prestador: trim(xmlConfiguration.prestador.nome_prestador) } : {}) }
  const headerConfig = channel === 'portal_xml' && !isOrizonProvider(headerConfigBase)
    ? { ...headerConfigBase, auth_type: 'NONE' }
    : headerConfigBase
  const header = buildTissHeader(headerConfig, operatorAns, 'ENVIO_LOTE_GUIAS')
  const values: unknown[] = [required(lot?.numero_lote, 'número do lote')]

  // A identidade assistencial continua sendo a do estagiário. Para TISS,
  // resolve-se o supervisor cadastrado, exigindo habilitação na mesma CBO.
  const aplicarEspecialidade = (professional: any, specialty: any) => {
    if (!professional || !specialty?.cbo) return professional
    return {
      ...professional,
      cbo: specialty.cbo,
      especialidade: specialty.especialidade ?? professional.especialidade,
      conselho: specialty.conselho ?? professional.conselho,
      codigo_conselho_ans: specialty.codigo_conselho_ans ?? professional.codigo_conselho_ans,
      numero_conselho: specialty.numero_conselho ?? professional.numero_conselho,
      uf_conselho: specialty.uf_conselho ?? professional.uf_conselho,
    }
  }
  const resolverProfissionalTiss = (professional: any, specialty: any) => {
    if (!professional) return null
    if (!professional.supervisor_id) return aplicarEspecialidade(professional, specialty)
    const supervisor = professional.supervisor
    if (!supervisor || supervisor.ativo === false || supervisor.habilitado_tiss !== true) {
      throw new HttpError(409, `Estagiário ${professional.nome || ''} sem supervisor ativo e habilitado para TISS.`)
    }
    const cbo = trim(specialty?.cbo || professional.cbo)
    const registro = supervisor.cbo === cbo
      ? supervisor
      : (Array.isArray(supervisor.especialidades_adicionais)
        ? supervisor.especialidades_adicionais.find((item: any) => trim(item?.cbo) === cbo)
        : null)
    if (!registro) {
      throw new HttpError(409, `O supervisor ${supervisor.nome} não possui habilitação cadastrada para a CBO ${cbo || 'do atendimento'} do estagiário ${professional.nome || ''}.`)
    }
    const resolved = {
      ...supervisor,
      ...registro,
      id: supervisor.id,
      nome: supervisor.nome,
      cpf: supervisor.cpf,
      codigo_prestador: supervisor.codigo_prestador,
      habilitado_tiss: supervisor.habilitado_tiss,
      supervisor_id: null,
      supervisor: null,
    }
    if (!trim(resolved.codigo_conselho_ans) || !trim(resolved.numero_conselho) || !trim(resolved.uf_conselho) || !trim(resolved.cbo)) {
      throw new HttpError(409, `Complete o conselho, número, UF e CBO do supervisor ${supervisor.nome} para gerar o XML TISS.`)
    }
    return resolved
  }
  const guideXml = guides.map((original) => {
    const specialty = original.attendance?.metadata?.especialidade_atendimento
    const sameProfessional = original.attendance?.profissional_id && String(original.attendance.profissional_id) === String(original.guide?.profissional_id)
    const row = {
      ...original,
      attendance: {
        ...original.attendance,
        tiss_indicador_acidente: original.attendance?.tiss_indicador_acidente || xmlConfiguration?.atendimento?.indicador_acidente_padrao || original.attendance?.indicador_acidente,
        tiss_regime_atendimento: original.attendance?.tiss_regime_atendimento || xmlConfiguration?.atendimento?.regime_atendimento_padrao,
        tiss_tipo_consulta: original.attendance?.tiss_tipo_consulta || xmlConfiguration?.atendimento?.tipo_consulta_padrao,
      },
      professional: sameProfessional && specialty?.cbo
        ? resolverProfissionalTiss(original.professional, original.guide?.snapshot_regulatorio?.profissional || specialty)
        : resolverProfissionalTiss(original.professional, specialty),
      items: original.items.map((item: any) => ({
        ...item,
        codigo_tabela: item?.codigo_tabela || xmlConfiguration?.procedimentos?.tabela_padrao,
        reducao_acrescimo: item?.reducao_acrescimo ?? xmlConfiguration?.valores?.fator_reducao_acrescimo_padrao,
        metadata: { ...item?.metadata, grau_participacao: item?.metadata?.grau_participacao || xmlConfiguration?.equipe?.grau_participacao_padrao },
        profissional_execucao: resolverProfissionalTiss(item.profissional_execucao, item.metadata?.especialidade_execucao),
      })),
    }
    if (row.guide?.versao_tiss !== version) throw new HttpError(409, `Guia ${row.guide?.numero_guia_prestador || row.guide?.id} está em versão TISS diferente do lote.`)
    if (types[0] === 'CONSULTA') return consultationXml({ ...row, config: headerConfig, operatorAns }, values)
    if (types[0] === 'SP_SADT') return sadtXml({ ...row, config: headerConfig, operatorAns }, values)
    if (types[0] === 'HONORARIO_INDIVIDUAL') return honorariumXml({ ...row, config: headerConfig, version, operatorAns }, values)
    throw new HttpError(409, `Tipo de guia ${types[0]} não suportado pelo produto ambulatorial.`)
  }).join('')

  const loteBody = `<tiss:numeroLote>${escapeXml(lot.numero_lote)}</tiss:numeroLote><tiss:guiasTISS>${guideXml}</tiss:guiasTISS>`
  const hash = md5([...header.values, ...values].map((value) => String(value ?? '')).join(''))

  if (channel === 'webservice') {
    return {
      xml: buildTissWebServiceEnvelope({
        wrapper: 'loteGuiasWS',
        bodyElement: 'loteGuias',
        bodyXml: loteBody,
        bodyValues: values,
        header,
      }),
      version,
      type: types[0],
      count: guides.length,
      format: 'soap_webservice',
    }
  }

  const fileXml = formatAnsTissFileXml(
    `<?xml version="1.0" encoding="ISO-8859-1"?><tiss:mensagemTISS xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas" xmlns:ds="http://www.w3.org/2000/09/xmldsig#">${header.xml}<tiss:prestadorParaOperadora><tiss:loteGuias>${loteBody}</tiss:loteGuias></tiss:prestadorParaOperadora><tiss:epilogo><tiss:hash>${hash}</tiss:hash></tiss:epilogo></tiss:mensagemTISS>`
  )

  return {
    xml: fileXml,
    version,
    type: types[0],
    count: guides.length,
    format: 'arquivo_mensagem_tiss',
  }
}
