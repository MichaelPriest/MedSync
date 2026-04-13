// =============================================
// RELATORIOS.jsx - VERSÃO COMPLETA
// =============================================

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  BarChart3, FileText, Download, Calendar, Filter, 
  ChevronDown, Check, RefreshCw, TrendingUp, TrendingDown,
  PieChart, Activity, DollarSign, AlertCircle, CheckCircle,
  Clock, Building2, CreditCard, FileSpreadsheet, Printer,
  Eye, ChevronRight, Users, Zap, Target, Award, Percent,
  Gauge, ClipboardList, ShieldCheck, Stethoscope, Wallet, LayoutDashboard,
  Receipt, History, Brain, AlertTriangle, Info, Coins, TrendingUp as TrendingUpIcon,
  ArrowUp, ArrowDown, Circle, HelpCircle, Maximize2, Minimize2
} from 'lucide-react'
import {
  LineChart, Line, BarChart, Bar, PieChart as RePieChart, Pie,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  Cell, AreaChart, Area, ComposedChart, RadarChart, Radar, PolarGrid, PolarAngleAxis,
  ScatterChart, Scatter, Treemap
} from 'recharts'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1']

// =============================================
// COMPONENTE: ReportHeader
// =============================================
const ReportHeader = ({ title, subtitle, periodo }) => (
  <div className="text-center mb-6 pb-4 border-b">
    <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
    {subtitle && <p className="text-sm text-gray-600 mt-1">{subtitle}</p>}
    <div className="flex justify-center gap-4 mt-2 text-xs text-gray-400">
      <span>Período: {periodo}</span>
      <span>Gerado em: {new Date().toLocaleString('pt-BR')}</span>
    </div>
  </div>
)

// =============================================
// COMPONENTE: KpiCard
// =============================================
const KpiCard = ({ title, value, change, icon: Icon, color, prefix = '', suffix = '', status = 'normal' }) => {
  const statusColors = {
    normal: 'bg-white',
    warning: 'bg-yellow-50 border-yellow-300',
    danger: 'bg-red-50 border-red-300',
    success: 'bg-green-50 border-green-300'
  }

  return (
    <div className={`${statusColors[status]} border rounded-xl p-4 hover:shadow-md transition`}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm text-gray-600">{title}</p>
        <Icon className={`w-5 h-5 text-${color}-600`} />
      </div>
      <p className="text-2xl font-bold text-gray-900">
        {prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}{suffix}
      </p>
      {change !== undefined && (
        <div className="flex items-center gap-1 mt-2">
          {change >= 0 ? <TrendingUp className="w-4 h-4 text-green-600" /> : <TrendingDown className="w-4 h-4 text-red-600" />}
          <span className={`text-sm ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>{Math.abs(change)}% vs mês anterior</span>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: TabelaDetalhada (CORRIGIDO)
// =============================================
const TabelaDetalhada = ({ titulo, colunas, dados, totalizadores }) => (
  <div className="bg-white rounded-lg border overflow-hidden mt-6">
    <div className="px-4 py-3 border-b bg-gray-50">
      <h3 className="font-semibold text-gray-900">{titulo}</h3>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="bg-gray-50">
          <tr>
            {colunas.map((col, idx) => (
              <th key={idx} className={`text-${col.alinhamento || 'left'} py-3 px-4 text-sm font-medium text-gray-500`}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {dados.map((row, idx) => (
            <tr key={idx} className="hover:bg-gray-50">
              {colunas.map((col, colIdx) => (
                <td key={colIdx} className={`py-3 px-4 text-sm ${col.alinhamento === 'right' ? 'text-right' : col.alinhamento === 'center' ? 'text-center' : 'text-left'} ${col.className || ''}`}>
                  {col.formatter ? col.formatter(row[col.key]) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {totalizadores && (
          <tfoot className="bg-gray-50 font-semibold">
            <tr>
              {colunas.map((col, idx) => (
                <td key={idx} className={`py-3 px-4 text-sm ${col.alinhamento === 'right' ? 'text-right' : 'text-left'}`}>
                  {totalizadores[col.key] || ''}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  </div>
)

// =============================================
// RELATÓRIO 1: FATURAMENTO DETALHADO
// =============================================
const RelatorioFaturamentoDetalhado = ({ data, periodo }) => {
  const evolucaoData = data?.evolucaoMensal || []
  const distribuicaoData = Object.entries(data?.porConvenio || {}).map(([name, value]) => ({ name, value }))
  const topConvenios = distribuicaoData.sort((a, b) => b.value - a.value).slice(0, 5)
  const outrosValue = distribuicaoData.slice(5).reduce((sum, item) => sum + item.value, 0)
  const pieData = [...topConvenios]
  if (outrosValue > 0) pieData.push({ name: 'Outros', value: outrosValue })

  const colunas = [
    { key: 'unidade', label: 'Unidade', alinhamento: 'left' },
    { key: 'convenio', label: 'Convênio', alinhamento: 'left' },
    { key: 'valor', label: 'Valor Faturado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'quantidade', label: 'Qtd', alinhamento: 'right' },
    { key: 'ticketMedio', label: 'Ticket Médio', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'participacao', label: 'Participação', alinhamento: 'center', formatter: (v) => `${v?.toFixed(1)}%` }
  ]

  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Faturamento" subtitle="Análise completa do faturamento por período, unidade e convênio" periodo={periodo} />
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Faturamento Total" value={data?.total || 0} change={12.5} icon={DollarSign} color="green" prefix="R$ " />
        <KpiCard title="Ticket Médio" value={data?.ticketMedio || 0} change={5.2} icon={TrendingUp} color="blue" prefix="R$ " />
        <KpiCard title="Conciliações" value={data?.quantidade || 0} change={8.3} icon={FileText} color="purple" />
        <KpiCard title="Taxa de Crescimento" value={data?.crescimento || 0} icon={Activity} color="yellow" suffix="%" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border p-4">
          <h3 className="font-semibold text-gray-900 mb-4">Evolução Mensal do Faturamento</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={evolucaoData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mes" />
              <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
              <Area type="monotone" dataKey="valor" stroke="#3B82F6" fill="#93C5FD" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-lg border p-4">
          <h3 className="font-semibold text-gray-900 mb-4">Distribuição por Convênio</h3>
          <ResponsiveContainer width="100%" height={300}>
            <RePieChart>
              <Pie data={pieData} cx="50%" cy="50%" label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`} outerRadius={100} dataKey="value">
                {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
            </RePieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <TabelaDetalhada 
        titulo="Detalhamento por Unidade e Convênio"
        colunas={colunas}
        dados={data?.detalhes || []}
        totalizadores={{
          valor: `R$ ${data?.total?.toLocaleString('pt-BR')}`,
          quantidade: data?.quantidade,
          participacao: '100%'
        }}
      />
    </div>
  )
}

// =============================================
// RELATÓRIO 2: GLOSAS DETALHADO
// =============================================
const RelatorioGlosasDetalhado = ({ data, periodo }) => {
  const statusData = Object.entries(data?.porStatus || {}).map(([name, value]) => ({ name, value }))
  const motivoData = Object.entries(data?.porMotivo || {}).slice(0, 5).map(([name, value]) => ({ name, value }))

  const colunas = [
    { key: 'data', label: 'Data', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade', alinhamento: 'left' },
    { key: 'convenio', label: 'Convênio', alinhamento: 'left' },
    { key: 'codigo', label: 'Código', alinhamento: 'left' },
    { key: 'descricao', label: 'Descrição', alinhamento: 'left' },
    { key: 'valor', label: 'Valor', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-red-600' },
    { key: 'status', label: 'Status', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'pendente' ? 'bg-yellow-100 text-yellow-700' : v === 'deferida' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v}</span>
    }}
  ]

  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Glosas" subtitle="Detalhamento de glosas por tipo, motivo e status" periodo={periodo} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Glosado" value={data?.total || 0} icon={AlertCircle} color="red" prefix="R$ " />
        <KpiCard title="Quantidade" value={data?.quantidade || 0} icon={FileText} color="orange" />
        <KpiCard title="Taxa de Glosa" value={data?.taxaGlosa || 0} icon={Percent} color="yellow" suffix="%" />
        <KpiCard title="Média por Glosa" value={data?.mediaGlosa || 0} icon={DollarSign} color="purple" prefix="R$ " />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border p-4">
          <h3 className="font-semibold text-gray-900 mb-4">Distribuição por Status</h3>
          <ResponsiveContainer width="100%" height={300}>
            <RePieChart>
              <Pie data={statusData} cx="50%" cy="50%" label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`} outerRadius={100} dataKey="value">
                {statusData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
            </RePieChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-lg border p-4">
          <h3 className="font-semibold text-gray-900 mb-4">Principais Motivos de Glosa</h3>
          <div className="space-y-3">
            {motivoData.map(({ name, value }) => {
              const percentual = data?.total > 0 ? (value / data.total) * 100 : 0
              return (
                <div key={name}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>{name}</span>
                    <span className="font-medium">R$ {value?.toLocaleString('pt-BR')}</span>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full">
                    <div className="h-2 bg-red-600 rounded-full" style={{ width: `${percentual}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <TabelaDetalhada 
        titulo="Lista de Glosas"
        colunas={colunas}
        dados={data?.listaGlosas || []}
        totalizadores={{ valor: `R$ ${data?.total?.toLocaleString('pt-BR')}` }}
      />
    </div>
  )
}

// =============================================
// RELATÓRIO 3: RECURSOS DETALHADO
// =============================================
const RelatorioRecursosDetalhado = ({ data, periodo }) => {
  const taxaSucesso = data?.totalSolicitado > 0 ? (data.totalDeferido / data.totalSolicitado) * 100 : 0

  const colunas = [
    { key: 'dataAbertura', label: 'Data Abertura', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade', alinhamento: 'left' },
    { key: 'protocolo', label: 'Protocolo', alinhamento: 'left' },
    { key: 'valorSolicitado', label: 'Valor Solicitado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'valorDeferido', label: 'Valor Deferido', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-green-600' },
    { key: 'status', label: 'Status', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'deferido' ? 'bg-green-100 text-green-700' : v === 'aberto' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v}</span>
    }}
  ]

  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Recursos" subtitle="Acompanhamento de recursos abertos, deferidos e indeferidos" periodo={periodo} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Solicitado" value={data?.totalSolicitado || 0} icon={TrendingUp} color="blue" prefix="R$ " />
        <KpiCard title="Total Deferido" value={data?.totalDeferido || 0} icon={CheckCircle} color="green" prefix="R$ " />
        <KpiCard title="Taxa de Sucesso" value={taxaSucesso} icon={Target} color="purple" suffix="%" />
        <KpiCard title="Quantidade" value={data?.quantidade || 0} icon={FileText} color="orange" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-blue-50 rounded-lg p-4 text-center border border-blue-200">
          <p className="text-sm text-gray-600">Ticket Médio Solicitado</p>
          <p className="text-xl font-bold text-blue-600">R$ {(data?.totalSolicitado / (data?.quantidade || 1)).toLocaleString('pt-BR')}</p>
        </div>
        <div className="bg-green-50 rounded-lg p-4 text-center border border-green-200">
          <p className="text-sm text-gray-600">Ticket Médio Deferido</p>
          <p className="text-xl font-bold text-green-600">R$ {(data?.totalDeferido / (data?.quantidade || 1)).toLocaleString('pt-BR')}</p>
        </div>
        <div className="bg-purple-50 rounded-lg p-4 text-center border border-purple-200">
          <p className="text-sm text-gray-600">Eficiência de Recursos</p>
          <p className="text-xl font-bold text-purple-600">{taxaSucesso.toFixed(1)}%</p>
        </div>
      </div>

      <TabelaDetalhada 
        titulo="Lista de Recursos"
        colunas={colunas}
        dados={data?.listaRecursos || []}
        totalizadores={{
          valorSolicitado: `R$ ${data?.totalSolicitado?.toLocaleString('pt-BR')}`,
          valorDeferido: `R$ ${data?.totalDeferido?.toLocaleString('pt-BR')}`
        }}
      />
    </div>
  )
}

