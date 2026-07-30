import { useMemo, useState, useEffect } from 'react'
import { CheckSquare, Square, FileText, Send, ChevronDown, ChevronRight, AlertCircle, Loader, Download, Search, Hash, FileCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'

const escapeXml = (value = '') => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')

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
  glosas = [], 
  conciliacao = null, 
  onSubmit, 
  submitting = false, 
  recursosSalvos = [],
  onRefresh = null 
}) {
  const [selectedMap, setSelectedMap] = useState({})
  const [formById, setFormById] = useState({})
  const [massJustificativa, setMassJustificativa] = useState('')
  const [massProtocolo, setMassProtocolo] = useState('') // NOVO: protocolo em massa
  const [expanded, setExpanded] = useState(true)
  const [guiasInfo, setGuiasInfo] = useState({})
  const [loadingGuias, setLoadingGuias] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCodigoGlosa, setFilterCodigoGlosa] = useState('')
  const [guiasExpandidas, setGuiasExpandidas] = useState({})
  const [modoAplicacao, setModoAplicacao] = useState('selecionados') // 'selecionados' ou 'filtrados'

  // Buscar informações das guias
  useEffect(() => {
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
          .select('id, numero_guia_prestador, numero_guia_operadora, senha, itens, nome_beneficiario, data_inicio_fat')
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
            dataInicio: guia.data_inicio_fat,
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

  const getNumeroGuia = (glosa) => {
    if (glosa?.metadata?.numero_guia) return glosa.metadata.numero_guia
    if (glosa?.numero_guia_prestador) return glosa.numero_guia_prestador
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.numero) {
      return guiasInfo[glosa.guia_tiss_id].numero
    }
    return 'NÃO INFORMADA'
  }

  const getSenhaGuia = (glosa) => {
    if (glosa?.metadata?.senha) return glosa.metadata.senha
    if (glosa?.senha) return glosa.senha
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.senha) {
      return guiasInfo[glosa.guia_tiss_id].senha
    }
    return ''
  }

  const getBeneficiario = (glosa) => {
    if (glosa?.metadata?.beneficiario) return glosa.metadata.beneficiario
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.beneficiario) {
      return guiasInfo[glosa.guia_tiss_id].beneficiario
    }
    return ''
  }

  // =============================================
  // LISTA DE ITENS INDIVIDUAIS (ITERANDO SOBRE METADATA.ITENS)
  // =============================================
  const itensIndividuais = useMemo(() => {
    const itens = []
    const glosasSemRecurso = glosas.filter(g => g.possui_recurso !== true)
    
    console.log(`📊 ${glosasSemRecurso.length} glosas disponíveis para recurso`)
    
    const glosasComRecurso = new Set()
    recursosSalvos.forEach(r => {
      if (r.glosa_id) glosasComRecurso.add(r.glosa_id)
    })
    console.log(`📊 ${glosasComRecurso.size} glosas já com recurso`)

    for (const glosa of glosasSemRecurso) {
      if (glosasComRecurso.has(glosa.id)) {
        console.log(`⏭️ Pulando glosa ${glosa.id} (já tem recurso)`)
        continue
      }

      const numeroGuia = getNumeroGuia(glosa)
      const guiaInfo = glosa?.guia_tiss_id ? guiasInfo[glosa.guia_tiss_id] : null
      const senha = getSenhaGuia(glosa)
      const beneficiario = getBeneficiario(glosa)
      
      let itensDoMetadata = []
      if (glosa.metadata && glosa.metadata.itens && Array.isArray(glosa.metadata.itens)) {
        itensDoMetadata = glosa.metadata.itens
      } else if (guiaInfo && guiaInfo.itens && guiaInfo.itens.length > 0) {
        itensDoMetadata = guiaInfo.itens
      }
      
      console.log(`📋 Glosa ${glosa.id} tem ${itensDoMetadata.length} itens no metadata`)

      if (itensDoMetadata.length === 0) {
        const valorGlosa = glosa.valor || 0
        const seqItem = glosa.sequencial_item || '0'
        const idUnico = `${glosa.id}_${seqItem}`
        
        if (!itens.find(i => i.id === idUnico)) {
          itens.push({
            id: idUnico,
            glosaId: glosa.id,
            glosa: glosa,
            numeroGuia: numeroGuia,
            numeroGuiaOperadora: glosa?.metadata?.numero_guia_operadora || guiaInfo?.numeroOperadora || '',
            senha: senha,
            beneficiario: beneficiario,
            dataGuia: guiaInfo?.dataInicio || '',
            sequencial_item: seqItem,
            codigo_procedimento: glosa?.metadata?.codigo_procedimento || '',
            descricao_procedimento: glosa.descricao || '',
            data_realizacao: glosa.data_identificacao || '',
            codigo_tabela: glosa?.metadata?.codigo_tabela || '00',
            grau_participacao: glosa?.metadata?.grau_participacao || '00',
            valor: valorGlosa,
            valor_informado: glosa.valor_informado || valorGlosa,
            valor_processado: glosa.valor_processado || valorGlosa,
            codigo_glosa: glosa.codigo_glosa || '',
            descricao_glosa: glosa.descricao || '',
            valor_recursado: formById[idUnico]?.valor_recursado ?? valorGlosa,
            justificativa: formById[idUnico]?.justificativa || '',
            selected: selectedMap[idUnico] || false
          })
        }
        continue
      }

      for (const item of itensDoMetadata) {
        const valorGlosa = item.valor_glosa || glosa.valor || 0
        const seqItem = item.sequencial_item || '0'
        const idUnico = `${glosa.id}_${seqItem}`
        
        if (itens.find(i => i.id === idUnico)) {
          console.warn(`⚠️ Item duplicado detectado: ${idUnico}, pulando`)
          continue
        }
        
        const recursoExistente = recursosSalvos.find(r => 
          r.glosa_id === glosa.id && 
          r.metadata?.sequencial_item === String(seqItem)
        )
        if (recursoExistente) {
          console.log(`⏭️ Pulando item ${seqItem} da glosa ${glosa.id} (já tem recurso)`)
          continue
        }
        
        const descricaoProc = item.descricao_procedimento || glosa.descricao || ''
        const codigoProc = item.codigo_procedimento || glosa?.metadata?.codigo_procedimento || ''
        const dataRealizacao = item.data_realizacao || glosa.data_identificacao || ''
        const codigoTabela = item.codigo_tabela || glosa?.metadata?.codigo_tabela || '00'
        const grauParticipacao = item.grau_participacao || glosa?.metadata?.grau_participacao || '00'
        
        itens.push({
          id: idUnico,
          glosaId: glosa.id,
          glosa: glosa,
          numeroGuia: numeroGuia,
          numeroGuiaOperadora: glosa?.metadata?.numero_guia_operadora || guiaInfo?.numeroOperadora || '',
          senha: senha,
          beneficiario: beneficiario,
          dataGuia: guiaInfo?.dataInicio || '',
          sequencial_item: seqItem,
          codigo_procedimento: codigoProc,
          descricao_procedimento: descricaoProc,
          data_realizacao: dataRealizacao,
          codigo_tabela: codigoTabela,
          grau_participacao: grauParticipacao,
          valor: valorGlosa,
          valor_informado: item.valor_informado || glosa.valor_informado || valorGlosa,
          valor_processado: item.valor_processado || glosa.valor_processado || valorGlosa,
          codigo_glosa: item.codigo_glosa || glosa.codigo_glosa || '',
          descricao_glosa: glosa.descricao || '',
          valor_recursado: formById[idUnico]?.valor_recursado ?? valorGlosa,
          justificativa: formById[idUnico]?.justificativa || '',
          selected: selectedMap[idUnico] || false
        })
      }
    }
    
    console.log(`📊 ${itens.length} itens individuais montados`)
    return itens
  }, [glosas, guiasInfo, formById, selectedMap, recursosSalvos])

  // =============================================
  // ITENS FILTRADOS (para aplicar justificativa)
  // =============================================
  const itensFiltrados = useMemo(() => {
    return itensIndividuais.filter(item => {
      const matchSearch = !searchTerm || 
        item.numeroGuia?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.beneficiario?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.descricao_procedimento?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.codigo_procedimento?.includes(searchTerm) ||
        item.codigo_glosa?.includes(searchTerm)
      
      const matchCodigo = !filterCodigoGlosa || item.codigo_glosa === filterCodigoGlosa
      
      return matchSearch && matchCodigo
    })
  }, [itensIndividuais, searchTerm, filterCodigoGlosa])

  // Agrupar itens filtrados por guia para exibição
  const guiasAgrupadas = useMemo(() => {
    const grupos = {}
    itensFiltrados.forEach(item => {
      const chave = item.numeroGuia || 'SEM_GUIA'
      if (!grupos[chave]) {
        grupos[chave] = {
          numeroGuia: item.numeroGuia,
          numeroGuiaOperadora: item.numeroGuiaOperadora,
          senha: item.senha,
          beneficiario: item.beneficiario,
          dataGuia: item.dataGuia,
          itens: []
        }
      }
      grupos[chave].itens.push(item)
    })
    return grupos
  }, [itensFiltrados])

  // Totais
  const totalSelecionadas = useMemo(() => {
    return itensIndividuais.filter(item => selectedMap[item.id]).length
  }, [itensIndividuais, selectedMap])

  const totalRecursar = useMemo(() => {
    let total = 0
    for (const item of itensIndividuais) {
      if (selectedMap[item.id]) {
        const valor = Number(formById[item.id]?.valor_recursado ?? item.valor ?? 0)
        total += (Number.isFinite(valor) ? valor : 0)
      }
    }
    return total
  }, [itensIndividuais, selectedMap, formById])

  const totalGlosa = useMemo(() => {
    return itensIndividuais
      .filter(item => selectedMap[item.id])
      .reduce((sum, item) => sum + (item.valor || 0), 0)
  }, [itensIndividuais, selectedMap])

  const codigosGlosaUnicos = useMemo(() => {
    const codigos = new Set()
    itensIndividuais.forEach(item => {
      if (item.codigo_glosa) codigos.add(item.codigo_glosa)
    })
    return Array.from(codigos).sort()
  }, [itensIndividuais])

  // Handlers
  const toggleSelecionarTodos = (checked) => {
    const next = { ...selectedMap }
    for (const item of itensFiltrados) {
      next[item.id] = checked
    }
    setSelectedMap(next)
  }

  const toggleSelecionarItem = (itemId, checked) => {
    setSelectedMap(prev => ({ ...prev, [itemId]: checked }))
  }

  const toggleExpandirGuia = (numeroGuia) => {
    setGuiasExpandidas(prev => ({ ...prev, [numeroGuia]: !prev[numeroGuia] }))
  }

  const expandirTodasGuias = () => {
    const todas = {}
    Object.keys(guiasAgrupadas).forEach(g => { todas[g] = true })
    setGuiasExpandidas(todas)
  }

  const recolherTodasGuias = () => {
    setGuiasExpandidas({})
  }

  // =============================================
  // JUSTIFICATIVA E PROTOCOLO EM MASSA
  // =============================================
  const aplicarJustificativaEmMassa = () => {
    if (!massJustificativa.trim()) {
      notify.warning('Digite uma justificativa antes de aplicar')
      return
    }
    
    let itensAlvo = []
    if (modoAplicacao === 'filtrados') {
      itensAlvo = itensFiltrados
    } else {
      itensAlvo = itensIndividuais.filter(item => selectedMap[item.id])
    }
    
    if (itensAlvo.length === 0) {
      notify.warning('Nenhum item para aplicar a justificativa')
      return
    }
    
    const next = { ...formById }
    for (const item of itensAlvo) {
      next[item.id] = {
        ...next[item.id],
        justificativa: massJustificativa
      }
    }
    setFormById(next)
    notify.success(`Justificativa aplicada a ${itensAlvo.length} item(ns)`)
  }

  // =============================================
  // ITENS SELECIONADOS COM PROTOCOLO
  // =============================================
  const itensSelecionados = () => {
    const selecionados = []
    for (const item of itensIndividuais) {
      if (selectedMap[item.id]) {
        const valorRecursado = Number(formById[item.id]?.valor_recursado ?? item.valor ?? 0)
        if (valorRecursado > 0) {
          selecionados.push({
            glosa: item.glosa,
            valor: valorRecursado,
            justificativa: (formById[item.id]?.justificativa || '').trim(),
            numeroGuia: item.numeroGuia,
            senha: item.senha,
            sequencial_item: item.sequencial_item,
            codigo_procedimento: item.codigo_procedimento,
            descricao_procedimento: item.descricao_procedimento,
            data_realizacao: item.data_realizacao,
            codigo_tabela: item.codigo_tabela,
            grau_participacao: item.grau_participacao,
            codigo_glosa: item.codigo_glosa,
            protocolo: massProtocolo.trim() || null // NOVO: protocolo em massa
          })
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

    // Verificar se o protocolo foi preenchido (opcional, mas recomendado)
    if (!massProtocolo.trim()) {
      const confirmar = window.confirm('Nenhum protocolo informado. Deseja continuar sem protocolo?')
      if (!confirmar) return
    }

    const semJustificativa = selecionadas.filter((item) => !item.justificativa)
    if (semJustificativa.length > 0) {
      const confirmar = window.confirm(`${semJustificativa.length} item(ns) sem justificativa. Deseja continuar assim mesmo?`)
      if (!confirmar) return
    }
    
    await onSubmit(selecionadas, null, massProtocolo.trim() || null) // Passa o protocolo para o pai
    
    setSelectedMap({})
    setFormById({})
    setMassProtocolo('') // Limpa o protocolo após salvar
    if (onRefresh) onRefresh()
  }

  const handleBaixarXml = async () => {
    if (recursosSalvos.length === 0) {
      notify.error('Nenhum recurso registrado para gerar o XML.')
      return
    }
    
    const recursosData = recursosSalvos.map(recurso => ({
      numeroGuia: recurso.metadata?.numero_guia_origem || recurso.numeroGuia || '',
      senha: recurso.metadata?.senha || '',
      sequencial: recurso.metadata?.sequencial_item || '1',
      codigo_procedimento: recurso.metadata?.codigo_procedimento || '',
      descricao_procedimento: recurso.metadata?.descricao_procedimento || recurso.descricao || '',
      data_realizacao: recurso.metadata?.data_realizacao || new Date().toISOString().split('T')[0],
      codigo_glosa: recurso.codigo_glosa || recurso.metadata?.cod_glosa || '',
      valor_recursado: recurso.valor_solicitado || recurso.valor || 0,
      justificativa: recurso.justificativa || '',
      codigo_tabela: recurso.metadata?.codigo_tabela || '00',
      grau_participacao: recurso.metadata?.grau_participacao || '00',
      protocolo: recurso.numero_protocolo || ''
    }))
    
    if (recursosData.length === 0) {
      notify.error('Dados dos recursos não encontrados.')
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
  const totalItens = itensIndividuais.length
  const totalGuias = Object.keys(guiasAgrupadas).length

  if (totalItens === 0) {
    return (
      <div className="bg-white rounded-lg border mb-4 p-6 text-center">
        <div className="flex flex-col items-center gap-2">
          <FileText className="w-8 h-8 text-gray-300" />
          <p className="text-sm text-gray-500">Nenhuma glosa disponível para recurso.</p>
          <p className="text-xs text-gray-400">Todas as glosas já foram recursadas ou não há glosas pendentes.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg border mb-4 overflow-hidden shadow-sm">
      <button 
        type="button" 
        onClick={() => setExpanded((v) => !v)} 
        className="w-full px-5 py-3 bg-gradient-to-r from-indigo-50 to-purple-50 border-b flex items-center justify-between hover:bg-gradient-to-r hover:from-indigo-100 hover:to-purple-100 transition"
      >
        <div className="text-left">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            Recursos em Lote
            <span className="ml-2 text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
              {totalGuias} guia(s) | {totalItens} itens
            </span>
          </h3>
          <p className="text-xs text-gray-600 mt-0.5">
            Selecione os itens, preencha a justificativa e o protocolo (opcional), e registre em lote.
          </p>
        </div>
        {expanded ? <ChevronDown className="w-5 h-5 text-gray-500" /> : <ChevronRight className="w-5 h-5 text-gray-500" />}
      </button>

      {expanded && (
        <div className="p-4 space-y-4">
          {/* Barra de Ferramentas */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button 
                type="button" 
                onClick={() => toggleSelecionarTodos(true)} 
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center gap-1 transition"
              >
                <CheckSquare className="w-3.5 h-3.5 text-green-600" />
                Selecionar Todos (filtrados)
              </button>
              <button 
                type="button" 
                onClick={() => toggleSelecionarTodos(false)} 
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center gap-1 transition"
              >
                <Square className="w-3.5 h-3.5 text-gray-500" />
                Desmarcar Todos
              </button>
              <button 
                type="button" 
                onClick={expandirTodasGuias} 
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center gap-1 transition"
              >
                <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                Expandir Guias
              </button>
              <button 
                type="button" 
                onClick={recolherTodasGuias} 
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center gap-1 transition"
              >
                <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
                Recolher Guias
              </button>
            </div>
            <div className="text-sm flex items-center gap-3">
              <span className="text-gray-600">Selecionados: </span>
              <strong className="text-indigo-600">{totalSelecionadas}</strong>
              <span className="text-gray-600 ml-3">Valor Total: </span>
              <strong className="text-green-600">
                R$ {totalRecursar.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </strong>
            </div>
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap items-center gap-3 bg-gray-50 p-3 rounded-lg">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Buscar por guia, beneficiário, procedimento, código..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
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
            <span className="text-xs text-gray-400">
              {totalGuias} guia(s) | {itensFiltrados.length} item(ns) visíveis
            </span>
          </div>

          {/* Bloco de Justificativa e Protocolo em Massa */}
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Lado esquerdo: Justificativa */}
              <div>
                <label className="text-xs font-medium text-amber-800 mb-1 block">📝 Justificativa em massa</label>
                <textarea 
                  value={massJustificativa} 
                  onChange={(e) => setMassJustificativa(e.target.value)} 
                  className="w-full border border-amber-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none" 
                  rows={2} 
                  placeholder="Digite a justificativa para aplicar..."
                />
              </div>
              {/* Lado direito: Protocolo em massa + Ações */}
              <div>
                <label className="text-xs font-medium text-amber-800 mb-1 block flex items-center gap-2">
                  <Hash className="w-3.5 h-3.5" /> Protocolo em massa (opcional)
                  <span className="text-[10px] text-gray-500 font-normal">(adicione após enviar XML para operadora)</span>
                </label>
                <div className="flex items-start gap-2">
                  <input
                    type="text"
                    value={massProtocolo}
                    onChange={(e) => setMassProtocolo(e.target.value.toUpperCase())}
                    placeholder="Ex: PROTO-2024-001 ou REC12345678"
                    className="flex-1 border border-amber-300 rounded-lg px-3 py-1.5 text-sm font-mono focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  />
                  <div className="flex flex-col gap-1 shrink-0">
                    <select
                      value={modoAplicacao}
                      onChange={(e) => setModoAplicacao(e.target.value)}
                      className="text-xs border rounded px-2 py-1 bg-white"
                    >
                      <option value="selecionados">Apenas selecionados ({totalSelecionadas})</option>
                      <option value="filtrados">Todos os filtrados ({itensFiltrados.length})</option>
                    </select>
                    <button 
                      type="button" 
                      onClick={aplicarJustificativaEmMassa} 
                      className="px-4 py-1 text-sm rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition flex items-center gap-2 disabled:opacity-50"
                      disabled={
                        (modoAplicacao === 'selecionados' && totalSelecionadas === 0) ||
                        (modoAplicacao === 'filtrados' && itensFiltrados.length === 0)
                      }
                    >
                      <Send className="w-3.5 h-3.5" />
                      Aplicar Justificativa
                    </button>
                  </div>
                </div>
                <div className="mt-1 text-xs text-amber-700 flex items-center gap-2">
                  <span>
                    {modoAplicacao === 'selecionados' 
                      ? `Aplicará a justificativa nos ${totalSelecionadas} item(ns) selecionados.` 
                      : `Aplicará a justificativa em todos os ${itensFiltrados.length} item(ns) visíveis (ignorando seleção).`}
                  </span>
                  {massProtocolo && (
                    <span className="text-green-600 font-medium flex items-center gap-1">
                      <FileCheck className="w-3 h-3" />
                      Protocolo: {massProtocolo}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ============================================= */}
          {/* GUIAS AGRUPADAS COM ITENS INDIVIDUAIS */}
          {/* ============================================= */}
          <div className="space-y-3">
            {Object.keys(guiasAgrupadas).length === 0 ? (
              <div className="border rounded-lg p-8 text-center text-gray-500 bg-gray-50">
                Nenhum item encontrado com os filtros aplicados.
              </div>
            ) : (
              Object.entries(guiasAgrupadas).map(([numeroGuia, guia]) => {
                const isGuiaExpandida = guiasExpandidas[numeroGuia] !== false
                const itensSelecionadosNaGuia = guia.itens.filter(i => selectedMap[i.id]).length
                const totalValorGuia = guia.itens.reduce((sum, i) => sum + (i.valor || 0), 0)
                const totalRecursarGuia = guia.itens
                  .filter(i => selectedMap[i.id])
                  .reduce((sum, i) => sum + Number(formById[i.id]?.valor_recursado ?? i.valor ?? 0), 0)
                
                return (
                  <div key={numeroGuia} className="border rounded-lg overflow-hidden bg-white shadow-sm">
                    <button
                      type="button"
                      onClick={() => toggleExpandirGuia(numeroGuia)}
                      className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100 border-b flex items-center justify-between transition text-left"
                    >
                      <div className="flex items-center gap-3 flex-1">
                        {isGuiaExpandida ? (
                          <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        )}
                        <div className="flex items-center gap-2 flex-1">
                          <span className="font-mono text-sm font-bold text-indigo-700">
                            {numeroGuia}
                          </span>
                          {guia.numeroGuiaOperadora && (
                            <span className="text-xs text-gray-500">
                              (Operadora: {guia.numeroGuiaOperadora})
                            </span>
                          )}
                          {guia.senha && (
                            <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                              Senha: {guia.senha}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-4 text-xs text-gray-600">
                          {guia.beneficiario && (
                            <span className="max-w-[150px] truncate" title={guia.beneficiario}>
                              👤 {guia.beneficiario}
                            </span>
                          )}
                          {guia.dataGuia && (
                            <span>{formatarData(guia.dataGuia)}</span>
                          )}
                          <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                            {guia.itens.length} item(s)
                          </span>
                          {itensSelecionadosNaGuia > 0 && (
                            <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
                              {itensSelecionadosNaGuia} selec.
                            </span>
                          )}
                          <span className="font-mono text-red-600">
                            R$ {totalValorGuia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    </button>

                    {isGuiaExpandida && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 border-b">
                            <tr>
                              <th className="px-3 py-2 text-left w-10">
                                <input 
                                  type="checkbox" 
                                  checked={guia.itens.length > 0 && guia.itens.every(item => selectedMap[item.id])}
                                  onChange={(e) => {
                                    const checked = e.target.checked
                                    const next = { ...selectedMap }
                                    for (const item of guia.itens) {
                                      next[item.id] = checked
                                    }
                                    setSelectedMap(next)
                                  }}
                                  className="w-4 h-4 rounded border-gray-300"
                                />
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-12">Seq</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Cód. Proc</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Descrição</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-24">Data</th>
                              <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase w-24">Valor Glosa</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-28">Cód. Glosa</th>
                              <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase w-28">Valor Recursar</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase min-w-[200px]">Justificativa</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {guia.itens.map((item) => {
                              const isSelected = !!selectedMap[item.id]
                              const valorRecursado = formById[item.id]?.valor_recursado ?? item.valor ?? 0
                              const justificativa = formById[item.id]?.justificativa ?? ''
                              
                              return (
                                <tr 
                                  key={item.id} 
                                  className={`${isSelected ? 'bg-green-50/60' : 'hover:bg-gray-50'} transition`}
                                >
                                  <td className="px-3 py-2">
                                    <input 
                                      type="checkbox" 
                                      checked={isSelected}
                                      onChange={(e) => toggleSelecionarItem(item.id, e.target.checked)}
                                      className="w-4 h-4 rounded border-gray-300"
                                    />
                                  </td>
                                  <td className="px-3 py-2 text-center text-xs text-gray-500">
                                    {item.sequencial_item}
                                  </td>
                                  <td className="px-3 py-2 text-xs font-mono text-gray-600">
                                    {item.codigo_procedimento || '-'}
                                  </td>
                                  <td className="px-3 py-2 text-xs text-gray-700 max-w-[200px] truncate" title={item.descricao_procedimento}>
                                    {item.descricao_procedimento || '-'}
                                    <div className="text-[10px] text-gray-400">
                                      Tab: {item.codigo_tabela} | Grau: {item.grau_participacao}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2 text-xs text-gray-500">
                                    {formatarData(item.data_realizacao)}
                                  </td>
                                  <td className="px-3 py-2 text-right text-xs font-medium text-red-600">
                                    R$ {item.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </td>
                                  <td className="px-3 py-2">
                                    {item.codigo_glosa && (
                                      <span 
                                        className="inline-flex items-center gap-1 text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-full cursor-help"
                                        title={item.descricao_glosa || `Código ${item.codigo_glosa}`}
                                      >
                                        <AlertCircle className="w-3 h-3" />
                                        {item.codigo_glosa}
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2">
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
                                      disabled={!isSelected}
                                      className={`w-24 px-2 py-1 border rounded text-right text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent ${
                                        !isSelected ? 'bg-gray-100 text-gray-400' : ''
                                      }`}
                                    />
                                  </td>
                                  <td className="px-3 py-2">
                                    <textarea 
                                      value={justificativa}
                                      onChange={(e) => setFormById((prev) => ({ 
                                        ...prev, 
                                        [item.id]: { 
                                          ...prev[item.id], 
                                          justificativa: e.target.value 
                                        } 
                                      }))}
                                      disabled={!isSelected}
                                      rows={2} 
                                      className={`w-full px-2 py-1 border rounded text-xs resize-y focus:ring-2 focus:ring-indigo-500 focus:border-transparent ${
                                        !isSelected ? 'bg-gray-100 text-gray-400' : ''
                                      }`}
                                      placeholder="Justificativa do recurso..."
                                    />
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                          <tfoot className="bg-gray-50 border-t">
                            <tr>
                              <td colSpan={5} className="px-3 py-2 text-right text-xs text-gray-500">
                                Total da guia:
                              </td>
                              <td className="px-3 py-2 text-right text-xs font-bold text-red-600">
                                R$ {totalValorGuia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </td>
                              <td colSpan={2} className="px-3 py-2 text-right text-xs font-bold text-green-600">
                                R$ {totalRecursarGuia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </td>
                              <td></td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>

          {/* Totais Gerais */}
          <div className="bg-gray-50 border rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-gray-600 space-y-1">
              <div><strong>{totalSelecionadas}</strong> item(ns) selecionado(s) de <strong>{totalItens}</strong> disponíveis</div>
              {itensSelecionados().filter(i => !i.justificativa).length > 0 && (
                <div className="text-amber-600">
                  ⚠️ {itensSelecionados().filter(i => !i.justificativa).length} item(ns) sem justificativa
                </div>
              )}
              {massProtocolo && (
                <div className="text-green-600">
                  <FileCheck className="w-3 h-3 inline mr-1" />
                  Protocolo aplicado: <strong>{massProtocolo}</strong>
                </div>
              )}
            </div>
            <div className="flex gap-4 text-sm">
              <div className="text-right">
                <div className="text-xs text-gray-500">Valor Total Glosa</div>
                <div className="font-mono font-bold text-red-600">R$ {totalGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-gray-500">Total a Recursar</div>
                <div className="font-mono font-bold text-green-600 text-lg">R$ {totalRecursar.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
              </div>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex items-center justify-between gap-3 pt-2 border-t">
            <div>
              {hasRecursosSalvos && (
                <button 
                  type="button" 
                  onClick={handleBaixarXml} 
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Baixar XML (Recursos Salvos)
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
                {submitting ? 'Salvando...' : `Registrar ${totalSelecionadas} recurso(s)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
