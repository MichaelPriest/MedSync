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

async function maybeOne(table, tenantId, id) {
  if (!id) return null
  const { data, error } = await supabase.from(table).select('*').eq('tenant_id', tenantId).eq('id', id).maybeSingle()
  if (error) throw error
  return data || null
}

export async function carregarGuiaImpressaoClinica({ tenantId, guiaId }) {
  if (!tenantId || !guiaId) throw new Error('Guia TISS inválida.')

  const { data: guia, error } = await supabase
    .from('clinica_guias_tiss')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('id', guiaId)
    .single()
  if (error) throw error

  const [
    atendimento,
    paciente,
    beneficiario,
    convenio,
    profissional,
    unidade,
    autorizacao,
    itensResult,
    configResult,
  ] = await Promise.all([
    maybeOne('clinica_atendimentos', tenantId, guia.atendimento_id),
    maybeOne('clinica_pacientes', tenantId, guia.paciente_id),
    maybeOne('clinica_beneficiarios', tenantId, guia.beneficiario_id),
    maybeOne('convenios', tenantId, guia.convenio_id),
    maybeOne('clinica_profissionais', tenantId, guia.profissional_id),
    maybeOne('unidades', tenantId, guia.unidade_id),
    maybeOne('clinica_autorizacoes_tiss', tenantId, guia.autorizacao_id),
    supabase.from('clinica_guia_itens').select('*').eq('tenant_id', tenantId).eq('guia_id', guiaId).order('sequencia'),
    guia.unidade_id
      ? supabase.from('convenio_unidade_config').select('*').eq('tenant_id', tenantId).eq('convenio_id', guia.convenio_id).eq('unidade_id', guia.unidade_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])

  if (itensResult.error) throw itensResult.error
  if (configResult.error) throw configResult.error

  return {
    guia,
    atendimento,
    paciente,
    beneficiario,
    convenio,
    profissional,
    unidade,
    autorizacao,
    itens: itensResult.data || [],
    convenioUnidade: configResult.data || null,
  }
}

const PAGE_W = 210
const MARGIN = 8

function section(doc, title, y, h = 6) {
  doc.setFillColor(235)
  doc.setDrawColor(0)
  doc.rect(MARGIN, y, PAGE_W - MARGIN * 2, h, 'FD')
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

function signature(doc, x, y, w, label) {
  doc.setDrawColor(0)
  doc.rect(x, y, w, 16)
  doc.setFontSize(5)
  doc.text(label, x + 1, y + 2.5)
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
  doc.text(title, PAGE_W / 2, 11, { align: 'center' })
  if (subtitle) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6)
    doc.text(subtitle, PAGE_W / 2, 15, { align: 'center' })
  }
  field(doc, 165, 7, 37, 16, 'N.º Guia no Prestador', guia.numero_guia_prestador, { bold: true, valueSize: 10, valueOffset: 9 })
  doc.setLineWidth(0.4)
  doc.line(MARGIN, 25, PAGE_W - MARGIN, 25)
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

async function renderSadt(doc, dados) {
  await header(doc, dados, 'GUIA DE SERVIÇO PROFISSIONAL / SERVIÇO AUXILIAR DE DIAGNÓSTICO E TERAPIA - SP/SADT')
  const { beneficiario: b = {}, paciente: p = {}, profissional: pr = {}, atendimento: a = {}, autorizacao: au = {}, itens = [] } = dados
  const proc = itens.filter((row) => row.tipo_lancamento !== 'outra_despesa')
  let y = 28

  field(doc, 8, y, 32, 11, '1 - Registro ANS', registroAns(dados))
  field(doc, 40, y, 42, 11, '3 - Guia Principal', dados.guia?.campos_tiss?.numeroGuiaPrincipal)
  field(doc, 82, y, 34, 11, '4 - Data Autorização', dateBr(au.respondido_em || au.solicitado_em))
  field(doc, 116, y, 48, 11, '5 - Senha', senhaAutorizacao(dados))
  field(doc, 164, y, 38, 11, '6 - Validade Senha', dateBr(au.validade_senha)); y += 11
  field(doc, 8, y, 194, 11, '7 - Número da Guia Atribuído pela Operadora', numeroGuiaOperadora(dados)); y += 11

  y = section(doc, 'Dados do Beneficiário', y)
  field(doc, 8, y, 90, 11, '8 - Número da Carteira', b.numero_carteira)
  field(doc, 98, y, 40, 11, '9 - Validade', dateBr(b.validade_carteira))
  field(doc, 138, y, 64, 11, '89 - Nome Social', p.nome_social); y += 11
  field(doc, 8, y, 170, 11, '10 - Nome', p.nome)
  field(doc, 178, y, 24, 11, '12 - RN', b.atendimento_rn || a.atendimento_rn ? 'S' : 'N'); y += 11

  y = section(doc, 'Dados do Solicitante', y)
  field(doc, 8, y, 52, 11, '13 - Código na Operadora', codigoPrestador(dados))
  field(doc, 60, y, 62, 11, '14 - Nome do Contratado', nomeContratado(dados))
  field(doc, 122, y, 80, 11, '15 - Profissional Solicitante', pr.nome); y += 11
  field(doc, 8, y, 35, 11, '16 - Conselho', firstNonEmpty(pr.codigo_conselho_ans, pr.conselho))
  field(doc, 43, y, 55, 11, '17 - Número no Conselho', pr.numero_conselho)
  field(doc, 98, y, 20, 11, '18 - UF', pr.uf_conselho)
  field(doc, 118, y, 38, 11, '19 - CBO', pr.cbo)
  field(doc, 156, y, 46, 11, '20 - Assinatura do Solicitante', ''); y += 11

  y = section(doc, 'Dados da Solicitação / Procedimentos ou Itens Assistenciais Solicitados', y)
  field(doc, 8, y, 42, 11, '21 - Caráter', a.carater_atendimento)
  field(doc, 50, y, 44, 11, '22 - Data Solicitação', dateBr(a.data_entrada))
  field(doc, 94, y, 108, 11, '23 - Indicação Clínica', a.indicacao_clinica); y += 12

  autoTable(doc, {
    startY: y,
    margin: { left: 8, right: 8 },
    head: [['24 Tabela', '25 Código', '26 Descrição', '27 Qtde. Solic.', '28 Qtde. Aut.']],
    body: proc.slice(0, 5).map((i) => [i.codigo_tabela || '22', i.codigo_procedimento || '', i.descricao || '', i.quantidade || '', i.metadata?.quantidade_autorizada ?? i.quantidade ?? '']),
    styles: { fontSize: 5.5, cellPadding: 1, lineColor: 0, lineWidth: 0.1, textColor: 0 },
    headStyles: { fillColor: 235, textColor: 0, fontStyle: 'bold' },
    theme: 'grid',
  })
  y = doc.lastAutoTable.finalY + 2

  y = section(doc, 'Dados do Contratado Executante / Atendimento', y)
  field(doc, 8, y, 52, 11, '29 - Código na Operadora', codigoPrestador(dados))
  field(doc, 60, y, 112, 11, '30 - Nome do Contratado', nomeContratado(dados))
  field(doc, 172, y, 30, 11, '31 - CNES', cnes(dados)); y += 11
  field(doc, 8, y, 48, 11, '32 - Tipo Atendimento', a.tiss_tipo_atendimento)
  field(doc, 56, y, 48, 11, '33 - Indicação Acidente', a.tiss_indicador_acidente)
  field(doc, 104, y, 48, 11, '34 - Tipo Consulta', a.tiss_tipo_consulta)
  field(doc, 152, y, 50, 11, '91 - Regime Atendimento', a.tiss_regime_atendimento); y += 12

  y = section(doc, 'Dados da Execução / Procedimentos e Exames Realizados', y)
  autoTable(doc, {
    startY: y,
    margin: { left: 8, right: 8 },
    head: [['36 Data', '37 Início', '38 Fim', '39 Tab.', '40 Código', '41 Descrição', '42 Qtde.', '46 Unitário', '47 Total']],
    body: proc.map((i) => [
      dateBr(i.data_execucao || a.data_entrada), timeBr(i.data_execucao || a.data_entrada), '',
      i.codigo_tabela || '22', i.codigo_procedimento || '', i.descricao || '', i.quantidade || '',
      money(i.valor_unitario), money(i.valor_total),
    ]),
    styles: { fontSize: 5, cellPadding: 0.8, lineColor: 0, lineWidth: 0.1, textColor: 0 },
    headStyles: { fillColor: 235, textColor: 0, fontStyle: 'bold' },
    theme: 'grid',
  })
  y = doc.lastAutoTable.finalY + 2
  const t = totalsSadt(itens)

  y = section(doc, 'Totais', y)
  const totalFields = [
    ['59 Procedimentos', t.procedimentos], ['60 Taxas/Aluguéis', t.taxas], ['61 Materiais', t.materiais],
    ['62 OPME', t.opme], ['63 Medicamentos', t.medicamentos], ['64 Gases', t.gases], ['65 Total Geral', t.geral],
  ]
  totalFields.forEach(([label, value], index) => field(doc, 8 + index * (194 / 7), y, 194 / 7, 12, label, money(value), { valueSize: 6 }))
  y += 14
  signature(doc, 8, y, 64.5, '66 - Responsável pela Autorização')
  signature(doc, 72.5, y, 64.5, '67 - Beneficiário ou Responsável')
  signature(doc, 137, y, 65, '68 - Contratado')
}

async function renderOutrasDespesas(doc, dados) {
  const despesas = dados.itens.filter((row) => row.tipo_lancamento === 'outra_despesa')
  if (!despesas.length) return
  doc.addPage()
  await header(doc, dados, 'ANEXO DE OUTRAS DESPESAS', 'Vinculado à Guia SP/SADT')
  let y = 28
  field(doc, 8, y, 42, 12, '1 - Registro ANS', registroAns(dados))
  field(doc, 50, y, 152, 12, '2 - Número da Guia Referenciada', dados.guia.numero_guia_prestador); y += 12
  y = section(doc, 'Dados do Contratado Executante', y)
  field(doc, 8, y, 62, 12, '3 - Código na Operadora', codigoPrestador(dados))
  field(doc, 70, y, 102, 12, '4 - Nome do Contratado', nomeContratado(dados))
  field(doc, 172, y, 30, 12, '5 - Código CNES', cnes(dados)); y += 14
  y = section(doc, 'Despesas Realizadas', y)

  autoTable(doc, {
    startY: y,
    margin: { left: 8, right: 8 },
    head: [['6 CD', '7 Data', '8 Início', '9 Fim', '10 Tab.', '11 Código', '12 Qtde.', '13 Unid.', '14 Fator', '15 Unitário', '16 Total', '20 Descrição']],
    body: despesas.map((i) => [
      i.codigo_despesa || '', dateBr(i.data_execucao || dados.atendimento?.data_entrada), timeBr(i.data_execucao || dados.atendimento?.data_entrada), '',
      i.codigo_tabela || '', i.codigo_procedimento || '', i.quantidade || '', i.unidade_medida || '', i.fator_reducao_acrescimo || '1,00',
      money(i.valor_unitario), money(i.valor_total), i.descricao || '',
    ]),
    styles: { fontSize: 4.5, cellPadding: 0.7, lineColor: 0, lineWidth: 0.1, textColor: 0 },
    headStyles: { fillColor: 235, textColor: 0, fontStyle: 'bold' },
    theme: 'grid',
  })
  y = doc.lastAutoTable.finalY + 3
  const t = totalsSadt(despesas)
  const totals = [
    ['21 Gases', t.gases], ['22 Medicamentos', t.medicamentos], ['23 Materiais', t.materiais],
    ['24 OPME', t.opme], ['25 Taxas/Aluguéis', t.taxas], ['26 Diárias', t.diarias], ['27 Total Geral', t.geral],
  ]
  totals.forEach(([label, value], index) => field(doc, 8 + index * (194 / 7), y, 194 / 7, 13, label, money(value), { valueSize: 6 }))
}

async function renderHonorario(doc, dados) {
  await header(doc, dados, 'GUIA DE HONORÁRIOS')
  const { beneficiario: b = {}, paciente: p = {}, profissional: pr = {}, atendimento: a = {}, autorizacao: au = {}, itens = [] } = dados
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
    margin: { left: 8, right: 8 },
    head: [['17 Data', '18 Início', '19 Fim', '20 Tab.', '21 Código', '22 Descrição', '23 Qtde.', '24 Via', '25 Tec.', '26 Fator', '27 Unit.', '28 Total']],
    body: proc.map((i) => [
      dateBr(i.data_execucao || a.data_entrada), timeBr(i.data_execucao || a.data_entrada), '', i.codigo_tabela || '22',
      i.codigo_procedimento || '', i.descricao || '', i.quantidade || '', i.via_acesso || '', i.tecnica || '',
      i.fator_reducao_acrescimo || '1,00', money(i.valor_unitario), money(i.valor_total),
    ]),
    styles: { fontSize: 4.5, cellPadding: 0.7, lineColor: 0, lineWidth: 0.1, textColor: 0 },
    headStyles: { fillColor: 235, textColor: 0, fontStyle: 'bold' },
    theme: 'grid',
  })
  y = doc.lastAutoTable.finalY + 2

  y = section(doc, 'Identificação do Profissional Executante', y)
  field(doc, 8, y, 26, 11, '29 - Seq. Ref.', '1')
  field(doc, 34, y, 28, 11, '30 - Grau Part.', '00')
  field(doc, 62, y, 48, 11, '31 - Código/CPF', firstNonEmpty(pr.codigo_prestador, pr.cpf))
  field(doc, 110, y, 50, 11, '32 - Nome', pr.nome)
  field(doc, 160, y, 20, 11, '33 - Conselho', firstNonEmpty(pr.codigo_conselho_ans, pr.conselho))
  field(doc, 180, y, 22, 11, '34/35/36', `${clean(pr.numero_conselho)} ${clean(pr.uf_conselho)} ${clean(pr.cbo)}`); y += 13

  field(doc, 8, y, 194, 35, '37 - Observação/Justificativa', observacao(dados), { valueSize: 7, maxLines: 5 }); y += 37
  field(doc, 8, y, 60, 14, '38 - Valor Total dos Honorários', money(proc.reduce((sum, i) => sum + Number(i.valor_total || 0), 0)), { valueSize: 8, bold: true })
  field(doc, 68, y, 35, 14, '39 - Data de Emissão', dateBr(new Date()))
  signature(doc, 103, y, 99, '40 - Assinatura do Profissional Executante')
}

export async function gerarGuiaTissPdfClinica({ tenantId, guiaId, modo = 'imprimir', janela = null }) {
  const dados = await carregarGuiaImpressaoClinica({ tenantId, guiaId })
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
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
