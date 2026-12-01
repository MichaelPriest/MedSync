import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { supabase } from '../lib/supabase/client'

const clean = (value) => String(value ?? '').trim()
const money = (value) => Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dateBr = (value) => {
  if (!value) return ''
  const raw = String(value)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date(raw)
  return Number.isNaN(date.getTime()) ? raw : date.toLocaleDateString('pt-BR')
}
const timeBr = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}
const firstNonEmpty = (...values) => values.find((value) => clean(value)) || ''

export async function carregarGuiaImpressaoClinica({ tenantId, guiaId }) {
  if (!tenantId || !guiaId) throw new Error('Guia TISS inválida.')

  const { data, error } = await supabase.rpc('clinica_obter_guia_impressao_tiss', {
    p_tenant_id: tenantId,
    p_guia_id: guiaId,
  })
  if (error) throw error
  if (!data?.guia) throw new Error('Guia TISS não localizada para impressão.')

  return {
    guia: data.guia,
    atendimento: data.atendimento || null,
    paciente: data.paciente || null,
    beneficiario: data.beneficiario || null,
    convenio: data.convenio || null,
    profissional: data.profissional || null,
    unidade: data.unidade || null,
    autorizacao: data.autorizacao || null,
    itens: Array.isArray(data.itens) ? data.itens : [],
    profissionaisExecutantes: Array.isArray(data.profissionaisExecutantes) ? data.profissionaisExecutantes : [],
    convenioUnidade: data.convenioUnidade || null,
  }
}

const MARGIN = 8
const pageWidth = (doc) => doc.internal.pageSize.getWidth()
const contentWidth = (doc) => pageWidth(doc) - MARGIN * 2
const PAGE_TOP_CONTINUATION = 30
const PAGE_BOTTOM_TABLE = 15
const printableBottom = (doc) => doc.internal.pageSize.getHeight() - PAGE_BOTTOM_TABLE

// As tabelas AutoTable podem abrir novas folhas por conta própria. Os
// blocos fixos que vêm depois delas também precisam testar o espaço livre.
function ensurePageRoom(doc, y, neededHeight = 12, orientation = 'landscape') {
  if (y + neededHeight <= printableBottom(doc)) return y
  doc.addPage('a4', orientation)
  return PAGE_TOP_CONTINUATION
}

const tableMargins = () => ({
  left: MARGIN, right: MARGIN,
  top: PAGE_TOP_CONTINUATION, bottom: PAGE_BOTTOM_TABLE,
})

function stampContinuationHeaders(doc, dados, firstPage, title) {
  const lastPage = doc.getNumberOfPages()
  const pageBeforeStamp = lastPage
  for (let page = firstPage + 1; page <= lastPage; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text(title, MARGIN, 11)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text(
      `Guia ${clean(dados.guia?.numero_guia_prestador)}  |  Beneficiário: ${clean(dados.paciente?.nome)}  |  Senha: ${senhaAutorizacao(dados)}`,
      MARGIN, 17,
      { maxWidth: contentWidth(doc) },
    )
    doc.setLineWidth(0.25)
    doc.line(MARGIN, 24, pageWidth(doc) - MARGIN, 24)
  }
  doc.setPage(pageBeforeStamp)
}

function stampPageNumbers(doc, dados) {
  const total = doc.getNumberOfPages()
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text(
      `Guia ${clean(dados.guia?.numero_guia_prestador)}  |  Página ${page} de ${total}`,
      pageWidth(doc) - MARGIN, doc.internal.pageSize.getHeight() - 5,
      { align: 'right' },
    )
  }
  doc.setPage(total)
}

function section(doc, title, y, h = 6) {
  doc.setFillColor(235)
  doc.setDrawColor(0)
  doc.rect(MARGIN, y, contentWidth(doc), h, 'FD')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text(title, MARGIN + 1.5, y + 4)
  return y + h
}

function field(doc, x, y, w, h, label, value, options = {}) {
  doc.setDrawColor(0)
  doc.rect(x, y, w, h)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(options.labelSize || 5)
  doc.text(label, x + 1, y + 2.3)
  doc.setFont('helvetica', options.bold ? 'bold' : 'normal')
  doc.setFontSize(options.valueSize || 7)
  const lines = doc.splitTextToSize(clean(value) || ' ', Math.max(2, w - 2))
  doc.text(lines.slice(0, options.maxLines || 2), x + 1, y + (options.valueOffset || 5.6))
}

function signature(doc, x, y, w, label, h = 16) {
  doc.setDrawColor(0)
  doc.rect(x, y, w, h)
  doc.setFontSize(5)
  doc.text(label, x + 1, y + 2.5)
}

function landscapeField(doc, x, y, w, h, label, value, options = {}) {
  const scale = contentWidth(doc) / 194
  const mappedX = MARGIN + (x - MARGIN) * scale
  field(doc, mappedX, y, w * scale, h, label, value, options)
}

function landscapeSignature(doc, x, y, w, label, h = 14) {
  const scale = contentWidth(doc) / 194
  const mappedX = MARGIN + (x - MARGIN) * scale
  signature(doc, mappedX, y, w * scale, label, h)
}

async function logoPretoBranco(url) {
  if (!clean(url) || typeof window === 'undefined') return null
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const blob = await response.blob()
    const raw = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
    const image = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = raw
    })
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth || image.width
    canvas.height = image.naturalHeight || image.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const gray = Math.round(0.299 * pixels.data[i] + 0.587 * pixels.data[i + 1] + 0.114 * pixels.data[i + 2])
      pixels.data[i] = gray
      pixels.data[i + 1] = gray
      pixels.data[i + 2] = gray
    }
    ctx.putImageData(pixels, 0, 0)
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

async function header(doc, dados, title, subtitle = '') {
  const { convenio, guia } = dados
  const logo = await logoPretoBranco(convenio?.logo_url)
  if (logo) {
    try { doc.addImage(logo, 'PNG', MARGIN, 7, 38, 16, undefined, 'FAST') } catch { /* fallback below */ }
  }
  if (!logo) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(clean(convenio?.nome) || 'OPERADORA', MARGIN, 15)
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(title, pageWidth(doc) / 2, 11, { align: 'center' })
  if (subtitle) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6)
    doc.text(subtitle, pageWidth(doc) / 2, 15, { align: 'center' })
  }
  field(doc, pageWidth(doc) - MARGIN - 37, 7, 37, 16, 'N.º Guia no Prestador', guia.numero_guia_prestador, { bold: true, valueSize: 10, valueOffset: 9 })
  doc.setLineWidth(0.4)
  doc.line(MARGIN, 25, pageWidth(doc) - MARGIN, 25)
}

function codigoPrestador(dados) {
  return firstNonEmpty(
    dados.convenioUnidade?.codigo_prestador,
    dados.profissional?.codigo_prestador,
  )
}

function registroAns(dados) {
  return firstNonEmpty(dados.convenio?.registro_ans, dados.convenio?.codigo_ans, dados.beneficiario?.registro_ans)
}

function nomeContratado(dados) {
  return firstNonEmpty(dados.unidade?.nome, dados.profissional?.nome)
}

function cnes(dados) {
  return firstNonEmpty(dados.unidade?.cnes, dados.profissional?.cnes)
}

function numeroGuiaOperadora(dados) {
  return firstNonEmpty(dados.guia?.numero_guia_operadora, dados.autorizacao?.numero_guia_operadora)
}

function senhaAutorizacao(dados) {
  return clean(dados.autorizacao?.senha_autorizacao)
}