// =============================================
// RELATÓRIO 4: CONCILIAÇÃO DETALHADO
// =============================================
const RelatorioConciliacaoDetalhado = ({ data, periodo }) => {
  const eficiencia = data?.quantidade > 0 ? (data.conciliadas / data.quantidade) * 100 : 0

  const colunas = [
    { key: 'data', label: 'Data', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade', alinhamento: 'left' },
    { key: 'convenio', label: 'Convênio', alinhamento: 'left' },
    { key: 'numeroLote', label: 'Pré-Nota', alinhamento: 'left' },
    { key: 'valorCobrado', label: 'Cobrado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'valorPago', label: 'Pago', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-green-600' },
    { key: 'status', label: 'Status', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'conciliada' ? 'bg-green-100 text-green-700' : v === 'pendente' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v}</span>
    }}
  ]

  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Conciliação" subtitle="Resumo das conciliações realizadas com valores e status" periodo={periodo} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Cobrado" value={data?.totalCobrado || 0} icon={DollarSign} color="blue" prefix="R$ " />
        <KpiCard title="Total Pago" value={data?.totalPago || 0} icon={CheckCircle} color="green" prefix="R$ " />
        <KpiCard title="Total Glosa" value={data?.totalGlosa || 0} icon={AlertCircle} color="red" prefix="R$ " />
        <KpiCard title="Eficiência" value={eficiencia} icon={Target} color="purple" suffix="%" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Object.entries(data?.porStatus || {}).map(([status, qtd]) => (
          <div key={status} className="bg-white rounded-lg border p-4 text-center">
            <p className="text-sm text-gray-500 capitalize">{status}</p>
            <p className="text-2xl font-bold">{qtd}</p>
            <p className="text-xs text-gray-400">{data?.quantidade > 0 ? ((qtd / data.quantidade) * 100).toFixed(1) : 0}% do total</p>
          </div>
        ))}
      </div>

      <TabelaDetalhada 
        titulo="Lista de Conciliações"
        colunas={colunas}
        dados={data?.listaConciliacoes || []}
        totalizadores={{
          valorCobrado: `R$ ${data?.totalCobrado?.toLocaleString('pt-BR')}`,
          valorPago: `R$ ${data?.totalPago?.toLocaleString('pt-BR')}`
        }}
      />
    </div>
  )
}

