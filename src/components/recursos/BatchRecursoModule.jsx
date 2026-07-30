import { useMemo, useState, useEffect } from 'react'
import { CheckSquare, Square, FileText, Send, ChevronDown, ChevronRight, AlertCircle, Loader, Download } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'

const escapeXml = (value = '') => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')

// Função para gerar hash MD5 simples
const gerarHashMD5 = (texto) => {
  let hash = 0
  for (let i = 0; i < texto.length; i++) {
    const char = texto.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash).toString(16).toUpperCase()
}

export default function BatchRecursoModule({ 
  glosas = [],           // Todas as glosas disponíveis (do banco + do XML)
  conciliacao = null, 
  onSubmit, 
  submitting = false, 
  recursosSalvos = [],
  onRefresh = null      // Função para recarregar após salvar
}) {
  const [selectedMap, setSelectedMap] = useState({})
  const [formById, setFormById] = useState({})
  const [massJustificativa, setMassJustificativa] = useState('')
  const [expanded, setExpanded] = useState(true)
  const [guiasInfo, setGuiasInfo] = useState({})
  const [loadingGuias, setLoadingGuias] = useState(false)
  const [expandedGuias, setExpandedGuias] = useState({})
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCodigoGlosa, setFilterCodigoGlosa] = useState('')

  // Buscar informações das guias (quando houver guia_tiss_id)
  useEffect(() => {
    // Pegar apenas IDs de guia que existem
    const guiasIds = [...new Set(glosas.filter(g => g.guia_tiss_id).map(g => g.guia_tiss_id))]
    if (guiasIds.length === 0) {
      setLoadingGuias(false)
      return
    }

    const buscarGuias = async () => {
      setLoadingGuias(true)
      try {
        const { data, error } = await supabase
          .from('guias_tiss')
          .select('id, numero_guia_prestador, numero_guia_operadora, senha, itens, nome_beneficiario')
          .in('id', guiasIds)
        
        if (error) throw error
        
        const guiasMap = {}
        data.forEach(guia => {
          let itensArray = []
          if (guia.itens) {
            if (typeof guia.itens === 'string') {
              try {
                itensArray = JSON.parse(guia.itens)
              } catch (e) {
                itensArray = []
              }
            } else if (Array.isArray(guia.itens)) {
              itensArray = guia.itens
            }
          }
          
          guiasMap[guia.id] = {
            numero: guia.numero_guia_prestador,
            numeroOperadora: guia.numero_guia_operadora,
            senha: guia.senha,
            beneficiario: guia.nome_beneficiario,
            itens: itensArray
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
    if (glosa?.metadata?.numero_guia) return glosa.metadata.numero_guia
    if (glosa?.numero_guia_prestador) return glosa.numero_guia_prestador
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.numero) {
      return guiasInfo[glosa.guia_tiss_id].numero
    }
    return 'SEM GUIA'
  }

  // Função para obter a senha da guia
  const getSenhaGuia = (glosa) => {
    if (glosa?.metadata?.senha) return glosa.metadata.senha
    if (glosa?.senha) return glosa.senha
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.senha) {
      return guiasInfo[glosa.guia_tiss_id].senha
    }
    return ''
  }

  // Obter códigos de glosa únicos para filtro
  const codigosGlosaUnicos = useMemo(() => {
    const codigos = new Set()
    glosas.forEach(g => {
      if (g.codigo_glosa) codigos.add(g.codigo_glosa)
    })
    return Array.from(codigos).sort()
  }, [glosas])

  // Agrupar glosas por guia (UNIFICADO - TODAS as glosas)
  const guiasAgrupadas = useMemo(() => {
    const guiasMap = new Map()
    
    // Filtrar glosas que NÃO possuem recurso
    const glosasSemRecurso = glosas.filter(g => g.possui_recurso !== true)
    
    console.log(`📊 ${glosasSemRecurso.length} glosas disponíveis para recurso`)

    for (const glosa of glosasSemRecurso) {
      const numeroGuia = getNumeroGuia(glosa)
      const guiaInfo = glosa?.guia_tiss_id ? guiasInfo[glosa.guia_tiss_id] : null
      
      if (!guiasMap.has(numeroGuia)) {
        guiasMap.set(numeroGuia, {
          numeroGuia: numeroGuia,
          numeroGuiaOperadora: guiaInfo?.numeroOperadora || glosa?.metadata?.numero_guia_operadora || '',
          senha: guiaInfo?.senha || glosa?.metadata?.senha || '',
          beneficiario: guiaInfo?.beneficiario || '',
          itens: [],
          totalValor: 0,
          selecionado: false
        })
      }
      
      const guia = guiasMap.get(numeroGuia)
      
      // Tentar encontrar o item na guia
      let itemEncontrado = null
      if (guiaInfo && guiaInfo.itens && guiaInfo.itens.length > 0) {
        // Procurar pelo sequencial_item
        if (glosa.sequencial_item) {
          itemEncontrado = guiaInfo.itens.find(item => 
            String(item.sequencial_item) === String(glosa.sequencial_item)
          )
        }
        // Se não encontrou, procurar pelo código da glosa
        if (!itemEncontrado && glosa.codigo_glosa) {
          itemEncontrado = guiaInfo.itens.find(item => 
            item.codigo_glosa === glosa.codigo_glosa
          )
        }
        // Se ainda não encontrou, pegar o primeiro item com valor de glosa
        if (!itemEncontrado) {
          itemEncontrado = guiaInfo.itens.find(item => item.valor_glosa > 0) || guiaInfo.itens[0]
        }
      }
      
      const valorGlosa = glosa.valor || itemEncontrado?.valor_glosa || 0
      const idUnico = `${glosa.id}_${glosa.sequencial_item || '1'}`
      
      // Verificar se o item já existe na guia (evitar duplicados)
      const itemExistente = guia.itens.find(item => 
        item.glosaId === glosa.id || 
        (item.sequencial_item === glosa.sequencial_item && item.codigo_glosa === glosa.codigo_glosa)
      )
      
      if (!itemExistente) {
        guia.itens.push({
          id: idUnico,
          glosaId: glosa.id,
          glosa: glosa,
          sequencial_item: glosa.sequencial_item || itemEncontrado?.sequencial_item || '1',
          codigo_procedimento: itemEncontrado?.codigo_procedimento || glosa?.metadata?.codigo_procedimento || '',
          descricao_procedimento: itemEncontrado?.descricao_procedimento || glosa.descricao || '',
          data_realizacao: itemEncontrado?.data_realizacao || glosa.data_identificacao || '',
          codigo_tabela: itemEncontrado?.codigo_tabela || glosa?.metadata?.codigo_tabela || '00',
          grau_participacao: itemEncontrado?.grau_participacao || glosa?.metadata?.grau_participacao || '00',
          valor: valorGlosa,
          codigo_glosa: glosa.codigo_glosa || itemEncontrado?.codigo_glosa || '',
          descricao_glosa: glosa.descricao || '',
          valor_recursado: formById[idUnico]?.valor_recursado ?? valorGlosa,
          justificativa: formById[idUnico]?.justificativa || ''
        })
        guia.totalValor += valorGlosa
      }
    }
    
    // Filtrar guias que não têm itens (vazias)
    const resultado = Array.from(guiasMap.values()).filter(g => g.itens.length > 0)
    console.log(`📊 ${resultado.length} guias agrupadas com ${resultado.reduce((sum, g) => sum + g.itens.length, 0)} itens`)
    return resultado
  }, [glosas, guiasInfo, formById])

  // Totais calculados
  const totalSelecionadas = useMemo(() => {
    let total = 0
    for (const guia of guiasAgrupadas) {
      for (const item of guia.itens) {
        if (selectedMap[item.id]) total++
      }
    }
    return total
  }, [guiasAgrupadas, selectedMap])

  const totalRecursar = useMemo(() => {
    let total = 0
    for (const guia of guiasAgrupadas) {
      for (const item of guia.itens) {
        if (selectedMap[item.id]) {
          const valor = Number(formById[item.id]?.valor_recursado ?? item.valor ?? 0)
          total += (Number.isFinite(valor) ? valor : 0)
        }
      }
    }
    return total
  }, [guiasAgrupadas, selectedMap, formById])

  // Filtrar guias por busca
  const guiasFiltradas = useMemo(() => {
    if (!searchTerm && !filterCodigoGlosa) return guiasAgrupadas
    
    return guiasAgrupadas.filter(guia => {
      const matchSearch = !searchTerm || 
        guia.numeroGuia.toLowerCase().includes(searchTerm.toLowerCase()) ||
        guia.beneficiario.toLowerCase().includes(searchTerm.toLowerCase()) ||
        guia.itens.some(item => 
          item.descricao_procedimento.toLowerCase().includes(searchTerm.toLowerCase())
        )
      
      const matchCodigo = !filterCodigoGlosa ||
        guia.itens.some(item => item.codigo_glosa === filterCodigoGlosa)
      
      return matchSearch && matchCodigo
    })
  }, [guiasAgrupadas, searchTerm, filterCodigoGlosa])

  const toggleGuiaExpandida = (numeroGuia) => {
    setExpandedGuias(prev => ({
      ...prev,
      [numeroGuia]: !prev[numeroGuia]
    }))
  }

  const selecionarTodosItensDaGuia = (guia, checked) => {
    const next = { ...selectedMap }
    for (const item of guia.itens) {
      next[item.id] = checked
    }
    setSelectedMap(next)
  }

  const toggleSelecionarTodos = (checked) => {
    const next = {}
    for (const guia of guiasAgrupadas) {
      for (const item of guia.itens) {
        next[item.id] = checked
      }
    }
    setSelectedMap(next)
  }

  const aplicarJustificativaEmMassa = () => {
    if (!massJustificativa.trim()) {
      notify.warning('Digite uma justificativa antes de aplicar')
      return
    }
    const next = { ...formById }
    for (const guia of guiasAgrupadas) {
      for (const item of guia.itens) {
        if (selectedMap[item.id]) {
          next[item.id] = {
            ...next[item.id],
            justificativa: massJustificativa
          }
        }
      }
    }
    setFormById(next)
    notify.success(`Justificativa aplicada a ${totalSelecionadas} item(ns) selecionados`)
  }

  const itensSelecionados = () => {
    const selecionados = []
    for (const guia of guiasAgrupadas) {
      for (const item of guia.itens) {
        if (selectedMap[item.id]) {
          const valorRecursado = Number(formById[item.id]?.valor_recursado ?? item.valor ?? 0)
          if (valorRecursado > 0) {
            selecionados.push({
              glosa: item.glosa,
              valor: valorRecursado,
              justificativa: (formById[item.id]?.justificativa || '').trim(),
              numeroGuia: guia.numeroGuia,
              senha: guia.senha,
              sequencial_item: item.sequencial_item,
              codigo_procedimento: item.codigo_procedimento,
              descricao_procedimento: item.descricao_procedimento,
              data_realizacao: item.data_realizacao,
              codigo_tabela: item.codigo_tabela,
              grau_participacao: item.grau_participacao,
              codigo_glosa: item.codigo_glosa
            })
          }
        }
      }
    }
    return selecionados
  }

  const handleSalvarLote = async () => {
    const selecionadas = itensSelecionados()
    
    if (selecionadas.length === 0) {
      notify.error('Selecione ao menos um item para recursar e preencha um valor maior que zero.')
      return
    }

    const semJustificativa = selecionadas.filter((item) => !item.justificativa)
    if (semJustificativa.length > 0) {
      const confirmar = window.confirm(`${semJustificativa.length} item(ns) sem justificativa. Deseja continuar assim mesmo?`)
      if (!confirmar) return
    }
    
    await onSubmit(selecionadas, null)
    
    // Limpar seleção após salvar
    if (onRefresh) onRefresh()
  }

  const handleBaixarXml = async () => {
    if (recursosSalvos.length === 0) {
      notify.error('Nenhum recurso registrado para gerar o XML. Primeiro registre os recursos clicando em "Registrar recursos em lote".')
      return
    }
    
    // Extrair dados dos recursos salvos
    const recursosData = recursosSalvos.map(recurso => ({
      numeroGuia: recurso.metadata?.numero_guia_origem || recurso.numeroGuia || '',
      senha: recurso.metadata?.senha || '',
      sequencial: recurso.metadata?.sequencial_item || '1',
      codigo_procedimento: recurso.metadata?.codigo_procedimento || '',
      descricao_procedimento: recurso.metadata?.descricao_procedimento || recurso.descricao || '',
      data_realizacao: recurso.metadata?.data_realizacao || new Date().toISOString().split('T')[0],
      valor_glosa: recurso.valor || 0,
      codigo_glosa: recurso.codigo_glosa || recurso.metadata?.cod_glosa || '',
      valor_recursado: recurso.valor_solicitado || recurso.valor || 0,
      justificativa: recurso.justificativa || '',
      codigo_tabela: recurso.metadata?.codigo_tabela || '00',
      grau_participacao: recurso.metadata?.grau_participacao || '00'
    }))
    
    if (recursosData.length === 0) {
      notify.error('Dados dos recursos não encontrados para gerar o XML.')
      return
    }
    
    const agora = new Date()
    const data = agora.toISOString().slice(0, 10)
    const sequencial = String(Date.now()).slice(-8)
    
    const valorTotal = recursosData.reduce((sum, i) => sum + (i.valor_recursado || 0), 0).toFixed(2)
    const codigoPrestador = conciliacao?.unidades?.codigo_prestador || conciliacao?.convenios?.codigo_prestador || '0000000'
    const registroANS = conciliacao?.convenios?.registro_ans || '0000000'
    
    const recursoGuiasXml = recursosData.map(item => `
      <recursoGuia>
        <numeroGuiaOrigem>${escapeXml(item.numeroGuia)}</numeroGuiaOrigem>
        ${item.senha ? `<senha>${escapeXml(item.senha)}</senha>` : ''}
        <opcaoRecursoGuia>
          <itensGuia>
            <sequencialItem>${escapeXml(item.sequencial)}</sequencialItem>
            <dataInicio>${item.data_realizacao}</dataInicio>
            <procRecurso>
              <codigoTabela>${escapeXml(item.codigo_tabela || '00')}</codigoTabela>
              <codigoProcedimento>${escapeXml(item.codigo_procedimento || '00000000')}</codigoProcedimento>
              <descricaoProcedimento>${escapeXml(item.descricao_procedimento)}</descricaoProcedimento>
            </procRecurso>
            <grauParticipacao>${escapeXml(item.grau_participacao || '00')}</grauParticipacao>
            <codGlosaItem>${escapeXml(item.codigo_glosa)}</codGlosaItem>
            <valorRecursado>${item.valor_recursado.toFixed(2)}</valorRecursado>
            <justificativaItem>${escapeXml(item.justificativa)}</justificativaItem>
          </itensGuia>
        </opcaoRecursoGuia>
      </recursoGuia>`).join('')

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas">
  <cabecalho>
    <identificacaoTransacao>
      <tipoTransacao>RECURSO_GLOSA</tipoTransacao>
      <sequencialTransacao>${sequencial}</sequencialTransacao>
      <dataRegistroTransacao>${data}</dataRegistroTransacao>
      <horaRegistroTransacao>${new Date().toTimeString().slice(0, 8)}</horaRegistroTransacao>
    </identificacaoTransacao>
    <origem>
      <identificacaoPrestador>
        <codigoPrestadorNaOperadora>${escapeXml(codigoPrestador)}</codigoPrestadorNaOperadora>
      </identificacaoPrestador>
    </origem>
    <destino>
      <registroANS>${escapeXml(registroANS)}</registroANS>
    </destino>
    <Padrao>4.02.00</Padrao>
  </cabecalho>
  <prestadorParaOperadora>
    <recursoGlosa>
      <guiaRecursoGlosa>
        <registroANS>${escapeXml(registroANS)}</registroANS>
        <numeroGuiaRecGlosaPrestador>${sequencial}</numeroGuiaRecGlosaPrestador>
        <nomeOperadora>${escapeXml(conciliacao?.convenios?.nome || '')}</nomeOperadora>
        <objetoRecurso>2</objetoRecurso>
        <dadosContratado>
          <codigoPrestadorNaOperadora>${escapeXml(codigoPrestador)}</codigoPrestadorNaOperadora>
        </dadosContratado>
        <numeroLote>${sequencial}</numeroLote>
        <numeroProtocolo>${sequencial}</numeroProtocolo>
        <opcaoRecurso>${recursoGuiasXml}
        </opcaoRecurso>
        <valorTotalRecursado>${valorTotal}</valorTotalRecursado>
        <dataRecurso>${data}</dataRecurso>
      </guiaRecursoGlosa>
    </recursoGlosa>
  </prestadorParaOperadora>
  <epilogo>
    <hash>${gerarHashMD5(xml)}</hash>
  </epilogo>
</mensagemTISS>`

    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `recurso_glosa_${recursosData.length}_itens_${data}.xml`
    link.click()
    URL.revokeObjectURL(url)
    
    notify.success(`XML gerado com ${recursosData.length} item(ns)`)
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

  const hasRecursosSalvos = recursosSalvos.length > 0
  const totalGuias = guiasAgrupadas.length
  const totalItens = guiasAgrupadas.reduce((sum, g) => sum + g.itens.length, 0)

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
            <span className="ml-2 text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
              {totalGuias} guias | {totalItens} itens
            </span>
          </h3>
          <p className="text-xs text-gray-600 mt-0.5">
            Selecione os itens, ajuste os valores, preencha as justificativas e registre em lote
          </p>
        </div>
        {expanded ? <ChevronDown className="w-5 h-5 text-gray-500" /> : <ChevronRight className="w-5 h-5 text-gray-500" />}
      </button>

      {expanded && (
        <div className="p-5 space-y-4">
          {/* Filtros */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                placeholder="🔍 Buscar por guia, beneficiário, procedimento..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-1.5 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <select
              value={filterCodigoGlosa}
              onChange={(e) => setFilterCodigoGlosa(e.target.value)}
              className="px-3 py-1.5 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Todos os códigos de glosa</option>
              {codigosGlosaUnicos.map(cod => (
                <option key={cod} value={cod}>{cod}</option>
              ))}
            </select>
          </div>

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
                disabled={totalSelecionadas === 0}
              >
                <Send className="w-3.5 h-3.5" />
                Aplicar aos {totalSelecionadas} selecionados
              </button>
            </div>
          </div>

          {/* Lista de Guias Agrupadas */}
          <div className="space-y-3 max-h-[500px] overflow-y-auto">
            {guiasFiltradas.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                {guiasAgrupadas.length === 0 
                  ? 'Nenhuma glosa disponível para recurso.' 
                  : 'Nenhuma guia encontrada com os filtros aplicados.'}
              </div>
            ) : (
              guiasFiltradas.map((guia, guiaIndex) => {
                const isExpanded = expandedGuias[guia.numeroGuia] || false
                const itensSelecionadosNaGuia = guia.itens.filter(item => selectedMap[item.id]).length
                const todosItensSelecionados = itensSelecionadosNaGuia === guia.itens.length && guia.itens.length > 0
                
                return (
                  <div key={guia.numeroGuia} className="border rounded-lg overflow-hidden">
                    {/* Cabeçalho da Guia */}
                    <div 
                      className="bg-gray-50 p-3 flex items-center justify-between cursor-pointer hover:bg-gray-100"
                      onClick={() => toggleGuiaExpandida(guia.numeroGuia)}
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation()
                            selecionarTodosItensDaGuia(guia, !todosItensSelecionados)
                          }}
                          className="p-1"
                        >
                          {todosItensSelecionados ? 
                            <CheckSquare className="w-4 h-4 text-green-600" /> : 
                            <Square className="w-4 h-4 text-gray-400" />
                          }
                        </button>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-sm font-medium text-gray-900">
                              Guia: {guia.numeroGuia}
                            </span>
                            <span className="text-xs text-gray-500">
                              {guia.itens.length} item(ns)
                            </span>
                            {guia.beneficiario && (
                              <span className="text-xs text-gray-500">
                                Beneficiário: {guia.beneficiario}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            Senha: {guia.senha || '-'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-red-600 text-sm">
                            R$ {guia.totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </div>
                          {itensSelecionadosNaGuia > 0 && (
                            <div className="text-xs text-green-600">
                              Selecionados: {itensSelecionadosNaGuia}
                            </div>
                          )}
                        </div>
                        {isExpanded ? 
                          <ChevronDown className="w-4 h-4 text-gray-400" /> : 
                          <ChevronRight className="w-4 h-4 text-gray-400" />
                        }
                      </div>
                    </div>

                    {/* Itens da Guia (expansível) */}
                    {isExpanded && (
                      <div className="border-t divide-y">
                        {guia.itens.map((item) => {
                          const isSelected = !!selectedMap[item.id]
                          const valorRecursado = formById[item.id]?.valor_recursado ?? item.valor ?? 0
                          const justificativa = formById[item.id]?.justificativa ?? ''
                          
                          return (
                            <div key={item.id} className={`p-3 ${isSelected ? 'bg-green-50/60' : 'hover:bg-gray-50'} transition`}>
                              <div className="flex flex-wrap items-start gap-3">
                                <input 
                                  type="checkbox" 
                                  checked={isSelected}
                                  onChange={(e) => setSelectedMap((prev) => ({ ...prev, [item.id]: e.target.checked }))}
                                  className="mt-1 w-4 h-4 rounded border-gray-300"
                                />
                                
                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-mono text-gray-500">
                                      Seq: {item.sequencial_item}
                                    </span>
                                    {item.codigo_procedimento && (
                                      <span className="text-xs font-mono text-gray-500">
                                        Cód: {item.codigo_procedimento}
                                      </span>
                                    )}
                                    {item.data_realizacao && (
                                      <span className="text-xs text-gray-500">
                                        Data: {formatarData(item.data_realizacao)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-sm text-gray-700 mt-1">
                                    {item.descricao_procedimento || item.descricao_glosa || '-'}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 mt-1">
                                    <span className="text-xs text-gray-400">
                                      Tabela: {item.codigo_tabela || '00'} | 
                                      Grau: {item.grau_participacao || '00'}
                                    </span>
                                    {item.codigo_glosa && (
                                      <span className="inline-flex items-center gap-1 text-xs text-red-600 bg-red-50 px-1.5 py-0.5 rounded-full cursor-help" 
                                        title={item.descricao_glosa || `Código ${item.codigo_glosa}`}>
                                        <AlertCircle className="w-3 h-3" />
                                        Cód. Glosa: {item.codigo_glosa}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                
                                <div className="text-right">
                                  <div className="text-red-600 font-bold text-sm">
                                    R$ {item.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </div>
                                </div>
                              </div>
                              
                              {isSelected && (
                                <div className="ml-7 mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                                  <div>
                                    <label className="text-xs font-medium text-gray-600 block mb-1">
                                      Valor a Recursar
                                    </label>
                                    <input 
                                      type="number" 
                                      step="0.01" 
                                      min="0" 
                                      max={item.valor}
                                      value={valorRecursado}
                                      onChange={(e) => setFormById((prev) => ({ 
                                        ...prev, 
                                        [item.id]: { 
                                          ...prev[item.id], 
                                          valor_recursado: parseFloat(e.target.value) || 0 
                                        } 
                                      }))}
                                      className="w-40 px-2 py-1 border rounded text-right font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                    />
                                  </div>
                                  <div className="md:col-span-2">
                                    <label className="text-xs font-medium text-gray-600 block mb-1">
                                      Justificativa do Recurso
                                    </label>
                                    <textarea 
                                      value={justificativa}
                                      onChange={(e) => setFormById((prev) => ({ 
                                        ...prev, 
                                        [item.id]: { 
                                          ...prev[item.id], 
                                          justificativa: e.target.value 
                                        } 
                                      }))}
                                      rows={2} 
                                      className="w-full px-2 py-1 border rounded text-sm resize-y focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                      placeholder="Digite a justificativa do recurso..."
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t">
            <div>
              {hasRecursosSalvos && (
                <button 
                  type="button" 
                  onClick={handleBaixarXml} 
                  className="px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Baixar XML TISS (Recursos Salvos)
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button 
                type="button" 
                disabled={submitting || totalSelecionadas === 0} 
                onClick={handleSalvarLote} 
                className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Salvando...' : `Registrar ${totalSelecionadas} recurso(s) em lote`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