function observacao(dados) {
  return firstNonEmpty(
    dados.guia?.campos_tiss?.observacao,
    dados.guia?.campos_tiss?.justificativa,
    dados.atendimento?.indicacao_clinica,
  )
}

async function renderConsulta(doc, dados) {
  await header(doc, dados, 'GUIA DE CONSULTA')
  const { beneficiario: b = {}, paciente: p = {}, profissional: pr = {}, atendimento: a = {}, itens = [], guia } = dados
  const item = itens.find((row) => row.tipo_lancamento !== 'outra_despesa') || itens[0] || {}
  let y = 28
  field(doc, 8, y, 45, 12, '1 - Registro ANS', registroAns(dados))
  field(doc, 53, y, 149, 12, '3 - Número da Guia Atribuído pela Operadora', numeroGuiaOperadora(dados)); y += 12

  y = section(doc, 'Dados do Beneficiário', y)
  field(doc, 8, y, 122, 12, '4 - Número da Carteira', b.numero_carteira)
  field(doc, 130, y, 72, 12, '5 - Validade da Carteira', dateBr(b.validade_carteira)); y += 12
  field(doc, 8, y, 25, 12, '6 - Atendimento a RN', b.atendimento_rn || a.atendimento_rn ? 'S' : 'N')
  field(doc, 33, y, 169, 12, '26 - Nome Social', p.nome_social); y += 12
  field(doc, 8, y, 194, 12, '7 - Nome', p.nome); y += 12

  y = section(doc, 'Dados do Contratado', y)
  field(doc, 8, y, 70, 12, '9 - Código na Operadora', codigoPrestador(dados))
  field(doc, 78, y, 94, 12, '10 - Nome do Contratado', nomeContratado(dados))
  field(doc, 172, y, 30, 12, '11 - Código CNES', cnes(dados)); y += 12
  field(doc, 8, y, 73, 12, '12 - Nome do Profissional Executante', pr.nome)
  field(doc, 81, y, 24, 12, '13 - Conselho', firstNonEmpty(pr.codigo_conselho_ans, pr.conselho))
  field(doc, 105, y, 45, 12, '14 - Número no Conselho', pr.numero_conselho)
  field(doc, 150, y, 18, 12, '15 - UF', pr.uf_conselho)
  field(doc, 168, y, 34, 12, '16 - Código CBO', pr.cbo); y += 12

  y = section(doc, 'Dados do Atendimento/Procedimento Realizado', y)
  field(doc, 8, y, 44, 12, '17 - Indicação de Acidente', a.tiss_indicador_acidente)
  field(doc, 52, y, 43, 12, '27 - Cobertura Especial', a.tiss_cobertura_especial)
  field(doc, 95, y, 50, 12, '28 - Regime de Atendimento', a.tiss_regime_atendimento)
  field(doc, 145, y, 57, 12, '29 - Saúde Ocupacional', a.tiss_saude_ocupacional); y += 12
  field(doc, 8, y, 48, 12, '18 - Data do Atendimento', dateBr(item.data_execucao || a.data_entrada))
  field(doc, 56, y, 31, 12, '19 - Tipo de Consulta', a.tiss_tipo_consulta)
  field(doc, 87, y, 27, 12, '20 - Tabela', item.codigo_tabela || '22')
  field(doc, 114, y, 52, 12, '21 - Código do Procedimento', item.codigo_procedimento)
  field(doc, 166, y, 36, 12, '22 - Valor do Procedimento', money(item.valor_total || guia.valor_total)); y += 12

  field(doc, 8, y, 194, 48, '23 - Observação/Justificativa', observacao(dados), { valueSize: 7, maxLines: 7 }); y += 48
  signature(doc, 8, y, 97, '24 - Assinatura do Profissional Executante')
  signature(doc, 105, y, 97, '25 - Assinatura do Beneficiário ou Responsável')
}

function totalsSadt(itens) {
  const out = { procedimentos: 0, taxas: 0, materiais: 0, opme: 0, medicamentos: 0, gases: 0, diarias: 0, geral: 0 }
  for (const item of itens) {
    const v = Number(item.valor_total || 0)
    out.geral += v
    if (item.tipo_lancamento !== 'outra_despesa') out.procedimentos += v
    else if (String(item.codigo_despesa) === '01') out.gases += v
    else if (String(item.codigo_despesa) === '02') out.medicamentos += v
    else if (String(item.codigo_despesa) === '03') out.materiais += v
    else if (String(item.codigo_despesa) === '05') out.diarias += v
    else if (String(item.codigo_despesa) === '08') out.opme += v
    else out.taxas += v
  }
  return out
}

// Impressão em formulário fixo da SP/SADT: exatamente cinco linhas em cada
// bloco de procedimentos, sem que o AutoTable quebre o layout da folha.
const SADT_ITEMS_PER_PAGE = 5
const SADT_FIELD_HEIGHT = 6
const SADT_FIELD_OPTIONS = { labelSize: 3.5, valueSize: 5.2, valueOffset: 4.8, maxLines: 1 }

function sadtSection(doc, label, y) {
  const height = 3.2
  doc.setFillColor(235)
  doc.setDrawColor(0)
  doc.rect(MARGIN, y, contentWidth(doc), height, 'FD')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(5.6)
  doc.text(label, MARGIN + 1.5, y + 2.35)
  return y + height
}

function sadtField(doc, x, y, w, label, value, options = {}) {
  landscapeField(doc, x, y, w, SADT_FIELD_HEIGHT, label, value, {
    ...SADT_FIELD_OPTIONS,
    ...options,
  })
}

function sadtFixedTable(doc, { y, headers, rows, weights, height = 3.6, fontSize = 4.2 }) {
  if (headers.length !== weights.length || rows.some((r) => r.length !== headers.length)) {
    throw new Error('Colunas da impressão SP/SADT estão inconsistentes.')
  }
  const totalWeight = weights.reduce((sum, w) => sum + w, 0)
  const widths = weights.map((w) => (w / totalWeight) * contentWidth(doc))
  const headHeight = 4.2
  const paintRow = (values, top, rowHeight, head = false) => {
    let x = MARGIN
    for (let col = 0; col < widths.length; col += 1) {
      const w = widths[col]
      doc.setLineWidth(0.12)
      doc.setDrawColor(0)
      if (head) doc.setFillColor(235)
      doc.rect(x, top, w, rowHeight, head ? 'FD' : 'S')
      doc.setFont('helvetica', head ? 'bold' : 'normal')
      doc.setFontSize(head ? 4.1 : fontSize)
      const text = clean(values[col])
      if (text) {
        const lines = doc.splitTextToSize(text, Math.max(1.5, w - 1.7))
        const maxLines = head ? 2 : 1
        const baseline = head ? top + 1.7 : top + Math.min(rowHeight - 0.65, rowHeight / 2 + 0.85)
        doc.text(lines.slice(0, maxLines), x + 0.85, baseline, { lineHeightFactor: 0.9 })
      }
      x += w
    }
  }
  paintRow(headers, y, headHeight, true)
  for (let i = 0; i < SADT_ITEMS_PER_PAGE; i += 1) {
    paintRow(rows[i] || Array(headers.length).fill(''), y + headHeight + i * height, height)
  }
  return y + headHeight + SADT_ITEMS_PER_PAGE * height
}

