import { useMemo, useState, useEffect } from 'react'
import { CheckSquare, Square, FileText, Send, ChevronDown, ChevronRight, AlertCircle, Loader } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'

const escapeXml = (value = '') => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')

// Mapeamento de códigos de glosa para descrição (Tabela 38 ANS)
const CODIGOS_GLOSA_ANS = {
  '1001': 'Número da carteira inválido.',
  '1002': 'Número do cartão nacional de saúde inválido.',
  '1010': 'Assinatura do titular / responsável inexistente.',
  '1414': 'DATA DE VALIDADE DA SENHA EXPIRADA',
  '1705': 'Valor apresentado a maior.',
  '1814': 'COBRANÇA DE PROCEDIMENTO COM DATA DE AUTORIZAÇÃO POSTERIOR À DO ATENDIMENTO',
  '2513': 'COBRANÇA DE TRATAMENTO SERIADO SEM JUSTIFICATIVA CLÍNICA/TÉCNICA',
  '2902': 'Glosa mantida.',
  '3292': 'Glosa na guia - motivo não especificado',
}

export default function BatchRecursoModule({ glosas = [], conciliacao = null, onSubmit, submitting = false }) {
  const [selectedMap, setSelectedMap] = useState({})
  const [formById, setFormById] = useState({})
  const [massJustificativa, setMassJustificativa] = useState('')
  const [expanded, setExpanded] = useState(true)
  const [guiasInfo, setGuiasInfo] = useState({})
  const [loadingGuias, setLoadingGuias] = useState(false)

  // Buscar informações das guias para glosas que têm guia_tiss_id
  useEffect(() => {
    const guiasIds = [...new Set(glosas.filter(g => g.guia_tiss_id).map(g => g.guia_tiss_id))]
    if (guiasIds.length === 0) return

    const buscarGuias = async () => {
      setLoadingGuias(true)
      try {
        const { data, error } = await supabase
          .from('guias_tiss')
          .select('id, numero_guia_prestador, senha')
          .in('id', guiasIds)
        
        if (error) throw error
        
        const guiasMap = {}
        data.forEach(guia => {
          guiasMap[guia.id] = {
            numero: guia.numero_guia_prestador,
            senha: guia.senha
          }
        })
        setGuiasInfo(guiasMap)
      } catch (error) {
        console.error('Erro ao buscar guias:', error)
      } finally {
        setLoadingGuias(false)
      }
    }

    buscarGuias()
  }, [glosas])

  // Função para obter o número da guia de uma glosa
  const getNumeroGuia = (glosa) => {
    // 1. Tentar do metadata
    if (glosa.metadata?.numero_guia) return glosa.metadata.numero_guia
    
    // 2. Tentar do campo direto
    if (glosa.numero_guia_prestador) return glosa.numero_guia_prestador
    
    // 3. Tentar buscar da tabela guias_tiss via guia_tiss_id
    if (glosa.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.numero) {
      return guiasInfo[glosa.guia_tiss_id].numero
    }
    
    // 4. Se tem guia_tiss_id mas não carregou, mostrar o ID
    if (glosa.guia_tiss_id) return `Guia: ${glosa.guia_tiss_id.slice(0, 8)}`
    
    return 'NÃO INFORMADA'
  }

  // Função para obter a senha da guia
  const getSenhaGuia = (glosa) => {
    if (glosa.metadata?.senha) return glosa.metadata.senha
    if (glosa.senha) return glosa.senha
    if (glosa.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.senha) {
      return guiasInfo[glosa.guia_tiss_id].senha
    }
    return ''
  }

  const totalSelecionadas = useMemo(() => Object.values(selectedMap).filter(Boolean).length, [selectedMap])

  const totalRecursar = useMemo(() => {
    return glosas.reduce((sum, glosa) => {
      if (!selectedMap[glosa.id]) return sum
      const valor = Number(formById[glosa.id]?.valor_recursado ?? glosa.valor ?? 0)
      return sum + (Number.isFinite(valor) ? valor : 0)
    }, 0)
  }, [glosas, selectedMap, formById])

  const toggleSelecionarTodos = (checked) => {
    const next = {}
    glosas.forEach((g) => { next[g.id] = checked })
    setSelectedMap(next)
  }

  const aplicarJustificativaEmMassa = () => {
    if (!massJustificativa.trim()) {
      notify.warning('Digite uma justificativa antes de aplicar')
      return
    }
    const next = { ...formById }
    glosas.forEach((g) => {
      if (selectedMap[g.id]) {
        next[g.id] = {
          ...next[g.id],
          justificativa: massJustificativa
        }
      }
    })
    setFormById(next)
    notify.success('Justificativa aplicada aos itens selecionados')
  }

  const itensSelecionados = () => glosas
    .filter((g) => selectedMap[g.id])
    .map((g) => ({
      glosa: g,
      numeroGuia: getNumeroGuia(g),
      senha: getSenhaGuia(g),
      sequencial: formById[g.id]?.sequencial || g.sequencial_item || '1',
      codigo_procedimento: g.codigo_procedimento || '',
      descricao_procedimento: g.descricao || '',
      data_realizacao: formById[g.id]?.data_realizacao || g.data_identificacao || new Date().toISOString().split('T')[0],
      valor_informado: g.valor_informado || g.valor || 0,
      valor_processado: g.valor_processado || g.valor || 0,
      valor_glosa: g.valor || 0,
      codigo_glosa: g.codigo_glosa || '',
      descricao_glosa: CODIGOS_GLOSA_ANS[g.codigo_glosa] || g.descricao || '',
      valor_recursado: Number(formById[g.id]?.valor_recursado ?? g.valor ?? 0),
      justificativa: (formById[g.id]?.justificativa || '').trim()
    }))

  // Agrupar itens selecionados por guia
  const itensAgrupadosPorGuia = useMemo(() => {
    const selecionados = itensSelecionados()
    const grupos = {}
    selecionados.forEach(item => {
      const chave = item.numeroGuia
      if (!grupos[chave]) {
        grupos[chave] = {
          numeroGuia: chave,
          senha: item.senha,
          itens: []
        }
      }
      grupos[chave].itens.push(item)
    })
    return Object.values(grupos)
  }, [glosas, selectedMap, formById])

  const buildXmlLote = () => {
    const agora = new Date()
    const data = agora.toISOString().slice(0, 10)
    const hora = agora.toTimeString().slice(0, 8)
    const sequencial = String(Date.now()).slice(-8)
    
    const valorTotal = itensSelecionados().reduce((sum, i) => sum + (i.valor_recursado || 0), 0).toFixed(2)

    const recursoGuiasXml = itensAgrupadosPorGuia.map(guia => {
      const itensXml = guia.itens.map(item => `
          <itensGuia>
            <sequencialItem>${escapeXml(item.sequencial)}</sequencialItem>
            <dataInicio>${item.data_realizacao}</dataInicio>
            <procRecurso>
              <codigoTabela>00</codigoTabela>
              <codigoProcedimento>${escapeXml(item.codigo_procedimento || '00000000')}</codigoProcedimento>
              <descricaoProcedimento>${escapeXml(item.descricao_procedimento || item.descricao_glosa)}</descricaoProcedimento>
            </procRecurso>
            <grauParticipacao>00</grauParticipacao>
            <codGlosaItem>${escapeXml(item.codigo_glosa)}</codGlosaItem>
            <valorRecursado>${item.valor_recursado.toFixed(2)}</valorRecursado>
            <justificativaItem>${escapeXml(item.justificativa)}</justificativaItem>
          </itensGuia>`).join('')

      return `
      <recursoGuia>
        <numeroGuiaOrigem>${escapeXml(guia.numeroGuia)}</numeroGuiaOrigem>
        ${guia.senha ? `<senha>${escapeXml(guia.senha)}</senha>` : ''}
        <opcaoRecursoGuia>${itensXml}
        </opcaoRecursoGuia>
      </recursoGuia>`
    }).join('')

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas">
  <cabecalho>
    <identificacaoTransacao>
      <tipoTransacao>RECURSO_GLOSA</tipoTransacao>
      <sequencialTransacao>${sequencial}</sequencialTransacao>
      <dataRegistroTransacao>${data}</dataRegistroTransacao>
      <horaRegistroTransacao>${hora}</horaRegistroTransacao>
    </identificacaoTransacao>
    <origem>
      <identificacaoPrestador>
        <codigoPrestadorNaOperadora>${escapeXml(conciliacao?.unidades?.codigo_prestador || '0000000')}</codigoPrestadorNaOperadora>
      </identificacaoPrestador>
    </origem>
    <destino>
      <registroANS>${escapeXml(conciliacao?.convenios?.registro_ans || '0000000')}</registroANS>
    </destino>
    <Padrao>4.02.00</Padrao>
  </cabecalho>
  <prestadorParaOperadora>
    <recursoGlosa>
      <guiaRecursoGlosa>
        <registroANS>${escapeXml(conciliacao?.convenios?.registro_ans || '0000000')}</registroANS>
        <numeroGuiaRecGlosaPrestador>REC${sequencial}</numeroGuiaRecGlosaPrestador>
        <nomeOperadora>${escapeXml(conciliacao?.convenios?.nome || '')}</nomeOperadora>
        <objetoRecurso>2</objetoRecurso>
        <dadosContratado>
          <codigoPrestadorNaOperadora>${escapeXml(conciliacao?.unidades?.codigo_prestador || '0000000')}</codigoPrestadorNaOperadora>
        </dadosContratado>
        <numeroLote>${escapeXml(conciliacao?.numero_lote || `LOTE${sequencial}`)}</numeroLote>
        <numeroProtocolo>${escapeXml(conciliacao?.protocolo || `PROT${sequencial}`)}</numeroProtocolo>
        <opcaoRecurso>${recursoGuiasXml}
        </opcaoRecurso>
        <valorTotalRecursado>${valorTotal}</valorTotalRecursado>
        <dataRecurso>${data}</dataRecurso>
      </guiaRecursoGlosa>
    </recursoGlosa>
  </prestadorParaOperadora>
  <epilogo>
    <hash>${Math.random().toString(36).substring(2, 15)}</hash>
  </epilogo>
</mensagemTISS>`

    return { xml, data, totalItens: itensSelecionados().length, totalGuias: itensAgrupadosPorGuia.length }
  }

  const handleBaixarXml = () => {
    const selecionadas = itensSelecionados()
    if (selecionadas.length === 0) {
      notify.error('Selecione ao menos um item para gerar o XML.')
      return
    }

    const semJustificativa = selecionadas.filter((item) => !item.justificativa)
    if (semJustificativa.length > 0) {
      const confirmar = window.confirm(`${semJustificativa.length} item(ns) sem justificativa. Deseja gerar o XML mesmo assim?`)
      if (!confirmar) return
    }

    const { xml, data, totalItens, totalGuias } = buildXmlLote()

    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `recurso_glosa_${totalGuias}_guias_${totalItens}_itens_${data}.xml`
    link.click()
    URL.revokeObjectURL(url)
    
    notify.success(`XML gerado com ${totalGuias} guia(s) e ${totalItens} item(ns)`)
  }

  const handleSalvarLote = async () => {
    const selecionadas = itensSelecionados()
    if (selecionadas.length === 0) {
      notify.error('Selecione ao menos uma glosa para recursar.')
      return
    }

    const semJustificativa = selecionadas.filter((item) => !item.justificativa)
    if (semJustificativa.length > 0) {
      const confirmar = window.confirm(`${semJustificativa.length} item(ns) sem justificativa. Deseja continuar assim mesmo?`)
      if (!confirmar) return
    }

    const { xml, totalItens, totalGuias } = buildXmlLote()
    
    await onSubmit(itensAgrupadosPorGuia, xml)
    
    setSelectedMap({})
    setFormById({})
    setMassJustificativa('')
    
    notify.success(`${totalGuias} guia(s) e ${totalItens} item(ns) registrados com sucesso!`)
  }

  const formatarData = (data) => {
    if (!data) return '-'
    return new Date(data).toLocaleDateString('pt-BR')
  }

  if (loadingGuias) {
    return (
      <div className="bg-white rounded-lg border mb-4 p-8 text-center">
        <Loader className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-2" />
        <p className="text-sm text-gray-500">Carregando dados das guias...</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg border mb-4 overflow-hidden shadow-sm">
      <button 
        type="button" 
        onClick={() => setExpanded((v) => !v)} 
        className="w-full px-5 py-4 bg-gradient-to-r from-indigo-50 to-purple-50 border-b flex items-center justify-between hover:bg-gradient-to-r hover:from-indigo-100 hover:to-purple-100 transition"
      >
        <div className="text-left">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            Módulo de Recurso de Glosas (Lote)
          </h3>
          <p className="text-xs text-gray-600 mt-0.5">
            Selecione os itens, ajuste os valores, preencha as justificativas e registre em lote
          </p>
        </div>
        {expanded ? <ChevronDown className="w-5 h-5 text-gray-500" /> : <ChevronRight className="w-5 h-5 text-gray-500" />}
      </button>

      {expanded && (
        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button 
                type="button" 
                onClick={() => toggleSelecionarTodos(true)} 
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center gap-1 transition"
              >
                <CheckSquare className="w-3.5 h-3.5 text-green-600" />
                Selecionar todos
              </button>
              <button 
                type="button" 
                onClick={() => toggleSelecionarTodos(false)} 
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center gap-1 transition"
              >
                <Square className="w-3.5 h-3.5 text-gray-500" />
                Desmarcar todos
              </button>
            </div>
            <div className="text-sm">
              <span className="text-gray-600">Selecionados: </span>
              <strong className="text-indigo-600">{totalSelecionadas}</strong>
              <span className="text-gray-600 ml-3">Total a recursar: </span>
              <strong className="text-green-600">
                R$ {totalRecursar.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </strong>
            </div>
          </div>

          <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
            <div className="flex flex-wrap items-start gap-3">
              <div className="flex-1 min-w-[200px]">
                <label className="text-xs font-medium text-amber-800 mb-1 block">📝 Justificativa em massa</label>
                <textarea 
                  value={massJustificativa} 
                  onChange={(e) => setMassJustificativa(e.target.value)} 
                  className="w-full border border-amber-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 focus:border-transparent" 
                  rows={2} 
                  placeholder="Digite uma justificativa para aplicar em TODOS os itens selecionados..."
                />
              </div>
              <button 
                type="button" 
                onClick={aplicarJustificativaEmMassa} 
                className="mt-6 px-4 py-2 text-sm rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition flex items-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                Aplicar aos selecionados
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-3 text-left w-12">Sel.</th>
                  <th className="p-3 text-left w-28">Nº Guia</th>
                  <th className="p-3 text-left w-24">Cód. Glosa</th>
                  <th className="p-3 text-left min-w-[250px]">Descrição da Glosa</th>
                  <th className="p-3 text-left w-28">Data</th>
                  <th className="p-3 text-right w-32">Valor Informado</th>
                  <th className="p-3 text-right w-32">Valor Processado</th>
                  <th className="p-3 text-right w-32">Valor Glosa</th>
                  <th className="p-3 text-right w-36">Valor a Recursar</th>
                  <th className="p-3 text-left min-w-[260px]">Justificativa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {glosas.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-gray-500">
                      <AlertCircle className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                      Nenhuma glosa disponível para recurso.
                    </td>
                  </tr>
                ) : (
                  glosas.map((glosa, index) => {
                    const isSelected = !!selectedMap[glosa.id]
                    const valorRecursado = formById[glosa.id]?.valor_recursado ?? glosa.valor ?? 0
                    const justificativa = formById[glosa.id]?.justificativa ?? ''
                    const numeroGuia = getNumeroGuia(glosa)
                    const valorInformado = glosa.valor_informado || glosa.valor || 0
                    const valorProcessado = glosa.valor_processado || glosa.valor || 0
                    const valorGlosa = glosa.valor || 0
                    
                    return (
                      <tr 
                        key={glosa.id} 
                        className={`${isSelected ? 'bg-green-50/60' : 'hover:bg-gray-50'} transition`}
                      >
                        <td className="p-3 text-center">
                          <input 
                            type="checkbox" 
                            checked={isSelected}
                            onChange={(e) => setSelectedMap((prev) => ({ ...prev, [glosa.id]: e.target.checked }))}
                            className="w-4 h-4 rounded border-gray-300"
                          />
                        </td>
                        <td className="p-3 font-mono text-xs text-gray-600" title={numeroGuia === 'NÃO INFORMADA' ? 'Guia não informada nos dados da glosa' : ''}>
                          {numeroGuia}
                        </td>
                        <td className="p-3">
                          <span className="inline-block px-2 py-0.5 bg-gray-200 rounded-full text-xs font-mono cursor-help" title={CODIGOS_GLOSA_ANS[glosa.codigo_glosa] || glosa.descricao}>
                            {glosa.codigo_glosa || '-'}
                          </span>
                        </td>
                        <td className="p-3 text-gray-700">
                          {glosa.descricao || '-'}
                        </td>
                        <td className="p-3 text-gray-500 text-xs">
                          {formatarData(glosa.data_identificacao)}
                        </td>
                        <td className="p-3 text-right text-blue-600 font-medium">
                          R$ {valorInformado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-3 text-right text-cyan-600 font-medium">
                          R$ {valorProcessado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-3 text-right text-red-600 font-bold">
                          R$ {valorGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-3">
                          <input 
                            type="number" 
                            step="0.01" 
                            min="0" 
                            max={valorGlosa}
                            value={valorRecursado}
                            onChange={(e) => setFormById((prev) => ({ 
                              ...prev, 
                              [glosa.id]: { 
                                ...prev[glosa.id], 
                                valor_recursado: parseFloat(e.target.value) || 0 
                              } 
                            }))}
                            className="w-32 px-2 py-1 border rounded text-right font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            disabled={!isSelected}
                          />
                        </td>
                        <td className="p-3">
                          <textarea 
                            value={justificativa}
                            onChange={(e) => setFormById((prev) => ({ 
                              ...prev, 
                              [glosa.id]: { 
                                ...prev[glosa.id], 
                                justificativa: e.target.value 
                              } 
                            }))}
                            rows={2} 
                            className="w-full min-w-[250px] px-2 py-1 border rounded text-sm resize-y focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            placeholder="Digite a justificativa do recurso..."
                            disabled={!isSelected}
                          />
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
              {glosas.length > 0 && (
                <tfoot className="bg-gray-50 border-t">
                  <tr>
                    <td colSpan={5} className="p-3 text-right font-medium">TOTAIS:</td>
                    <td className="p-3 text-right text-blue-600 font-medium">
                      R$ {glosas.reduce((sum, g) => sum + (g.valor_informado || g.valor || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-3 text-right text-cyan-600 font-medium">
                      R$ {glosas.reduce((sum, g) => sum + (g.valor_processado || g.valor || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-3 text-right text-red-600 font-bold">
                      R$ {glosas.reduce((sum, g) => sum + (g.valor || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td colSpan={2} className="p-3 text-right">
                      <span className="font-bold text-green-600">
                        Total a Recursar: R$ {totalRecursar.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t">
            <button 
              type="button" 
              disabled={totalSelecionadas === 0} 
              onClick={handleBaixarXml} 
              className="px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              Baixar XML TISS (Lote)
            </button>
            <button 
              type="button" 
              disabled={submitting || totalSelecionadas === 0} 
              onClick={handleSalvarLote} 
              className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Salvando...' : 'Registrar recursos em lote'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
