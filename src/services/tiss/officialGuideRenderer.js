import { OFFICIAL_GUIDE_LAYOUTS } from './officialGuideLayouts.js'

// O desenho de fundo vem diretamente do formulário ANS; só os dados variáveis
// são impressos por cima. Todas as posições são pontos PDF, não CSS.
const pt = (value) => value * 25.4 / 72
const clean = (value) => String(value ?? '').trim()
const first = (...values) => values.find((v) => clean(v) !== '') ?? ''
const date = (value) => {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value).split('-').reverse().join('/')
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? clean(value) : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}
const time = (value) => {
  if (!value || /^\d{4}-\d{2}-\d{2}$/.test(String(value))) return ''
  if (/^\d{2}:\d{2}/.test(String(value))) return String(value).slice(0, 5)
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
}
const decimal = (value, places = 2) => {
  if (value === '' || value == null) return ''
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(places).replace('.', ',') : clean(value)
}
const amount = (value) => decimal(value ?? 0)
const rn = (b, a) => {
  const value = first(b.atendimento_rn, a.atendimento_rn)
  if (value === '') return ''
  return [true, 'true', 'S', 's', 1, '1'].includes(value) ? 'S' : 'N'
}
const character = (a) => {
  const value = clean(first(a.tiss_carater_atendimento, a.carater_atendimento))
  if (/^eletivo$/i.test(value)) return '1'
  if (/^urg[eê]ncia(?:\/emerg[eê]ncia)?$|^emerg[eê]ncia$/i.test(value)) return '2'
  return value
}
const code = (d) => first(d.guia?.campos_tiss?.codigoPrestador, d.convenioUnidade?.codigo_prestador, d.profissional?.codigo_prestador)
const ans = (d) => first(d.convenio?.registro_ans, d.convenio?.codigo_ans, d.beneficiario?.registro_ans)
const contracted = (d) => first(d.unidade?.nome, d.profissional?.nome)
const cnes = (d) => first(d.unidade?.cnes, d.profissional?.cnes)
const operatorGuide = (d) => first(d.guia?.numero_guia_operadora, d.autorizacao?.numero_guia_operadora)
const password = (d) => first(d.autorizacao?.senha_autorizacao, d.guia?.campos_tiss?.senha)
const observation = (d) => first(d.guia?.campos_tiss?.observacao, d.guia?.campos_tiss?.justificativa, d.atendimento?.indicacao_clinica)
const procedureItems = (d) => (d.itens || []).filter((i) => i.tipo_lancamento !== 'outra_despesa')
  .sort((a, b) => Number(a.sequencia || 0) - Number(b.sequencia || 0))

const templateCache = new Map()
async function loadTemplate(asset) {
  if (!templateCache.has(asset)) {
    const root = import.meta.env?.BASE_URL || '/'
    const pending = fetch(`${root}tiss/oficial-202511/${asset}`)
      .then(async (response) => {
        if (!response.ok) throw new Error('Modelo oficial TISS indisponível. Tente novamente.')
        const bytes = new Uint8Array(await response.arrayBuffer())
        if (bytes[0] !== 137 || bytes[1] !== 80 || bytes[2] !== 78 || bytes[3] !== 71) {
          throw new Error('Modelo oficial TISS inválido.')
        }
        return bytes
      }).catch((error) => { templateCache.delete(asset); throw error })
    templateCache.set(asset, pending)
  }
  return templateCache.get(asset)
}

