import { useMemo, useState } from 'react'
import { CheckSquare, Square, FileText, Send, ChevronDown, ChevronRight } from 'lucide-react'
import { notify } from '../../lib/notify'

const escapeXml = (value = '') => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')

export default function BatchRecursoModule({ glosas = [], conciliacao = null, onSubmit, submitting = false }) {
  const [selectedMap, setSelectedMap] = useState({})
  const [formById, setFormById] = useState({})
  const [massJustificativa, setMassJustificativa] = useState('')
  const [expanded, setExpanded] = useState(true)

  const totalSelecionadas = useMemo(() => Object.values(selectedMap).filter(Boolean).length, [selectedMap])

  const totalRecursar = useMemo(() => {
    return glosas.reduce((sum, glosa) => {
      if (!selectedMap[glosa.id]) return sum
      const valor = Number(formById[glosa.id]?.valor ?? glosa.valor ?? 0)
      return sum + (Number.isFinite(valor) ? valor : 0)
    }, 0)
  }, [glosas, selectedMap, formById])

  const toggleSelecionarTodos = (checked) => {
    const next = {}
    glosas.forEach((g) => { next[g.id] = checked })
    setSelectedMap(next)
  }

  const aplicarJustificativaEmMassa = () => {
    if (!massJustificativa.trim()) return
    const next = { ...formById }
    glosas.forEach((g) => {
      if (selectedMap[g.id]) {
        next[g.id] = {
          valor: next[g.id]?.valor ?? g.valor ?? 0,
          justificativa: massJustificativa
        }
      }
    })
    setFormById(next)
  }

  const itensSelecionados = () => glosas
    .filter((g) => selectedMap[g.id])
    .map((g) => ({
      glosa: g,
      valor: Number(formById[g.id]?.valor ?? g.valor ?? 0),
      justificativa: (formById[g.id]?.justificativa || '').trim()
    }))

  const buildXmlLote = (selecionadas) => {
    const agora = new Date()
    const data = agora.toISOString().slice(0, 10)
    const hora = agora.toTimeString().slice(0, 8)
    const sequencial = String(Date.now()).slice(-8)
    const valorTotal = selecionadas.reduce((sum, i) => sum + (i.valorRecursado || 0), 0).toFixed(2)

    const itensXml = selecionadas.map((item) => `
          <itensGuia>
            <sequencialItem>${item.sequencialItem}</sequencialItem>
            <codGlosaItem>${escapeXml(item.codGlosaItem)}</codGlosaItem>
            <valorRecursado>${item.valorRecursado.toFixed(2)}</valorRecursado>
            <justificativaItem>${escapeXml(item.justificativa)}</justificativaItem>
            <procRecurso>
              <codigoTabela>00</codigoTabela>
              <codigoProcedimento>${escapeXml(item.codigoProcedimento)}</codigoProcedimento>
              <descricaoProcedimento>${escapeXml(item.descricaoProcedimento)}</descricaoProcedimento>
            </procRecurso>
          </itensGuia>`).join('')

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas">
  <cabecalho>
    <identificacaoTransacao>
      <tipoTransacao>RECURSO_GLOSA</tipoTransacao>
      <sequencialTransacao>${sequencial}</sequencialTransacao>
      <dataRegistroTransacao>${data}</dataRegistroTransacao>
      <horaRegistroTransacao>${hora}</horaRegistroTransacao>
    </identificacaoTransacao>
  </cabecalho>
  <prestadorParaOperadora>
    <guiaRecursoGlosa>
      <numeroGuiaRecGlosaPrestador>${escapeXml(conciliacao?.numero_lote || '')}</numeroGuiaRecGlosaPrestador>
      <nomeOperadora>${escapeXml(conciliacao?.convenios?.nome || '')}</nomeOperadora>
      <numeroLote>${escapeXml(conciliacao?.numero_lote || '')}</numeroLote>
      <valorTotalRecursado>${valorTotal}</valorTotalRecursado>
      <dataRecurso>${data}</dataRecurso>
      <opcaoRecurso>
        <recursoGuia>
          <numeroGuiaOrigem>${escapeXml(conciliacao?.numero_lote || '')}</numeroGuiaOrigem>${itensXml}
        </recursoGuia>
      </opcaoRecurso>
    </guiaRecursoGlosa>
  </prestadorParaOperadora>
</mensagemTISS>`

    return { xml, data }
  }

  const handleBaixarXml = () => {
    const selecionadas = itensSelecionados().map((item, idx) => ({
      sequencialItem: idx + 1,
      codGlosaItem: item.glosa.codigo_glosa || '',
      valorRecursado: item.valor,
      justificativa: item.justificativa || item.glosa.motivo || 'Recurso de glosa',
      codigoProcedimento: item.glosa.codigo_procedimento || '',
      descricaoProcedimento: item.glosa.descricao || ''
    }))

    if (selecionadas.length === 0) {
      notify.error('Selecione ao menos um item para gerar o XML.')
      return
    }

    const { xml, data } = buildXmlLote(selecionadas)

    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `recurso_glosa_lote_${data}.xml`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleSalvarLote = async () => {
    const selecionadas = itensSelecionados()
    if (selecionadas.length === 0) {
      notify.error('Selecione ao menos uma glosa para recursar.')
      return
    }

    const semJustificativa = selecionadas.filter((item) => !item.justificativa)
    if (semJustificativa.length > 0) {
      const confirmar = window.confirm('Existem itens sem justificativa. Deseja continuar assim mesmo?')
      if (!confirmar) return
    }

    const itensXml = selecionadas.map((item, idx) => ({
      sequencialItem: idx + 1,
      codGlosaItem: item.glosa.codigo_glosa || "",
      valorRecursado: item.valor,
      justificativa: item.justificativa || item.glosa.motivo || "Recurso de glosa",
      codigoProcedimento: item.glosa.codigo_procedimento || "",
      descricaoProcedimento: item.glosa.descricao || ""
    }))
    const { xml } = buildXmlLote(itensXml)

    await onSubmit(selecionadas, xml)
    setSelectedMap({})
    setFormById({})
    setMassJustificativa('')
  }

  return (
    <div className="bg-white rounded-lg border mb-4 overflow-hidden">
      <button type="button" onClick={() => setExpanded((v) => !v)} className="w-full px-4 py-3 bg-gradient-to-r from-indigo-50 to-purple-50 border-b flex items-center justify-between">
        <div className="text-left">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2"><FileText className="w-4 h-4 text-indigo-600" />Módulo de Recurso de Glosas (Lote)</h3>
          <p className="text-xs text-gray-600">Selecione itens, ajuste valores, aplique justificativas e grave em lote.</p>
        </div>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      {expanded && (
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => toggleSelecionarTodos(true)} className="px-3 py-1.5 text-xs rounded border hover:bg-gray-50 flex items-center gap-1"><CheckSquare className="w-3.5 h-3.5" />Selecionar todos</button>
            <button type="button" onClick={() => toggleSelecionarTodos(false)} className="px-3 py-1.5 text-xs rounded border hover:bg-gray-50 flex items-center gap-1"><Square className="w-3.5 h-3.5" />Desmarcar todos</button>
          </div>

          <div className="rounded-lg border bg-amber-50 p-3">
            <p className="text-xs font-medium text-amber-800 mb-1">Justificativa em massa</p>
            <textarea value={massJustificativa} onChange={(e) => setMassJustificativa(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" rows={2} placeholder="Digite uma justificativa para aplicar em todos os itens selecionados..." />
            <button type="button" onClick={aplicarJustificativaEmMassa} className="mt-2 px-3 py-1.5 text-xs rounded bg-indigo-600 text-white hover:bg-indigo-700">Aplicar aos selecionados</button>
          </div>

          <div className="overflow-x-auto border rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-700"><tr><th className="p-2 text-left">Sel.</th><th className="p-2 text-left">Código</th><th className="p-2 text-left">Descrição</th><th className="p-2 text-left">Valor glosa</th><th className="p-2 text-left">Valor a recursar</th><th className="p-2 text-left">Justificativa</th></tr></thead>
              <tbody>
                {glosas.length === 0 ? <tr><td colSpan={6} className="p-4 text-center text-gray-500">Nenhuma glosa disponível para recurso.</td></tr> : glosas.map((glosa) => (
                  <tr key={glosa.id} className={selectedMap[glosa.id] ? 'bg-green-50/40' : ''}>
                    <td className="p-2"><input type="checkbox" checked={!!selectedMap[glosa.id]} onChange={(e) => setSelectedMap((prev) => ({ ...prev, [glosa.id]: e.target.checked }))} /></td>
                    <td className="p-2">{glosa.codigo_glosa || '-'}</td>
                    <td className="p-2 min-w-[220px]">{glosa.descricao || '-'}</td>
                    <td className="p-2">R$ {(glosa.valor || 0).toLocaleString('pt-BR')}</td>
                    <td className="p-2 min-w-[140px]"><input type="number" step="0.01" min="0" value={formById[glosa.id]?.valor ?? glosa.valor ?? 0} onChange={(e) => setFormById((prev) => ({ ...prev, [glosa.id]: { ...prev[glosa.id], valor: e.target.value } }))} className="w-full px-2 py-1 border rounded" /></td>
                    <td className="p-2 min-w-[260px]"><textarea value={formById[glosa.id]?.justificativa ?? glosa.motivo ?? ''} onChange={(e) => setFormById((prev) => ({ ...prev, [glosa.id]: { ...prev[glosa.id], justificativa: e.target.value } }))} rows={2} className="w-full px-2 py-1 border rounded" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
            <div className="text-sm"><p><strong>{totalSelecionadas}</strong> item(ns) selecionado(s)</p><p className="text-gray-600">Total a recursar: <strong>R$ {totalRecursar.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></p></div>
            <div className="flex gap-2">
              <button type="button" disabled={totalSelecionadas === 0} onClick={handleBaixarXml} className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm">Baixar XML TISS</button>
              <button type="button" disabled={submitting || totalSelecionadas === 0} onClick={handleSalvarLote} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm flex items-center gap-2"><Send className="w-4 h-4" />{submitting ? 'Salvando...' : 'Registrar recursos em lote'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
