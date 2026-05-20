import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  DollarSign, FileText, AlertCircle, PieChart,
  Clock, TrendingUp, Calendar, Download, Eye,
  ChevronRight, Building2, CheckCircle, BarChart3,
  Upload, Filter, RefreshCw, TrendingDown, Wallet,
  CreditCard, FileWarning, Receipt, Hash, X, Edit,
  ExternalLink, List, Printer, Sparkles, Shield, Zap,
  ChevronDown
} from 'lucide-react'

// =============================================
// COMPONENTE: PeriodoFilterMelhorado
// =============================================
const PeriodoFilterMelhorado = ({ mesSelecionado, anoSelecionado, setMesSelecionado, setAnoSelecionado, onFilter }) => {
  const meses = [
    { value: 0, label: 'Janeiro' },
    { value: 1, label: 'Fevereiro' },
    { value: 2, label: 'Março' },
    { value: 3, label: 'Abril' },
    { value: 4, label: 'Maio' },
    { value: 5, label: 'Junho' },
    { value: 6, label: 'Julho' },
    { value: 7, label: 'Agosto' },
    { value: 8, label: 'Setembro' },
    { value: 9, label: 'Outubro' },
    { value: 10, label: 'Novembro' },
    { value: 11, label: 'Dezembro' }
  ]
  
  const anos = [2024, 2025, 2026, 2027, 2028]
  
  return (
    <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-xl border border-gray-200 shadow-sm">
      <div className="flex items-center gap-2 px-3">
        <Calendar className="w-4 h-4 text-sky-500" />
        <span className="text-sm font-medium text-gray-700">Período:</span>
      </div>
      
      <select
        value={mesSelecionado}
        onChange={(e) => setMesSelecionado(parseInt(e.target.value))}
        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
      >
        {meses.map(mes => (
          <option key={mes.value} value={mes.value}>{mes.label}</option>
        ))}
      </select>
      
      <select
        value={anoSelecionado}
        onChange={(e) => setAnoSelecionado(parseInt(e.target.value))}
        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
      >
        {anos.map(ano => (
          <option key={ano} value={ano}>{ano}</option>
        ))}
      </select>
      
      <button
        onClick={onFilter}
        className="px-4 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg text-sm hover:from-sky-600 hover:to-indigo-600 flex items-center gap-2 transition shadow-sm"
      >
        <Filter className="w-3 h-3" />
        Filtrar
      </button>
    </div>
  )
}