function sadtSeriesSignatures(doc, y, items, atendimento, series) {
  const cellWidth = contentWidth(doc) / SADT_ITEMS_PER_PAGE
  for (let slot = 0; slot < SADT_ITEMS_PER_PAGE; slot += 1) {
    const item = items[slot]
    const serie = series[slot]
    const x = MARGIN + slot * cellWidth
    const date = item?.data_execucao || serie?.data || atendimento?.data_entrada
    doc.setLineWidth(0.12)
    doc.rect(x, y, cellWidth, 7.3)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(4.5)
    doc.text(item || serie ? dateBr(date) : ' ', x + 1, y + 2.7)
    doc.setFontSize(3.7)
    doc.text('57 - Assinatura', x + 1, y + 6.1)
  }
  return y + 7.3
}

async function renderSadt(doc, dados) {
  const {
    beneficiario: b = {},
    paciente: p = {},
    profissional: pr = {},
    atendimento: a = {},
    autorizacao: au = {},
    itens = [],
    profissionaisExecutantes = [],
  } = dados
  const proc = itens
    .filter((item) => item.tipo_lancamento !== 'outra_despesa')
    .sort((left, right) => Number(left.sequencia || 0) - Number(right.sequencia || 0))
  const seriesInformadas = Array.isArray(a.metadata?.procedimentos_serie)
    ? a.metadata.procedimentos_serie : []
  const isConsolidada = Boolean(dados.guia?.campos_tiss?.consolidacaoAutorizacao)
  const series = isConsolidada
    ? proc.map((item) => ({ data: item.data_execucao || a.data_entrada }))
    : seriesInformadas.map((item) => ({ data: item?.data || item }))
  const executantes = profissionaisExecutantes.length
    ? profissionaisExecutantes
    : (pr?.id ? [{ ...pr, primeira_sequencia: 1 }] : [])
  const profissionalPorItem = new Map(
    executantes.filter((item) => item.item_id).map((item) => [String(item.item_id), item]),
  )
  const profissionalPorSequencia = new Map(
    executantes.filter((item) => item.primeira_sequencia != null)
      .map((item) => [String(item.primeira_sequencia), item]),
  )

  const numeroFolhas = Math.max(
    1,
    Math.ceil(Math.max(proc.length, series.length) / SADT_ITEMS_PER_PAGE),
  )
  const totais = totalsSadt(itens)
  const uf = (value) => clean(value)
  for (let folha = 0; folha < numeroFolhas; folha += 1) {
    if (folha > 0) doc.addPage('a4', 'landscape')
    // Cabeçalho, quadros, totais e assinaturas são sempre redesenhados no
    // mesmo lugar, inclusive na última página com menos de cinco itens.
    await header(doc, dados, 'GUIA SP/SADT',
      'Serviço Profissional / Serviço Auxiliar de Diagnóstico e Terapia')
    let y = 27
    const pageItems = proc.slice(
      folha * SADT_ITEMS_PER_PAGE, (folha + 1) * SADT_ITEMS_PER_PAGE,
    )
    const pageSeries = series.slice(
      folha * SADT_ITEMS_PER_PAGE, (folha + 1) * SADT_ITEMS_PER_PAGE,
    )
    const pageExecutantes = pageItems.map((item) => profissionalPorItem.get(String(item.id))
      || profissionalPorSequencia.get(String(item.sequencia))
      || (profissionaisExecutantes.length === 0 ? pr : null))

    sadtField(doc, 8, y, 32, '1 - Registro ANS', registroAns(dados))
    sadtField(doc, 40, y, 42, '3 - Guia Principal', dados.guia?.campos_tiss?.numeroGuiaPrincipal)
    sadtField(doc, 82, y, 34, '4 - Data Autorização',
      dateBr(au?.resposta?.data_autorizacao_informada || au?.respondido_em || au?.solicitado_em))
    sadtField(doc, 116, y, 48, '5 - Senha', senhaAutorizacao(dados))
    sadtField(doc, 164, y, 38, '6 - Validade Senha', dateBr(au?.validade_senha))
    y += SADT_FIELD_HEIGHT
    sadtField(doc, 8, y, 194, '7 - Número da Guia Atribuído pela Operadora', numeroGuiaOperadora(dados))
    y += SADT_FIELD_HEIGHT

    y = sadtSection(doc, 'Dados do Beneficiário', y)
    sadtField(doc, 8, y, 90, '8 - Número da Carteira', b.numero_carteira)
    sadtField(doc, 98, y, 40, '9 - Validade', dateBr(b.validade_carteira))
    sadtField(doc, 138, y, 64, '89 - Nome Social', p.nome_social)
    y += SADT_FIELD_HEIGHT
    sadtField(doc, 8, y, 170, '10 - Nome', p.nome)
    sadtField(doc, 178, y, 24, '12 - RN', b.atendimento_rn || a.atendimento_rn ? 'S' : 'N')
    y += SADT_FIELD_HEIGHT

    y = sadtSection(doc, 'Dados do Solicitante', y)
    sadtField(doc, 8, y, 52, '13 - Código na Operadora', codigoPrestador(dados))
    sadtField(doc, 60, y, 62, '14 - Nome do Contratado', nomeContratado(dados))
    sadtField(doc, 122, y, 80, '15 - Profissional Solicitante', pr.nome)
    y += SADT_FIELD_HEIGHT
    sadtField(doc, 8, y, 35, '16 - Conselho', firstNonEmpty(pr.codigo_conselho_ans, pr.conselho))
    sadtField(doc, 43, y, 55, '17 - Número no Conselho', pr.numero_conselho)
    sadtField(doc, 98, y, 20, '18 - UF', uf(pr.uf_conselho))
    sadtField(doc, 118, y, 38, '19 - CBO', pr.cbo)
    sadtField(doc, 156, y, 46, '20 - Assinatura do Solicitante', '')
    y += SADT_FIELD_HEIGHT

    y = sadtSection(doc, 'Dados da Solicitação/Procedimentos ou Itens Assistenciais Solicitados', y)
    sadtField(doc, 8, y, 42, '21 - Caráter', a.carater_atendimento)
    sadtField(doc, 50, y, 44, '22 - Data Solicitação', dateBr(a.data_entrada))
    sadtField(doc, 94, y, 108, '23 - Indicação Clínica', a.indicacao_clinica)
    y += SADT_FIELD_HEIGHT

    y = sadtSection(doc, 'Procedimentos ou Itens Assistenciais Solicitados', y)
    y = sadtFixedTable(doc, {
      y, headers: ['24 Tabela', '25 Código', '26 Descrição', '27 Qtde. Solic.', '28 Qtde. Aut.'],
      weights: [14, 29, 100, 25, 26],
      rows: pageItems.map((item) => [
        item.codigo_tabela || '22',
        item.codigo_procedimento || '',
        item.descricao || '',
        item.quantidade ?? '',
        item.metadata?.quantidade_autorizada ?? item.quantidade ?? '',
      ]),
      height: 3.1,
      fontSize: 4.3,
    })

    y = sadtSection(doc, 'Dados do Contratado Executante', y)
    sadtField(doc, 8, y, 52, '29 - Código na Operadora', codigoPrestador(dados))
    sadtField(doc, 60, y, 112, '30 - Nome do Contratado', nomeContratado(dados))
    sadtField(doc, 172, y, 30, '31 - CNES', cnes(dados))
    y += SADT_FIELD_HEIGHT

    y = sadtSection(doc, 'Dados do Atendimento', y)
    const atendimentoFields = [
      ['32 - Tipo Atendimento', a.tiss_tipo_atendimento, 27],
      ['33 - Indicação Acidente', a.tiss_indicador_acidente, 30],
      ['34 - Tipo Consulta', a.tiss_tipo_consulta, 24],
      ['35 - Motivo Encerramento', a.tiss_motivo_encerramento, 31],
      ['90 - Cobertura Especial', a.tiss_cobertura_especial, 27],
      ['91 - Regime Atendimento', a.tiss_regime_atendimento, 28],
      ['92 - Saúde Ocupacional', a.tiss_saude_ocupacional, 27],
    ]
    let atendimentoX = 8
    for (const [label, value, width] of atendimentoFields) {
      sadtField(doc, atendimentoX, y, width, label, value, { labelSize: 3.1, valueSize: 4.8 })
      atendimentoX += width
    }
    y += SADT_FIELD_HEIGHT

    y = sadtSection(doc, 'Dados da Execução/Procedimentos e Exames Realizados', y)
    y = sadtFixedTable(doc, {
      y,
      headers: ['36 Data', '37 Início', '38 Fim', '39 Tab.', '40 Código', '41 Descrição',
        '42 Qtde.', '43 Via', '44 Tec.', '45 Fator', '46 Unitário', '47 Total'],
      weights: [15, 12, 12, 8, 19, 48, 9, 8, 8, 10, 20, 25],
      rows: pageItems.map((item) => [
        dateBr(item.data_execucao || a.data_entrada),
        timeBr(item.data_execucao || a.data_entrada),
        item.metadata?.hora_final || '',
        item.codigo_tabela || '22',
        item.codigo_procedimento || '',
        item.descricao || '',
        item.quantidade ?? '',
        item.via_acesso || '',
        item.tecnica_utilizada || '',
        item.reducao_acrescimo ?? '',
        money(item.valor_unitario),
        money(item.valor_total),
      ]),
      height: 4,
      fontSize: 4.1,
    })

    y = sadtSection(doc, 'Identificação do(s) Profissional(is) Executante(s)', y)
    y = sadtFixedTable(doc, {
      y,
      headers: ['48 Seq. Ref.', '49 Grau Part.', '50 Código/CPF', '51 Nome do Profissional',
        '52 Conselho', '53 Número', '54 UF', '55 CBO'],
      weights: [12, 14, 30, 65, 12, 19, 9, 33],
      rows: pageItems.map((item, index) => {
        const exec = pageExecutantes[index] || {}
        return [
          item.sequencia ?? '',
          exec.grau_participacao || item.metadata?.grau_participacao || '00',
          firstNonEmpty(exec.codigo_prestador, exec.cpf),
          exec.nome || '',
          firstNonEmpty(exec.codigo_conselho_ans, exec.conselho),
          exec.numero_conselho || '',
          exec.uf_conselho || '',
          item.cbo || exec.cbo || '',
        ]
      }),
      height: 3.2,
      fontSize: 4,
    })

    y = sadtSection(doc,
      '56 - Data de Realização de Procedimentos em Série / 57 - Assinatura do Beneficiário ou Responsável', y)
    y = sadtSeriesSignatures(doc, y, pageItems, a, pageSeries)
    sadtField(doc, 8, y, 194, '58 - Observações/Justificativa',
      observacao(dados), { valueSize: 4.6 })
    y += SADT_FIELD_HEIGHT

    y = sadtSection(doc, 'Totais da Guia (todas as folhas)', y)
    const totalFields = [
      ['59 Procedimentos', totais.procedimentos],
      ['60 Taxas/Aluguéis', totais.taxas],
      ['61 Materiais', totais.materiais],
      ['62 OPME', totais.opme],
      ['63 Medicamentos', totais.medicamentos],
      ['64 Gases', totais.gases],
      ['65 Total Geral', totais.geral],
    ]
    for (let index = 0; index < totalFields.length; index += 1) {
      const [label, value] = totalFields[index]
      sadtField(doc, 8 + index * 194 / 7, y, 194 / 7, label, money(value),
        { labelSize: 3.3, valueSize: 5.1 })
    }
    y += SADT_FIELD_HEIGHT
    landscapeSignature(doc, 8, y, 64.5, '66 - Responsável pela Autorização', 7)
    landscapeSignature(doc, 72.5, y, 64.5, '67 - Beneficiário ou Responsável', 7)
    landscapeSignature(doc, 137, y, 65, '68 - Contratado', 7)

    // TISS A4 paisagem: folha inteira sempre no mesmo layout.
    if (y + 7 > doc.internal.pageSize.getHeight() - 6) {
      throw new Error('Formulário SP/SADT excedeu os limites da folha A4.')
    }
  }
}

