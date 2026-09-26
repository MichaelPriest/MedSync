import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { supabase } from '../lib/supabase/client'

const clean = (value) => String(value ?? '').trim()

const dateBr = (value, withTime = false) => {
  if (!value) return ''
  const raw = String(value)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date(raw)
  if (Number.isNaN(date.getTime())) return raw
  return withTime ? date.toLocaleString('pt-BR') : date.toLocaleDateString('pt-BR')
}

const documentLabel = (value) => {
  const raw = clean(value).replace(/\D/g, '')
  if (raw.length === 11) return raw.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
  return clean(value)
}

export async function carregarPrescricaoImpressaoClinica({ tenantId, prescricaoId }) {
  if (!tenantId || !prescricaoId) throw new Error('Prescrição inválida.')

  const { data: prescricao, error: prescricaoError } = await supabase
    .from('clinica_prescricoes')
    .select('*,clinica_profissionais(*),clinica_prescricao_itens(*)')
    .eq('tenant_id', tenantId)
    .eq('id', prescricaoId)
    .single()
  if (prescricaoError) throw prescricaoError

  const { data: atendimento, error: atendimentoError } = await supabase
    .from('clinica_atendimentos')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('id', prescricao.atendimento_id)
    .single()
  if (atendimentoError) throw atendimentoError

  const [pacienteResult, unidadeResult] = await Promise.all([
    supabase
      .from('clinica_pacientes')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('id', atendimento.paciente_id)
      .single(),
    atendimento.unidade_id
      ? supabase.from('unidades').select('*').eq('tenant_id', tenantId).eq('id', atendimento.unidade_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])

  if (pacienteResult.error) throw pacienteResult.error
  if (unidadeResult.error) throw unidadeResult.error

  return {
    prescricao: {
      ...prescricao,
      clinica_prescricao_itens: [...(prescricao.clinica_prescricao_itens || [])]
        .sort((a, b) => Number(a.ordem || 0) - Number(b.ordem || 0)),
    },
    atendimento,
    paciente: pacienteResult.data,
    unidade: unidadeResult.data || null,
  }
}

export async function gerarPrescricaoPdfClinica({
  tenantId,
  prescricaoId,
  modo = 'imprimir',
  janela = null,
}) {
  const dados = await carregarPrescricaoImpressaoClinica({ tenantId, prescricaoId })
  const { prescricao, paciente, unidade } = dados
  const profissional = prescricao.clinica_profissionais || {}
  const itens = prescricao.clinica_prescricao_itens || []

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 14
  const contentWidth = pageWidth - margin * 2

  doc.setProperties({
    title: `Prescrição ambulatorial - ${clean(paciente?.nome) || prescricao.id}`,
    subject: 'Prescrição ambulatorial MedSync Clínica',
    creator: 'MedSync Clínica',
  })

  doc.setTextColor(0)
  doc.setDrawColor(0)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('PRESCRIÇÃO AMBULATORIAL', pageWidth / 2, 16, { align: 'center' })

  doc.setFontSize(9)
  doc.text(clean(unidade?.nome) || 'MedSync Clínica', pageWidth / 2, 22, { align: 'center' })

  doc.setLineWidth(0.4)
  doc.line(margin, 27, pageWidth - margin, 27)

  let y = 33
  doc.setFontSize(7)
  doc.setFont('helvetica', 'bold')
  doc.text('PACIENTE', margin, y)
  y += 5

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(clean(paciente?.nome) || 'Não informado', margin, y)

  const patientMeta = [
    paciente?.data_nascimento ? `Nascimento: ${dateBr(paciente.data_nascimento)}` : null,
    paciente?.cpf ? `CPF: ${documentLabel(paciente.cpf)}` : null,
    paciente?.numero_prontuario ? `Prontuário: ${paciente.numero_prontuario}` : null,
  ].filter(Boolean).join('   ·   ')
  if (patientMeta) {
    y += 5
    doc.setFontSize(7)
    doc.text(patientMeta, margin, y)
  }

  y += 7
  doc.setLineWidth(0.2)
  doc.line(margin, y, pageWidth - margin, y)
  y += 6

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text(clean(prescricao.titulo) || 'Prescrição', margin, y)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  const headerMeta = [
    `Emitida: ${dateBr(prescricao.prescrita_em, true)}`,
    prescricao.validade_ate ? `Validade: ${dateBr(prescricao.validade_ate)}` : null,
    `Tipo: ${clean(prescricao.tipo) || 'prescrição'}`,
  ].filter(Boolean).join('   ·   ')
  doc.text(headerMeta, pageWidth - margin, y, { align: 'right' })
  y += 5

  if (!prescricao.assinado_em) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.text('DOCUMENTO NÃO ASSINADO — para conferência', margin, y)
    y += 5
  }

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['#', 'Item prescrito', 'Dose', 'Via', 'Frequência', 'Duração', 'Qtde.']],
    body: itens.length
      ? itens.map((item, index) => [
          String(index + 1),
          clean(item.descricao),
          [clean(item.dose), clean(item.unidade)].filter(Boolean).join(' '),
          clean(item.via),
          clean(item.frequencia),
          clean(item.duracao),
          item.quantidade ?? '',
        ])
      : [['', clean(prescricao.observacoes) || 'Orientação clínica', '', '', '', '', '']],
    styles: {
      fontSize: 7,
      cellPadding: 2,
      textColor: 0,
      lineColor: 0,
      lineWidth: 0.15,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: 235,
      textColor: 0,
      fontStyle: 'bold',
    },
    theme: 'grid',
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 61 },
      2: { cellWidth: 25 },
      3: { cellWidth: 21 },
      4: { cellWidth: 27 },
      5: { cellWidth: 24 },
      6: { cellWidth: 15 },
    },
    didDrawPage: () => {
      doc.setFontSize(6)
      doc.setFont('helvetica', 'normal')
      doc.text('MedSync Clínica', margin, doc.internal.pageSize.getHeight() - 7)
      doc.text(
        `Página ${doc.getNumberOfPages()}`,
        pageWidth - margin,
        doc.internal.pageSize.getHeight() - 7,
        { align: 'right' },
      )
    },
  })

  y = doc.lastAutoTable.finalY + 5

  const instrucoes = itens
    .filter((item) => clean(item.instrucoes))
    .map((item, index) => `${index + 1}. ${clean(item.instrucoes)}`)

  if (instrucoes.length) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.text('INSTRUÇÕES', margin, y)
    y += 4
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    const lines = doc.splitTextToSize(instrucoes.join('\n'), contentWidth)
    doc.text(lines, margin, y)
    y += lines.length * 3.5 + 4
  }

  if (clean(prescricao.observacoes)) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.text('OBSERVAÇÕES', margin, y)
    y += 4
    doc.setFont('helvetica', 'normal')
    const lines = doc.splitTextToSize(clean(prescricao.observacoes), contentWidth)
    doc.text(lines, margin, y)
    y += lines.length * 3.5 + 6
  }

  const pageHeight = doc.internal.pageSize.getHeight()
  if (y > pageHeight - 60) {
    doc.addPage()
    y = 24
  }

  doc.line(margin, y + 15, pageWidth - margin, y + 15)
  y += 20

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text(clean(profissional.nome) || 'Profissional responsável', pageWidth / 2, y, { align: 'center' })
  y += 4

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  const conselho = [
    clean(profissional.conselho),
    clean(profissional.numero_conselho),
    clean(profissional.uf_conselho),
  ].filter(Boolean).join(' ')
  const profMeta = [conselho, profissional.cbo ? `CBO ${profissional.cbo}` : null].filter(Boolean).join(' · ')
  if (profMeta) doc.text(profMeta, pageWidth / 2, y, { align: 'center' })

  y += 7
  if (prescricao.assinado_em) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.text(`ASSINADA ELETRONICAMENTE EM ${dateBr(prescricao.assinado_em, true)}`, pageWidth / 2, y, { align: 'center' })
    y += 4
    doc.setFont('courier', 'normal')
    doc.setFontSize(5.5)
    doc.text(`SHA-256: ${clean(prescricao.assinatura_hash)}`, pageWidth / 2, y, { align: 'center' })
  } else {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text('Assinatura do profissional', pageWidth / 2, y, { align: 'center' })
  }

  const fileName = `prescricao-${clean(paciente?.nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || prescricao.id}.pdf`

  if (modo === 'download') {
    doc.save(fileName)
    return { fileName, dados }
  }

  doc.autoPrint()
  const url = doc.output('bloburl')
  if (janela && !janela.closed) {
    janela.location.href = url
    try { janela.opener = null } catch { /* navegador pode impedir */ }
    return { fileName, dados }
  }

  const popup = window.open(url, '_blank')
  if (!popup) {
    doc.save(fileName)
    return { fileName, dados, popupBloqueado: true }
  }
  try { popup.opener = null } catch { /* navegador pode impedir */ }
  return { fileName, dados }
}
