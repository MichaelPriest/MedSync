import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  ChevronLeft, FileText, DollarSign, AlertCircle, 
  TrendingUp, CheckCircle, PieChart, Download, Calendar,
  Building2, CreditCard, Hash, Clock, FileCode, Receipt,
  BarChart3, TrendingDown, Wallet, Package, HelpCircle
} from 'lucide-react'

// =============================================
// COMPONENTE: Tooltip
// =============================================
const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  
  return (
    <div className="relative inline-block">
      <span
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="cursor-help"
      >
        {children}
      </span>
      {show && (
        <div className="absolute z-50 px-2 py-1 text-xs text-white bg-gray-900 rounded shadow-lg -top-8 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -bottom-1 left-1/2 -translate-x-1/2"></div>
        </div>
      )}
    </div>
  )
}

export default function ResumoConciliacao() {
  const { id } = useParams()
  const [loading, setLoading] = useState(true)
  const [conciliacao, setConciliacao] = useState(null)
  const [guiasDetalhes, setGuiasDetalhes] = useState([])
  const [stats, setStats] = useState({
    glosas: { count: 0, valor: 0, pendentes: 0, deferidas: 0, emRecurso: 0 },
    recursos: { count: 0, valor: 0, abertos: 0, deferidos: 0, indeferidos: 0 },
    guias: { count: 0, comGlosa: 0, conciliadas: 0, pendentes: 0, valorTotal: 0 }
  })

  useEffect(() => {
    carregarDados()
  }, [id])

  const carregarDados = async () => {
    setLoading(true)
    try {
      // Conciliação
      const { data: conc, error: concError } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      
      if (concError) throw concError
      setConciliacao(conc)

      // Guias TISS com valores reais
      const { data: guias, error: guiasError } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
      
      if (guiasError) throw guiasError
      
      const guiasList = guias || []
      setGuiasDetalhes(guiasList)
      
      const guiasComGlosa = guiasList.filter(g => (g.valor_glosa_guia || 0) > 0).length
      const guiasConciliadas = guiasList.filter(g => g.status_conciliacao === 'conciliada' || (g.valor_pago_guia || 0) > 0).length
      const guiasPendentes = guiasList.filter(g => (!g.status_conciliacao || g.status_conciliacao === 'pendente') && (g.valor_glosa_guia || 0) === 0 && (!g.valor_pago_guia || g.valor_pago_guia === 0)).length
      const valorTotalGuias = guiasList.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)

      // Glosas
      const { data: glosas, error: glosasError } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
      
      if (glosasError) throw glosasError
      
      const glosasList = glosas || []
      const glosasValor = glosasList.reduce((sum, g) => sum + (g.valor || 0), 0)
      const glosasPendentes = glosasList.filter(g => g.status === 'pendente').length
      const glosasDeferidas = glosasList.filter(g => g.status === 'deferida').length
      const glosasEmRecurso = glosasList.filter(g => g.status === 'em_recurso').length
      
      // Recursos
      const { data: recursos, error: recursosError } = await supabase
        .from('recursos')
        .select('*')
        .eq('conciliacao_id', id)
      
      if (recursosError) throw recursosError
      
      const recursosList = recursos || []
      const recursosValor = recursosList.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
      const recursosAbertos = recursosList.filter(r => r.status === 'aberto').length
      const recursosDeferidos = recursosList.filter(r => r.status === 'deferido').length
      const recursosIndeferidos = recursosList.filter(r => r.status === 'indeferido').length

      setStats({
        glosas: { 
          count: glosasList.length, 
          valor: glosasValor,
          pendentes: glosasPendentes,
          deferidas: glosasDeferidas,
          emRecurso: glosasEmRecurso
        },
        recursos: { 
          count: recursosList.length, 
          valor: recursosValor,
          abertos: recursosAbertos,
          deferidos: recursosDeferidos,
          indeferidos: recursosIndeferidos
        },
        guias: {
          count: guiasList.length,
          comGlosa: guiasComGlosa,
          conciliadas: guiasConciliadas,
          pendentes: guiasPendentes,
          valorTotal: valorTotalGuias
        }
      })
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleExportar = () => {
    const dados = {
      conciliacao: conciliacao?.numero_lote,
      unidade: conciliacao?.unidades?.nome,
      convenio: conciliacao?.convenios?.nome,
      valor_cobrado: conciliacao?.valor_cobrado,
      valor_pago: conciliacao?.valor_pago,
      valor_glosa: conciliacao?.valor_glosa,
      valor_recurso: conciliacao?.valor_recurso,
      total_glosas: stats.glosas.valor,
      total_recursos: stats.recursos.valor,
      guias_total: stats.guias.count,
      guias_com_glosa: stats.guias.comGlosa,
      guias_conciliadas: stats.guias.conciliadas,
      data_exportacao: new Date().toISOString()
    }
    
    const csv = Object.entries(dados).map(([key, value]) => `"${key}","${value}"`).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `resumo_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  const valorLiquido = (conciliacao?.valor_cobrado || 0) - (conciliacao?.valor_glosa || 0)
  const saldoReceber = (conciliacao?.valor_cobrado || 0) - (conciliacao?.valor_pago || 0)
  const taxaGlosa = conciliacao?.valor_cobrado > 0 
    ? ((conciliacao?.valor_glosa || 0) / conciliacao.valor_cobrado * 100).toFixed(2) 
    : 0
  const taxaRecurso = conciliacao?.valor_glosa > 0
    ? ((conciliacao?.valor_recurso || 0) / conciliacao.valor_glosa * 100).toFixed(2)
    : 0
  const taxaRecuperacao = conciliacao?.valor_glosa > 0
    ? ((conciliacao?.valor_recurso || 0) / conciliacao.valor_glosa * 100).toFixed(2)
    : 0

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                Resumo Estatístico
              </h1>
              <p className="text-sm text-gray-600">
                Conciliação: {conciliacao?.numero_lote} • {conciliacao?.unidades?.nome} • {conciliacao?.convenios?.nome}
              </p>
            </div>
          </div>
          <button
            onClick={handleExportar}
            className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Exportar
          </button>
        </div>
      </div>

      <div className="p-4">
        <div className="max-w-6xl mx-auto">
          {/* Cards de Valores Principais */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4 border border-blue-200">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="w-5 h-5 text-blue-600" />
                <span className="text-sm font-medium text-gray-700">Valor Cobrado</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                R$ {conciliacao?.valor_cobrado?.toLocaleString('pt-BR') || '0,00'}
              </p>
              <p className="text-xs text-gray-500 mt-1">Total faturado</p>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4 border border-green-200">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="text-sm font-medium text-gray-700">Valor Pago</span>
              </div>
              <p className="text-2xl font-bold text-green-600">
                R$ {conciliacao?.valor_pago?.toLocaleString('pt-BR') || '0,00'}
              </p>
              <p className="text-xs text-gray-500 mt-1">Total recebido</p>
            </div>

            <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg p-4 border border-red-200">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-5 h-5 text-red-600" />
                <span className="text-sm font-medium text-gray-700">Valor Glosa</span>
              </div>
              <p className="text-2xl font-bold text-red-600">
                R$ {conciliacao?.valor_glosa?.toLocaleString('pt-BR') || '0,00'}
              </p>
              <div className="flex items-center gap-1 mt-1">
                <p className="text-xs text-red-500">Taxa: {taxaGlosa}%</p>
                <Tooltip content="Percentual do valor cobrado que foi glosado">
                  <HelpCircle className="w-3 h-3 text-gray-400" />
                </Tooltip>
              </div>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4 border border-purple-200">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-5 h-5 text-purple-600" />
                <span className="text-sm font-medium text-gray-700">Valor Recurso</span>
              </div>
              <p className="text-2xl font-bold text-purple-600">
                R$ {conciliacao?.valor_recurso?.toLocaleString('pt-BR') || '0,00'}
              </p>
              <div className="flex items-center gap-1 mt-1">
                <p className="text-xs text-purple-500">Recuperação: {taxaRecuperacao}%</p>
                <Tooltip content="Percentual do valor glosado que foi recuperado via recurso">
                  <HelpCircle className="w-3 h-3 text-gray-400" />
                </Tooltip>
              </div>
            </div>

            <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4 border border-orange-200">
              <div className="flex items-center gap-2 mb-2">
                <Wallet className="w-5 h-5 text-orange-600" />
                <span className="text-sm font-medium text-gray-700">Saldo a Receber</span>
              </div>
              <p className="text-2xl font-bold text-orange-600">
                R$ {Math.max(0, saldoReceber).toLocaleString('pt-BR')}
              </p>
              <p className="text-xs text-gray-500 mt-1">Aguardando pagamento</p>
            </div>
          </div>

          {/* Detalhes em Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Glosas */}
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                <FileText className="w-4 h-4 text-blue-600" />
                Glosas ({stats.glosas.count})
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between py-1.5 border-b text-sm">
                  <span className="text-gray-600">Valor total glosado</span>
                  <span className="font-medium text-red-600">R$ {stats.glosas.valor.toLocaleString('pt-BR')}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b text-sm">
                  <span className="text-gray-600">Pendentes</span>
                  <span className="font-medium text-yellow-600">{stats.glosas.pendentes}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b text-sm">
                  <span className="text-gray-600">Deferidas</span>
                  <span className="font-medium text-green-600">{stats.glosas.deferidas}</span>
                </div>
                <div className="flex justify-between py-1.5 text-sm">
                  <span className="text-gray-600">Em Recurso</span>
                  <span className="font-medium text-blue-600">{stats.glosas.emRecurso}</span>
                </div>
              </div>
            </div>

            {/* Recursos */}
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                <PieChart className="w-4 h-4 text-purple-600" />
                Recursos ({stats.recursos.count})
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between py-1.5 border-b text-sm">
                  <span className="text-gray-600">Valor em recurso</span>
                  <span className="font-medium text-purple-600">R$ {stats.recursos.valor.toLocaleString('pt-BR')}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b text-sm">
                  <span className="text-gray-600">Abertos</span>
                  <span className="font-medium text-yellow-600">{stats.recursos.abertos}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b text-sm">
                  <span className="text-gray-600">Deferidos</span>
                  <span className="font-medium text-green-600">{stats.recursos.deferidos}</span>
                </div>
                <div className="flex justify-between py-1.5 text-sm">
                  <span className="text-gray-600">Indeferidos</span>
                  <span className="font-medium text-red-600">{stats.recursos.indeferidos}</span>
                </div>
              </div>
            </div>

            {/* Guias TISS */}
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                <FileCode className="w-4 h-4 text-green-600" />
                Guias TISS ({stats.guias.count})
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between py-1.5 border-b text-sm">
                  <span className="text-gray-600">Total de guias</span>
                  <span className="font-medium">{stats.guias.count}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b text-sm">
                  <span className="text-gray-600">Com glosa</span>
                  <span className="font-medium text-red-600">{stats.guias.comGlosa}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b text-sm">
                  <span className="text-gray-600">Conciliadas</span>
                  <span className="font-medium text-green-600">{stats.guias.conciliadas}</span>
                </div>
                <div className="flex justify-between py-1.5 text-sm">
                  <span className="text-gray-600">Pendentes</span>
                  <span className="font-medium text-yellow-600">{stats.guias.pendentes}</span>
                </div>
                <div className="flex justify-between pt-2 border-t text-sm">
                  <span className="text-gray-600">Valor total das guias</span>
                  <span className="font-medium text-blue-600">R$ {stats.guias.valorTotal.toLocaleString('pt-BR')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Informações Gerais e Nota Fiscal */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
            {/* Informações Gerais */}
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                <Building2 className="w-4 h-4 text-blue-600" />
                Informações Gerais
              </h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-gray-500">Unidade</p>
                  <p className="font-medium">{conciliacao?.unidades?.nome || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Convênio</p>
                  <p className="font-medium">{conciliacao?.convenios?.nome || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Competência</p>
                  <p className="font-medium">
                    {conciliacao?.data_competencia ? new Date(conciliacao.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Processamento</p>
                  <p className="font-medium">
                    {conciliacao?.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Previsão Pagamento</p>
                  <p className="font-medium">
                    {conciliacao?.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Status</p>
                  <p className="font-medium capitalize">{conciliacao?.status || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Protocolo</p>
                  <p className="font-medium font-mono text-xs">{conciliacao?.protocolo || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Criado em</p>
                  <p className="font-medium">
                    {conciliacao?.created_at ? new Date(conciliacao.created_at).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
              </div>
            </div>

            {/* Nota Fiscal */}
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                <Receipt className="w-4 h-4 text-green-600" />
                Nota Fiscal
              </h3>
              {conciliacao?.metadata?.nota_fiscal ? (
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Número:</span>
                    <span className="font-medium">{conciliacao.metadata.nota_fiscal.numero || 'N/A'}</span>
                  </div>
                  {conciliacao.metadata.nota_fiscal.data_emissao && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Data Emissão:</span>
                      <span className="font-medium">
                        {new Date(conciliacao.metadata.nota_fiscal.data_emissao).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                  )}
                  {conciliacao.metadata.nota_fiscal.valor_total && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Valor Total:</span>
                      <span className="font-medium text-green-600">
                        R$ {parseFloat(conciliacao.metadata.nota_fiscal.valor_total).toLocaleString('pt-BR')}
                      </span>
                    </div>
                  )}
                  {conciliacao.metadata.nota_fiscal.protocolo && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Protocolo:</span>
                      <span className="font-medium font-mono text-xs">{conciliacao.metadata.nota_fiscal.protocolo}</span>
                    </div>
                  )}
                  {conciliacao.metadata.nota_fiscal.url_arquivo && (
                    <a 
                      href={conciliacao.metadata.nota_fiscal.url_arquivo} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-700 text-sm"
                    >
                      <FileText className="w-4 h-4" />
                      Visualizar PDF da Nota Fiscal
                    </a>
                  )}
                </div>
              ) : (
                <div className="text-center py-6">
                  <Receipt className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">Nenhuma nota fiscal anexada</p>
                </div>
              )}
            </div>
          </div>

          {/* Resumo Financeiro Detalhado */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
            {/* Resumo de Valores */}
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                <DollarSign className="w-4 h-4 text-blue-600" />
                Resumo Financeiro
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">Valor Cobrado</span>
                  <span className="font-medium">R$ {conciliacao?.valor_cobrado?.toLocaleString('pt-BR') || '0,00'}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">Valor Glosado</span>
                  <span className="font-medium text-red-600">- R$ {conciliacao?.valor_glosa?.toLocaleString('pt-BR') || '0,00'}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">Valor Líquido</span>
                  <span className="font-medium text-blue-600">R$ {Math.max(0, valorLiquido).toLocaleString('pt-BR')}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">Valor Pago</span>
                  <span className="font-medium text-green-600">R$ {conciliacao?.valor_pago?.toLocaleString('pt-BR') || '0,00'}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-600 font-medium">Saldo a Receber</span>
                  <span className="font-bold text-orange-600">R$ {Math.max(0, saldoReceber).toLocaleString('pt-BR')}</span>
                </div>
              </div>
            </div>

            {/* Taxas e Indicadores */}
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                <TrendingUp className="w-4 h-4 text-purple-600" />
                Indicadores
              </h3>
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Taxa de Glosa</span>
                    <span className="font-medium">{taxaGlosa}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-red-500 h-2 rounded-full transition-all"
                      style={{ width: `${Math.min(parseFloat(taxaGlosa), 100)}%` }}
                    ></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Taxa de Recuperação</span>
                    <span className="font-medium">{taxaRecuperacao}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-green-500 h-2 rounded-full transition-all"
                      style={{ width: `${Math.min(parseFloat(taxaRecuperacao), 100)}%` }}
                    ></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Eficiência de Pagamento</span>
                    <span className="font-medium">
                      {conciliacao?.valor_cobrado > 0 
                        ? ((conciliacao?.valor_pago || 0) / conciliacao.valor_cobrado * 100).toFixed(2)
                        : 0}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-500 h-2 rounded-full transition-all"
                      style={{ width: `${conciliacao?.valor_cobrado > 0 
                        ? Math.min(((conciliacao?.valor_pago || 0) / conciliacao.valor_cobrado * 100), 100)
                        : 0}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Observações */}
          {conciliacao?.observacoes && (
            <div className="mt-4 bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-2 text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-gray-600" />
                Observações
              </h3>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{conciliacao.observacoes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
