import { consolidarInstancias } from './recursoInstancias.js'

// Dossiê administrativo em PDF. Não equivale a XML TISS nem a protocolo validado.
// Não incorpora documentos clínicos ao PDF; eles permanecem no Storage privado.
const dinheiro = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataBR = (v) => {
  const raw = String(v || '').slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? `${raw.slice(8, 10)}/${raw.slice(5, 7)}/${raw.slice(0, 4)}` : 'Não informado'
}
const seguro = (valor, limite = 4000) => String(valor ?? '').slice(0, limite) || 'Não informado'
const nomeEtapa = (n) => n === 2 ? '2ª instância - Réplica' : '3ª instância - Tréplica'

export function montarDadosDossie({ recurso = {}, glosa = {}, instancias = [], evidencias = {} } = {}) {
  const totais = consolidarInstancias(recurso, instancias)
  const etapas = [...instancias].filter((e) => [2, 3].includes(Number(e.instancia)))
    .sort((a, b) => Number(a.instancia) - Number(b.instancia))
    .map((e) => ({
      id: seguro(e.id, 80), nome: nomeEtapa(Number(e.instancia)),
      protocoloAnterior: seguro(e.protocolo_anterior, 150),
      protocolo: seguro(e.numero_protocolo, 150),
      dataProtocolo: dataBR(e.data_protocolo),
      ciencia: dataBR(e.data_ciencia),
      prazo: dataBR(e.prazo_limite),
      canal: e.canal === 'portal' ? 'Portal da operadora' : 'Protocolo administrativo/manual',
      status: seguro(e.status, 100),
      valor: dinheiro(e.valor_contestado),
      deferido: dinheiro(e.valor_deferido), indeferido: dinheiro(e.valor_indeferido),
      justificativa: seguro(e.justificativa),
      parecer: seguro(e.parecer_operadora),
      arquivos: (evidencias[e.id] || []).map((arq, index) => ({
        titulo: `Comprovante ${index + 1} (${String(arq.name || '').split('.').pop().toUpperCase()})`,
        idObjeto: seguro(arq.name, 100),
      })),
    }))
  return {
    titulo: 'Dossiê administrativo de recurso de glosa',
    recursoId: seguro(recurso.id, 80),
    glosa: seguro(glosa.codigo_glosa, 100),
    descricao: seguro(glosa.descricao, 1000),
    guia: seguro(recurso.metadata?.numero_guia_origem || recurso.metadata?.numero_guia, 150),
    protocoloInicial: seguro(recurso.numero_protocolo, 150),
    valorOriginal: dinheiro(recurso.valor_solicitado),
    deferidoOriginal: dinheiro(recurso.valor_deferido),
    indeferidoOriginal: dinheiro(totais.indeferido_original),
    deferidoAcumulado: dinheiro(totais.deferido_acumulado),
    indeferidoResidual: dinheiro(totais.indeferido_residual),
    etapas,
    aviso: 'Documento administrativo para conferência. NÃO comprova envio, protocolo ou aceite TISS. Evidências relacionadas ficam em arquivos privados separados.',
  }
}

export async function baixarDossiePdf({ recurso, glosa, instancias, evidencias }) {
  if (!recurso?.id || !(instancias || []).length) throw new Error('Selecione um recurso com réplica ou tréplica cadastrada.')
  const { default: JsPDF } = await import('jspdf')
  const doc = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const d = montarDadosDossie({ recurso, glosa, instancias, evidencias })
  const x = 17
  const maxY = 275
  const lineH = 5.4
  let y = 20
  const nextPage = (h) => { if (y + h > maxY) { doc.addPage(); y = 20 } }
  const add = (texto, { size = 10, bold = false, space = 0 } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    const lines = doc.splitTextToSize(seguro(texto, 4200), 176)
    // A extensão do texto pode ultrapassar várias páginas; quebrar linha a linha.
    for (const line of lines) {
      nextPage(lineH)
      doc.text(line, x, y)
      y += lineH
    }
    y += space
  }
  add(d.titulo.toUpperCase(), { size: 15, bold: true, space: 5 })
  add('Identificação da glosa', { size: 12, bold: true, space: 2 })
  add(`Identificador do recurso no MedSync: ${d.recursoId}`)
  add(`Código da glosa: ${d.glosa}`)
  add(`Descrição: ${d.descricao}`)
  add(`Guia de origem: ${d.guia}`)
  add(`Protocolo do recurso inicial: ${d.protocoloInicial}`)
  add(`Valor do recurso original: ${d.valorOriginal}`)
  add(`Deferido na 1ª instância: ${d.deferidoOriginal}`)
  add(`Indeferido na 1ª instância: ${d.indeferidoOriginal}`)
  add(`Deferimento administrativo acumulado: ${d.deferidoAcumulado}`)
  add(`Saldo indeferido residual: ${d.indeferidoResidual}`, { space: 5 })
  for (const etapa of d.etapas) {
    nextPage(32)
    add(etapa.nome, { size: 12, bold: true, space: 2 })
    add(`Status: ${etapa.status}`)
    add(`Protocolo anterior: ${etapa.protocoloAnterior}`)
    add(`Protocolo desta instância: ${etapa.protocolo}`)
    add(`Canal: ${etapa.canal}`)
    add(`Ciência do indeferimento anterior: ${etapa.ciencia}`)
    add(`Prazo informado: ${etapa.prazo}`)
    add(`Data do protocolo: ${etapa.dataProtocolo}`)
    add(`Valor contestado: ${etapa.valor}`)
    add(`Valor deferido: ${etapa.deferido}`)
    add(`Valor indeferido: ${etapa.indeferido}`, { space: 3 })
    add('Justificativa da contestação:', { bold: true })
    add(etapa.justificativa, { space: 3 })
    add('Parecer da operadora:', { bold: true })
    add(etapa.parecer, { space: 3 })
    add(`Índice de evidências vinculadas: ${etapa.arquivos.length}`, { bold: true })
    etapa.arquivos.forEach((arq) => add(`- ${arq.titulo}; ID de arquivo: ${arq.idObjeto}`))
    y += 4
  }
  nextPage(30)
  add('CONFERÊNCIA E SEGURANÇA', { size: 11, bold: true })
  add(d.aviso)
  add('Verifique cláusulas e documentos comprobatórios da operadora antes de protocolar.', { space: 2 })
  const paginas = doc.getNumberOfPages()
  for (let n = 1; n <= paginas; n++) {
    doc.setPage(n)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(`MedSync | Dossiê administrativo | Página ${n} de ${paginas}`, x, 287)
  }
  const basename = String(recurso.id).replace(/[^a-zA-Z0-9-]/g, '').slice(0, 36)
  doc.save(`medsync-dossie-recurso-${basename}.pdf`)
}
