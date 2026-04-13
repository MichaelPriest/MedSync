import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  ChevronLeft, FileText, DollarSign, AlertCircle, 
  TrendingUp, CheckCircle, PieChart, Download, Calendar,
  Building2, CreditCard, Hash, Clock, FileCode, Receipt,
  BarChart3, TrendingDown, Wallet, Package
} from 'lucide-react'

export default function ResumoConciliacao() {
  const { id } = useParams()
  const [loading, setLoading] = useState(true)
  const [conciliacao, setConciliacao] = useState(null)
  const [stats, setStats] = useState({
    glosas: { count: 0, valor: 0, pendentes: 0, deferidas: 0, emRecurso: 0 },
    recursos: { count: 0, valor: 0, abertos: 0, deferidos: 0, indeferidos: 0 },
    guias: { count: 0, comGlosa: 0, conciliadas: 0, pendentes: 0 }
  })

  useEffect(() => {
    carregarDados()
  }, [id])

  const carregarDados = async () => {
    try {
      // Conciliação
      const { data: conc } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      setConciliacao(conc)

      // Glosas
      const { data: glosas } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
      
      const glosasValor = (glosas || []).reduce((sum, g) => sum + (g.valor || 0), 0)
      const glosasPendentes = (glosas || []).filter(g => g.status === 'pendente').length
      const glosasDeferidas = (glosas || []).filter(g => g.status === 'deferida').length
      const glosasEmRecurso = (glosas || []).filter(g => g.status === 'em_recurso').length
      
      // Recursos
      const { data: recursos } = await supabase
        .from('recursos')
        .select('*')
        .eq('conciliacao_id', id)
      
      const recursosValor = (recursos || []).reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
      const recursosAbertos = (recursos || []).filter(r => r.status === 'aberto').length
      const recursosDeferidos = (recursos || []).filter(r => r.status === 'deferido').length
      const recursosIndeferidos = (recursos || []).filter(r => r.status === 'indeferido').length

      // Guias TISS
      const { data: guias } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
      
      const guiasComGlosa = (guias || []).filter(g => g.valor_glosa_guia > 0).length
      const guiasConciliadas = (guias || []).filter(g => g.status_conciliacao === 'conciliada').length
      const guiasPendentes = (guias || []).filter(g => !g.status_conciliacao || g.status_conciliacao === 'pendente').length

      setStats({
        glosas: { 
          count: glosas?.length || 0, 
          valor: glosasValor,
          pendentes: glosasPendentes,
          deferidas: glosasDeferidas,
          emRecurso: glosasEmRecurso
        },
        recursos: { 
          count: recursos?.length || 0, 
          valor: recursosValor,
          abertos: recursosAbertos,
          deferidos: recursosDeferidos,
          indeferidos: recursosIndeferidos
        },
        guias: {
          count: guias?.length || 0,
          comGlosa: guiasComGlosa,
          conciliadas: guiasConciliadas,
          pendentes: guiasPendentes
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
                R$ {conciliacao?.valor_cobrado?.toLocaleString('pt-BR')}
              </p>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4 border border-green-200">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="text-sm font-medium text-gray-700">Valor Pago</span>
              </div>
              <p className="text-2xl font-bold text-green-600">
                R$ {conciliacao?.valor_pago?.toLocaleString('pt-BR')}
              </p>
            </div>

            <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg p-4 border border-red-200">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-5 h-5 text-red-600" />
                <span className="text-sm font-medium text-gray-700">Valor Glosa</span>
              </div>
              <p className="text-2xl font-bold text-red-600">
                R$ {conciliacao?.valor_glosa?.toLocaleString('pt-BR')}
              </p>
              <p className="text-xs text-red-500 mt-1">Taxa: {taxaGlosa}%</p>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4 border border-purple-200">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-5 h-5 text-purple-600" />
                <span className="text-sm font-medium text-gray-700">Valor Recurso</span>
              </div>
              <p className="text-2xl font-bold text-purple-600">
                R$ {conciliacao?.valor_recurso?.toLocaleString('pt-BR')}
              </p>
              <p className="text-xs text-purple-500 mt-1">Taxa: {taxaRecurso}%</p>
            </div>

            <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4 border border-orange-200">
              <div className="flex items-center gap-2 mb-2">
                <Wallet className="w-5 h-5 text-orange-600" />
                <span className="text-sm font-medium text-gray-700">Saldo a Receber</span>
              </div>
              <p className="text-2xl font-bold text-orange-600">
                R$ {saldoReceber.toLocaleString('pt-BR')}
              </p>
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
                  <p className="font-medium">{conciliacao?.unidades?.nome}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Convênio</p>
                  <p className="font-medium">{conciliacao?.convenios?.nome}</p>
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
                  <p className="text-xs text-gray-500">Pagamento</p>
                  <p className="font-medium">
                    {conciliacao?.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Status</p>
                  <p className="font-medium capitalize">{conciliacao?.status}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Protocolo</p>
                  <p className="font-medium">{conciliacao?.protocolo || 'N/A'}</p>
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
                      <span className="font-medium">{conciliacao.metadata.nota_fiscal.protocolo}</span>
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
                <p className="text-sm text-gray-500 text-center py-4">
                  Nenhuma nota fiscal anexada
                </p>
              )}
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