function fit(doc, text, width, maxSize = 7, minSize = 4.5) {
  let size = maxSize
  doc.setFontSize(size)
  while (doc.getTextWidth(text) > pt(width) && size > minSize) {
    size = Math.max(minSize, size - 0.25)
    doc.setFontSize(size)
  }
  if (doc.getTextWidth(text) <= pt(width)) return text
  // Campo impresso com espaço finito: não muda o registro nem o XML.
  const chars = Array.from(text)
  while (chars.length && doc.getTextWidth(chars.join('')) > pt(width)) chars.pop()
  return chars.join('')
}
function write(doc, field, value, { numeric = false, size = 7 } = {}) {
  if (!field || value == null || clean(value) === '') return
  const text = clean(value).replace(/\s+/g, ' ')
  doc.setTextColor(0)
  doc.setFont('helvetica', field.bold ? 'bold' : 'normal')
  size = field.size || size
  const cells = field.cells
  if (cells?.length) {
    const digits = numeric ? text.replace(/[.,:/\s]/g, '') : (/^\d{2}\/\d{2}\/\d{4}$|^\d{2}:\d{2}$/.test(text) ? text.replace(/[/ :]/g, '') : text)
    const letters = Array.from(digits)
    if (letters.length <= cells.length) {
      const offset = numeric ? cells.length - letters.length : 0
      const minGap = cells.length > 1 ? Math.min(...cells.slice(1).map((x, i) => x - cells[i])) : field.w
      doc.setFontSize(Math.min(size, minGap * 1.15))
      letters.forEach((letter, index) => doc.text(letter, pt(cells[offset + index]), pt(field.y), { align: 'center' }))
      return
    }
  }
  const safe = fit(doc, text, field.w, size, 4)
  if ((cells || field.bold) && safe !== text) throw new Error('O valor excede o espaço do campo oficial TISS. Confira o cadastro.')
  if (safe) doc.text(safe, pt(field.x), pt(field.y))
}
function fill(doc, layout, values, moneyFields = []) {
  for (const [field, value] of Object.entries(values)) {
    write(doc, layout.fields[field], value, { numeric: moneyFields.includes(field) })
  }
}
function lineValues(doc, fields, values, numericIndices = []) {
  fields.forEach((field, i) => write(doc, field, values[i], { numeric: numericIndices.includes(i), size: 5.5 }))
}
function printObservation(doc, lines, value, size = 6.5) {
  let remaining = clean(value).replace(/\s+/g, ' ')
  for (const field of lines || []) {
    if (!remaining) break
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(size)
    const portion = fit(doc, remaining, field.w, size, size)
    if (!portion) break
    doc.text(portion, pt(field.x), pt(field.y))
    remaining = remaining.slice(portion.length).trimStart()
  }
}
async function background(doc, layout, d, options) {
  const bytes = await (options.loadTemplate || loadTemplate)(layout.asset)
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  doc.addImage(bytes, 'PNG', 0, 0, width, height, `tiss-202511-${layout.asset}`, 'FAST')
  // Cabeçalho oficial: número e marca reais, nunca os exemplos do PDF.
  const [x, y, w, h] = layout.logo
  const logo = await options.loadLogo?.(d.convenio?.logo_url)
  if (logo) {
    try {
      const image = doc.getImageProperties(logo)
      const scale = Math.min(w / image.width, h / image.height)
      doc.addImage(logo, 'PNG', pt(x), pt(y), pt(image.width * scale), pt(image.height * scale))
      return
    } catch { /* nome da operadora é a alternativa */ }
  }
  write(doc, { x, y: y + Math.min(h - 2, 10), w }, d.convenio?.nome, { size: 8 })
}
function totals(items) {
  const out = { procedimentos: 0, taxas: 0, materiais: 0, opme: 0, medicamentos: 0, gases: 0, diarias: 0, geral: 0 }
  for (const item of items) {
    const value = Number(item.valor_total || 0)
    out.geral += value
    if (item.tipo_lancamento !== 'outra_despesa') out.procedimentos += value
    else if (String(item.codigo_despesa) === '01') out.gases += value
    else if (String(item.codigo_despesa) === '02') out.medicamentos += value
    else if (String(item.codigo_despesa) === '03') out.materiais += value
    else if (String(item.codigo_despesa) === '05') out.diarias += value
    else if (String(item.codigo_despesa) === '08') out.opme += value
    else out.taxas += value
  }
  return out
}

function execution(item, a) {
  return [
    date(item.data_execucao || a.data_entrada),
    time(first(item.metadata?.hora_inicial, item.data_execucao, a.data_entrada)),
    time(item.metadata?.hora_final), item.codigo_tabela, item.codigo_procedimento,
    item.descricao, item.quantidade, item.via_acesso, item.tecnica_utilizada,
    decimal(item.reducao_acrescimo), amount(item.valor_unitario), amount(item.valor_total),
  ]
}
function getExecutor(d, item) {
  const all = d.profissionaisExecutantes || []
  return all.find((e) => e.item_id && String(e.item_id) === String(item.id))
    || all.find((e) => e.primeira_sequencia != null && String(e.primeira_sequencia) === String(item.sequencia))
    || (!all.length && d.profissional?.id ? d.profissional : null)
}
function executorRow(item, person, reference) {
  return [reference, first(person.grau_participacao, item.metadata?.grau_participacao),
    first(person.codigo_prestador, person.cpf), person.nome,
    first(person.codigo_conselho_ans, person.conselho), person.numero_conselho,
    person.uf_conselho, first(item.cbo, person.cbo)]
}