async function renderOutrasDespesas(doc, dados) {
  const despesas = dados.itens.filter((row) => row.tipo_lancamento === 'outra_despesa')
  if (!despesas.length) return
  doc.addPage('a4', 'landscape')
  const firstPage = doc.getNumberOfPages()
  await header(doc, dados, 'ANEXO DE OUTRAS DESPESAS', 'Vinculado à Guia SP/SADT')
  let y = 28
  landscapeField(doc, 8, y, 42, 10, '1 - Registro ANS', registroAns(dados))
  landscapeField(doc, 50, y, 152, 10, '2 - Número da Guia Referenciada', dados.guia.numero_guia_prestador); y += 10
  y = section(doc, 'Dados do Contratado Executante', y, 5)
  landscapeField(doc, 8, y, 62, 10, '3 - Código na Operadora', codigoPrestador(dados))
  landscapeField(doc, 70, y, 102, 10, '4 - Nome do Contratado', nomeContratado(dados))
  landscapeField(doc, 172, y, 30, 10, '5 - Código CNES', cnes(dados)); y += 11
  y = section(doc, 'Despesas Realizadas', y, 5)

  autoTable(doc, {
    startY: y,
    margin: tableMargins(),
    pageBreak: 'auto',
    rowPageBreak: 'avoid',
    showHead: 'everyPage',
    head: [['6 CD', '7 Data', '8 Início', '9 Fim', '10 Tab.', '11 Código', '12 Qtde.', '13 Unid.', '14 Fator', '15 Unitário', '16 Total', '17 ANVISA', '18 Ref. Fabricante', '19 Aut. Funcionamento', '20 Descrição']],
    body: despesas.map((i) => [
      i.codigo_despesa || '', dateBr(i.data_execucao || dados.atendimento?.data_entrada), timeBr(i.data_execucao || dados.atendimento?.data_entrada), i.metadata?.hora_final || '',
      i.codigo_tabela || '', i.codigo_procedimento || '', i.quantidade || '', i.unidade_medida || '', i.reducao_acrescimo ?? '1,00',
      money(i.valor_unitario), money(i.valor_total),
      i.metadata?.registro_anvisa || '', i.metadata?.referencia_fabricante || '', i.metadata?.autorizacao_funcionamento || '',
      i.descricao || '',
    ]),
    styles: { fontSize: 3.4, cellPadding: 0.45, lineColor: 0, lineWidth: 0.1, textColor: 0 },
    headStyles: { fillColor: 235, textColor: 0, fontStyle: 'bold' },
    theme: 'grid',
  })
  y = ensurePageRoom(doc, doc.lastAutoTable.finalY + 3, 15)
  const t = totalsSadt(despesas)
  const totals = [
    ['21 Gases', t.gases], ['22 Medicamentos', t.medicamentos], ['23 Materiais', t.materiais],
    ['24 OPME', t.opme], ['25 Taxas/Aluguéis', t.taxas], ['26 Diárias', t.diarias], ['27 Total Geral', t.geral],
  ]
  totals.forEach(([label, value], index) => landscapeField(doc, 8 + index * (194 / 7), y, 194 / 7, 11, label, money(value), { valueSize: 6 }))
  stampContinuationHeaders(doc, dados, firstPage, 'ANEXO DE OUTRAS DESPESAS - CONTINUAÇÃO')
}