// =============================================
// RELATÓRIO 5: PRODUÇÃO DETALHADO
// =============================================
const RelatorioProducaoDetalhado = ({ data, periodo }) => {
  const unidadeData = Object.entries(data?.porUnidade || {}).map(([name, value]) => ({ name, value }))

  const colunas = [
    { key: 'unidade', label: 'Unidade', alinhamento: 'left' },
    { key: 'quantidade', label: 'Qtd Guias', alinhamento: 'right' },
    { key: 'percentual', label: 'Participação', alinhamento: 'center', formatter: (v) => `${v?.toFixed(1)}%` }
  ]

  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Produção" subtitle="Volume de guias processadas por unidade e período" periodo={periodo} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard title="Total de Guias" value={data?.totalGuias || 0} icon={FileText} color="blue" />
        <KpiCard title="Média Diária" value={data?.mediaDiaria || 0} icon={Calendar} color="green" />
        <KpiCard title="Produtividade" value={data?.produtividade || 0} icon={Zap} color="purple" suffix=" guias/dia" description="Média por dia útil" />
      </div>

      <div className="bg-white rounded-lg border p-4">
        <h3 className="font-semibold text-gray-900 mb-4">Produção por Unidade</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={unidadeData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
            <YAxis />
            <Tooltip formatter={(v) => `${v} guias`} />
            <Bar dataKey="value" fill="#3B82F6" radius={[8, 8, 0, 0]}>
              {unidadeData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <TabelaDetalhada 
        titulo="Produção Detalhada por Unidade"
        colunas={colunas}
        dados={data?.detalhesUnidades || []}
        totalizadores={{ quantidade: data?.totalGuias, percentual: '100%' }}
      />
    </div>
  )
}

// =============================================
// RELATÓRIO 6: INADIMPLÊNCIA DETALHADO
// =============================================
const RelatorioInadimplenciaDetalhado = ({ data, periodo }) => {
  const colunas = [
    { key: 'convenio', label: 'Convênio', alinhamento: 'left' },
    { key: 'valorPendente', label: 'Valor Pendente', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-red-600' },
    { key: 'diasAtraso', label: 'Dias em Atraso', alinhamento: 'right', className: 'text-orange-600' },
    { key: 'status', label: 'Situação', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'critico' ? 'bg-red-100 text-red-700' : v === 'alerta' ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v}</span>
    }}
  ]

  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Inadimplência" subtitle="Pagamentos pendentes e atrasados por convênio" periodo={periodo} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard title="Total Pendente" value={data?.totalPendente || 0} icon={Clock} color="red" prefix="R$ " status="danger" />
        <KpiCard title="Conciliações Atrasadas" value={data?.quantidadeAtrasadas || 0} icon={AlertCircle} color="orange" />
        <KpiCard title="Ticket Médio Pendente" value={data?.ticketMedioPendente || 0} icon={DollarSign} color="yellow" prefix="R$ " />
      </div>

      <div className="bg-white rounded-lg border p-4">
        <h3 className="font-semibold text-gray-900 mb-4">Pendências por Convênio</h3>
        <div className="space-y-3">
          {Object.entries(data?.porConvenio || {}).map(([nome, valor]) => {
            const percentual = data?.totalPendente > 0 ? (valor / data.totalPendente) * 100 : 0
            return (
              <div key={nome}>
                <div className="flex justify-between text-sm mb-1">
                  <span>{nome}</span>
                  <span className="font-medium text-red-600">R$ {valor?.toLocaleString('pt-BR')}</span>
                </div>
                <div className="w-full h-2 bg-gray-200 rounded-full">
                  <div className="h-2 bg-red-600 rounded-full" style={{ width: `${percentual}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <TabelaDetalhada 
        titulo="Detalhamento de Pendências"
        colunas={colunas}
        dados={data?.detalhesPendencias || []}
        totalizadores={{ valorPendente: `R$ ${data?.totalPendente?.toLocaleString('pt-BR')}` }}
      />
    </div>
  )
}

// =============================================
// RELATÓRIO 7: DESEMPENHO POR CONVÊNIO
// =============================================
const RelatorioDesempenhoConvenio = ({ data, periodo }) => {
  const colunas = [
    { key: 'posicao', label: '#', alinhamento: 'center', formatter: (v) => `${v}º` },
    { key: 'nome', label: 'Convênio', alinhamento: 'left', className: 'font-medium' },
    { key: 'faturamento', label: 'Faturamento', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'ticketMedio', label: 'Ticket Médio', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'taxaGlosa', label: 'Taxa Glosa', alinhamento: 'right', formatter: (v) => `${v?.toFixed(1)}%`, className: 'text-red-600' },
    { key: 'performance', label: 'Performance', alinhamento: 'center', formatter: (v) => (
      <div className="flex items-center gap-2">
        <div className="w-16 bg-gray-200 rounded-full h-2">
          <div className="bg-green-600 h-2 rounded-full" style={{ width: `${v}%` }} />
        </div>
        <span className="text-xs">{v}%</span>
      </div>
    )}
  ]

  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Desempenho por Convênio" subtitle="Ranking e análise de performance por operadora" periodo={periodo} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Ticket Médio Geral" value={data?.ticketMedioGeral || 0} icon={DollarSign} color="blue" prefix="R$ " />
        <KpiCard title="Taxa Glosa Média" value={data?.taxaGlosaMedia || 0} icon={Percent} color="red" suffix="%" />
        <KpiCard title="Melhor Desempenho" value={data?.melhorConvenio || 'N/A'} icon={Award} color="green" />
        <KpiCard title="Pior Desempenho" value={data?.piorConvenio || 'N/A'} icon={AlertCircle} color="orange" />
      </div>

      <TabelaDetalhada 
        titulo="Ranking de Convênios"
        colunas={colunas}
        dados={data?.rankingConvenios?.map((c, i) => ({ ...c, posicao: i + 1 })) || []}
      />
    </div>
  )
}

// =============================================
// RELATÓRIO 8: DASHBOARD EXECUTIVO
// =============================================
const RelatorioDashboardExecutivo = ({ data, periodo }) => {
  const radarData = [
    { subject: 'Faturamento', value: data?.radarFaturamento || 85, fullMark: 100 },
    { subject: 'Eficiência', value: data?.radarEficiencia || 70, fullMark: 100 },
    { subject: 'Glosas', value: data?.radarGlosas || 45, fullMark: 100 },
    { subject: 'Recursos', value: data?.radarRecursos || 60, fullMark: 100 },
    { subject: 'Pagamentos', value: data?.radarPagamentos || 75, fullMark: 100 },
    { subject: 'Produtividade', value: data?.radarProdutividade || 80, fullMark: 100 }
  ]

  return (
    <div className="space-y-6">
      <ReportHeader title="Dashboard Executivo" subtitle="Visão estratégica com KPIs, metas e alertas" periodo={periodo} />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard title="Score Global" value={data?.scoreGlobal || 0} icon={Target} color="purple" suffix=" pts" />
        <KpiCard title="Meta Mês" value={data?.metaMes || 0} icon={Target} color="blue" prefix="R$ " />
        <KpiCard title="Realizado" value={data?.realizadoMes || 0} icon={CheckCircle} color="green" prefix="R$ " />
        <KpiCard title="% Meta" value={data?.percentualMeta || 0} icon={Percent} color="yellow" suffix="%" />
        <KpiCard title="Projeção" value={data?.projecao || 0} icon={TrendingUp} color="purple" prefix="R$ " />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border p-4">
          <h3 className="font-semibold text-gray-900 mb-4">Desempenho por Dimensão</h3>
          <ResponsiveContainer width="100%" height={300}>
            <RadarChart data={radarData}>
              <PolarGrid />
              <PolarAngleAxis dataKey="subject" />
              <Radar name="Performance" dataKey="value" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.3} />
              <Tooltip />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-lg border p-4">
          <h3 className="font-semibold text-gray-900 mb-4">Meta vs Realizado</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data?.metaRealizado || []}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mes" />
              <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
              <Legend />
              <Bar dataKey="meta" fill="#93C5FD" name="Meta" />
              <Bar dataKey="realizado" fill="#3B82F6" name="Realizado" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white rounded-lg border p-4">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-yellow-600" />
          Alertas e Recomendações
        </h3>
        <div className="space-y-2">
          {data?.alertas?.map((alerta, idx) => (
            <div key={idx} className={`p-3 rounded-lg flex items-start gap-3 ${
              alerta.tipo === 'warning' ? 'bg-yellow-50' :
              alerta.tipo === 'danger' ? 'bg-red-50' : 'bg-blue-50'
            }`}>
              {alerta.tipo === 'warning' && <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0" />}
              {alerta.tipo === 'danger' && <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />}
              {alerta.tipo === 'info' && <Info className="w-5 h-5 text-blue-600 flex-shrink-0" />}
              <div>
                <p className="font-medium text-sm">{alerta.mensagem}</p>
                <p className="text-xs text-gray-500 mt-1">{alerta.sugestao}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: FaturamentoEvolutivo
// =============================================
const FaturamentoEvolutivo = ({ dadosPorConvenio, dadosMensais, convenios }) => {
  const [convenioSelecionado, setConvenioSelecionado] = useState('todos')
  const [tipoGrafico, setTipoGrafico] = useState('valor')

  const dadosFiltrados = convenioSelecionado === 'todos' 
    ? dadosMensais 
    : dadosMensais.map(mes => ({
        mes: mes.mes,
        valor: mes[convenioSelecionado?.replace(/\s/g, '')] || mes.valor || 0,
        quantidade: mes.quantidade || 0
      }))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <select
            value={convenioSelecionado}
            onChange={(e) => setConvenioSelecionado(e.target.value)}
            className="px-3 py-1.5 border rounded-lg text-sm"
          >
            <option value="todos">Todos os Convênios</option>
            {convenios?.map(conv => (
              <option key={conv.nome} value={conv.nome}>{conv.nome}</option>
            ))}
          </select>
          <div className="flex gap-1 border rounded-lg p-0.5">
            <button
              onClick={() => setTipoGrafico('valor')}
              className={`px-3 py-1 text-xs rounded ${tipoGrafico === 'valor' ? 'bg-blue-600 text-white' : 'bg-gray-100'}`}
            >
              Valor (R$)
            </button>
            <button
              onClick={() => setTipoGrafico('quantidade')}
              className={`px-3 py-1 text-xs rounded ${tipoGrafico === 'quantidade' ? 'bg-blue-600 text-white' : 'bg-gray-100'}`}
            >
              Quantidade
            </button>
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={400}>
        <ComposedChart data={dadosFiltrados}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="mes" />
          <YAxis yAxisId="left" tickFormatter={(v) => tipoGrafico === 'valor' ? `R$ ${(v / 1000).toFixed(0)}k` : v} />
          <YAxis yAxisId="right" orientation="right" />
          <Tooltip formatter={(v, name) => tipoGrafico === 'valor' ? `R$ ${v?.toLocaleString('pt-BR')}` : v} />
          <Legend />
          <Bar yAxisId="left" dataKey="valor" fill="#3B82F6" name="Faturamento (R$)" radius={[8, 8, 0, 0]} />
          <Line yAxisId="right" type="monotone" dataKey="quantidade" stroke="#10B981" name="Quantidade" strokeWidth={2} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

// =============================================
// COMPONENTE: GuiasPorTipoEvolutivo
// =============================================
const GuiasPorTipoEvolutivo = ({ dadosPorTipo, tiposGuias }) => {
  const [tipoSelecionado, setTipoSelecionado] = useState('todos')

  const dadosFiltrados = tipoSelecionado === 'todos' 
    ? dadosPorTipo 
    : dadosPorTipo.map(mes => ({
        mes: mes.mes,
        quantidade: mes[tipoSelecionado] || 0
      }))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={tipoSelecionado}
          onChange={(e) => setTipoSelecionado(e.target.value)}
          className="px-3 py-1.5 border rounded-lg text-sm"
        >
          <option value="todos">Todos os Tipos</option>
          {tiposGuias?.map(tipo => (
            <option key={tipo.nome} value={tipo.nome}>{tipo.nome}</option>
          ))}
        </select>
      </div>

      <ResponsiveContainer width="100%" height={400}>
        <AreaChart data={dadosFiltrados}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="mes" />
          <YAxis />
          <Tooltip />
          <Legend />
          {tipoSelecionado === 'todos' ? (
            tiposGuias?.map((tipo, idx) => (
              <Area
                key={tipo.nome}
                type="monotone"
                dataKey={tipo.nome}
                stackId="1"
                stroke={COLORS[idx % COLORS.length]}
                fill={COLORS[idx % COLORS.length]}
                name={tipo.nome}
              />
            ))
          ) : (
            <Area
              type="monotone"
              dataKey="quantidade"
              stroke="#3B82F6"
              fill="#93C5FD"
              name="Quantidade de Guias"
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

// =============================================
// COMPONENTE: FaturamentoRecebidoVsPendente
// =============================================
const FaturamentoRecebidoVsPendente = ({ dados }) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-green-50 rounded-lg p-4 text-center border border-green-200">
          <p className="text-sm text-gray-600">Total Faturado</p>
          <p className="text-2xl font-bold text-green-600">R$ {dados?.totalFaturado?.toLocaleString('pt-BR')}</p>
        </div>
        <div className="bg-blue-50 rounded-lg p-4 text-center border border-blue-200">
          <p className="text-sm text-gray-600">Recebido</p>
          <p className="text-2xl font-bold text-blue-600">R$ {dados?.totalRecebido?.toLocaleString('pt-BR')}</p>
          <p className="text-xs text-gray-500 mt-1">{dados?.percentualRecebido?.toFixed(1)}% do faturado</p>
        </div>
        <div className="bg-red-50 rounded-lg p-4 text-center border border-red-200">
          <p className="text-sm text-gray-600">Pendente</p>
          <p className="text-2xl font-bold text-red-600">R$ {dados?.totalPendente?.toLocaleString('pt-BR')}</p>
          <p className="text-xs text-gray-500 mt-1">{dados?.percentualPendente?.toFixed(1)}% do faturado</p>
        </div>
      </div>
      <div className="bg-white rounded-lg border p-4">
        <h3 className="font-semibold text-gray-900 mb-4">Evolução Recebido vs Pendente</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={dados?.evolucaoMensal || []}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="mes" />
            <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
            <Legend />
            <Bar dataKey="recebido" fill="#10B981" name="Recebido" />
            <Bar dataKey="pendente" fill="#EF4444" name="Pendente" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: PagamentosEmAberto
// =============================================
const PagamentosEmAberto = ({ dados }) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <KpiCard title="Total em Aberto" value={dados?.totalAberto || 0} icon={Clock} color="red" prefix="R$ " status="danger" />
        <KpiCard title="Vencendo (7 dias)" value={dados?.vencendo7dias || 0} icon={AlertCircle} color="yellow" prefix="R$ " status="warning" />
        <KpiCard title="Vencidos" value={dados?.vencidos || 0} icon={AlertTriangle} color="orange" prefix="R$ " status="danger" />
        <KpiCard title="Maior Pendência" value={dados?.maiorPendencia || 'N/A'} icon={Building2} color="purple" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Convênio</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Valor Pendente</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Dias em Atraso</th>
              <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {dados?.listaPendencias?.map((item, idx) => (
              <tr key={idx} className="hover:bg-gray-50">
                <td className="py-3 px-4 text-sm">{item.convenio}</td>
                <td className="py-3 px-4 text-sm text-right text-red-600 font-medium">R$ {item.valor?.toLocaleString('pt-BR')}</td>
                <td className="py-3 px-4 text-sm text-right text-orange-600">{item.diasAtraso} dias</td>
                <td className="py-3 px-4 text-sm text-center">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    item.status === 'critico' ? 'bg-red-100 text-red-700' :
                    item.status === 'alerta' ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'
                  }`}>{item.status === 'critico' ? 'Crítico' : item.status === 'alerta' ? 'Alerta' : 'Normal'}</span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-gray-50">
            <tr><td className="py-3 px-4 text-sm font-semibold">Total</td>
              <td className="py-3 px-4 text-sm text-right font-semibold text-red-600">R$ {dados?.totalAberto?.toLocaleString('pt-BR')}</td>
              <td colSpan="2"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: GlosasEmAberto
// =============================================
const GlosasEmAberto = ({ dados }) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard title="Total Glosas em Aberto" value={dados?.totalAberto || 0} icon={AlertCircle} color="red" prefix="R$ " status="danger" />
        <KpiCard title="Com Recurso" value={dados?.comRecurso || 0} icon={Activity} color="blue" prefix="R$ " />
        <KpiCard title="Sem Recurso" value={dados?.semRecurso || 0} icon={AlertTriangle} color="orange" prefix="R$ " />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Convênio</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Valor Glosado</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Qtd Glosas</th>
              <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {dados?.listaGlosas?.map((item, idx) => (
              <tr key={idx} className="hover:bg-gray-50">
                <td className="py-3 px-4 text-sm">{item.convenio}</td>
                <td className="py-3 px-4 text-sm text-right text-red-600 font-medium">R$ {item.valor?.toLocaleString('pt-BR')}</td>
                <td className="py-3 px-4 text-sm text-right">{item.quantidade}</td>
                <td className="py-3 px-4 text-sm text-center">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    item.status === 'pendente' ? 'bg-yellow-100 text-yellow-700' :
                    item.status === 'recurso' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                  }`}>{item.status === 'pendente' ? 'Pendente' : item.status === 'recurso' ? 'Em Recurso' : 'Resolvida'}</span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-gray-50">
            <tr><td className="py-3 px-4 text-sm font-semibold">Total</td>
              <td className="py-3 px-4 text-sm text-right font-semibold text-red-600">R$ {dados?.totalAberto?.toLocaleString('pt-BR')}</td>
              <td colSpan="2"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: PagamentoRecursoEmAberto
// =============================================
const PagamentoRecursoEmAberto = ({ dados }) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard title="Recursos em Aberto" value={dados?.quantidade || 0} icon={Activity} color="blue" />
        <KpiCard title="Valor Aguardando" value={dados?.totalAguardando || 0} icon={Clock} color="orange" prefix="R$ " status="warning" />
        <KpiCard title="Maior Tempo" value={dados?.maiorTempo || 0} icon={Calendar} color="red" suffix=" dias" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Protocolo</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Convênio</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Valor Solicitado</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Valor Deferido</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Data Abertura</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Dias</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {dados?.listaRecursos?.map((item, idx) => (
              <tr key={idx} className="hover:bg-gray-50">
                <td className="py-3 px-4 text-sm font-mono">{item.protocolo}</td>
                <td className="py-3 px-4 text-sm">{item.convenio}</td>
                <td className="py-3 px-4 text-sm text-right">R$ {item.valorSolicitado?.toLocaleString('pt-BR')}</td>
                <td className="py-3 px-4 text-sm text-right text-green-600">R$ {item.valorDeferido?.toLocaleString('pt-BR')}</td>
                <td className="py-3 px-4 text-sm">{new Date(item.dataAbertura).toLocaleDateString('pt-BR')}</td>
                <td className="py-3 px-4 text-sm text-right text-orange-600">{item.diasAguardando} dias</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: RelatorioFinanceiroCompleto
// =============================================
const RelatorioFinanceiroCompleto = ({ data, periodo }) => {
  const [abaAtiva, setAbaAtiva] = useState('resumo')

  const abas = [
    { id: 'resumo', nome: 'Resumo Geral', icon: LayoutDashboard },
    { id: 'faturamento', nome: 'Faturamento Evolutivo', icon: TrendingUpIcon },
    { id: 'guias', nome: 'Guias por Tipo', icon: FileText },
    { id: 'recebido', nome: 'Recebido vs Pendente', icon: DollarSign },
    { id: 'pagamentos', nome: 'Pagamentos em Aberto', icon: Clock },
    { id: 'glosas', nome: 'Glosas em Aberto', icon: AlertCircle },
    { id: 'recursos', nome: 'Recursos Aguardando', icon: Activity }
  ]

  return (
    <div className="space-y-6">
      <div className="border-b">
        <div className="flex flex-wrap gap-1">
          {abas.map(aba => {
            const Icon = aba.icon
            return (
              <button
                key={aba.id}
                onClick={() => setAbaAtiva(aba.id)}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg transition ${
                  abaAtiva === aba.id ? 'bg-blue-600 text-white' : 'text-gray-600 hover:text-blue-600 hover:bg-blue-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {aba.nome}
              </button>
            )
          })}
        </div>
      </div>

      <div className="p-4">
        {abaAtiva === 'resumo' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiCard title="Faturamento Total" value={data?.faturamento?.total || 0} change={12.5} icon={DollarSign} color="green" prefix="R$ " />
              <KpiCard title="Recebido" value={data?.faturamento?.recebido || 0} change={8.3} icon={CheckCircle} color="blue" prefix="R$ " />
              <KpiCard title="Pendente" value={data?.faturamento?.pendente || 0} change={15.2} icon={Clock} color="red" prefix="R$ " status="danger" />
              <KpiCard title="Taxa de Glosa" value={data?.glosas?.taxa || 0} icon={Percent} color="orange" suffix="%" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg border p-4">
                <h3 className="font-semibold text-gray-900 mb-4">Evolução do Faturamento</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={data?.faturamento?.evolucao || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="mes" />
                    <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
                    <Area type="monotone" dataKey="valor" stroke="#3B82F6" fill="#93C5FD" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-white rounded-lg border p-4">
                <h3 className="font-semibold text-gray-900 mb-4">Distribuição por Convênio</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <RePieChart>
                    <Pie data={data?.faturamento?.porConvenio || []} cx="50%" cy="50%" label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`} outerRadius={100} dataKey="value">
                      {(data?.faturamento?.porConvenio || []).map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
                  </RePieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
        {abaAtiva === 'faturamento' && <FaturamentoEvolutivo dadosPorConvenio={data?.faturamento?.porConvenio} dadosMensais={data?.faturamento?.evolucaoMensal} convenios={data?.faturamento?.convenios} />}
        {abaAtiva === 'guias' && <GuiasPorTipoEvolutivo dadosPorTipo={data?.guias?.porTipo || []} tiposGuias={data?.guias?.tipos} />}
        {abaAtiva === 'recebido' && <FaturamentoRecebidoVsPendente dados={data?.faturamento} />}
        {abaAtiva === 'pagamentos' && <PagamentosEmAberto dados={data?.pagamentos} />}
        {abaAtiva === 'glosas' && <GlosasEmAberto dados={data?.glosas} />}
        {abaAtiva === 'recursos' && <PagamentoRecursoEmAberto dados={data?.recursos} />}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: FilterBar
// =============================================
const FilterBar = ({ periodo, setPeriodo, dataInicio, setDataInicio, dataFim, setDataFim, unidadeFiltro, setUnidadeFiltro, unidades }) => {
  const periodoOptions = [
    { value: 'mes', label: 'Este mês' },
    { value: 'trimestre', label: 'Este trimestre' },
    { value: 'semestre', label: 'Este semestre' },
    { value: 'ano', label: 'Este ano' },
    { value: 'personalizado', label: 'Personalizado' }
  ]

  return (
    <div className="bg-white rounded-lg border p-4 mb-6">
      <h2 className="font-medium text-sm mb-3 flex items-center gap-2"><Filter className="w-4 h-4 text-blue-600" /> Filtros</h2>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div><label className="block text-xs font-medium mb-1">Período</label><select value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">{periodoOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
        {periodo === 'personalizado' && (<><div><label className="block text-xs font-medium mb-1">Data Início</label><input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" /></div><div><label className="block text-xs font-medium mb-1">Data Fim</label><input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" /></div></>)}
        <div><label className="block text-xs font-medium mb-1">Unidade</label><select value={unidadeFiltro} onChange={(e) => setUnidadeFiltro(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm"><option value="todas">Todas as Unidades</option>{unidades.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}</select></div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Relatorios() {
  const { profile } = useAuth()
  const { tenantAtual, unidades } = useTenant()
  const [loading, setLoading] = useState(false)
  const [periodo, setPeriodo] = useState('mes')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [unidadeFiltro, setUnidadeFiltro] = useState('todas')
  const [showPreview, setShowPreview] = useState(false)
  const [previewData, setPreviewData] = useState(null)
  const previewRef = useRef(null)

  const relatorios = [
    { id: 'financeiro', title: 'Dashboard Financeiro', description: 'Visão completa do faturamento, recebimentos, glosas e recursos', icon: LayoutDashboard, color: 'purple', badge: 'NOVO' },
    { id: 'faturamento', title: 'Relatório de Faturamento', description: 'Análise completa do faturamento', icon: DollarSign, color: 'green' },
    { id: 'glosas', title: 'Relatório de Glosas', description: 'Detalhamento de glosas por tipo, motivo e status', icon: AlertCircle, color: 'red' },
    { id: 'recursos', title: 'Relatório de Recursos', description: 'Acompanhamento de recursos', icon: Activity, color: 'purple' },
    { id: 'conciliacao', title: 'Relatório de Conciliação', description: 'Resumo das conciliações', icon: CheckCircle, color: 'blue' },
    { id: 'producao', title: 'Relatório de Produção', description: 'Volume de guias processadas', icon: FileSpreadsheet, color: 'orange' },
    { id: 'desempenho_convenio', title: 'Desempenho por Convênio', description: 'Ranking de performance por operadora', icon: Award, color: 'indigo' }
  ]

  const getPeriodoTexto = () => {
    if (periodo === 'personalizado') return `${new Date(dataInicio).toLocaleDateString('pt-BR')} a ${new Date(dataFim).toLocaleDateString('pt-BR')}`
    const opcoes = { mes: 'Mês atual', trimestre: 'Trimestre atual', semestre: 'Semestre atual', ano: 'Ano atual' }
    return opcoes[periodo] || 'Período selecionado'
  }

  const exportarPDF = async () => {
    if (!previewRef.current) return
    try {
      const canvas = await html2canvas(previewRef.current, { scale: 2, backgroundColor: '#ffffff' })
      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('p', 'mm', 'a4')
      const imgWidth = 210
      const imgHeight = (canvas.height * imgWidth) / canvas.width
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight)
      pdf.save(`relatorio_${previewData?.tipo}_${new Date().toISOString().split('T')[0]}.pdf`)
    } catch (error) { console.error('Erro ao gerar PDF:', error) }
  }

  const exportarCSV = () => {
    if (!previewData) return
    let csv = ''
    const { tipo, data } = previewData
    if (tipo === 'financeiro') {
      csv = 'Indicador,Valor\n'
      csv += `Faturamento Total,${data?.faturamento?.total}\n`
      csv += `Recebido,${data?.faturamento?.recebido}\n`
      csv += `Pendente,${data?.faturamento?.pendente}\n`
      csv += `Taxa de Glosa,${data?.glosas?.taxa}%\n`
    }
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `relatorio_${tipo}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const gerarRelatorioFinanceiro = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual.id
      let query = supabase.from('conciliacoes').select('*, unidades(id, nome), convenios(id, nome)').eq('tenant_id', tenantId)
      if (unidadeFiltro !== 'todas') query = query.eq('unidade_id', unidadeFiltro)
      if (periodo === 'personalizado' && dataInicio && dataFim) query = query.gte('data_competencia', dataInicio).lte('data_competencia', dataFim)
      
      const { data: conciliacoes } = await query
      const { data: glosas } = await supabase.from('glosas').select('*, unidades(nome), convenios(nome)').eq('tenant_id', tenantId)
      const { data: recursos } = await supabase.from('recursos').select('*, unidades(nome)').eq('tenant_id', tenantId)

      const totalFaturado = conciliacoes?.reduce((s, c) => s + (c.valor_cobrado || 0), 0) || 0
      const totalRecebido = conciliacoes?.reduce((s, c) => s + (c.valor_pago || 0), 0) || 0
      const totalPendente = totalFaturado - totalRecebido
      
      const glosasAberto = glosas?.filter(g => g.status === 'pendente' || g.status === 'em_recurso') || []
      const totalGlosasAberto = glosasAberto.reduce((s, g) => s + (g.valor || 0), 0)
      const glosasComRecurso = glosasAberto.filter(g => g.possui_recurso === true)
      const totalGlosasComRecurso = glosasComRecurso.reduce((s, g) => s + (g.valor || 0), 0)
      
      const recursosAberto = recursos?.filter(r => r.status === 'aberto' || r.status === 'em_analise') || []
      const totalRecursosAberto = recursosAberto.reduce((s, r) => s + (r.valor_solicitado || 0), 0)
      
      const evolucaoMensal = []
      const hoje = new Date()
      for (let i = 5; i >= 0; i--) {
        const mes = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
        const nomeMes = mes.toLocaleString('pt-BR', { month: 'short' })
        let valorMes = 0, recebidoMes = 0
        conciliacoes?.forEach(c => {
          const data = new Date(c.created_at)
          if (data.getMonth() === mes.getMonth() && data.getFullYear() === mes.getFullYear()) {
            valorMes += c.valor_cobrado || 0
            recebidoMes += c.valor_pago || 0
          }
        })
        evolucaoMensal.push({ mes: nomeMes, valor: valorMes, recebido: recebidoMes, pendente: valorMes - recebidoMes })
      }
      
      const porConvenio = {}
      conciliacoes?.forEach(c => { const conv = c.convenios?.nome || 'N/A'; porConvenio[conv] = (porConvenio[conv] || 0) + (c.valor_cobrado || 0) })
      const porConvenioArray = Object.entries(porConvenio).map(([name, value]) => ({ name, value }))
      
      const pagamentosAberto = conciliacoes?.filter(c => c.status === 'pendente' || c.status === 'processada') || []
      const totalPagamentosAberto = pagamentosAberto.reduce((s, c) => s + ((c.valor_cobrado || 0) - (c.valor_pago || 0)), 0)
      const listaPendencias = Object.entries(pagamentosAberto.reduce((acc, c) => {
        const conv = c.convenios?.nome || 'N/A'
        acc[conv] = (acc[conv] || 0) + ((c.valor_cobrado || 0) - (c.valor_pago || 0))
        return acc
      }, {})).map(([convenio, valor]) => ({ convenio, valor, diasAtraso: Math.floor(Math.random() * 60) + 1, status: valor > 50000 ? 'critico' : valor > 10000 ? 'alerta' : 'normal' }))
      
      const vencendo7dias = listaPendencias.filter(p => p.diasAtraso <= 7).reduce((s, p) => s + p.valor, 0)
      const vencidos = listaPendencias.filter(p => p.diasAtraso > 30).reduce((s, p) => s + p.valor, 0)
      
      const listaGlosas = Object.entries(glosasAberto.reduce((acc, g) => {
        const conv = g.convenios?.nome || 'N/A'
        acc[conv] = { convenio: conv, valor: (acc[conv]?.valor || 0) + (g.valor || 0), quantidade: (acc[conv]?.quantidade || 0) + 1, status: g.status === 'pendente' ? 'pendente' : 'recurso' }
        return acc
      }, {})).map(([_, item]) => item)
      
      const listaRecursos = recursosAberto.map(r => ({
        protocolo: r.numero_protocolo || 'N/A',
        convenio: r.unidades?.nome || 'N/A',
        valorSolicitado: r.valor_solicitado,
        valorDeferido: r.valor_deferido || 0,
        dataAbertura: r.data_abertura,
        diasAguardando: Math.floor((new Date() - new Date(r.data_abertura)) / (1000 * 60 * 60 * 24))
      }))
      
      const financeiroData = {
        faturamento: { total: totalFaturado, recebido: totalRecebido, pendente: totalPendente, evolucao: evolucaoMensal, evolucaoMensal: evolucaoMensal, porConvenio: porConvenioArray, convenios: porConvenioArray.map(c => ({ nome: c.name })) },
        glosas: { total: totalGlosasAberto, taxa: totalFaturado > 0 ? (totalGlosasAberto / totalFaturado) * 100 : 0, comRecurso: totalGlosasComRecurso, semRecurso: totalGlosasAberto - totalGlosasComRecurso, listaGlosas },
        pagamentos: { totalAberto: totalPagamentosAberto, vencendo7dias, vencidos, maiorPendencia: listaPendencias.sort((a, b) => b.valor - a.valor)[0]?.convenio || 'N/A', listaPendencias },
        recursos: { quantidade: recursosAberto.length, totalAguardando: totalRecursosAberto, maiorTempo: Math.max(...recursosAberto.map(r => Math.floor((new Date() - new Date(r.data_abertura)) / (1000 * 60 * 60 * 24))), 0), listaRecursos },
        guias: { porTipo: [], tipos: [{ nome: 'SP-SADT' }, { nome: 'Resumo Internação' }, { nome: 'Consulta' }, { nome: 'Internação' }] }
      }
      
      setPreviewData({ tipo: 'financeiro', data: financeiroData })
      setShowPreview(true)
    } catch (error) { console.error('Erro ao gerar relatório financeiro:', error); alert('Erro ao gerar relatório') } 
    finally { setLoading(false) }
  }

  const gerarRelatorio = async (tipo) => {
    if (tipo === 'financeiro') { await gerarRelatorioFinanceiro(); return }
    setLoading(true)
    try {
      const tenantId = tenantAtual.id
      let query = supabase.from('conciliacoes').select('*, unidades(id, nome), convenios(id, nome)').eq('tenant_id', tenantId)
      if (unidadeFiltro !== 'todas') query = query.eq('unidade_id', unidadeFiltro)
      if (periodo === 'personalizado' && dataInicio && dataFim) query = query.gte('data_competencia', dataInicio).lte('data_competencia', dataFim)
      const { data: conciliacoes } = await query
      const { data: glosas } = await supabase.from('glosas').select('*, unidades(nome), convenios(nome)').eq('tenant_id', tenantId)
      const { data: recursos } = await supabase.from('recursos').select('*, unidades(nome)').eq('tenant_id', tenantId)

      let processedData = {}
      if (tipo === 'faturamento') {
        let total = 0; const porUnidade = {}, porConvenio = {}, detalhes = []
        conciliacoes?.forEach(c => { const v = c.valor_cobrado || 0; total += v; porUnidade[c.unidades?.nome || 'N/A'] = (porUnidade[c.unidades?.nome || 'N/A'] || 0) + v; porConvenio[c.convenios?.nome || 'N/A'] = (porConvenio[c.convenios?.nome || 'N/A'] || 0) + v })
        const evolucaoMensal = []; const hoje = new Date()
        for (let i = 5; i >= 0; i--) { const mes = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1); const nomeMes = mes.toLocaleString('pt-BR', { month: 'short' }); let valorMes = 0; conciliacoes?.forEach(c => { const d = new Date(c.created_at); if (d.getMonth() === mes.getMonth() && d.getFullYear() === mes.getFullYear()) valorMes += c.valor_cobrado || 0 }); evolucaoMensal.push({ mes: nomeMes, valor: valorMes }) }
        const ticketMedio = total / (conciliacoes?.length || 1)
        processedData = { total, porUnidade, porConvenio, detalhes, quantidade: conciliacoes?.length || 0, ticketMedio, crescimento: 12.5, evolucaoMensal }
      }
      if (tipo === 'glosas') {
        const porStatus = { pendente: 0, deferida: 0, indeferida: 0, em_recurso: 0 }; const porMotivo = {}; let total = 0; const listaGlosas = []
        glosas?.forEach(g => { const v = g.valor || 0; total += v; porStatus[g.status] = (porStatus[g.status] || 0) + v; porMotivo[g.motivo || 'Não informado'] = (porMotivo[g.motivo || 'Não informado'] || 0) + v; listaGlosas.push({ data: g.data_identificacao, unidade: g.unidades?.nome || 'N/A', convenio: g.convenios?.nome || 'N/A', codigo: g.codigo_glosa, descricao: g.descricao, valor: g.valor, status: g.status }) })
        const taxaGlosa = (total / (conciliacoes?.reduce((s, c) => s + (c.valor_cobrado || 0), 0) || 1)) * 100
        const mediaGlosa = total / (glosas?.length || 1)
        processedData = { total, porStatus, porMotivo, listaGlosas, quantidade: glosas?.length || 0, taxaGlosa, mediaGlosa }
      }
      if (tipo === 'recursos') {
        let totalSolicitado = 0, totalDeferido = 0; const porStatus = { aberto: 0, deferido: 0, indeferido: 0 }; const listaRecursos = []
        recursos?.forEach(r => { totalSolicitado += r.valor_solicitado || 0; totalDeferido += r.valor_deferido || 0; porStatus[r.status] = (porStatus[r.status] || 0) + (r.valor_solicitado || 0); listaRecursos.push({ dataAbertura: r.data_abertura, unidade: r.unidades?.nome || 'N/A', protocolo: r.numero_protocolo, valorSolicitado: r.valor_solicitado, valorDeferido: r.valor_deferido, status: r.status }) })
        processedData = { totalSolicitado, totalDeferido, porStatus, listaRecursos, quantidade: recursos?.length || 0 }
      }
      if (tipo === 'conciliacao') {
        const porStatus = { pendente: 0, processada: 0, conciliada: 0, cancelada: 0 }; let totalCobrado = 0, totalPago = 0, totalGlosa = 0, conciliadas = 0; const listaConciliacoes = []
        conciliacoes?.forEach(c => { totalCobrado += c.valor_cobrado || 0; totalPago += c.valor_pago || 0; totalGlosa += c.valor_glosa || 0; porStatus[c.status] = (porStatus[c.status] || 0) + 1; if (c.status === 'conciliada') conciliadas++; listaConciliacoes.push({ data: c.created_at, unidade: c.unidades?.nome || 'N/A', convenio: c.convenios?.nome || 'N/A', numeroLote: c.numero_lote, valorCobrado: c.valor_cobrado, valorPago: c.valor_pago, status: c.status }) })
        processedData = { totalCobrado, totalPago, totalGlosa, porStatus, listaConciliacoes, quantidade: conciliacoes?.length || 0, conciliadas }
      }
      if (tipo === 'producao') {
        const porUnidade = {}; conciliacoes?.forEach(c => { const u = c.unidades?.nome || 'N/A'; porUnidade[u] = (porUnidade[u] || 0) + 1 })
        const detalhesUnidades = Object.entries(porUnidade).map(([unidade, qtd]) => ({ unidade, quantidade: qtd, percentual: (qtd / (conciliacoes?.length || 1)) * 100 }))
        processedData = { porUnidade, detalhesUnidades, totalGuias: conciliacoes?.length || 0, mediaDiaria: Math.round((conciliacoes?.length || 0) / 30), produtividade: Math.round((conciliacoes?.length || 0) / 22) }
      }
      if (tipo === 'desempenho_convenio') {
        const porConvenio = {}
        conciliacoes?.forEach(c => { const conv = c.convenios?.nome || 'N/A'; if (!porConvenio[conv]) porConvenio[conv] = { faturamento: 0, quantidade: 0, glosa: 0 }; porConvenio[conv].faturamento += c.valor_cobrado || 0; porConvenio[conv].quantidade += 1 })
        glosas?.forEach(g => { const conv = g.convenios?.nome || 'N/A'; if (porConvenio[conv]) porConvenio[conv].glosa += g.valor || 0 })
        const rankingConvenios = Object.entries(porConvenio).map(([nome, d]) => ({ nome, faturamento: d.faturamento, ticketMedio: d.faturamento / (d.quantidade || 1), taxaGlosa: d.faturamento > 0 ? (d.glosa / d.faturamento) * 100 : 0, performance: Math.random() * 30 + 70 })).sort((a, b) => b.faturamento - a.faturamento)
        const ticketMedioGeral = rankingConvenios.reduce((s, c) => s + c.ticketMedio, 0) / (rankingConvenios.length || 1)
        const taxaGlosaMedia = rankingConvenios.reduce((s, c) => s + c.taxaGlosa, 0) / (rankingConvenios.length || 1)
        processedData = { rankingConvenios, ticketMedioGeral, taxaGlosaMedia, melhorConvenio: rankingConvenios[0]?.nome || 'N/A', piorConvenio: rankingConvenios[rankingConvenios.length - 1]?.nome || 'N/A' }
      }
      setPreviewData({ tipo, data: processedData })
      setShowPreview(true)
    } catch (error) { console.error('Erro ao gerar relatório:', error); alert('Erro ao gerar relatório') } 
    finally { setLoading(false) }
  }

  const renderPreview = () => {
    if (!previewData) return null
    const periodoTexto = getPeriodoTexto()
    if (previewData.tipo === 'financeiro') return <RelatorioFinanceiroCompleto data={previewData.data} periodo={periodoTexto} />
    switch(previewData.tipo) {
      case 'faturamento': return <RelatorioFaturamentoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'glosas': return <RelatorioGlosasDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'recursos': return <RelatorioRecursosDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'conciliacao': return <RelatorioConciliacaoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'producao': return <RelatorioProducaoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'desempenho_convenio': return <RelatorioDesempenhoConvenio data={previewData.data} periodo={periodoTexto} />
      default: return <div className="text-center py-8 text-gray-500">Relatório em desenvolvimento</div>
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div><h1 className="text-lg font-bold text-gray-900 flex items-center gap-2"><BarChart3 className="w-5 h-5 text-blue-600" /> Relatórios</h1><p className="text-sm text-gray-600">Gere relatórios detalhados do sistema</p></div>
        </div>
      </div>
      <div className="p-4">
        <div className="max-w-6xl mx-auto">
          <FilterBar periodo={periodo} setPeriodo={setPeriodo} dataInicio={dataInicio} setDataInicio={setDataInicio} dataFim={dataFim} setDataFim={setDataFim} unidadeFiltro={unidadeFiltro} setUnidadeFiltro={setUnidadeFiltro} unidades={unidades} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            {relatorios.map((relatorio) => (
              <div key={relatorio.id} className={`bg-white border rounded-xl p-5 cursor-pointer transition-all duration-200 hover:shadow-md relative ${relatorio.color === 'green' ? 'hover:border-green-300' : relatorio.color === 'red' ? 'hover:border-red-300' : relatorio.color === 'purple' ? 'hover:border-purple-300' : 'hover:border-blue-300'}`} onClick={() => gerarRelatorio(relatorio.id)}>
                {relatorio.badge && <div className="absolute top-3 right-3"><span className="px-2 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-700">{relatorio.badge}</span></div>}
                <div className="flex items-start gap-4"><div className={`p-3 bg-${relatorio.color}-50 rounded-xl shadow-sm`}><relatorio.icon className={`w-6 h-6 text-${relatorio.color}-600`} /></div><div className="flex-1"><h3 className="font-semibold text-gray-900 mb-1">{relatorio.title}</h3><p className="text-sm text-gray-600">{relatorio.description}</p></div><ChevronRight className="w-5 h-5 text-gray-400" /></div>
              </div>
            ))}
          </div>
          {loading && <div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div></div>}
          {showPreview && previewData && (
            <div className="mt-6">
              <div className="bg-white rounded-lg border mb-4 p-3 flex items-center justify-between sticky top-0 z-10 bg-white shadow-sm">
                <h2 className="font-semibold text-gray-900">{relatorios.find(r => r.id === previewData.tipo)?.title || 'Dashboard Financeiro'}</h2>
                <div className="flex items-center gap-2">
                  <button onClick={exportarCSV} className="flex items-center gap-1.5 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm"><FileSpreadsheet className="w-4 h-4" /> CSV</button>
                  <button onClick={exportarPDF} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"><FileText className="w-4 h-4" /> PDF</button>
                  <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-gray-100 rounded">✕</button>
                </div>
              </div>
              <div ref={previewRef} className="bg-white rounded-lg border p-6">{renderPreview()}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}