// Uma linha de execução nunca é descartada para caber nas posições limitadas
// de identificação. Cada referência aponta para a linha da mesma folha.
export function paginateOfficialProcedures(items, executor, itemLimit, executorLimit) {
  const pages = []
  let entries = [], count = 0
  for (const item of items) {
    const person = executor(item)
    if (entries.length === itemLimit || (person && count === executorLimit)) {
      pages.push(entries); entries = []; count = 0
    }
    entries.push({ item, person })
    if (person) count += 1
  }
  if (entries.length || !pages.length) pages.push(entries)
  return pages
}

export async function renderOfficialConsulta(doc, d, options = {}) {
  const l = OFFICIAL_GUIDE_LAYOUTS.consulta
  const a = d.atendimento || {}, b = d.beneficiario || {}, p = d.paciente || {}, pr = d.profissional || {}
  const items = procedureItems(d)
  if (!items.length) items.push({})
  for (const [index, item] of items.entries()) {
    if (index) doc.addPage('a4', 'landscape')
    await background(doc, l, d, options)
    fill(doc, l, {
      1: ans(d), 2: d.guia.numero_guia_prestador, 3: operatorGuide(d),
      4: b.numero_carteira, 5: date(b.validade_carteira), 6: rn(b, a),
      26: p.nome_social, 7: p.nome, 9: code(d), 10: contracted(d), 11: cnes(d),
      12: pr.nome, 13: first(pr.codigo_conselho_ans, pr.conselho), 14: pr.numero_conselho, 15: pr.uf_conselho, 16: pr.cbo,
      17: a.tiss_indicador_acidente, 27: a.tiss_cobertura_especial, 28: a.tiss_regime_atendimento, 29: a.tiss_saude_ocupacional,
      18: date(item.data_execucao || a.data_entrada), 19: a.tiss_tipo_consulta, 20: item.codigo_tabela,
      21: item.codigo_procedimento, 22: amount(first(item.valor_total, d.guia.valor_total)),
    }, ['22'])
    printObservation(doc, l.observations, observation(d))
  }
}
export async function renderOfficialSadt(doc, d, options = {}) {
  const l = OFFICIAL_GUIDE_LAYOUTS['sp-sadt']
  const a = d.atendimento || {}, b = d.beneficiario || {}, p = d.paciente || {}, au = d.autorizacao || {}, pr = d.profissional || {}
  const g = d.guia.campos_tiss || {}
  const proc = procedureItems(d)
  const procedurePages = paginateOfficialProcedures(proc, item => getExecutor(d, item), l.executed.length, l.professionals.length)
  const seriesInformadas = Array.isArray(a.metadata?.procedimentos_serie) ? a.metadata.procedimentos_serie : []
  const isConsolidada = Boolean(g.consolidacaoAutorizacao)
  const series = isConsolidada ? [] : seriesInformadas.map(i => i?.data || i)
  const count = Math.max(procedurePages.length, Math.ceil(series.length / l.series.length))
  const t = totals(d.itens || [])
  for (let page = 0; page < count; page += 1) {
    if (page) doc.addPage('a4', 'landscape')
    await background(doc, l, d, options)
    fill(doc, l, {
      1: ans(d), 2: d.guia.numero_guia_prestador, 3: g.numeroGuiaPrincipal,
      4: date(first(au.resposta?.data_autorizacao_informada, au.respondido_em, au.solicitado_em)), 5: password(d), 6: date(au.validade_senha), 7: operatorGuide(d),
      8: b.numero_carteira, 9: date(b.validade_carteira), 89: p.nome_social, 10: p.nome, 12: rn(b, a),
      13: first(g.codigoPrestadorSolicitante, code(d)), 14: first(g.nomeContratadoSolicitante, contracted(d)),
      15: first(g.nomeProfissionalSolicitante, pr.nome), 16: first(g.conselhoProfissionalSolicitante, pr.codigo_conselho_ans, pr.conselho),
      17: first(g.numeroConselhoSolicitante, pr.numero_conselho), 18: first(g.ufSolicitante, pr.uf_conselho), 19: first(g.cboSolicitante, pr.cbo),
      21: character(a), 22: date(first(g.dataSolicitacao, au.solicitado_em, a.data_entrada)), 23: a.indicacao_clinica, 90: a.tiss_cobertura_especial,
      29: code(d), 30: contracted(d), 31: cnes(d), 32: a.tiss_tipo_atendimento, 33: a.tiss_indicador_acidente, 34: a.tiss_tipo_consulta,
      35: a.tiss_motivo_encerramento, 91: a.tiss_regime_atendimento, 92: a.tiss_saude_ocupacional,
      59: amount(t.procedimentos), 60: amount(t.taxas), 61: amount(t.materiais), 62: amount(t.opme), 63: amount(t.medicamentos), 64: amount(t.gases), 65: amount(t.geral),
    }, ['59','60','61','62','63','64','65'])
    const entries = procedurePages[page] || []
    let row = 0
    entries.forEach(({ item, person }, index) => {
      lineValues(doc, l.requested[index], [item.codigo_tabela, item.codigo_procedimento, item.descricao, first(item.metadata?.quantidade_solicitada, item.quantidade), item.metadata?.quantidade_autorizada])
      lineValues(doc, l.executed[index], execution(item, a), [9,10,11])
      if (person) lineValues(doc, l.professionals[row++], executorRow(item, person, index + 1))
    })
    const dates = isConsolidada ? entries.map(({ item }) => item.data_execucao || a.data_entrada) : series.slice(page * l.series.length, (page + 1) * l.series.length)
    dates.forEach((value, index) => write(doc, l.series[index], date(value), { size: 5.5 }))
    printObservation(doc, l.observations, observation(d))
  }
}
export async function renderOfficialHonorario(doc, d, options = {}) {
  const l = OFFICIAL_GUIDE_LAYOUTS.honorarios
  const a = d.atendimento || {}, b = d.beneficiario || {}, p = d.paciente || {}, g = d.guia.campos_tiss || {}
  const proc = procedureItems(d)
  const pages = paginateOfficialProcedures(proc, item => getExecutor(d, item), l.executed.length, l.professionals.length)
  for (const [page, entries] of pages.entries()) {
    if (page) doc.addPage('a4', 'landscape')
    await background(doc, l, d, options)
    fill(doc, l, {
      1: ans(d), 2: d.guia.numero_guia_prestador, 3: g.numeroGuiaSolicitacaoInternacao, 4: password(d), 5: operatorGuide(d),
      6: b.numero_carteira, 41: p.nome_social, 8: rn(b, a), 7: p.nome,
      9: g.codigoPrestadorHospital, 10: g.nomeHospital, 11: g.cnesHospital,
      12: code(d), 13: contracted(d), 14: cnes(d), 15: date(a.data_entrada), 16: date(a.data_saida || a.data_entrada), 42: character(a),
      38: amount(proc.reduce((sum, item) => sum + Number(item.valor_total || 0), 0)), 39: date(first(d.guia.data_emissao, d.guia.created_at)),
    }, ['38'])
    let row = 0
    entries.forEach(({ item, person }, index) => {
      lineValues(doc, l.executed[index], execution(item, a), [9,10,11])
      if (person) lineValues(doc, l.professionals[row++], executorRow(item, person, index + 1))
    })
    printObservation(doc, l.observations, observation(d), 5.5)
  }
}
export async function renderOfficialOutrasDespesas(doc, d, options = {}) {
  const l = OFFICIAL_GUIDE_LAYOUTS['outras-despesas']
  const items = (d.itens || []).filter(i => i.tipo_lancamento === 'outra_despesa')
  const t = totals(items)
  for (let offset = 0; offset < items.length; offset += l.executed.length) {
    doc.addPage('a4', 'landscape')
    await background(doc, l, d, options)
    fill(doc, l, { 1: ans(d), 2: d.guia.numero_guia_prestador, 3: code(d), 4: contracted(d), 5: cnes(d),
      21: amount(t.gases), 22: amount(t.medicamentos), 23: amount(t.materiais), 24: amount(t.opme), 25: amount(t.taxas), 26: amount(t.diarias), 27: amount(t.geral),
    }, ['21','22','23','24','25','26','27'])
    items.slice(offset, offset + l.executed.length).forEach((item, index) => {
      const a = d.atendimento || {}, m = item.metadata || {}
      lineValues(doc, l.executed[index], [
        item.codigo_despesa, date(item.data_execucao || a.data_entrada), time(first(m.hora_inicial, item.data_execucao, a.data_entrada)),
        time(m.hora_final), item.codigo_tabela, item.codigo_procedimento, decimal(item.quantidade, 4), item.unidade_medida,
        decimal(item.reducao_acrescimo), amount(item.valor_unitario), amount(item.valor_total),
      ], [6,8,9,10])
      lineValues(doc, l.regulatory[index], [first(m.registro_anvisa, item.registro_anvisa), first(m.referencia_fabricante, item.referencia_fabricante),
        first(m.autorizacao_funcionamento, item.autorizacao_funcionamento), first(m.centro_consumo, item.centro_consumo)])
      write(doc, l.descriptions[index], item.descricao, { size: 6 })
    })
  }
}
