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

export default function BatchRecursoModule({ glosas = [], conciliacao = null, onSubmit, submitting = false, recursosSalvos = [] }) {
  const [selectedMap, setSelectedMap] = useState({})
  const [formById, setFormById] = useState({})
  const [massJustificativa, setMassJustificativa] = useState('')
  const [expanded, setExpanded] = useState(true)
  const [guiasInfo, setGuiasInfo] = useState({})
  const [loadingGuias, setLoadingGuias] = useState(false)
  const [convenioInfo, setConvenioInfo] = useState({})
  const [unidadeInfo, setUnidadeInfo] = useState({})

  // Buscar informações do convênio e unidade
  useEffect(() => {
    const buscarInfoConvenio = async () => {
      if (conciliacao?.convenio_id) {
        try {
          const { data, error } = await supabase
            .from('convenios')
            .select('registro_ans, codigo_prestador')
            .eq('id', conciliacao.convenio_id)
            .single()
          
          if (!error && data) {
            setConvenioInfo({
              registroANS: data.registro_ans || '',
              codigoPrestador: data.codigo_prestador || ''
            })
          }
        } catch (error) {
          console.error('Erro ao buscar convênio:', error)
        }
      }
      
      if (conciliacao?.unidade_id) {
        try {
          const { data, error } = await supabase
            .from('unidades')
            .select('codigo_prestador')
            .eq('id', conciliacao.unidade_id)
            .single()
          
          if (!error && data) {
            setUnidadeInfo({
              codigoPrestador: data.codigo_prestador || ''
            })
          }
        } catch (error) {
          console.error('Erro ao buscar unidade:', error)
        }
      }
    }
    
    buscarInfoConvenio()
  }, [conciliacao])

  // Buscar informações completas das guias (incluindo itens)
  useEffect(() => {
    const guiasIds = [...new Set(glosas.filter(g => g.guia_tiss_id).map(g => g.guia_tiss_id))]
    if (guiasIds.length === 0) return

    const buscarGuias = async () => {
      setLoadingGuias(true)
      try {
        const { data, error } = await supabase
          .from('guias_tiss')
          .select('id, numero_guia_prestador, numero_guia_operadora, senha, itens')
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
                console.error('Erro ao parsear itens:', e)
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
    if (glosa?.guia_tiss_id) return glosa.guia_tiss_id.slice(0, 15)
    return '0000000000'
  }

  const getNumeroGuiaOperadora = (glosa) => {
    if (glosa?.metadata?.numero_guia_operadora) return glosa.metadata.numero_guia_operadora
    if (glosa?.numero_guia_operadora) return glosa.numero_guia_operadora
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.numeroOperadora) {
      return guiasInfo[glosa.guia_tiss_id].numeroOperadora
    }
    return ''
  }

  const getSenhaGuia = (glosa) => {
    if (glosa?.metadata?.senha) return glosa.metadata.senha
    if (glosa?.senha) return glosa.senha
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.senha) {
      return guiasInfo[glosa.guia_tiss_id].senha
    }
    return ''
  }

  const getItemDaGuia = (glosa) => {
    const guiaInfo = glosa?.guia_tiss_id ? guiasInfo[glosa.guia_tiss_id] : null
    if (!guiaInfo || !guiaInfo.itens || !Array.isArray(guiaInfo.itens) || guiaInfo.itens.length === 0) return null
    
    const itemEncontrado = guiaInfo.itens.find(item => 
      item.codigo_glosa === glosa.codigo_glosa || 
      item.sequencial_item === glosa.sequencial_item ||
      item.codigo_glosa === glosa.metadata?.codigo_ans
    )
    
    return itemEncontrado || guiaInfo.itens[0]
  }

  // Agrupar glosas por guia
  const glosasPorGuia = useMemo(() => {
    const grupos = new Map()
    
    glosas.forEach(glosa => {
      const numeroGuia = getNumeroGuia(glosa)
      if (!grupos.has(numeroGuia)) {
        grupos.set(numeroGuia, {
          numeroGuia,
          senha: getSenhaGuia(glosa),
          guiaId: glosa.guia_tiss_id,
          itens: [],
          totalInformado: 0,
          totalProcessado: 0,
          totalGlosa: 0
        })
      }
      const grupo = grupos.get(numeroGuia)
      const itemGuia = getItemDaGuia(glosa)
      
      const glosaEnriquecida = {
        ...glosa,
        codigo_procedimento: itemGuia?.codigo_procedimento || glosa.codigo_procedimento || '',
        descricao_procedimento: itemGuia?.descricao_procedimento || glosa.descricao || '',
        data_realizacao_item: itemGuia?.data_realizacao || glosa.data_identificacao,
        codigo_tabela: itemGuia?.codigo_tabela || '00',
        grau_participacao: itemGuia?.grau_participacao || '00',
        quantidade: itemGuia?.quantidade || 1,
        sequencial_item: itemGuia?.sequencial_item || glosa.sequencial_item || '1'
      }
      
      grupo.itens.push(glosaEnriquecida)
      grupo.totalInformado += (glosaEnriquecida.valor_informado || glosaEnriquecida.valor || 0)
      grupo.totalProcessado += (glosaEnriquecida.valor_processado || glosaEnriquecida.valor || 0)
      grupo.totalGlosa += (glosaEnriquecida.valor || 0)
    })
    
    return Array.from(grupos.values())
  }, [glosas, guiasInfo])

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

  const toggleSelecionarGuia = (guiaNumero, checked) => {
    const next = { ...selectedMap }
    const guia = glosasPorGuia.find(g => g.numeroGuia === guiaNumero)
    if (guia) {
      guia.itens.forEach(item => {
        next[item.id] = checked
      })
      setSelectedMap(next)
    }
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

  const itensSelecionados = () => {
    const selecionados = []
    for (const guia of glosasPorGuia) {
      for (const glosa of guia.itens) {
        if (selectedMap[glosa.id]) {
          selecionados.push({
            glosa: glosa,
            numeroGuia: guia.numeroGuia,
            senha: guia.senha,
            sequencial: glosa.sequencial_item || '1',
            codigo_procedimento: glosa.codigo_procedimento || '',
            descricao_procedimento: glosa.descricao_procedimento || glosa.descricao || '',
            data_realizacao: glosa.data_realizacao_item || glosa.data_identificacao || new Date().toISOString().split('T')[0],
            valor_informado: glosa.valor_informado || glosa.valor || 0,
            valor_processado: glosa.valor_processado || glosa.valor || 0,
            valor_glosa: glosa.valor || 0,
            codigo_glosa: glosa.codigo_glosa || '',
            descricao_glosa: CODIGOS_GLOSA_ANS[glosa.codigo_glosa] || glosa.descricao || '',
            valor_recursado: Number(formById[glosa.id]?.valor_recursado ?? glosa.valor ?? 0),
            justificativa: (formById[glosa.id]?.justificativa || '').trim(),
            codigo_tabela: glosa.codigo_tabela || '00',
            grau_participacao: glosa.grau_participacao || '00'
          })
        }
      }
    }
    return selecionados
  }

  const agruparPorGuia = (selecionados) => {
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
  }

  const gerarXmlRecurso = (recursosData) => {
    const agora = new Date()
    const data = agora.toISOString().slice(0, 10)
    const hora = agora.toTimeString().slice(0, 8)
    const sequencial = String(Date.now()).slice(-8)
    
    // Limpar caracteres especiais do número do lote (remover AMB/, AMB-, etc)
    let numeroLoteLimpo = (conciliacao?.numero_lote || 'LOTE').replace(/^[A-Z]+\//, '').replace(/^[A-Z]+-/, '').replace(/[^0-9]/g, '')
    if (!numeroLoteLimpo) numeroLoteLimpo = sequencial
    
    const valorTotal = recursosData.reduce((sum, item) => sum + (item.valor_recursado || 0), 0).toFixed(2)
    
    // Obter código do prestador (prioridade: unidade > convênio)
    const codigoPrestador = unidadeInfo.codigoPrestador || convenioInfo.codigoPrestador || '0000000'
    const registroANS = convenioInfo.registroANS || '0000000'
    
    const recursosAgrupados = agruparPorGuia(recursosData)
    
    const recursoGuiasXml = recursosAgrupados.map(guia => {
      const itensXml = guia.itens.map(item => `
          <itensGuia>
            <sequencialItem>${escapeXml(item.sequencial)}</sequencialItem>
            <dataInicio>${item.data_realizacao}</dataInicio>
            <procRecurso>
              <codigoTabela>${escapeXml(item.codigo_tabela || '00')}</codigoTabela>
              <codigoProcedimento>${escapeXml(item.codigo_procedimento || '00000000')}</codigoProcedimento>
              <descricaoProcedimento>${escapeXml(item.descricao_procedimento || item.descricao_glosa)}</descricaoProcedimento>
            </procRecurso>
            <grauParticipacao>${escapeXml(item.grau_participacao || '00')}</grauParticipacao>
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

    const xmlSemHash = `<?xml version="1.0" encoding="UTF-8"?>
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
        <numeroLote>${numeroLoteLimpo}</numeroLote>
        <numeroProtocolo>${sequencial}</numeroProtocolo>
        <opcaoRecurso>${recursoGuiasXml}
        </opcaoRecurso>
        <valorTotalRecursado>${valorTotal}</valorTotalRecursado>
        <dataRecurso>${data}</dataRecurso>
      </guiaRecursoGlosa>
    </recursoGlosa>
  </prestadorParaOperadora>
</mensagemTISS>`

    const hash = gerarHashMD5(xmlSemHash)
    
    const xmlCompleto = xmlSemHash.replace('</mensagemTISS>', `  <epilogo>\n    <hash>${hash}</hash>\n  </epilogo>\n</mensagemTISS>`)
    
    return { xml: xmlCompleto, data, totalItens: recursosData.length, totalGuias: recursosAgrupados.length, hash }
  }

  const handleBaixarXml = async () => {
    if (recursosSalvos.length === 0) {
      notify.error('Nenhum recurso registrado para gerar o XML. Primeiro registre os recursos clicando em "Registrar recursos em lote".')
      return
    }
    
    // Construir dados dos recursos salvos para o XML
    const recursosData = recursosSalvos.map(recurso => ({
      glosa: recurso,
      numeroGuia: recurso.numeroGuia || recurso.metadata?.numero_guia_origem || '',
      senha: recurso.senha || recurso.metadata?.senha || '',
      sequencial: recurso.sequencial_item || recurso.metadata?.sequencial_item || '1',
      codigo_procedimento: recurso.codigo_procedimento || recurso.metadata?.codigo_procedimento || '',
      descricao_procedimento: recurso.descricao_procedimento || recurso.metadata?.descricao_procedimento || recurso.descricao || '',
      data_realizacao: recurso.data_realizacao || recurso.metadata?.data_realizacao || new Date().toISOString().split('T')[0],
      valor_informado: recurso.valor_informado || recurso.valor || 0,
      valor_processado: recurso.valor_processado || recurso.valor || 0,
      valor_glosa: recurso.valor || 0,
      codigo_glosa: recurso.codigo_glosa || recurso.metadata?.cod_glosa || '',
      valor_recursado: recurso.valor_solicitado || recurso.valor || 0,
      justificativa: recurso.justificativa || recurso.metadata?.justificativa || '',
      codigo_tabela: recurso.codigo_tabela || recurso.metadata?.codigo_tabela || '00',
      grau_participacao: recurso.grau_participacao || recurso.metadata?.grau_participacao || '00'
    }))
    
    if (recursosData.length === 0) {
      notify.error('Dados dos recursos não encontrados para gerar o XML.')
      return
    }
    
    const { xml, data, totalItens, totalGuias } = gerarXmlRecurso(recursosData)
    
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
    
    await onSubmit(selecionadas, null)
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

          <div className="space-y-4">
            {glosasPorGuia.map((guia, guiaIndex) => {
              const guiaSelecionada = guia.itens.some(item => selectedMap[item.id])
              const totalInformadoGuia = guia.totalInformado
              const totalProcessadoGuia = guia.totalProcessado
              const totalGlosaGuia = guia.totalGlosa
              
              return (
                <div key={guiaIndex} className="border rounded-lg overflow-hidden shadow-sm">
                  <div className={`p-4 ${guiaSelecionada ? 'bg-green-50' : 'bg-gray-50'} border-b`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={guiaSelecionada}
                          onChange={(e) => toggleSelecionarGuia(guia.numeroGuia, e.target.checked)}
                          className="w-4 h-4 rounded border-gray-300"
                        />
                        <div>
                          <p className="font-semibold text-gray-900">Guia: {guia.numeroGuia}</p>
                          {guia.itens[0] && getNumeroGuiaOperadora(guia.itens[0]) && (
                            <p className="text-xs text-gray-500">Op: {getNumeroGuiaOperadora(guia.itens[0])}</p>
                          )}
                          <p className="text-xs text-gray-500 mt-1">{guia.itens.length} itens glosados</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">Valor total glosado: <span className="font-bold text-red-600">R$ {totalGlosaGuia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-4 gap-3 mt-4 pt-3 border-t border-gray-200">
                      <div className="text-center">
                        <p className="text-xs text-gray-500">Total de Itens</p>
                        <p className="text-lg font-bold text-gray-900">{guia.itens.length}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-gray-500">Valor Informado</p>
                        <p className="text-md font-semibold text-blue-600">R$ {totalInformadoGuia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-gray-500">Valor Processado</p>
                        <p className="text-md font-semibold text-cyan-600">R$ {totalProcessadoGuia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-gray-500">Valor Glosado</p>
                        <p className="text-md font-semibold text-red-600">R$ {totalGlosaGuia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-100">
                        <tr>
                          <th className="p-3 text-left w-12">Sel.</th>
                          <th className="p-3 text-left w-16">Seq</th>
                          <th className="p-3 text-left w-24">Código</th>
                          <th className="p-3 text-left min-w-[250px]">Descrição do Procedimento</th>
                          <th className="p-3 text-left w-28">Data</th>
                          <th className="p-3 text-right w-32">Valor Informado</th>
                          <th className="p-3 text-right w-32">Valor Processado</th>
                          <th className="p-3 text-right w-32">Valor Glosa</th>
                          <th className="p-3 text-left w-28">Cód. Glosa</th>
                          <th className="p-3 text-right w-36">Valor a Recursar</th>
                          <th className="p-3 text-left min-w-[260px]">Justificativa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {guia.itens.map((glosa, itemIndex) => {
                          const isSelected = !!selectedMap[glosa.id]
                          const valorRecursado = formById[glosa.id]?.valor_recursado ?? glosa.valor ?? 0
                          const justificativa = formById[glosa.id]?.justificativa ?? ''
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
                              <td className="p-3 text-center font-mono text-xs text-gray-600">
                                {glosa.sequencial_item || (itemIndex + 1)}
                              </td>
                              <td className="p-3 font-mono text-xs">
                                {glosa.codigo_procedimento || '-'}
                              </td>
                              <td className="p-3">
                                <div className="text-gray-700">{glosa.descricao_procedimento || glosa.descricao || '-'}</div>
                                <div className="text-xs text-gray-400 mt-1">
                                  Tabela: {glosa.codigo_tabela || '00'} | 
                                  Grau: {glosa.grau_participacao || '00'}
                                </div>
                              </td>
                              <td className="p-3 text-gray-500 text-xs">
                                {formatarData(glosa.data_realizacao_item || glosa.data_identificacao)}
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
                                <span className="inline-block px-2 py-0.5 bg-gray-200 rounded-full text-xs font-mono cursor-help group relative">
                                  {glosa.codigo_glosa || '-'}
                                  {glosa.codigo_glosa && CODIGOS_GLOSA_ANS[glosa.codigo_glosa] && (
                                    <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 hidden group-hover:block bg-gray-800 text-white text-xs rounded py-1 px-2 whitespace-nowrap z-10">
                                      {CODIGOS_GLOSA_ANS[glosa.codigo_glosa]}
                                    </span>
                                  )}
                                </span>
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
                        })}
                      </tbody>
                      <tfoot className="bg-gray-50 border-t">
                        <tr>
                          <td colSpan={5} className="p-3 text-right font-medium">TOTAIS:</td>
                          <td className="p-3 text-right text-blue-600 font-medium">
                            R$ {guia.totalInformado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right text-cyan-600 font-medium">
                            R$ {guia.totalProcessado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right text-red-600 font-bold">
                            R$ {guia.totalGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </td>
                          <td colSpan={3} className="p-3 text-right">
                            <span className="font-bold text-green-600">
                              Total a Recursar: R$ {guia.itens.reduce((sum, item) => sum + (selectedMap[item.id] ? (formById[item.id]?.valor_recursado ?? item.valor ?? 0) : 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )
            })}
          </div>

          {glosasPorGuia.length === 0 && (
            <div className="text-center py-8">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 text-gray-300" />
              <p className="text-gray-500">Nenhuma glosa disponível para recurso.</p>
            </div>
          )}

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
                {submitting ? 'Salvando...' : 'Registrar recursos em lote'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