async function renderHonorario(doc, dados) {
  const firstPage = doc.getNumberOfPages()
  await header(doc, dados, 'GUIA DE HONORÁRIOS')
  const { beneficiario: b = {}, paciente: p = {}, profissional: pr = {}, atendimento: a = {}, autorizacao: _au = {}, itens = [] } = dados
  const proc = itens.filter((row) => row.tipo_lancamento !== 'outra_despesa')
  let y = 28
  field(doc, 8, y, 35, 11, '1 - Registro ANS', registroAns(dados))
  field(doc, 43, y, 75, 11, '3 - Guia de Solicitação', dados.guia?.campos_tiss?.numeroGuiaSolicitacaoInternacao)
  field(doc, 118, y, 42, 11, '4 - Senha', senhaAutorizacao(dados))
  field(doc, 160, y, 42, 11, '5 - Guia da Operadora', numeroGuiaOperadora(dados)); y += 12
  y = section(doc, 'Dados do Beneficiário', y)
  field(doc, 8, y, 80, 11, '6 - Número da Carteira', b.numero_carteira)
  field(doc, 88, y, 114, 11, '41 - Nome Social', p.nome_social); y += 11
  field(doc, 8, y, 25, 11, '8 - RN', b.atendimento_rn || a.atendimento_rn ? 'S' : 'N')
  field(doc, 33, y, 169, 11, '7 - Nome', p.nome); y += 12

  y = section(doc, 'Dados do Contratado / Executante', y)
  field(doc, 8, y, 62, 11, '9/12 - Código na Operadora', codigoPrestador(dados))
  field(doc, 70, y, 102, 11, '10/13 - Nome do Contratado', nomeContratado(dados))
  field(doc, 172, y, 30, 11, '11/14 - CNES', cnes(dados)); y += 12

  y = section(doc, 'Dados do Faturamento', y)
  field(doc, 8, y, 55, 11, '15 - Início do Faturamento', dateBr(a.data_entrada))
  field(doc, 63, y, 55, 11, '16 - Fim do Faturamento', dateBr(a.data_saida || a.data_entrada))
  field(doc, 118, y, 84, 11, 'Emissão', dateBr(new Date())); y += 13

  y = section(doc, 'Procedimentos Realizados', y)
  autoTable(doc, {
    startY: y,
    margin: tableMargins(),
    pageBreak: 'auto',
    rowPageBreak: 'avoid',
    showHead: 'everyPage',
    head: [['17 Data', '18 Início', '19 Fim', '20 Tab.', '21 Código', '22 Descrição', '23 Qtde.', '24 Via', '25 Tec.', '26 Fator', '27 Unit.', '28 Total']],
    body: proc.map((i) => [
      dateBr(i.data_execucao || a.data_entrada), timeBr(i.data_execucao || a.data_entrada), i.metadata?.hora_final || '', i.codigo_tabela || '22',
      i.codigo_procedimento || '', i.descricao || '', i.quantidade || '', i.via_acesso || '', i.tecnica_utilizada || '',
      i.reducao_acrescimo ?? '1,00', money(i.valor_unitario), money(i.valor_total),
    ]),
    styles: { fontSize: 4.5, cellPadding: 0.7, lineColor: 0, lineWidth: 0.1, textColor: 0 },
    headStyles: { fillColor: 235, textColor: 0, fontStyle: 'bold' },
    theme: 'grid',
  })
  y = doc.lastAutoTable.finalY + 2

  y = ensurePageRoom(doc, y, 19, 'portrait')
  y = section(doc, 'Identificação do Profissional Executante', y)
  field(doc, 8, y, 26, 11, '29 - Seq. Ref.', '1')
  field(doc, 34, y, 28, 11, '30 - Grau Part.', '00')
  field(doc, 62, y, 48, 11, '31 - Código/CPF', firstNonEmpty(pr.codigo_prestador, pr.cpf))
  field(doc, 110, y, 50, 11, '32 - Nome', pr.nome)
  field(doc, 160, y, 20, 11, '33 - Conselho', firstNonEmpty(pr.codigo_conselho_ans, pr.conselho))
  field(doc, 180, y, 22, 11, '34/35/36', `${clean(pr.numero_conselho)} ${clean(pr.uf_conselho)} ${clean(pr.cbo)}`); y += 13

  y = ensurePageRoom(doc, y, 38, 'portrait')
  field(doc, 8, y, 194, 35, '37 - Observação/Justificativa', observacao(dados), { valueSize: 7, maxLines: 5 }); y += 37
  y = ensurePageRoom(doc, y, 16, 'portrait')
  field(doc, 8, y, 60, 14, '38 - Valor Total dos Honorários', money(proc.reduce((sum, i) => sum + Number(i.valor_total || 0), 0)), { valueSize: 8, bold: true })
  field(doc, 68, y, 35, 14, '39 - Data de Emissão', dateBr(new Date()))
  signature(doc, 103, y, 99, '40 - Assinatura do Profissional Executante')
  stampContinuationHeaders(doc, dados, firstPage, 'GUIA DE HONORÁRIOS - CONTINUAÇÃO')
}

/**
 * Imprime todas as guias efetivamente vinculadas ao lote em um PDF único.
 * Não altera lote, protocolo, XML ou situação de faturamento.
 * Cada guia preserva seu layout e suas folhas de continuação.
 */