// =============================================
// COMPONENTE: QuickStatCard
// =============================================
const QuickStatCard = ({ title, value, subtitle, icon: Icon, color, onClick }) => {
  const gradients = {
    yellow: 'from-amber-500 to-orange-500',
    blue: 'from-sky-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    red: 'from-rose-500 to-red-500',
    purple: 'from-purple-500 to-indigo-500',
    orange: 'from-orange-500 to-amber-500',
    gray: 'from-gray-500 to-gray-600',
    indigo: 'from-indigo-500 to-purple-500',
    teal: 'from-teal-500 to-emerald-500'
  }
  
  const bgColors = {
    yellow: 'bg-amber-50',
    blue: 'bg-sky-50',
    green: 'bg-emerald-50',
    red: 'bg-rose-50',
    purple: 'bg-purple-50',
    orange: 'bg-orange-50',
    gray: 'bg-gray-50',
    indigo: 'bg-indigo-50',
    teal: 'bg-teal-50'
  }
  
  const gradient = gradients[color] || gradients.blue
  const bgColor = bgColors[color] || bgColors.blue

  return (
    <div 
      className={`${bgColor} rounded-xl p-5 cursor-pointer transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg border border-${color}-200`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
          <p className="text-xs text-gray-500 mt-1">{subtitle}</p>
        </div>
        <div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: SimpleBarChart
// =============================================
const SimpleBarChart = ({ data, title }) => {
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhum dado disponível para o período selecionado</p>
      </div>
    )
  }
  
  return (
    <div className="space-y-4">
      {data.map((item, index) => (
        <div key={index}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600 truncate max-w-[200px]">{item.nome}</span>
            <span className="font-semibold text-gray-900">
              R$ {(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2.5">
            <div 
              className="h-2.5 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-500"
              style={{ width: `${((item.valor || 0) / maxValue) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: UltimasConciliacoes
// =============================================
const UltimasConciliacoes = ({ data, onView }) => {
  const getStatusBadge = (status) => {
    const config = {
      conciliada: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200' },
      pendente: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200' },
      processada: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-200' },
      em_andamento: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-200' },
      cancelada: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-200' }
    }
    
    const labels = {
      conciliada: 'Conciliada',
      pendente: 'Pendente',
      processada: 'Processada',
      em_andamento: 'Em Andamento',
      cancelada: 'Cancelada'
    }
    
    const style = config[status] || { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-200' }
    
    return (
      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text} border ${style.border}`}>
        {labels[status] || status}
      </span>
    )
  }
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhuma conciliação encontrada</p>
      </div>
    )
  }
  
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-100">
            <th className="text-left py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">UNIDADE</th>
            <th className="text-left py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">CONVÊNIO</th>
            <th className="text-right py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">VALOR</th>
            <th className="text-center py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">STATUS</th>
            <th className="text-right py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">AÇÕES</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {data.map((item) => (
            <tr key={item.id} className="hover:bg-gray-50 transition-colors">
              <td className="py-3 px-3 text-sm font-medium text-gray-900">{item.unidades?.nome || 'N/A'}</td>
              <td className="py-3 px-3 text-sm text-gray-600">{item.convenios?.nome || 'N/A'}</td>
              <td className="py-3 px-3 text-sm text-right font-semibold text-gray-900">
                R$ {(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
              <td className="py-3 px-3 text-center">
                {getStatusBadge(item.status)}
              </td>
              <td className="py-3 px-3 text-right">
                <button 
                  onClick={() => onView && onView(item)}
                  className="p-1.5 text-sky-600 hover:text-sky-800 hover:bg-sky-50 rounded-lg transition"
                  title="Ver detalhes"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL: Dashboard
// =============================================
export default function Dashboard() {
  const navigate = useNavigate()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [mesSelecionado, setMesSelecionado] = useState(new Date().getMonth())
  const [anoSelecionado, setAnoSelecionado] = useState(new Date().getFullYear())
  
  const [conciliacoes, setConciliacoes] = useState([])
  const [conciliacoesPendentesData, setConciliacoesPendentesData] = useState([])
  const [conciliacoesSemProtocoloData, setConciliacoesSemProtocoloData] = useState([])
  const [conciliacoesSemNotaData, setConciliacoesSemNotaData] = useState([])
  const [todasGlosasData, setTodasGlosasData] = useState([])
  const [recursosData, setRecursosData] = useState([])
  
  const [stats, setStats] = useState({
    total_conciliado: 0,
    total_cobrado: 0,
    total_glosas: 0,
    total_recursos: 0,
    qtd_conciliacoes: 0,
    qtd_conciliacoes_pendentes: 0,
    qtd_conciliacoes_concluidas: 0,
    taxa_glosa: 0
  })
  
  const [quickStats, setQuickStats] = useState({
    glosas_abertas: 0,
    pagamentos_pendentes: 0,
    recursos_abertos: 0,
    notas_fiscais: 0,
    sem_protocolo: 0
  })
  
  const [conciliacoesRecentes, setConciliacoesRecentes] = useState([])
  const [glosasRecentes, setGlosasRecentes] = useState([])
  const [faturamentoConvenio, setFaturamentoConvenio] = useState([])
  const [faturamentoUnidade, setFaturamentoUnidade] = useState([])
  const [evolucaoMensal, setEvolucaoMensal] = useState([])

  // =============================================
  // FUNÇÕES DE PERÍODO
  // =============================================
  const getPeriodoData = () => {
    const inicio = new Date(anoSelecionado, mesSelecionado, 1)
    const fim = new Date(anoSelecionado, mesSelecionado + 1, 0)
    
    return {
      inicio: inicio.toISOString().split('T')[0],
      fim: fim.toISOString().split('T')[0]
    }
  }

  // =============================================
  // BUSCAR CONCILIAÇÕES POR PERÍODO
  // =============================================
  const buscarConciliacoesPorPeriodo = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
    let query = supabase
      .from('conciliacoes')
      .select(`
        id,
        numero_lote,
        valor_cobrado,
        valor_pago,
        valor_glosa,
        valor_recurso,
        data_competencia,
        data_processamento,
        data_pagamento,
        status,
        observacoes,
        protocolo,
        metadata,
        created_at,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .gte('data_competencia', inicio)
      .lte('data_competencia', fim)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) throw error
    return data || []
  }

  // =============================================
  // VERIFICAR SE TEM NOTA FISCAL
  // =============================================
  const temNotaFiscal = (conciliacao) => {
    const notaFiscal = conciliacao.metadata?.nota_fiscal
    
    if (!notaFiscal) return false
    
    // Verificar se tem número da nota
    if (notaFiscal.numero && typeof notaFiscal.numero === 'string' && notaFiscal.numero.trim() !== '') {
      return true
    }
    
    // Verificar se tem URL do arquivo
    if (notaFiscal.url_arquivo && typeof notaFiscal.url_arquivo === 'string' && notaFiscal.url_arquivo.trim() !== '') {
      return true
    }
    
    // Verificar se tem data de emissão
    if (notaFiscal.data_emissao && notaFiscal.data_emissao !== '') {
      return true
    }
    
    return false
  }

  // =============================================
  // BUSCAR NOTAS FISCAIS PENDENTES
  // =============================================
  const buscarNotasFiscaisPendentes = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const semNota = conciliacoesPeriodo.filter(conc => {
      // Apenas conciliações processadas ou conciliadas
      if (!['processada', 'conciliada'].includes(conc.status)) return false
      return !temNotaFiscal(conc)
    })
    
    return semNota
  }

  // =============================================
  // BUSCAR REGISTROS SEM PROTOCOLO
  // =============================================
  const buscarSemProtocolo = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const semProtocolo = conciliacoesPeriodo.filter(conc => {
      return !conc.protocolo || conc.protocolo.trim() === ''
    })
    
    return semProtocolo
  }

  // =============================================
  // BUSCAR STATS
  // =============================================
  const buscarStats = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const total_cobrado = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
    const total_conciliado = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_pago || 0), 0)
    const total_glosas = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_glosa || 0), 0)
    const qtd_conciliacoes = conciliacoesPeriodo.length
    const qtd_conciliacoes_pendentes = conciliacoesPeriodo.filter(c => c.status === 'pendente').length
    const qtd_conciliacoes_concluidas = conciliacoesPeriodo.filter(c => c.status === 'conciliada').length
    const taxa_glosa = total_cobrado > 0 ? (total_glosas / total_cobrado) * 100 : 0
    
    return {
      total_conciliado,
      total_cobrado,
      total_glosas,
      total_recursos: 0,
      qtd_conciliacoes,
      qtd_conciliacoes_pendentes,
      qtd_conciliacoes_concluidas,
      taxa_glosa: taxa_glosa.toFixed(1)
    }
  }

  // =============================================
  // BUSCAR FATURAMENTO POR CONVÊNIO
  // =============================================
  const buscarFaturamentoPorConvenio = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const conveniosMap = new Map()
    conciliacoesPeriodo.forEach(item => {
      const nome = item.convenios?.nome || 'Outros'
      const valor = item.valor_cobrado || 0
      conveniosMap.set(nome, (conveniosMap.get(nome) || 0) + valor)
    })
    
    return Array.from(conveniosMap.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5)
  }

  // =============================================
  // BUSCAR FATURAMENTO POR UNIDADE
  // =============================================
  const buscarFaturamentoPorUnidade = async (tenantId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, null)
    
    const unidadesMap = new Map()
    conciliacoesPeriodo.forEach(item => {
      if (item.unidade_id && item.unidades) {
        const nome = item.unidades.nome || 'N/A'
        const valor = item.valor_cobrado || 0
        unidadesMap.set(nome, (unidadesMap.get(nome) || 0) + valor)
      }
    })
    
    const resultado = Array.from(unidadesMap.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
    
    console.log('📊 Faturamento por Unidade:', resultado)
    return resultado
  }

  // =============================================
  // BUSCAR EVOLUÇÃO MENSAL
  // =============================================
  const buscarEvolucaoMensal = async (tenantId, unidadeId) => {
    // Buscar últimos 6 meses
    const meses = []
    const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
    
    for (let i = 5; i >= 0; i--) {
      const data = new Date(anoSelecionado, mesSelecionado - i, 1)
      const ano = data.getFullYear()
      const mes = data.getMonth()
      
      if (mes >= 0) {
        const inicio = new Date(ano, mes, 1).toISOString().split('T')[0]
        const fim = new Date(ano, mes + 1, 0).toISOString().split('T')[0]
        
        let query = supabase
          .from('conciliacoes')
          .select('valor_cobrado')
          .eq('tenant_id', tenantId)
          .gte('data_competencia', inicio)
          .lte('data_competencia', fim)
        
        if (unidadeId) {
          query = query.eq('unidade_id', unidadeId)
        }
        
        const { data: conciliacoesMes } = await query
        const total = (conciliacoesMes || []).reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
        
        meses.push({
          mes: `${mesesNomes[mes]}/${ano.toString().slice(-2)}`,
          valor: total
        })
      }
    }
    
    return meses
  }

  // =============================================
  // BUSCAR CONCILIAÇÕES PENDENTES
  // =============================================
  const buscarConciliacoesPendentes = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return conciliacoesPeriodo.filter(c => ['pendente', 'processada'].includes(c.status))
  }

  // =============================================
  // BUSCAR GLOSAS
  // =============================================
  const buscarGlosasRecentes = async (tenantId, unidadeId, limit = 10) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('glosas')
        .select(`
          id,
          valor,
          descricao,
          codigo_glosa,
          status,
          created_at,
          conciliacao_id,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', tenantId)
        .gte('created_at', inicio)
        .lte('created_at', fim)
        .order('created_at', { ascending: false })
        .limit(limit)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar glosas recentes:', error)
      return []
    }
  }

  // =============================================
  // BUSCAR TODAS GLOSAS PENDENTES
  // =============================================
  const buscarTodasGlosas = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('glosas')
        .select('id, valor, status, created_at')
        .eq('tenant_id', tenantId)
        .eq('status', 'pendente')
        .gte('created_at', inicio)
        .lte('created_at', fim)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar todas glosas:', error)
      return []
    }
  }

  // =============================================
  // BUSCAR RECURSOS
  // =============================================
  const buscarRecursos = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('recursos')
        .select('id, valor_solicitado, status, created_at')
        .eq('tenant_id', tenantId)
        .in('status', ['aberto', 'em_analise'])
        .gte('created_at', inicio)
        .lte('created_at', fim)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar recursos:', error)
      return []
    }
  }

  // =============================================
  // CARREGAR DADOS
  // =============================================
  const carregarDados = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual.id
      const unidadeId = unidadeAtual?.id

      console.log('📅 Período selecionado:', getPeriodoData())
      
      const [
        conciliacoesData,
        statsData,
        conciliacoesPendentes,
        notasFiscaisPendentes,
        semProtocolo,
        fatConv,
        fatUnid,
        evolucao,
        glosasRecentesData,
        todasGlosas,
        recursosAbertos
      ] = await Promise.all([
        buscarConciliacoesPorPeriodo(tenantId, unidadeId),
        buscarStats(tenantId, unidadeId),
        buscarConciliacoesPendentes(tenantId, unidadeId),
        buscarNotasFiscaisPendentes(tenantId, unidadeId),
        buscarSemProtocolo(tenantId, unidadeId),
        buscarFaturamentoPorConvenio(tenantId, unidadeId),
        buscarFaturamentoPorUnidade(tenantId),
        buscarEvolucaoMensal(tenantId, unidadeId),
        buscarGlosasRecentes(tenantId, unidadeId, 10),
        buscarTodasGlosas(tenantId, unidadeId),
        buscarRecursos(tenantId, unidadeId)
      ])

      console.log('📊 Faturamento por Unidade (detalhado):', fatUnid)
      console.log('📝 Notas Fiscais Pendentes:', notasFiscaisPendentes.length)
      console.log('🔍 Conciliações sem Protocolo:', semProtocolo.length)

      if (statsData) setStats(statsData)
      
      const quickStatsCalculated = {
        glosas_abertas: todasGlosas.length,
        pagamentos_pendentes: conciliacoesPendentes.filter(c => c.status === 'pendente').length,
        recursos_abertos: recursosAbertos.length,
        notas_fiscais: notasFiscaisPendentes.length,
        sem_protocolo: semProtocolo.length
      }
      
      setQuickStats(quickStatsCalculated)
      
      setConciliacoes(conciliacoesData)
      setConciliacoesRecentes(conciliacoesData.slice(0, 5))
      setGlosasRecentes(glosasRecentesData)
      setFaturamentoConvenio(fatConv)
      setFaturamentoUnidade(fatUnid)
      setEvolucaoMensal(evolucao)
      
      setConciliacoesPendentesData(conciliacoesPendentes)
      setConciliacoesSemProtocoloData(semProtocolo)
      setConciliacoesSemNotaData(notasFiscaisPendentes)
      setTodasGlosasData(todasGlosas)
      setRecursosData(recursosAbertos)

    } catch (error) {
      console.error('Erro ao carregar dados:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantAtual?.id) {
      carregarDados()
    }
  }, [tenantAtual, unidadeAtual, mesSelecionado, anoSelecionado])

  const saldoReceber = (stats.total_cobrado || 0) - (stats.total_conciliado || 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-sky-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Carregando dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 lg:p-8 bg-gradient-to-br from-gray-50 to-gray-100 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              Dashboard Financeiro
              <Sparkles className="w-6 h-6 text-amber-500" />
            </h1>
            <p className="text-gray-600 mt-1">
              {tenantAtual?.nome || 'Grupo Hospitalar'} • 
              {unidadeAtual ? unidadeAtual.nome : `${unidades.length} unidade${unidades.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={carregarDados}
              className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm"
              title="Atualizar dados"
            >
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Filtro de Período */}
      <div className="mb-6">
        <PeriodoFilterMelhorado 
          mesSelecionado={mesSelecionado}
          anoSelecionado={anoSelecionado}
          setMesSelecionado={setMesSelecionado}
          setAnoSelecionado={setAnoSelecionado}
          onFilter={carregarDados}
        />
      </div>

      {/* Quick Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <QuickStatCard
          title="Glosas em Aberto"
          value={quickStats.glosas_abertas}
          subtitle="pendentes"
          icon={AlertCircle}
          color="yellow"
        />
        <QuickStatCard
          title="Pagamentos Pendentes"
          value={quickStats.pagamentos_pendentes}
          subtitle="em aberto"
          icon={CreditCard}
          color="orange"
        />
        <QuickStatCard
          title="Recursos em Aberto"
          value={quickStats.recursos_abertos}
          subtitle="aguardando"
          icon={FileWarning}
          color="purple"
        />
        <QuickStatCard
          title="Notas Fiscais"
          value={quickStats.notas_fiscais}
          subtitle="para emissão"
          icon={Receipt}
          color="blue"
          onClick={() => {
            if (conciliacoesSemNotaData.length > 0) {
              navigate(`/conciliacao/upload-nota-fiscal/${conciliacoesSemNotaData[0]?.id}`)
            }
          }}
        />
        <QuickStatCard
          title="Sem Protocolos"
          value={quickStats.sem_protocolo}
          subtitle="registros"
          icon={Hash}
          color="gray"
          onClick={() => {
            if (conciliacoesSemProtocoloData.length > 0) {
              navigate(`/conciliacao/upload-protocolo/${conciliacoesSemProtocoloData[0]?.id}`)
            }
          }}
        />
      </div>

      {/* Resumo Financeiro */}
      <div className="bg-gradient-to-r from-sky-600 to-indigo-700 rounded-2xl shadow-lg p-6 mb-6 text-white">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <p className="text-sky-100 text-sm mb-1">Saldo a Receber</p>
            <p className="text-3xl font-bold">
              R$ {saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {stats.total_cobrado > 0 ? ((saldoReceber / stats.total_cobrado) * 100).toFixed(1) : 0}% do total faturado
            </p>
          </div>
          <div>
            <p className="text-sky-100 text-sm mb-1">Total Faturado no Período</p>
            <p className="text-2xl font-semibold">
              R$ {(stats.total_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {stats.qtd_conciliacoes} conciliações no período
            </p>
          </div>
          <div className="flex items-center justify-end">
            <div className="text-right">
              <p className="text-sky-100 text-sm mb-1">Taxa de Glosa</p>
              <p className="text-2xl font-bold">{stats.taxa_glosa}%</p>
              <p className="text-sky-200 text-xs mt-1">R$ {(stats.total_glosas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em glosas</p>
            </div>
          </div>
        </div>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Convênio</h3>
            <span className="text-xs text-gray-500">
              {meses[mesSelecionado]?.label}/{anoSelecionado}
            </span>
          </div>
          <SimpleBarChart data={faturamentoConvenio} />
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Unidade</h3>
            <span className="text-xs text-gray-500">
              {meses[mesSelecionado]?.label}/{anoSelecionado}
            </span>
          </div>
          <SimpleBarChart data={faturamentoUnidade} />
        </div>
      </div>

      {/* Últimas Conciliações */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Conciliações do Período</h3>
          <button 
            onClick={() => navigate('/conciliacao')}
            className="text-sm text-sky-600 hover:text-sky-700 flex items-center gap-1 font-medium"
          >
            Ver todas <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <UltimasConciliacoes 
          data={conciliacoesRecentes} 
          onView={(item) => navigate(`/conciliacao/detalhes/${item.id}`)}
        />
      </div>

      {/* Notas Fiscais Pendentes - Lista detalhada */}
      {conciliacoesSemNotaData.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-amber-500" />
              Notas Fiscais Pendentes
              <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs">
                {conciliacoesSemNotaData.length}
              </span>
            </h3>
          </div>
          <div className="space-y-3">
            {conciliacoesSemNotaData.map((conc) => (
              <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
                <div>
                  <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                  <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                  <p className="text-xs text-gray-400">
                    Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-gray-700 mb-2">
                    R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <button 
                    onClick={() => navigate(`/conciliacao/upload-nota-fiscal/${conc.id}`)}
                    className="text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-600 hover:to-indigo-600 transition shadow-sm"
                  >
                    Adicionar Nota Fiscal
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Registros sem Protocolo */}
      {conciliacoesSemProtocoloData.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Hash className="w-5 h-5 text-gray-500" />
              Registros sem Protocolo
              <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-xs">
                {conciliacoesSemProtocoloData.length}
              </span>
            </h3>
          </div>
          <div className="space-y-3">
            {conciliacoesSemProtocoloData.map((conc) => (
              <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
                <div>
                  <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                  <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                  <p className="text-xs text-gray-400">
                    Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-gray-700 mb-2">
                    R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <button 
                    onClick={() => navigate(`/conciliacao/upload-protocolo/${conc.id}`)}
                    className="text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-600 hover:to-indigo-600 transition shadow-sm"
                  >
                    Adicionar Protocolo
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  DollarSign, FileText, AlertCircle, PieChart,
  Clock, TrendingUp, Calendar, Download, Eye,
  ChevronRight, Building2, CheckCircle, BarChart3,
  Upload, Filter, RefreshCw, TrendingDown, Wallet,
  CreditCard, FileWarning, Receipt, Hash, X, Edit,
  ExternalLink, List, Printer, Sparkles, Shield, Zap,
  ChevronDown, HelpCircle, Info, Award, Star, Users,
  Settings, LogOut, Menu, Home, Search, Bell, Mail,
  Phone, MapPin, Globe, Link2, Unlink, Copy, Share2,
  Archive, Trash2, Plus, Save, Loader, ImageIcon,
  QrCode, Fingerprint, Key, Lock, Unlock, Check,
  Circle, AlertTriangle, ThumbsUp, ThumbsDown
} from 'lucide-react'

// =============================================
// CONSTANTES
// =============================================
const meses = [
  { value: 0, label: 'Janeiro' },
  { value: 1, label: 'Fevereiro' },
  { value: 2, label: 'Março' },
  { value: 3, label: 'Abril' },
  { value: 4, label: 'Maio' },
  { value: 5, label: 'Junho' },
  { value: 6, label: 'Julho' },
  { value: 7, label: 'Agosto' },
  { value: 8, label: 'Setembro' },
  { value: 9, label: 'Outubro' },
  { value: 10, label: 'Novembro' },
  { value: 11, label: 'Dezembro' }
]

// =============================================
// COMPONENTE: PeriodoFilterMelhorado (COM ANOS DINÂMICOS)
// =============================================
const PeriodoFilterMelhorado = ({ mesSelecionado, anoSelecionado, setMesSelecionado, setAnoSelecionado, onFilter, anosDisponiveis, loadingAnos }) => {
  return (
    <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-xl border border-gray-200 shadow-sm">
      <div className="flex items-center gap-2 px-3">
        <Calendar className="w-4 h-4 text-sky-500" />
        <span className="text-sm font-medium text-gray-700">Período:</span>
      </div>
      
      <select
        value={mesSelecionado}
        onChange={(e) => setMesSelecionado(parseInt(e.target.value))}
        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
      >
        {meses.map(mes => (
          <option key={mes.value} value={mes.value}>{mes.label}</option>
        ))}
      </select>
      
      <select
        value={anoSelecionado}
        onChange={(e) => setAnoSelecionado(parseInt(e.target.value))}
        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
        disabled={loadingAnos}
      >
        {loadingAnos ? (
          <option value="">Carregando...</option>
        ) : (
          anosDisponiveis.map(ano => (
            <option key={ano} value={ano}>{ano}</option>
          ))
        )}
      </select>
      
      <button
        onClick={onFilter}
        className="px-4 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg text-sm hover:from-sky-600 hover:to-indigo-600 flex items-center gap-2 transition shadow-sm"
      >
        <Filter className="w-3 h-3" />
        Filtrar
      </button>
    </div>
  )
}

// =============================================
// COMPONENTE: QuickStatCard
// =============================================
const QuickStatCard = ({ title, value, subtitle, icon: Icon, color, onClick }) => {
  const gradients = {
    yellow: 'from-amber-500 to-orange-500',
    blue: 'from-sky-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    red: 'from-rose-500 to-red-500',
    purple: 'from-purple-500 to-indigo-500',
    orange: 'from-orange-500 to-amber-500',
    gray: 'from-gray-500 to-gray-600',
    indigo: 'from-indigo-500 to-purple-500',
    teal: 'from-teal-500 to-emerald-500'
  }
  
  const bgColors = {
    yellow: 'bg-amber-50',
    blue: 'bg-sky-50',
    green: 'bg-emerald-50',
    red: 'bg-rose-50',
    purple: 'bg-purple-50',
    orange: 'bg-orange-50',
    gray: 'bg-gray-50',
    indigo: 'bg-indigo-50',
    teal: 'bg-teal-50'
  }
  
  const gradient = gradients[color] || gradients.blue
  const bgColor = bgColors[color] || bgColors.blue

  return (
    <div 
      className={`${bgColor} rounded-xl p-5 cursor-pointer transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg border border-${color}-200`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
          <p className="text-xs text-gray-500 mt-1">{subtitle}</p>
        </div>
        <div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: MetricCard
// =============================================
const MetricCard = ({ title, value, icon: Icon, color, change, prefix = '', suffix = '' }) => {
  const gradients = {
    blue: 'from-sky-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    yellow: 'from-amber-500 to-orange-500',
    red: 'from-rose-500 to-red-500',
    purple: 'from-purple-500 to-indigo-500',
    indigo: 'from-indigo-500 to-purple-500',
    orange: 'from-orange-500 to-amber-500',
    teal: 'from-teal-500 to-emerald-500'
  }
  
  const gradient = gradients[color] || gradients.blue

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {change !== undefined && (
          <span className={`text-xs font-medium flex items-center gap-1 ${change > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {change > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {change > 0 ? '+' : ''}{change}%
          </span>
        )}
      </div>
      <h3 className="text-sm font-medium text-gray-500">{title}</h3>
      <p className="text-2xl font-bold text-gray-900 mt-1">
        {prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}{suffix}
      </p>
    </div>
  )
}

// =============================================
// COMPONENTE: SimpleBarChart
// =============================================
const SimpleBarChart = ({ data, title }) => {
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhum dado disponível para o período selecionado</p>
      </div>
    )
  }
  
  return (
    <div className="space-y-4">
      {data.map((item, index) => (
        <div key={index}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600 truncate max-w-[200px]">{item.nome}</span>
            <span className="font-semibold text-gray-900">
              R$ {(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2.5">
            <div 
              className="h-2.5 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-500"
              style={{ width: `${((item.valor || 0) / maxValue) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: LineChart
// =============================================
const LineChart = ({ data }) => {
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  const points = data.map((item, index) => {
    const x = (index / (data.length - 1 || 1)) * 100
    const y = 100 - ((item.valor || 0) / maxValue) * 100
    return `${x},${y}`
  }).join(' ')
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhum dado disponível para o período</p>
      </div>
    )
  }
  
  return (
    <div className="relative h-48">
      <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line x1="0" y1="0" x2="100" y2="0" stroke="#e5e7eb" strokeWidth="0.5" />
        <line x1="0" y1="25" x2="100" y2="25" stroke="#e5e7eb" strokeWidth="0.5" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="#e5e7eb" strokeWidth="0.5" />
        <line x1="0" y1="75" x2="100" y2="75" stroke="#e5e7eb" strokeWidth="0.5" />
        <line x1="0" y1="100" x2="100" y2="100" stroke="#e5e7eb" strokeWidth="0.5" />
        
        <polygon
          fill="url(#gradient)"
          points={`0,100 ${points} 100,100`}
          opacity="0.3"
        />
        
        <polyline
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2.5"
          points={points}
          className="stroke-sky-500"
        />
        
        {data.map((item, index) => {
          const x = (index / (data.length - 1 || 1)) * 100
          const y = 100 - ((item.valor || 0) / maxValue) * 100
          return (
            <g key={index}>
              <circle
                cx={x}
                cy={y}
                r="3"
                fill="#3b82f6"
                className="fill-sky-500 hover:r-5 transition-all cursor-pointer"
              />
              <title>{`${item.mes}: R$ ${item.valor.toLocaleString('pt-BR')}`}</title>
            </g>
          )
        })}
        
        <defs>
          <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      <div className="flex justify-between mt-3 text-xs text-gray-500">
        {data.map((item, index) => (
          <span key={index} className="font-medium">{item.mes}</span>
        ))}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: UltimasConciliacoes
// =============================================
const UltimasConciliacoes = ({ data, onView }) => {
  const getStatusBadge = (status) => {
    const config = {
      conciliada: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200' },
      pendente: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200' },
      processada: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-200' },
      em_andamento: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-200' },
      cancelada: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-200' }
    }
    
    const labels = {
      conciliada: 'Conciliada',
      pendente: 'Pendente',
      processada: 'Processada',
      em_andamento: 'Em Andamento',
      cancelada: 'Cancelada'
    }
    
    const style = config[status] || { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-200' }
    
    return (
      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text} border ${style.border}`}>
        {labels[status] || status}
      </span>
    )
  }
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhuma conciliação encontrada</p>
      </div>
    )
  }
  
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-100">
            <th className="text-left py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">UNIDADE</th>
            <th className="text-left py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">CONVÊNIO</th>
            <th className="text-right py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">VALOR</th>
            <th className="text-center py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">STATUS</th>
            <th className="text-right py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">AÇÕES</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {data.map((item) => (
            <tr key={item.id} className="hover:bg-gray-50 transition-colors">
              <td className="py-3 px-3 text-sm font-medium text-gray-900">{item.unidades?.nome || 'N/A'}</td>
              <td className="py-3 px-3 text-sm text-gray-600">{item.convenios?.nome || 'N/A'}</td>
              <td className="py-3 px-3 text-sm text-right font-semibold text-gray-900">
                R$ {(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
              <td className="py-3 px-3 text-center">
                {getStatusBadge(item.status)}
              </td>
              <td className="py-3 px-3 text-right">
                <button 
                  onClick={() => onView && onView(item)}
                  className="p-1.5 text-sky-600 hover:text-sky-800 hover:bg-sky-50 rounded-lg transition"
                  title="Ver detalhes"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// =============================================
// COMPONENTE: GlosasRecentes
// =============================================
const GlosasRecentes = ({ data, onViewGlosa }) => {
  const getStatusBadge = (status) => {
    const config = {
      pendente: { bg: 'bg-amber-100', text: 'text-amber-700' },
      em_recurso: { bg: 'bg-sky-100', text: 'text-sky-700' },
      deferida: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
      indeferida: { bg: 'bg-rose-100', text: 'text-rose-700' },
      cancelada: { bg: 'bg-gray-100', text: 'text-gray-700' }
    }
    
    const labels = {
      pendente: 'Pendente',
      em_recurso: 'Em Recurso',
      deferida: 'Deferida',
      indeferida: 'Indeferida',
      cancelada: 'Cancelada'
    }
    
    const style = config[status] || { bg: 'bg-gray-100', text: 'text-gray-700' }
    
    return (
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
        {labels[status] || status}
      </span>
    )
  }

  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhuma glosa encontrada</p>
      </div>
    )
  }

  return (
    <div className="space-y-3 max-h-[500px] overflow-y-auto">
      {data.slice(0, 10).map((glosa) => (
        <div 
          key={glosa.id} 
          className="border border-gray-100 rounded-xl p-3 hover:bg-gray-50 cursor-pointer transition-all"
          onClick={() => onViewGlosa && onViewGlosa(glosa)}
        >
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-medium text-gray-900">{glosa.unidades?.nome || 'N/A'}</span>
                <span className="text-xs text-gray-400">•</span>
                <span className="text-xs text-gray-500">{glosa.convenios?.nome || 'N/A'}</span>
              </div>
              <p className="text-sm text-gray-600 line-clamp-1">{glosa.descricao || glosa.motivo || 'Sem descrição'}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs text-gray-400">Cód: {glosa.codigo_glosa || 'N/A'}</span>
                {getStatusBadge(glosa.status)}
              </div>
            </div>
            <div className="text-right ml-3">
              <p className="font-semibold text-rose-600">
                R$ {(glosa.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                {new Date(glosa.created_at).toLocaleDateString('pt-BR')}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL: Dashboard
// =============================================
export default function Dashboard() {
  const navigate = useNavigate()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [loadingAnos, setLoadingAnos] = useState(true)
  const [anosDisponiveis, setAnosDisponiveis] = useState([])
  const [mesSelecionado, setMesSelecionado] = useState(new Date().getMonth())
  const [anoSelecionado, setAnoSelecionado] = useState(new Date().getFullYear())
  
  const [conciliacoes, setConciliacoes] = useState([])
  const [conciliacoesPendentesData, setConciliacoesPendentesData] = useState([])
  const [conciliacoesSemProtocoloData, setConciliacoesSemProtocoloData] = useState([])
  const [conciliacoesSemNotaData, setConciliacoesSemNotaData] = useState([])
  const [todasGlosasData, setTodasGlosasData] = useState([])
  const [recursosData, setRecursosData] = useState([])
  
  const [stats, setStats] = useState({
    total_conciliado: 0,
    total_cobrado: 0,
    total_glosas: 0,
    total_recursos: 0,
    qtd_conciliacoes: 0,
    qtd_conciliacoes_pendentes: 0,
    qtd_conciliacoes_concluidas: 0,
    taxa_glosa: 0
  })
  
  const [quickStats, setQuickStats] = useState({
    glosas_abertas: 0,
    pagamentos_pendentes: 0,
    recursos_abertos: 0,
    notas_fiscais: 0,
    sem_protocolo: 0
  })
  
  const [conciliacoesRecentes, setConciliacoesRecentes] = useState([])
  const [glosasRecentes, setGlosasRecentes] = useState([])
  const [faturamentoConvenio, setFaturamentoConvenio] = useState([])
  const [faturamentoUnidade, setFaturamentoUnidade] = useState([])
  const [evolucaoMensal, setEvolucaoMensal] = useState([])

  // =============================================
  // BUSCAR ANOS DISPONÍVEIS NO BANCO
  // =============================================
  const buscarAnosDisponiveis = async () => {
    if (!tenantAtual?.id) return []
    
    setLoadingAnos(true)
    try {
      let query = supabase
        .from('conciliacoes')
        .select('data_competencia')
        .eq('tenant_id', tenantAtual.id)
        .not('data_competencia', 'is', null)
      
      if (unidadeAtual?.id) {
        query = query.eq('unidade_id', unidadeAtual.id)
      }
      
      const { data, error } = await query
      
      if (error) throw error
      
      // Extrair anos únicos das datas de competência
      const anos = new Set()
      data?.forEach(item => {
        if (item.data_competencia) {
          const ano = new Date(item.data_competencia).getFullYear()
          anos.add(ano)
        }
      })
      
      const anosArray = Array.from(anos).sort((a, b) => b - a)
      
      if (anosArray.length === 0) {
        // Se não houver dados, usar o ano atual
        anosArray.push(new Date().getFullYear())
      }
      
      setAnosDisponiveis(anosArray)
      
      // Se o ano selecionado não estiver disponível, selecionar o mais recente
      if (!anosArray.includes(anoSelecionado) && anosArray.length > 0) {
        setAnoSelecionado(anosArray[0])
      }
      
      return anosArray
    } catch (error) {
      console.error('Erro ao buscar anos disponíveis:', error)
      return [new Date().getFullYear()]
    } finally {
      setLoadingAnos(false)
    }
  }

  // =============================================
  // FUNÇÕES DE PERÍODO
  // =============================================
  const getPeriodoData = () => {
    const inicio = new Date(anoSelecionado, mesSelecionado, 1)
    const fim = new Date(anoSelecionado, mesSelecionado + 1, 0)
    
    return {
      inicio: inicio.toISOString().split('T')[0],
      fim: fim.toISOString().split('T')[0]
    }
  }

  // =============================================
  // VERIFICAR SE TEM NOTA FISCAL
  // =============================================
  const temNotaFiscal = (conciliacao) => {
    const notaFiscal = conciliacao.metadata?.nota_fiscal
    
    if (!notaFiscal) return false
    
    // Verificar se tem número da nota
    if (notaFiscal.numero && typeof notaFiscal.numero === 'string' && notaFiscal.numero.trim() !== '') {
      return true
    }
    
    // Verificar se tem URL do arquivo
    if (notaFiscal.url_arquivo && typeof notaFiscal.url_arquivo === 'string' && notaFiscal.url_arquivo.trim() !== '') {
      return true
    }
    
    // Verificar se tem data de emissão
    if (notaFiscal.data_emissao && notaFiscal.data_emissao !== '') {
      return true
    }
    
    return false
  }

  // =============================================
  // BUSCAR CONCILIAÇÕES POR PERÍODO
  // =============================================
  const buscarConciliacoesPorPeriodo = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
    let query = supabase
      .from('conciliacoes')
      .select(`
        id,
        numero_lote,
        valor_cobrado,
        valor_pago,
        valor_glosa,
        valor_recurso,
        data_competencia,
        data_processamento,
        data_pagamento,
        status,
        observacoes,
        protocolo,
        metadata,
        created_at,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .gte('data_competencia', inicio)
      .lte('data_competencia', fim)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) throw error
    return data || []
  }

  // =============================================
  // BUSCAR NOTAS FISCAIS PENDENTES
  // =============================================
  const buscarNotasFiscaisPendentes = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const semNota = conciliacoesPeriodo.filter(conc => {
      // Apenas conciliações processadas ou conciliadas
      if (!['processada', 'conciliada'].includes(conc.status)) return false
      return !temNotaFiscal(conc)
    })
    
    return semNota
  }

  // =============================================
  // BUSCAR REGISTROS SEM PROTOCOLO
  // =============================================
  const buscarSemProtocolo = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const semProtocolo = conciliacoesPeriodo.filter(conc => {
      return !conc.protocolo || conc.protocolo.trim() === ''
    })
    
    return semProtocolo
  }

  // =============================================
  // BUSCAR STATS
  // =============================================
  const buscarStats = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const total_cobrado = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
    const total_conciliado = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_pago || 0), 0)
    const total_glosas = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_glosa || 0), 0)
    const qtd_conciliacoes = conciliacoesPeriodo.length
    const qtd_conciliacoes_pendentes = conciliacoesPeriodo.filter(c => c.status === 'pendente').length
    const qtd_conciliacoes_concluidas = conciliacoesPeriodo.filter(c => c.status === 'conciliada').length
    const taxa_glosa = total_cobrado > 0 ? (total_glosas / total_cobrado) * 100 : 0
    
    return {
      total_conciliado,
      total_cobrado,
      total_glosas,
      total_recursos: 0,
      qtd_conciliacoes,
      qtd_conciliacoes_pendentes,
      qtd_conciliacoes_concluidas,
      taxa_glosa: taxa_glosa.toFixed(1)
    }
  }

  // =============================================
  // BUSCAR FATURAMENTO POR CONVÊNIO
  // =============================================
  const buscarFaturamentoPorConvenio = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const conveniosMap = new Map()
    conciliacoesPeriodo.forEach(item => {
      const nome = item.convenios?.nome || 'Outros'
      const valor = item.valor_cobrado || 0
      conveniosMap.set(nome, (conveniosMap.get(nome) || 0) + valor)
    })
    
    return Array.from(conveniosMap.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5)
  }

  // =============================================
  // BUSCAR FATURAMENTO POR UNIDADE
  // =============================================
  const buscarFaturamentoPorUnidade = async (tenantId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, null)
    
    const unidadesMap = new Map()
    conciliacoesPeriodo.forEach(item => {
      if (item.unidade_id && item.unidades) {
        const nome = item.unidades.nome || 'N/A'
        const valor = item.valor_cobrado || 0
        unidadesMap.set(nome, (unidadesMap.get(nome) || 0) + valor)
      }
    })
    
    return Array.from(unidadesMap.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
  }

  // =============================================
  // BUSCAR EVOLUÇÃO MENSAL
  // =============================================
  const buscarEvolucaoMensal = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
    
    // Buscar dados para o ano selecionado
    const inicioAno = new Date(anoSelecionado, 0, 1).toISOString().split('T')[0]
    const fimAno = new Date(anoSelecionado, 11, 31).toISOString().split('T')[0]
    
    let query = supabase
      .from('conciliacoes')
      .select('valor_cobrado, data_competencia')
      .eq('tenant_id', tenantId)
      .gte('data_competencia', inicioAno)
      .lte('data_competencia', fimAno)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) throw error
    
    // Agrupar por mês
    const mesesMap = new Map()
    for (let i = 0; i < 12; i++) {
      mesesMap.set(i, { mes: mesesNomes[i], valor: 0 })
    }
    
    data?.forEach(item => {
      if (item.data_competencia) {
        const date = new Date(item.data_competencia)
        const mes = date.getMonth()
        const valor = item.valor_cobrado || 0
        const existing = mesesMap.get(mes)
        if (existing) {
          existing.valor += valor
        }
      }
    })
    
    return Array.from(mesesMap.values())
  }

  // =============================================
  // BUSCAR CONCILIAÇÕES PENDENTES
  // =============================================
  const buscarConciliacoesPendentes = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return conciliacoesPeriodo.filter(c => ['pendente', 'processada'].includes(c.status))
  }

  // =============================================
  // BUSCAR GLOSAS RECENTES
  // =============================================
  const buscarGlosasRecentes = async (tenantId, unidadeId, limit = 10) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('glosas')
        .select(`
          id,
          valor,
          descricao,
          motivo,
          codigo_glosa,
          status,
          created_at,
          conciliacao_id,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', tenantId)
        .gte('created_at', inicio)
        .lte('created_at', fim)
        .order('created_at', { ascending: false })
        .limit(limit)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar glosas recentes:', error)
      return []
    }
  }

  // =============================================
  // BUSCAR TODAS GLOSAS PENDENTES
  // =============================================
  const buscarTodasGlosas = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('glosas')
        .select('id, valor, status, created_at')
        .eq('tenant_id', tenantId)
        .eq('status', 'pendente')
        .gte('created_at', inicio)
        .lte('created_at', fim)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar todas glosas:', error)
      return []
    }
  }

  // =============================================
  // BUSCAR RECURSOS
  // =============================================
  const buscarRecursos = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('recursos')
        .select('id, valor_solicitado, status, created_at')
        .eq('tenant_id', tenantId)
        .in('status', ['aberto', 'em_analise'])
        .gte('created_at', inicio)
        .lte('created_at', fim)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar recursos:', error)
      return []
    }
  }

  // =============================================
  // CARREGAR DADOS
  // =============================================
  const carregarDados = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual.id
      const unidadeId = unidadeAtual?.id

      console.log('📅 Período selecionado:', getPeriodoData())
      console.log('📅 Ano selecionado:', anoSelecionado)
      console.log('📅 Mês selecionado:', mesSelecionado)
      
      const [
        conciliacoesData,
        statsData,
        conciliacoesPendentes,
        notasFiscaisPendentes,
        semProtocolo,
        fatConv,
        fatUnid,
        evolucao,
        glosasRecentesData,
        todasGlosas,
        recursosAbertos
      ] = await Promise.all([
        buscarConciliacoesPorPeriodo(tenantId, unidadeId),
        buscarStats(tenantId, unidadeId),
        buscarConciliacoesPendentes(tenantId, unidadeId),
        buscarNotasFiscaisPendentes(tenantId, unidadeId),
        buscarSemProtocolo(tenantId, unidadeId),
        buscarFaturamentoPorConvenio(tenantId, unidadeId),
        buscarFaturamentoPorUnidade(tenantId),
        buscarEvolucaoMensal(tenantId, unidadeId),
        buscarGlosasRecentes(tenantId, unidadeId, 10),
        buscarTodasGlosas(tenantId, unidadeId),
        buscarRecursos(tenantId, unidadeId)
      ])

      console.log('📊 Faturamento por Unidade:', fatUnid)
      console.log('📝 Notas Fiscais Pendentes:', notasFiscaisPendentes.length)
      console.log('🔍 Conciliações sem Protocolo:', semProtocolo.length)

      if (statsData) setStats(statsData)
      
      const quickStatsCalculated = {
        glosas_abertas: todasGlosas.length,
        pagamentos_pendentes: conciliacoesPendentes.filter(c => c.status === 'pendente').length,
        recursos_abertos: recursosAbertos.length,
        notas_fiscais: notasFiscaisPendentes.length,
        sem_protocolo: semProtocolo.length
      }
      
      setQuickStats(quickStatsCalculated)
      
      setConciliacoes(conciliacoesData)
      setConciliacoesRecentes(conciliacoesData.slice(0, 5))
      setGlosasRecentes(glosasRecentesData)
      setFaturamentoConvenio(fatConv)
      setFaturamentoUnidade(fatUnid)
      setEvolucaoMensal(evolucao)
      
      setConciliacoesPendentesData(conciliacoesPendentes)
      setConciliacoesSemProtocoloData(semProtocolo)
      setConciliacoesSemNotaData(notasFiscaisPendentes)
      setTodasGlosasData(todasGlosas)
      setRecursosData(recursosAbertos)

    } catch (error) {
      console.error('Erro ao carregar dados:', error)
    } finally {
      setLoading(false)
    }
  }

  // =============================================
  // INICIALIZAÇÃO
  // =============================================
  useEffect(() => {
    if (tenantAtual?.id) {
      const init = async () => {
        await buscarAnosDisponiveis()
        await carregarDados()
      }
      init()
    }
  }, [tenantAtual, unidadeAtual])

  // Recarregar quando mudar mês/ano
  useEffect(() => {
    if (tenantAtual?.id && !loadingAnos) {
      carregarDados()
    }
  }, [mesSelecionado, anoSelecionado])

  const saldoReceber = (stats.total_cobrado || 0) - (stats.total_conciliado || 0)

  if (loading && loadingAnos) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-sky-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Carregando dashboard...</p>
        </div>
      </div>
    )
  }

  const mesAtual = meses.find(m => m.value === mesSelecionado)?.label || ''

  return (
    <div className="p-6 lg:p-8 bg-gradient-to-br from-gray-50 to-gray-100 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              Dashboard Financeiro
              <Sparkles className="w-6 h-6 text-amber-500" />
            </h1>
            <p className="text-gray-600 mt-1">
              {tenantAtual?.nome || 'Grupo Hospitalar'} • 
              {unidadeAtual ? unidadeAtual.nome : `${unidades.length} unidade${unidades.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={carregarDados}
              className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm"
              title="Atualizar dados"
            >
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Filtro de Período */}
      <div className="mb-6">
        <PeriodoFilterMelhorado 
          mesSelecionado={mesSelecionado}
          anoSelecionado={anoSelecionado}
          setMesSelecionado={setMesSelecionado}
          setAnoSelecionado={setAnoSelecionado}
          onFilter={carregarDados}
          anosDisponiveis={anosDisponiveis}
          loadingAnos={loadingAnos}
        />
      </div>

      {/* Quick Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <QuickStatCard
          title="Glosas em Aberto"
          value={quickStats.glosas_abertas}
          subtitle="pendentes"
          icon={AlertCircle}
          color="yellow"
          onClick={() => navigate('/conciliacao?tab=glosas')}
        />
        <QuickStatCard
          title="Pagamentos Pendentes"
          value={quickStats.pagamentos_pendentes}
          subtitle="em aberto"
          icon={CreditCard}
          color="orange"
          onClick={() => navigate('/conciliacao?status=pendente')}
        />
        <QuickStatCard
          title="Recursos em Aberto"
          value={quickStats.recursos_abertos}
          subtitle="aguardando"
          icon={FileWarning}
          color="purple"
          onClick={() => navigate('/conciliacao?tab=recursos')}
        />
        <QuickStatCard
          title="Notas Fiscais"
          value={quickStats.notas_fiscais}
          subtitle="para emissão"
          icon={Receipt}
          color="blue"
          onClick={() => {
            if (conciliacoesSemNotaData.length > 0) {
              navigate(`/conciliacao/upload-nota-fiscal/${conciliacoesSemNotaData[0]?.id}`)
            } else {
              navigate('/conciliacao')
            }
          }}
        />
        <QuickStatCard
          title="Sem Protocolos"
          value={quickStats.sem_protocolo}
          subtitle="registros"
          icon={Hash}
          color="gray"
          onClick={() => {
            if (conciliacoesSemProtocoloData.length > 0) {
              navigate(`/conciliacao/upload-protocolo/${conciliacoesSemProtocoloData[0]?.id}`)
            } else {
              navigate('/conciliacao')
            }
          }}
        />
      </div>

      {/* Resumo Financeiro */}
      <div className="bg-gradient-to-r from-sky-600 to-indigo-700 rounded-2xl shadow-lg p-6 mb-6 text-white">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <p className="text-sky-100 text-sm mb-1">Saldo a Receber</p>
            <p className="text-3xl font-bold">
              R$ {saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {stats.total_cobrado > 0 ? ((saldoReceber / stats.total_cobrado) * 100).toFixed(1) : 0}% do total faturado
            </p>
          </div>
          <div>
            <p className="text-sky-100 text-sm mb-1">Total Faturado no Período</p>
            <p className="text-2xl font-semibold">
              R$ {(stats.total_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {stats.qtd_conciliacoes} conciliações em {mesAtual}/{anoSelecionado}
            </p>
          </div>
          <div className="flex items-center justify-end">
            <div className="text-right">
              <p className="text-sky-100 text-sm mb-1">Taxa de Glosa</p>
              <p className="text-2xl font-bold">{stats.taxa_glosa}%</p>
              <p className="text-sky-200 text-xs mt-1">R$ {(stats.total_glosas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em glosas</p>
            </div>
          </div>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
        <MetricCard 
          title="Total Faturado"
          value={stats.total_cobrado || 0}
          icon={DollarSign}
          color="blue"
          prefix="R$ "
        />
        <MetricCard 
          title="Total Conciliado"
          value={stats.total_conciliado || 0}
          icon={CheckCircle}
          color="green"
          prefix="R$ "
        />
        <MetricCard 
          title="Total em Glosas"
          value={stats.total_glosas || 0}
          icon={AlertCircle}
          color="yellow"
          prefix="R$ "
        />
        <MetricCard 
          title="Conciliações"
          value={stats.qtd_conciliacoes || 0}
          icon={FileText}
          color="purple"
        />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Convênio</h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          <SimpleBarChart data={faturamentoConvenio} />
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Unidade</h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          <SimpleBarChart data={faturamentoUnidade} />
        </div>
      </div>

      {/* Evolução Mensal - Ano Completo */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Evolução do Faturamento - {anoSelecionado}</h3>
        </div>
        <LineChart data={evolucaoMensal} />
      </div>

      {/* Conciliações do Período */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Conciliações - {mesAtual}/{anoSelecionado}</h3>
          <button 
            onClick={() => navigate('/conciliacao')}
            className="text-sm text-sky-600 hover:text-sky-700 flex items-center gap-1 font-medium"
          >
            Ver todas <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <UltimasConciliacoes 
          data={conciliacoesRecentes} 
          onView={(item) => navigate(`/conciliacao/detalhes/${item.id}`)}
        />
      </div>

      {/* Notas Fiscais Pendentes */}
      {conciliacoesSemNotaData.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-amber-500" />
              Notas Fiscais Pendentes
              <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs">
                {conciliacoesSemNotaData.length}
              </span>
            </h3>
          </div>
          <div className="space-y-3">
            {conciliacoesSemNotaData.slice(0, 5).map((conc) => (
              <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
                <div>
                  <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                  <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                  <p className="text-xs text-gray-400">
                    Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-gray-700 mb-2">
                    R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <button 
                    onClick={() => navigate(`/conciliacao/upload-nota-fiscal/${conc.id}`)}
                    className="text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-600 hover:to-indigo-600 transition shadow-sm"
                  >
                    Adicionar Nota Fiscal
                  </button>
                </div>
              </div>
            ))}
            {conciliacoesSemNotaData.length > 5 && (
              <div className="text-center pt-2">
                <button 
                  onClick={() => navigate('/conciliacao?filter=notasPendentes')}
                  className="text-sm text-sky-600 hover:text-sky-700"
                >
                  + {conciliacoesSemNotaData.length - 5} outras notas pendentes
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Registros sem Protocolo */}
      {conciliacoesSemProtocoloData.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Hash className="w-5 h-5 text-gray-500" />
              Registros sem Protocolo
              <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-xs">
                {conciliacoesSemProtocoloData.length}
              </span>
            </h3>
          </div>
          <div className="space-y-3">
            {conciliacoesSemProtocoloData.slice(0, 5).map((conc) => (
              <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
                <div>
                  <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                  <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                  <p className="text-xs text-gray-400">
                    Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-gray-700 mb-2">
                    R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <button 
                    onClick={() => navigate(`/conciliacao/upload-protocolo/${conc.id}`)}
                    className="text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-600 hover:to-indigo-600 transition shadow-sm"
                  >
                    Adicionar Protocolo
                  </button>
                </div>
              </div>
            ))}
            {conciliacoesSemProtocoloData.length > 5 && (
              <div className="text-center pt-2">
                <button 
                  onClick={() => navigate('/conciliacao?filter=semProtocolo')}
                  className="text-sm text-sky-600 hover:text-sky-700"
                >
                  + {conciliacoesSemProtocoloData.length - 5} outros registros sem protocolo
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