export async function gerarGuiasLoteTissPdfClinica({
  tenantId,
  loteId,
  numeroLote,
  modo = 'imprimir',
  janela = null,
  onProgress = null,
}) {
  if (!tenantId || !loteId) throw new Error('Lote TISS inválido para impressão.')

  const { data: vinculos, error: vinculosError } = await supabase
    .from('clinica_lote_guias')
    .select('guia_id')
    .eq('tenant_id', tenantId)
    .eq('lote_id', loteId)
  if (vinculosError) throw vinculosError

  const ids = [...new Set((vinculos || []).map((row) => row.guia_id).filter(Boolean))]
  if (!ids.length) throw new Error('Este lote não possui guias vinculadas para impressão.')
  if (ids.length > 100) throw new Error('O lote possui mais de 100 guias. Revise a composição do lote.')

  // Limita as requisições simultâneas, mas não omite guias do lote.
  const dadosGuias = []
  for (let inicio = 0; inicio < ids.length; inicio += 5) {
    const grupo = ids.slice(inicio, inicio + 5)
    const resultados = await Promise.all(grupo.map((guiaId) =>
      carregarGuiaImpressaoClinica({ tenantId, guiaId })
    ))
    dadosGuias.push(...resultados)
    onProgress?.({ etapa: 'Carregando guias', atual: dadosGuias.length, total: ids.length })
  }
  if (dadosGuias.length !== ids.length
    || new Set(dadosGuias.map((dados) => dados.guia.id)).size !== ids.length
    || dadosGuias.some((dados) => !ids.includes(dados.guia?.id))) {
    throw new Error('Não foi possível conferir todas as guias vinculadas ao lote.')
  }

  // Ordem natural por número da guia, inclusive com números grandes.
  const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })
  dadosGuias.sort((a, b) =>
    collator.compare(
      clean(a.guia.numero_guia_prestador || a.guia.id),
      clean(b.guia.numero_guia_prestador || b.guia.id),
    )
  )

  const orientacaoInicial = dadosGuias[0].guia.tipo_guia === 'SP_SADT' ? 'landscape' : 'portrait'
  const doc = new jsPDF({ orientation: orientacaoInicial, unit: 'mm', format: 'a4' })
  doc.setProperties({
    title: `Lote TISS ${clean(numeroLote) || loteId} - Guias para impressão`,
    subject: `${dadosGuias.length} guia(s) TISS do lote ${clean(numeroLote) || loteId}`,
    creator: 'MedSync Clínica',
  })

  const paginasPorGuia = []
  for (let index = 0; index < dadosGuias.length; index += 1) {
    const dados = dadosGuias[index]
    const tipo = dados.guia.tipo_guia
    if (!['SP_SADT', 'CONSULTA', 'HONORARIO_INDIVIDUAL'].includes(tipo)) {
      throw new Error(`Tipo de guia sem layout de impressão: ${tipo || 'não informado'}.`)
    }

    const orientacao = tipo === 'SP_SADT' ? 'landscape' : 'portrait'
    if (index > 0) doc.addPage('a4', orientacao)
    const primeiraPagina = doc.getNumberOfPages()
    onProgress?.({
      etapa: 'Montando PDF',
      atual: index + 1,
      total: dadosGuias.length,
    })
    if (tipo === 'SP_SADT') {
      await renderSadt(doc, dados)
      await renderOutrasDespesas(doc, dados)
    } else if (tipo === 'CONSULTA') {
      await renderConsulta(doc, dados)
    } else {
      await renderHonorario(doc, dados)
    }
    paginasPorGuia.push({
      primeiraPagina,
      ultimaPagina: doc.getNumberOfPages(),
      numero: clean(dados.guia.numero_guia_prestador) || dados.guia.id,
    })
    doc.setPage(doc.getNumberOfPages())
  }

  const totalPaginas = doc.getNumberOfPages()
  for (const grupo of paginasPorGuia) {
    for (let page = grupo.primeiraPagina; page <= grupo.ultimaPagina; page += 1) {
      doc.setPage(page)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.text(
        `Lote ${clean(numeroLote) || loteId} | Guia ${grupo.numero} | Página ${page - grupo.primeiraPagina + 1} de ${grupo.ultimaPagina - grupo.primeiraPagina + 1}`,
        pageWidth(doc) - MARGIN, doc.internal.pageSize.getHeight() - 5,
        { align: 'right' },
      )
    }
  }
  doc.setPage(totalPaginas)

  const sanitized = (clean(numeroLote) || loteId).replace(/[^0-9A-Za-z_-]/g, '_')
  const fileName = `lote-tiss-${sanitized}-guias.pdf`
  if (modo === 'download') {
    doc.save(fileName)
    return { fileName, quantidadeGuias: dadosGuias.length, paginas: totalPaginas }
  }

  doc.autoPrint()
  const url = doc.output('bloburl')
  if (janela && !janela.closed) {
    janela.location.href = url
    try { janela.opener = null } catch { /* navegador pode impedir alteração */ }
    return { fileName, quantidadeGuias: dadosGuias.length, paginas: totalPaginas }
  }

  const popup = window.open(url, '_blank')
  if (!popup) {
    doc.save(fileName)
    return { fileName, quantidadeGuias: dadosGuias.length, paginas: totalPaginas, popupBloqueado: true }
  }
  try { popup.opener = null } catch { /* navegador pode impedir alteração */ }
  return { fileName, quantidadeGuias: dadosGuias.length, paginas: totalPaginas }
}

export async function gerarGuiaTissPdfClinica({ tenantId, guiaId, modo = 'imprimir', janela = null }) {
  const dados = await carregarGuiaImpressaoClinica({ tenantId, guiaId })
  const orientation = dados.guia.tipo_guia === 'SP_SADT' ? 'landscape' : 'portrait'
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' })
  doc.setProperties({
    title: `Guia TISS ${clean(dados.guia.numero_guia_prestador) || dados.guia.id}`,
    subject: `${dados.guia.tipo_guia} · ${clean(dados.convenio?.nome)}`,
    creator: 'MedSync Clínica',
  })

  if (dados.guia.tipo_guia === 'CONSULTA') {
    await renderConsulta(doc, dados)
  } else if (dados.guia.tipo_guia === 'SP_SADT') {
    await renderSadt(doc, dados)
    await renderOutrasDespesas(doc, dados)
  } else if (dados.guia.tipo_guia === 'HONORARIO_INDIVIDUAL') {
    await renderHonorario(doc, dados)
  } else {
    throw new Error(`Tipo de guia ainda não suportado para impressão: ${dados.guia.tipo_guia || 'não informado'}.`)
  }

  stampPageNumbers(doc, dados)

  const fileName = `guia-tiss-${clean(dados.guia.numero_guia_prestador) || dados.guia.id}.pdf`
  if (modo === 'download') {
    doc.save(fileName)
    return { fileName, dados }
  }

  doc.autoPrint()
  const url = doc.output('bloburl')
  if (janela && !janela.closed) {
    janela.location.href = url
    try { janela.opener = null } catch { /* navegador pode impedir alteração */ }
    return { fileName, dados }
  }

  const popup = window.open(url, '_blank')
  if (!popup) {
    doc.save(fileName)
    return { fileName, dados, popupBloqueado: true }
  }
  try { popup.opener = null } catch { /* navegador pode impedir alteração */ }
  return { fileName, dados }
}


async function carregarLogoColorido(url) {
  if (!clean(url) || typeof window === 'undefined') return null
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const blob = await response.blob()
    return await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

function dimensoesLogo(doc, dataUrl, x, y, maxWidth, maxHeight) {
  const props = doc.getImageProperties(dataUrl)
  const ratio = Math.min(maxWidth / props.width, maxHeight / props.height)
  const width = props.width * ratio
  const height = props.height * ratio
  return { x: x + (maxWidth - width) / 2, y: y + (maxHeight - height) / 2, width, height }
}

function nomeArquivoRelacao(numero, convenio, unidade, data, detalhado) {
  const safe = (value) => clean(value)
    .normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .replace(/[^0-9A-Za-z-]+/g, '_').replace(/^_+|_+$/g, '') || 'NAO_INFORMADO'
  const stamp = [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, '0'),
    String(data.getDate()).padStart(2, '0'),
  ].join('') + '_' + [
    String(data.getHours()).padStart(2, '0'),
    String(data.getMinutes()).padStart(2, '0'),
    String(data.getSeconds()).padStart(2, '0'),
  ].join('')
  return [safe(numero), safe(convenio), safe(unidade), detalhado ? 'DETALHADA' : '', stamp]
    .filter(Boolean).join('_') + '.pdf'
}

function datasPeriodoConta(conta) {
  const valores = [
    ...(conta.itens || []).map((item) => item?.data_execucao),
    ...(Array.isArray(conta.atendimento?.metadata?.procedimentos_serie)
      ? conta.atendimento.metadata.procedimentos_serie.map((item) => item?.data || item)
      : []),
    conta.atendimento?.data_entrada,
    conta.atendimento?.data_saida,
  ]
  const datas = new Set()
  for (const valor of valores) {
    if (!valor) continue
    const raw = String(valor).trim()
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})/)
    if (match) {
      const date = new Date(match[1] + 'T12:00:00')
      if (!Number.isNaN(date.getTime())) datas.add(match[1])
      continue
    }
    const date = new Date(raw)
    if (!Number.isNaN(date.getTime())) {
      const key = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
      datas.add(key)
    }
  }
  return [...datas].sort()
}

function periodoAtendimento(conta) {
  const datas = datasPeriodoConta(conta)
  if (!datas.length) return '—'
  if (datas.length === 1) return dateBr(datas[0])
  return dateBr(datas[0]) + ' a ' + dateBr(datas[datas.length - 1])
}

/** Gera a relação administrativa das contas vinculadas a um lote TISS. */
export async function gerarRelacaoContasLoteTissPdfClinica({ tenantId, lote, detalhado = false, janela = null, onProgress }) {
  if (!tenantId || !lote?.id) throw new Error('Lote TISS inválido para impressão.')
  const { data: vinculos, error } = await supabase.from('clinica_lote_guias')
    .select('guia_id,valor_guia,tipo_guia').eq('tenant_id', tenantId).eq('lote_id', lote.id)
  if (error) throw error
  const ids = [...new Set((vinculos || []).map((item) => item.guia_id).filter(Boolean))]
  if (!ids.length) throw new Error('Este lote não possui contas vinculadas.')
  const contas = []
  for (let index = 0; index < ids.length; index += 1) {
    onProgress?.({ etapa: 'Carregando contas', atual: index + 1, total: ids.length })
    const dados = await carregarGuiaImpressaoClinica({ tenantId, guiaId: ids[index] })
    contas.push({ ...dados, valorVinculo: vinculos.find((item) => item.guia_id === ids[index])?.valor_guia })
  }
  const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })
  contas.sort((a, b) => collator.compare(clean(a.guia.numero_guia_prestador || a.guia.id), clean(b.guia.numero_guia_prestador || b.guia.id)))
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const numero = clean(lote.numero_lote) || lote.id
  const convenio = clean(lote.convenios?.nome) || clean(contas[0]?.convenio?.nome) || '—'
  const unidade = clean(contas[0]?.unidade?.nome) || '—'
  const competencia = /^\d{4}-\d{2}$/.test(clean(lote.competencia))
    ? lote.competencia.slice(5, 7) + '/' + lote.competencia.slice(0, 4)
    : clean(lote.competencia) || '—'
  const total = contas.reduce((sum, item) => sum + Number(item.valorVinculo ?? item.guia.valor_total ?? 0), 0)
  const dataGeracao = new Date()
  const geradoEm = dataGeracao.toLocaleString('pt-BR')
  const { data: tenant, error: tenantError } = await supabase
    .from('tenants')
    .select('*')
    .eq('id', tenantId)
    .maybeSingle()
  if (tenantError) throw tenantError
  const unidadeIdRelacao = lote.unidade_id || contas[0]?.unidade?.id || null;
  const { data: unidadeRelacao, error: unidadeRelacaoError } = unidadeIdRelacao
    ? await supabase.from('unidades').select('*').eq('tenant_id', tenantId)
      .eq('id', unidadeIdRelacao).maybeSingle()
    : { data: null, error: null };
  if (unidadeRelacaoError) throw unidadeRelacaoError;
  const nomeClinica = clean(tenant?.nome) || 'Clínica'
  const logoClinica = await carregarLogoColorido(unidadeRelacao?.logo_url || tenant?.configuracoes?.logo_url)
  doc.setProperties({ title: 'Relação de contas - Lote TISS ' + numero, subject: contas.length + ' contas · ' + convenio, creator: 'MedSync Clínica' })
  const convenioBase = contas[0]?.convenio || {};
  const convenioId = convenioBase.id || contas[0]?.guia?.convenio_id || null;
  let operadora = convenioBase;
  if (convenioId) {
    const { data: cadastroOperadora, error: operadoraError } = await supabase
      .from('convenios')
      .select('*')
      .eq('id', convenioId)
      .maybeSingle();
    if (operadoraError) throw operadoraError;
    operadora = { ...convenioBase, ...(cadastroOperadora || {}) };
  }
  const { data: cadastroConfigOperadora, error: configOperadoraError } = convenioId
    ? await supabase.from('clinica_convenio_configuracoes').select('*')
      .eq('tenant_id', tenantId).eq('convenio_id', convenioId).maybeSingle()
    : { data: null, error: null };
  if (configOperadoraError) throw configOperadoraError;
  const configOperadora = cadastroConfigOperadora || operadora.configuracoes || operadora.configuracao || {};
  const { data: contatosOperadora, error: contatosOperadoraError } = convenioId
    ? await supabase.from('clinica_convenio_contatos')
      .select('setor,nome,cargo,telefone,whatsapp,email,principal,ativo')
      .eq('tenant_id', tenantId).eq('convenio_id', convenioId).eq('ativo', true)
      .order('principal', { ascending: false })
    : { data: [], error: null };
  if (contatosOperadoraError) throw contatosOperadoraError;
  const contatoPrincipal = (contatosOperadora || []).find((item) => item.principal) || contatosOperadora?.[0] || {};
  const enderecoClinica = [
    clean(unidadeRelacao?.logradouro || tenant?.configuracoes?.endereco),
    clean(unidadeRelacao?.numero),
    clean(unidadeRelacao?.complemento),
    clean(unidadeRelacao?.bairro || tenant?.configuracoes?.bairro),
    [clean(unidadeRelacao?.cidade || tenant?.configuracoes?.cidade), clean(unidadeRelacao?.uf || tenant?.configuracoes?.uf)].filter(Boolean).join(' - '),
    clean(unidadeRelacao?.cep || tenant?.configuracoes?.cep) ? 'CEP ' + clean(unidadeRelacao?.cep || tenant.configuracoes.cep) : '',
    clean(tenant?.configuracoes?.pais),
  ].filter(Boolean).join(', ');
  const enderecoOperadora = [
    clean(configOperadora.logradouro || configOperadora.endereco || operadora.endereco),
    clean(configOperadora.numero || operadora.numero),
    clean(configOperadora.complemento || operadora.complemento),
    clean(configOperadora.bairro || operadora.bairro),
    [clean(configOperadora.cidade || operadora.cidade), clean(configOperadora.uf || operadora.uf)].filter(Boolean).join(' - '),
    (configOperadora.cep || operadora.cep) ? 'CEP ' + clean(configOperadora.cep || operadora.cep) : '',
    clean(configOperadora.pais || operadora.pais),
  ].filter(Boolean).join(', ');
  const datasLote = [...new Set(contas.flatMap((conta) => datasPeriodoConta(conta)))].sort();
  const periodoLote = datasLote.length
    ? (dateBr(datasLote[0]) + (datasLote.length > 1 ? ' a ' + dateBr(datasLote[datasLote.length - 1]) : ''))
    : 'Não informado';
  const desenharCabecalhoRelacao = (paginaAtual) => {
    const pageW = doc.internal.pageSize.getWidth();
    const right = pageW - 14;
    // Faixa superior colorida, seguindo a identidade visual Bloomy.
    const faixa = [[92, 78, 190], [117, 91, 202], [153, 102, 196], [204, 120, 171], [236, 153, 145], [244, 190, 130]];
    const faixaW = pageW / faixa.length;
    faixa.forEach((cor, i) => {
      doc.setFillColor(...cor);
      doc.rect(i * faixaW, 0, faixaW + 0.2, 2.2, 'F');
    });
    if (logoClinica) {
      try {
        const box = dimensoesLogo(doc, logoClinica, 14, 7, 42, 22);
        const formato = logoClinica.startsWith('data:image/jpeg') || logoClinica.startsWith('data:image/jpg') ? 'JPEG' : logoClinica.startsWith('data:image/webp') ? 'WEBP' : 'PNG';
        doc.addImage(logoClinica, formato, box.x, box.y, box.width, box.height, undefined, 'FAST');
      } catch { /* mantém identificação textual */ }
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(48, 43, 78);
    doc.text(nomeClinica, logoClinica ? 58 : 14, 15, { maxWidth: 45 });
    const x1 = 119, x2 = 164;
    const info = (label, value, x, y, width = 42) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(65, 59, 91);
      doc.text(label + ':', x, y);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5);
      const lines = doc.splitTextToSize(clean(value) || '—', width);
      doc.text(lines.slice(0, 3), x, y + 3.4, { lineHeightFactor: 1.05 });
    };
    info('CNPJ', unidadeRelacao?.cnpj || tenant?.cnpj, x1, 8, 40);
    info('Telefone', unidadeRelacao?.telefone || tenant?.telefone || tenant?.telefone_comercial || tenant?.celular, x2, 8, 34);
    info('Endereço', enderecoClinica || [
      tenant?.logradouro, tenant?.numero, tenant?.complemento, tenant?.bairro,
      [tenant?.cidade, tenant?.uf].filter(Boolean).join(' - '), tenant?.cep, tenant?.pais,
    ].filter(Boolean).join(', '), x1, 21, 40);
    info('Email', unidadeRelacao?.email || tenant?.email_administrativo || tenant?.email, x2, 21, 34);
    info('Site', tenant?.configuracoes?.website, x2, 39, 34);

    // Cartão de dados da operadora.
    doc.setFillColor(245, 245, 248);
    doc.setDrawColor(239, 239, 243);
    doc.roundedRect(14, 49, pageW - 28, 29, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(48, 43, 78);
    doc.text('Dados da Operadora', 18, 55);
    const opField = (label, value, x, y, width) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(55, 51, 78);
      doc.text(label + ':', x, y);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5);
      doc.text(doc.splitTextToSize(clean(value) || '—', width).slice(0, 2), x, y + 3.4, { lineHeightFactor: 1.05 });
    };
    opField('Operadora', operadora.nome, 18, 61, 54);
    opField('CNPJ', operadora.cnpj, 84, 61, 43);
    opField('Email', operadora.email || operadora.email_contato || configOperadora.email || configOperadora.email_contato, 151, 61, 43);
    opField('Telefone', operadora.telefone || operadora.telefone_contato || operadora.celular || configOperadora.telefone || configOperadora.telefone_contato, 18, 71, 54);
    opField('Endereço', enderecoOperadora, 84, 71, pageW - 102);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(48, 43, 78);
    doc.text('Período do lote guia:', 17, 85);
    doc.setFont('helvetica', 'normal'); doc.text(periodoLote, 49, 85);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor(100, 96, 115);
    doc.text('Lote ' + numero + ' · ' + (paginaAtual === 1 ? 'Relação de contas' : 'Relação de contas · continuação'), right, 85, { align: 'right' });
  };
  const y = 91;
  if (detalhado) {
    const rows = []
    for (const conta of contas) {
      const guia = conta.guia || {}
      const paciente = conta.paciente?.nome || guia.paciente_nome || 'Paciente não identificado'
      const numeroGuia = guia.numero_guia_prestador || guia.id
      const itens = conta.itens || []
      if (!itens.length) rows.push([paciente, numeroGuia, '—', 'Sem lançamentos', '—', '—', money(guia.valor_total)])
      for (const item of itens) rows.push([
        paciente, numeroGuia, dateBr(item.data_execucao || conta.atendimento?.data_entrada) || '—',
        (clean(item.codigo_procedimento) + (item.descricao ? ' · ' + clean(item.descricao) : '')).trim() || '—',
        String(item.quantidade ?? '—'), 'R$ ' + money(item.valor_unitario), 'R$ ' + money(item.valor_total),
      ])
    }
    autoTable(doc, {
      startY: y + 2, head: [['Paciente', 'Guia', 'Data', 'Procedimento / Despesa', 'Qtd.', 'Unitário', 'Total']], body: rows,
      margin: { left: 14, right: 14, top: 91, bottom: 18 },
      styles: { font: 'helvetica', fontSize: 6.5, textColor: [75, 70, 94], cellPadding: 2, overflow: 'linebreak', valign: 'middle', lineColor: [235, 234, 239], lineWidth: 0.1 },
      headStyles: { fillColor: [255, 255, 255], textColor: [112, 108, 132], fontStyle: 'bold', lineWidth: { bottom: 0.2 }, lineColor: [225, 224, 231] },
      columnStyles: { 0: { cellWidth: 31 }, 1: { cellWidth: 19 }, 2: { cellWidth: 17 }, 3: { cellWidth: 'auto' }, 4: { cellWidth: 11, halign: 'right' }, 5: { cellWidth: 22, halign: 'right' }, 6: { cellWidth: 22, halign: 'right' } },
      willDrawPage: (data) => { desenharCabecalhoRelacao(data.pageNumber) },
    })
  } else {
    const rows = contas.map((conta, index) => {
      const guia = conta.guia || {}
      return [String(index + 1).padStart(2, '0'), conta.paciente?.nome || guia.paciente_nome || 'Paciente não identificado',
        guia.numero_guia_prestador || guia.id, periodoAtendimento(conta),
        clean(guia.tipo_guia) || '—', 'R$ ' + money(conta.valorVinculo ?? guia.valor_total)]
    })
    autoTable(doc, {
      startY: y + 2, head: [['Nº', 'Paciente', 'Nº da guia', 'Atendimento', 'Tipo', 'Valor']], body: rows,
      margin: { left: 14, right: 14, top: 91, bottom: 18 },
      styles: { font: 'helvetica', fontSize: 8, textColor: [75, 70, 94], cellPadding: 2.5, overflow: 'linebreak', valign: 'middle', lineColor: [235, 234, 239], lineWidth: 0.1 },
      headStyles: { fillColor: [30, 64, 110], textColor: 255, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 1: { cellWidth: 57 }, 2: { cellWidth: 34 }, 3: { cellWidth: 27 }, 4: { cellWidth: 25 }, 5: { cellWidth: 29, halign: 'right' } },
      didDrawPage: (data) => { desenharCabecalhoRelacao(data.pageNumber) },
    })
  }
  let finalY = doc.lastAutoTable?.finalY || y + 10
  if (finalY > doc.internal.pageSize.getHeight() - 35) { doc.addPage(); desenharCabecalhoRelacao(doc.getNumberOfPages()); finalY = 30 }
  const totalY = finalY + 8
  doc.setDrawColor(180); doc.line(14, totalY, 196, totalY)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text('TOTAL DE CONTAS: ' + contas.length, 14, totalY + 7)
  doc.setFontSize(11); doc.text('VALOR TOTAL: R$ ' + money(total), 196, totalY + 7, { align: 'right' })
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7)
  doc.text('Documento para conferência interna. Não substitui o XML TISS nem comprova aceite ou pagamento pela operadora.', 14, totalY + 14)
  const pages = doc.getNumberOfPages(), pageHeight = doc.internal.pageSize.getHeight()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page); doc.setFont('helvetica', 'normal'); doc.setFontSize(7)
    doc.text('Lote ' + numero + ' | Página ' + page + ' de ' + pages, 196, pageHeight - 7, { align: 'right' })
  }
  const fileName = nomeArquivoRelacao(numero, convenio, unidade, dataGeracao, detalhado)
  doc.autoPrint()
  const url = doc.output('bloburl')
  if (janela && !janela.closed) {
    janela.location.href = url
    try { janela.opener = null } catch { /* navegador pode impedir alteração */ }
  } else {
    const popup = window.open(url, '_blank')
    if (!popup) { doc.save(fileName); return { fileName, quantidadeGuias: contas.length, paginas: pages, popupBloqueado: true } }
    try { popup.opener = null } catch { /* navegador pode impedir alteração */ }
  }
  return { fileName, quantidadeGuias: contas.length, paginas: pages }
}
