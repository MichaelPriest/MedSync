import { swalInfo } from '../../lib/swal'
import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { buscarTodasPaginas } from '../../lib/supabase/queryAllPages'
import { consolidarRecursos } from '../../utils/recursoConsolidacao'
import { ChevronLeft, AlertCircle, TrendingUp, CheckCircle, PieChart, Download, Hash, Clock, TrendingDown, Package, HelpCircle, Printer, Scale, XCircle, Copy, RefreshCw, LayoutGrid, Eye } from 'lucide-react'
import { DocumentoClinicoIcon as FileText, FinanceiroClinicoIcon as DollarSign, AgendaClinicaIcon as Calendar, UnidadeClinicaIcon as Building2, NotaFiscalIcon as Receipt, RelatorioClinicoIcon as BarChart3, FinanceiroClinicoIcon as Wallet } from '../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, GuiaFaturamentoIcon as FileCode } from '../../components/layout/MedSyncTissIcons'
import { PieChart as RePieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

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

// =============================================
// COMPONENTE: ComposicaoFinanceira (Gráfico)
// =============================================
const ComposicaoFinanceira = ({ conciliacao, stats }) => {
  const data = [
    { name: 'Valor Pago', value: conciliacao?.valor_pago || 0, color: '#22c55e' },
    { name: 'Valor Glosa', value: stats.glosas.valor || 0, color: '#ef4444' },
    { name: 'Valor Recuperado', value: stats.recursos.valorDeferido || 0, color: '#8b5cf6' }
  ].filter(item => item.value > 0)
  
  if (data.length === 0) return null
  
  return (
    <div className="bg-white rounded-lg border p-4">
      <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm">
        <PieChart className="w-4 h-4 text-blue-600" />
        Composição Financeira
      </h3>
      <ResponsiveContainer width="100%" height={250}>
        <RePieChart>
          <Pie data={data} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}>
            {data.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
          </Pie>
          <RechartsTooltip formatter={(value) => `R$ ${value.toLocaleString('pt-BR')}`} />
          <Legend />
        </RePieChart>
      </ResponsiveContainer>
    </div>
  )
}

// =============================================
// COMPONENTE: Timeline
// =============================================
const Timeline = ({ conciliacao, stats }) => {
  const events = [
    { date: conciliacao?.created_at, title: 'Conciliação Criada', icon: <FileText className="w-4 h-4" />, color: 'blue' },
    { date: conciliacao?.data_processamento, title: 'Data Apresentação', icon: <Calendar className="w-4 h-4" />, color: 'green' },
    ...(conciliacao?.data_pagamento ? [{ date: conciliacao.data_pagamento, title: 'Previsão Pagamento', icon: <DollarSign className="w-4 h-4" />, color: 'orange' }] : []),
    ...(stats.glosas.count > 0 ? [{ date: null, title: `${stats.glosas.count} Glosa(s) Registrada(s)`, icon: <AlertCircle className="w-4 h-4" />, color: 'red' }] : []),
    ...(stats.recursos.count > 0 ? [{ date: null, title: `${stats.recursos.count} Recurso(s) Protocolado(s)`, icon: <Scale className="w-4 h-4" />, color: 'purple' }] : [])
  ].filter(e => e.date || e.title)

  if (events.length === 0) return null

  return (
    <div className="bg-white rounded-lg border p-4">
      <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm">
        <Clock className="w-4 h-4 text-gray-600" />
        Linha do Tempo
      </h3>
      <div className="space-y-3">
        {events.map((event, idx) => (
          <div key={idx} className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center bg-${event.color}-100`}>
              <span className={`text-${event.color}-600`}>{event.icon}</span>
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">{event.title}</p>
              {event.date && <p className="text-xs text-gray-400">{new Date(event.date).toLocaleDateString('pt-BR')}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: PerformanceIndicators
// =============================================
const PerformanceIndicators = ({ conciliacao, stats, taxaGlosa: _taxaGlosa, taxaRecurso: _taxaRecurso, taxaRecuperacao: _taxaRecuperacao }) => {
  const eficienciaFinanceira = conciliacao?.valor_cobrado > 0 
    ? ((conciliacao?.valor_pago || 0) / conciliacao.valor_cobrado * 100).toFixed(1) : 0
  const taxaRecursoSucesso = stats.recursos.valorSolicitado > 0
    ? ((stats.recursos.valorDeferido / stats.recursos.valorSolicitado) * 100).toFixed(1) : 0
  
  return (
    <div className="grid grid-cols-2 gap-3 mt-4">
      <div className="bg-white rounded-lg border p-3 text-center">
        <p className="text-xs text-gray-500">Eficiência Financeira</p>
        <p className="text-2xl font-bold text-blue-600">{eficienciaFinanceira}%</p>
        <div className="w-full bg-gray-200 rounded-full h-1.5 mt-2">
          <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${eficienciaFinanceira}%` }}></div>
        </div>
      </div>
      <div className="bg-white rounded-lg border p-3 text-center">
        <p className="text-xs text-gray-500">Recuperação Efetiva de Recursos</p>
        <p className="text-2xl font-bold text-green-600">{taxaRecursoSucesso}%</p>
        <div className="w-full bg-gray-200 rounded-full h-1.5 mt-2">
          <div className="bg-green-600 h-1.5 rounded-full" style={{ width: `${taxaRecursoSucesso}%` }}></div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: EspelhoConta (Versão para PDF/Impressão)
// =============================================
const EspelhoConta = ({ conciliacao, guias, glosas, recursos, onClose, onGeneratePDF }) => {
  const totalRecursosDeferidos = guias
    .reduce((sum, guia) => sum + (Number(guia.valor_recurso_deferido) || 0), 0)
  
  const totalRecursosIndeferidos = recursos
    .filter(r => r.status === 'indeferido')
    .reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)

  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)
  const totalRecursosSolicitados = recursos.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)

  return (
    <div className="fixed inset-0 bg-black/50 z-50 overflow-y-auto">
      <div className="espelho-conta p-8 max-w-5xl mx-auto bg-white my-8 rounded-lg shadow-2xl" style={{ width: '210mm' }}>
        {/* Cabeçalho */}
        <div className="text-center mb-6 pb-4 border-b-2 border-gray-300">
          <h1 className="text-2xl font-bold text-gray-900">ESPELHO DA CONTA - CONCILIAÇÃO HOSPITALAR</h1>
          <p className="text-sm text-gray-600 mt-1">MedSync Tecnologia em Saúde Ltda</p>
          <p className="text-xs text-gray-500">CNPJ: 54.321.098/0001-77</p>
        </div>

        {/* Informações da Conciliação */}
        <div className="mb-6">
          <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">DADOS DA CONCILIAÇÃO</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="flex"><span className="w-32 font-medium">Nº Lote/Pré-Nota:</span><span>{conciliacao?.numero_lote || 'N/A'}</span></div>
            <div className="flex"><span className="w-32 font-medium">Protocolo:</span><span>{conciliacao?.protocolo || 'N/A'}</span></div>
            <div className="flex"><span className="w-32 font-medium">Unidade:</span><span>{conciliacao?.unidades?.nome || 'N/A'}</span></div>
            <div className="flex"><span className="w-32 font-medium">Convênio:</span><span>{conciliacao?.convenios?.nome || 'N/A'}</span></div>
            <div className="flex"><span className="w-32 font-medium">Competência:</span><span>{conciliacao?.data_competencia ? new Date(conciliacao.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</span></div>
            <div className="flex"><span className="w-32 font-medium">Data Apresentação:</span><span>{conciliacao?.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : 'N/A'}</span></div>
            <div className="flex"><span className="w-32 font-medium">Data Pagamento:</span><span>{conciliacao?.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}</span></div>
            <div className="flex"><span className="w-32 font-medium">Tributos:</span><span>R$ {(conciliacao?.valor_tributos || 0).toLocaleString('pt-BR')}</span></div>
            <div className="flex"><span className="w-32 font-medium">Status:</span><span className="capitalize">{conciliacao?.status || 'Pendente'}</span></div>
          </div>
        </div>

        {/* Resumo Financeiro */}
        <div className="mb-6">
          <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">RESUMO FINANCEIRO</h2>
          <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
            <div className="text-center p-3 bg-blue-50 rounded"><p className="text-xs text-gray-500">Valor Cobrado</p><p className="text-xl font-bold text-blue-600">R$ {(conciliacao?.valor_cobrado || 0).toLocaleString('pt-BR')}</p></div>
            <div className="text-center p-3 bg-green-50 rounded"><p className="text-xs text-gray-500">Valor Pago</p><p className="text-xl font-bold text-green-600">R$ {(conciliacao?.valor_pago || 0).toLocaleString('pt-BR')}</p></div>
            <div className="text-center p-3 bg-amber-50 rounded"><p className="text-xs text-gray-500">Tributos</p><p className="text-xl font-bold text-amber-600">R$ {(conciliacao?.valor_tributos || 0).toLocaleString('pt-BR')}</p></div>
            <div className="text-center p-3 bg-red-50 rounded"><p className="text-xs text-gray-500">Valor Glosa</p><p className="text-xl font-bold text-red-600">R$ {totalGlosas.toLocaleString('pt-BR')}</p></div>
            <div className="text-center p-3 bg-purple-50 rounded"><p className="text-xs text-gray-500">Recurso Solicitado</p><p className="text-xl font-bold text-purple-600">R$ {totalRecursosSolicitados.toLocaleString('pt-BR')}</p></div>
            <div className="text-center p-3 bg-green-50 rounded"><p className="text-xs text-gray-500">Recurso Deferido (Pago)</p><p className="text-xl font-bold text-green-600">R$ {totalRecursosDeferidos.toLocaleString('pt-BR')}</p></div>
            <div className="text-center p-3 bg-orange-50 rounded"><p className="text-xs text-gray-500">Recurso Indeferido</p><p className="text-xl font-bold text-red-600">R$ {totalRecursosIndeferidos.toLocaleString('pt-BR')}</p></div>
          </div>
        </div>

        {/* Guias TISS */}
        <div className="mb-6">
          <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">GUIAS TISS ({guias.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-gray-50">
                <tr>
                  <th className="border p-2 text-left">Guia</th>
                  <th className="border p-2 text-left">Senha</th>
                  <th className="border p-2 text-left">Carteira</th>
                  <th className="border p-2 text-right">Valor Informado</th>
                  <th className="border p-2 text-right">Valor Pago</th>
                  <th className="border p-2 text-right">Valor Glosa</th>
                  <th className="border p-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {guias.map((guia) => (
                  <tr key={guia.id} className="hover:bg-gray-50">
                    <td className="border p-2 font-mono text-xs">{guia.numero_guia_prestador || guia.numero_guia_operadora}</td>
                    <td className="border p-2">{guia.senha || '-'}</td>
                    <td className="border p-2">{guia.numero_carteira || '-'}</td>
                    <td className="border p-2 text-right">R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR')}</td>
                    <td className="border p-2 text-right text-green-600">R$ {(guia.valor_pago_guia || 0).toLocaleString('pt-BR')}</td>
                    <td className="border p-2 text-right text-red-600">R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR')}</td>
                    <td className="border p-2 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${guia.valor_pago_guia > 0 ? 'bg-green-100 text-green-700' : guia.valor_glosa_guia > 0 ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {guia.valor_pago_guia > 0 ? 'Paga' : guia.valor_glosa_guia > 0 ? 'Com Glosa' : 'Pendente'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Glosas Detalhadas */}
        {glosas.length > 0 && (
          <div className="mb-6">
            <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">GLOSAS DETALHADAS ({glosas.length})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-red-50">
                  <tr>
                    <th className="border p-2 text-left">Código</th>
                    <th className="border p-2 text-left">Descrição</th>
                    <th className="border p-2 text-left">Motivo</th>
                    <th className="border p-2 text-right">Valor</th>
                    <th className="border p-2 text-center">Status</th>
                    <th className="border p-2 text-center">Recurso</th>
                  </tr>
                </thead>
                <tbody>
                  {glosas.map((glosa) => (
                    <tr key={glosa.id} className="hover:bg-gray-50">
                      <td className="border p-2 font-mono">{glosa.codigo_glosa || 'N/A'}</td>
                      <td className="border p-2">{glosa.descricao || '-'}</td>
                      <td className="border p-2">{glosa.motivo || '-'}</td>
                      <td className="border p-2 text-right text-red-600">R$ {(glosa.valor || 0).toLocaleString('pt-BR')}</td>
                      <td className="border p-2 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-xs ${['aceito', 'aceita', 'deferida'].includes(glosa.status) ? 'bg-green-100 text-green-700' : glosa.status === 'em_recurso' ? 'bg-blue-100 text-blue-700' : 'bg-yellow-100 text-yellow-700'}`}>
                          {['aceito', 'aceita', 'deferida'].includes(glosa.status) ? 'Aceita' : glosa.status === 'em_recurso' ? 'Em Recurso' : 'Pendente'}
                        </span>
                      </td>
                      <td className="border p-2 text-center">
                        {glosa.status === 'em_recurso' || glosa.possui_recurso ? <span className="text-blue-600 text-xs">✓ Recurso</span> : ['aceito', 'aceita', 'deferida'].includes(glosa.status) ? <span className="text-green-600 text-xs">Glosa Aceita</span> : <span className="text-orange-600 text-xs">Aguardando</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-red-50 font-bold">
                  <tr>
                    <td colSpan="3" className="border p-2 text-right">TOTAL GLOSAS:</td>
                    <td className="border p-2 text-right text-red-600">R$ {glosas.reduce((sum, g) => sum + (g.valor || 0), 0).toLocaleString('pt-BR')}</td>
                    <td colSpan="2" className="border p-2"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* Recursos */}
        {recursos.length > 0 && (
          <div className="mb-6">
            <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">RECURSOS ({recursos.length})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-purple-50">
                  <tr>
                    <th className="border p-2 text-left">Protocolo</th>
                    <th className="border p-2 text-left">Justificativa</th>
                    <th className="border p-2 text-right">Valor Solicitado</th>
                    <th className="border p-2 text-center">Status</th>
                    <th className="border p-2 text-center">Data Resposta</th>
                  </tr>
                </thead>
                <tbody>
                  {recursos.map((recurso) => (
                    <tr key={recurso.id} className="hover:bg-gray-50">
                      <td className="border p-2 font-mono">{recurso.numero_protocolo || 'N/A'}</td>
                      <td className="border p-2">{recurso.justificativa || '-'}</td>
                      <td className="border p-2 text-right">R$ {(recurso.valor_solicitado || 0).toLocaleString('pt-BR')}</td>
                      <td className="border p-2 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-xs ${recurso.status === 'deferido' ? 'bg-green-100 text-green-700' : recurso.status === 'indeferido' ? 'bg-red-100 text-red-700' : recurso.status === 'parcialmente_deferido' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'}`}>
                          {recurso.status === 'deferido' ? 'Deferido' : recurso.status === 'indeferido' ? 'Indeferido' : recurso.status === 'parcialmente_deferido' ? 'Parcial' : 'Em Análise'}
                        </span>
                      </td>
                      <td className="border p-2 text-center">{recurso.data_resposta ? new Date(recurso.data_resposta).toLocaleDateString('pt-BR') : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Observações */}
        {conciliacao?.observacoes && (
          <div className="mb-6">
            <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">OBSERVAÇÕES</h2>
            <div className="p-3 bg-gray-50 rounded border">
              <p className="text-sm whitespace-pre-wrap">{conciliacao.observacoes}</p>
            </div>
          </div>
        )}

        {/* Rodapé */}
        <div className="mt-8 pt-4 border-t text-center text-xs text-gray-500">
          <p>Documento gerado por MedSync - Sistema de Conciliação Hospitalar</p>
          <p>Data de emissão: {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR')}</p>
        </div>

        {/* Botões de ação */}
        <div className="print:hide fixed bottom-4 right-4 flex gap-2">
          <button onClick={onGeneratePDF} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2">
            <FileText className="w-4 h-4" /> Gerar PDF
          </button>
          <button onClick={() => window.print()} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2">
            <Printer className="w-4 h-4" /> Imprimir
          </button>
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-gray-50">Fechar</button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function ResumoConciliacao() {
  const { id } = useParams()
  const [loading, setLoading] = useState(true)
  const [conciliacao, setConciliacao] = useState(null)
  const [guias, setGuias] = useState([])
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [showEspelho, setShowEspelho] = useState(false)
  const [viewMode, setViewMode] = useState('compact')
  const [stats, setStats] = useState({
    glosas: { count: 0, valor: 0, pendentes: 0, deferidas: 0, emRecurso: 0, aceitas: 0, parciais: 0 },
    recursos: { count: 0, valorSolicitado: 0, valorDeferido: 0, valorIndeferido: 0, abertos: 0, deferidos: 0, indeferidos: 0, parciais: 0 },
    guias: { count: 0, comGlosa: 0, conciliadas: 0, pendentes: 0, pagas: 0, valorTotal: 0, valorPago: 0 }
  })

  useEffect(() => {
    carregarDados()
  }, [id])

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data: conc } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      
      const { data: guiasData } = await buscarTodasPaginas(() => supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
        .order('id', { ascending: true }))
      
      const { data: glosasData } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
      
      const { data: recursosData } = await supabase
        .from('recursos')
        .select('*')
        .eq('conciliacao_id', id)

      const guiasList = guiasData || []
      const glosasList = glosasData || []
      const recursosList = recursosData || []

      const totalGlosaReal = glosasList.reduce((sum, g) => sum + (Number(g.valor) || 0), 0)
      const totalGlosaAtual = guiasList.reduce((sum, g) => sum + (Number(g.valor_glosa_guia) || 0), 0)
      const totaisRecurso = consolidarRecursos(recursosList)
      const totalRecursoSolicitadoReal = totaisRecurso.solicitado
      const totalRecursoDeferidoReal = guiasList.reduce(
        (sum, guia) => sum + (Number(guia.valor_recurso_deferido) || 0),
        0
      )
      const totalRecursoIndeferidoReal = totaisRecurso.indeferido

      setConciliacao({ ...conc, valor_glosa: totalGlosaAtual, valor_glosa_original: Math.max(Number(conc?.valor_glosa_original) || 0, totalGlosaReal), valor_recurso: totalRecursoSolicitadoReal })
      setGuias(guiasList)
      setGlosas(glosasList)
      setRecursos(recursosList)

      setStats({
        glosas: { 
          count: glosasList.length, 
          valor: totalGlosaReal, 
          pendentes: glosasList.filter(g => g.status === 'pendente').length, 
          deferidas: glosasList.filter(g => ['aceito', 'aceita', 'deferida'].includes(g.status)).length,
          emRecurso: glosasList.filter(g => g.status === 'em_recurso').length, 
          aceitas: glosasList.filter(g => ['aceito', 'aceita', 'deferida'].includes(g.status)).length,
          parciais: glosasList.filter(g => g.status === 'parcial').length
        },
        recursos: { 
          count: recursosList.length, 
          valorSolicitado: totalRecursoSolicitadoReal, 
          valorDeferido: totalRecursoDeferidoReal, 
          valorIndeferido: totalRecursoIndeferidoReal, 
          abertos: recursosList.filter(r => r.status === 'aberto' || r.status === 'em_analise').length, 
          deferidos: guiasList.filter(g => (Number(g.valor_recurso_deferido) || 0) > 0).length, 
          indeferidos: recursosList.filter(r => r.status === 'indeferido').length, 
          parciais: recursosList.filter(r => r.status === 'parcialmente_deferido').length 
        },
        guias: { 
          count: guiasList.length, 
          comGlosa: guiasList.filter(g => g.valor_glosa_guia > 0).length, 
          conciliadas: guiasList.filter(g => g.status_conciliacao === 'conciliada' || g.valor_pago_guia > 0).length, 
          pendentes: guiasList.filter(g => (g.status_conciliacao === 'pendente' || !g.status_conciliacao) && (g.valor_glosa_guia === 0 || !g.valor_glosa_guia) && (!g.valor_pago_guia || g.valor_pago_guia === 0)).length, 
          pagas: guiasList.filter(g => g.valor_pago_guia > 0).length, 
          valorTotal: guiasList.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0), 
          valorPago: guiasList.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0) 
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
      valor_glosa: stats.glosas.valor,
      valor_recurso_solicitado: stats.recursos.valorSolicitado,
      valor_recurso_deferido: stats.recursos.valorDeferido,
      valor_recurso_indeferido: stats.recursos.valorIndeferido,
      data_exportacao: new Date().toISOString()
    }
    const csv = Object.entries(dados).map(([key, value]) => `"${key}","${value}"`).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.download = `resumo_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.csv`
    a.href = url
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleCopyResumo = () => {
    const texto = `
Resumo da Conciliação - ${conciliacao?.numero_lote}
Data: ${new Date().toLocaleDateString('pt-BR')}
Valor Cobrado: R$ ${conciliacao?.valor_cobrado?.toLocaleString('pt-BR')}
Valor Pago: R$ ${conciliacao?.valor_pago?.toLocaleString('pt-BR')}
Valor Glosa: R$ ${stats.glosas.valor.toLocaleString('pt-BR')}
Recurso Solicitado: R$ ${stats.recursos.valorSolicitado.toLocaleString('pt-BR')}
Recurso Deferido (Pago): R$ ${stats.recursos.valorDeferido.toLocaleString('pt-BR')}
Saldo a Receber: R$ ${(conciliacao?.valor_cobrado - conciliacao?.valor_pago).toLocaleString('pt-BR')}
Eficiência: ${conciliacao?.valor_cobrado > 0 ? ((conciliacao?.valor_pago / conciliacao.valor_cobrado) * 100).toFixed(1) : 0}%
    `.trim()
    navigator.clipboard.writeText(texto)
    void swalInfo('Aviso', 'Resumo copiado para área de transferência!')
  }

  const handleGerarPDF = async () => {
    const doc = new jsPDF()
    const dataAtual = new Date().toLocaleDateString('pt-BR')
    
    doc.setFontSize(18)
    doc.text(`Resumo da Conciliação - ${conciliacao?.numero_lote}`, 14, 20)
    doc.setFontSize(10)
    doc.text(`Data de emissão: ${dataAtual}`, 14, 30)
    doc.text(`Unidade: ${conciliacao?.unidades?.nome || 'N/A'}`, 14, 38)
    doc.text(`Convênio: ${conciliacao?.convenios?.nome || 'N/A'}`, 14, 46)
    
    doc.setFontSize(12)
    doc.text('Resumo Financeiro', 14, 58)
    autoTable(doc, {
      startY: 62,
      head: [['Descrição', 'Valor']],
      body: [
        ['Valor Cobrado', `R$ ${(conciliacao?.valor_cobrado || 0).toLocaleString('pt-BR')}`],
        ['Valor Pago', `R$ ${(conciliacao?.valor_pago || 0).toLocaleString('pt-BR')}`],
        ['Valor Glosa', `R$ ${stats.glosas.valor.toLocaleString('pt-BR')}`],
        ['Recurso Solicitado', `R$ ${stats.recursos.valorSolicitado.toLocaleString('pt-BR')}`],
        ['Recurso Deferido (Pago)', `R$ ${stats.recursos.valorDeferido.toLocaleString('pt-BR')}`],
        ['Recurso Indeferido', `R$ ${stats.recursos.valorIndeferido.toLocaleString('pt-BR')}`],
        ['Saldo a Receber', `R$ ${(conciliacao?.valor_cobrado - conciliacao?.valor_pago).toLocaleString('pt-BR')}`]
      ],
      theme: 'striped',
      headStyles: { fillColor: [41, 128, 185], textColor: 255 },
      styles: { fontSize: 9 }
    })
    
    doc.save(`resumo_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.pdf`)
  }

  const getPaymentStatus = () => {
    if (!conciliacao?.data_pagamento) return null
    const hoje = new Date()
    const dataPagamento = new Date(conciliacao.data_pagamento)
    const diasRestantes = Math.ceil((dataPagamento - hoje) / (1000 * 60 * 60 * 24))
    
    if (diasRestantes < 0) {
      return { status: 'atrasado', text: `${Math.abs(diasRestantes)} dias em atraso`, color: 'red' }
    } else if (diasRestantes <= 5) {
      return { status: 'proximo', text: `Vence em ${diasRestantes} dias`, color: 'yellow' }
    }
    return null
  }

  if (loading) {
    return <div className="flex items-center justify-center h-screen bg-gray-50"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div></div>
  }

  const paymentStatus = getPaymentStatus()
  const _saldoReceber = (conciliacao?.valor_cobrado || 0) - (conciliacao?.valor_pago || 0)
  const taxaGlosa = conciliacao?.valor_cobrado > 0 ? ((stats.glosas.valor / conciliacao.valor_cobrado) * 100).toFixed(2) : 0
  const taxaRecuperacao = stats.glosas.valor > 0 ? ((stats.recursos.valorDeferido / stats.glosas.valor) * 100).toFixed(2) : 0
  const taxaRecurso = stats.glosas.valor > 0 ? ((stats.recursos.valorSolicitado / stats.glosas.valor) * 100).toFixed(2) : 0

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg"><ChevronLeft className="w-5 h-5 text-gray-600" /></Link>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2"><BarChart3 className="w-5 h-5 text-blue-600" />Resumo Estatístico</h1>
                  {paymentStatus && (
                    <div className={`inline-flex items-center gap-1.5 px-2 py-1 bg-${paymentStatus.color === 'red' ? 'red' : 'yellow'}-100 text-${paymentStatus.color === 'red' ? 'red' : 'yellow'}-700 rounded-lg text-xs`}>
                      <AlertCircle className="w-3 h-3" /> {paymentStatus.text}
                    </div>
                  )}
                </div>
                <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote} • {conciliacao?.unidades?.nome} • {conciliacao?.convenios?.nome}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={() => setViewMode(viewMode === 'compact' ? 'detailed' : 'compact')} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5">
                <LayoutGrid className="w-4 h-4" /> {viewMode === 'compact' ? 'Detalhado' : 'Resumido'}
              </button>
              <button onClick={handleCopyResumo} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5">
                <Copy className="w-4 h-4" /> Copiar
              </button>
              <button onClick={handleGerarPDF} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5">
                <FileText className="w-4 h-4" /> PDF
              </button>
              <button onClick={() => setShowEspelho(true)} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5">
                <Printer className="w-4 h-4" /> Espelho
              </button>
              <button onClick={handleExportar} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5">
                <Download className="w-4 h-4" /> Exportar
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4">
        <div className="max-w-7xl mx-auto">
          {/* Cards de Valores Principais */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3 mb-4">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4 border border-blue-200">
              <div className="flex items-center gap-2 mb-2"><DollarSign className="w-5 h-5 text-blue-600" /><span className="text-sm font-medium text-gray-700">Valor Cobrado</span></div>
              <p className="text-2xl font-bold text-gray-900">R$ {conciliacao?.valor_cobrado?.toLocaleString('pt-BR') || '0,00'}</p>
              <p className="text-xs text-gray-500 mt-1">Total faturado</p>
            </div>
          
            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4 border border-green-200">
              <div className="flex items-center gap-2 mb-2"><CheckCircle className="w-5 h-5 text-green-600" /><span className="text-sm font-medium text-gray-700">Valor Pago</span></div>
              <p className="text-2xl font-bold text-green-600">R$ {conciliacao?.valor_pago?.toLocaleString('pt-BR') || '0,00'}</p>
              <p className="text-xs text-gray-500 mt-1">Total recebido</p>
            </div>
          
            <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg p-4 border border-red-200">
              <div className="flex items-center gap-2 mb-2"><AlertCircle className="w-5 h-5 text-red-600" /><span className="text-sm font-medium text-gray-700">Valor Glosa</span></div>
              <p className="text-2xl font-bold text-red-600">R$ {stats.glosas.valor.toLocaleString('pt-BR')}</p>
              <div className="flex items-center gap-1 mt-1"><p className="text-xs text-red-500">Taxa: {taxaGlosa}%</p><Tooltip content="Percentual do valor cobrado que foi glosado"><HelpCircle className="w-3 h-3 text-gray-400" /></Tooltip></div>
            </div>

            <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4 border border-orange-200">
              <div className="flex items-center gap-2 mb-2"><CheckCircle className="w-5 h-5 text-orange-600" /><span className="text-sm font-medium text-gray-700">Glosa Aceita</span></div>
              <p className="text-2xl font-bold text-orange-600">R$ {(Number(conciliacao?.valor_glosa_aceito) || 0).toLocaleString('pt-BR')}</p>
              <p className="text-xs text-gray-500 mt-1">Aceita sem recurso</p>
            </div>
          
            <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4 border border-purple-200">
              <div className="flex items-center gap-2 mb-2"><Scale className="w-5 h-5 text-purple-600" /><span className="text-sm font-medium text-gray-700">Recurso Solicitado</span></div>
              <p className="text-2xl font-bold text-purple-600">R$ {stats.recursos.valorSolicitado.toLocaleString('pt-BR')}</p>
              <div className="flex items-center gap-1 mt-1"><p className="text-xs text-purple-500">Contestação: {taxaRecurso}%</p><Tooltip content="Percentual do valor glosado que foi contestado"><HelpCircle className="w-3 h-3 text-gray-400" /></Tooltip></div>
            </div>
          
            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4 border border-green-200">
              <div className="flex items-center gap-2 mb-2"><CheckCircle className="w-5 h-5 text-green-600" /><span className="text-sm font-medium text-gray-700">Recurso Deferido (Pago)</span></div>
              <p className="text-2xl font-bold text-green-600">R$ {stats.recursos.valorDeferido.toLocaleString('pt-BR')}</p>
              <div className="flex items-center gap-1 mt-1"><p className="text-xs text-green-500">Recuperação: {taxaRecuperacao}%</p><Tooltip content="Percentual do valor recursado que foi efetivamente pago"><HelpCircle className="w-3 h-3 text-gray-400" /></Tooltip></div>
            </div>
          
            <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4 border border-orange-200">
              <div className="flex items-center gap-2 mb-2"><XCircle className="w-5 h-5 text-orange-600" /><span className="text-sm font-medium text-gray-700">Recurso Indeferido</span></div>
              <p className="text-2xl font-bold text-orange-600">R$ {stats.recursos.valorIndeferido.toLocaleString('pt-BR')}</p>
              <p className="text-xs text-gray-500 mt-1">Glosa mantida</p>
            </div>
          </div>

          {/* Detalhes em Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm"><FileText className="w-4 h-4 text-blue-600" />Glosas ({stats.glosas.count})</h3>
              <div className="space-y-2">
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Valor total glosado</span><span className="font-medium text-red-600">R$ {stats.glosas.valor.toLocaleString('pt-BR')}</span></div>
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Pendentes</span><span className="font-medium text-yellow-600">{stats.glosas.pendentes}</span></div>
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Em Recurso</span><span className="font-medium text-blue-600">{stats.glosas.emRecurso}</span></div>
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Glosas Aceitas</span><span className="font-medium text-green-600">{stats.glosas.aceitas}</span></div>
                <div className="flex justify-between py-1.5 text-sm"><span className="text-gray-600">Glosas Parciais</span><span className="font-medium text-orange-600">{stats.glosas.parciais}</span><Tooltip content="Glosas que podem ser contestadas via recurso"><HelpCircle className="w-3 h-3 text-gray-400 ml-1" /></Tooltip></div>
              </div>
            </div>

            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm"><Scale className="w-4 h-4 text-purple-600" />Recursos ({stats.recursos.count})</h3>
              <div className="space-y-2">
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Valor Solicitado</span><span className="font-medium text-purple-600">R$ {stats.recursos.valorSolicitado.toLocaleString('pt-BR')}</span></div>
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Valor Deferido (Pago)</span><span className="font-medium text-green-600">R$ {stats.recursos.valorDeferido.toLocaleString('pt-BR')}</span></div>
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Valor Indeferido</span><span className="font-medium text-red-600">R$ {stats.recursos.valorIndeferido.toLocaleString('pt-BR')}</span></div>
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Abertos</span><span className="font-medium text-yellow-600">{stats.recursos.abertos}</span></div>
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Guias com recurso pago</span><span className="font-medium text-green-600">{stats.recursos.deferidos}</span></div>
                <div className="flex justify-between py-1.5 text-sm"><span className="text-gray-600">Indeferidos</span><span className="font-medium text-red-600">{stats.recursos.indeferidos}</span></div>
              </div>
            </div>

            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm"><FileCode className="w-4 h-4 text-green-600" />Guias TISS ({stats.guias.count})</h3>
              <div className="space-y-2">
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Total de guias</span><span className="font-medium">{stats.guias.count}</span></div>
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Com glosa</span><span className="font-medium text-red-600">{stats.guias.comGlosa}</span></div>
                <div className="flex justify-between py-1.5 border-b text-sm"><span className="text-gray-600">Pagas</span><span className="font-medium text-green-600">{stats.guias.pagas}</span></div>
                <div className="flex justify-between py-1.5 text-sm"><span className="text-gray-600">Pendentes</span><span className="font-medium text-yellow-600">{stats.guias.pendentes}</span></div>
                <div className="flex justify-between pt-2 border-t text-sm"><span className="text-gray-600">Valor total das guias</span><span className="font-medium text-blue-600">R$ {stats.guias.valorTotal.toLocaleString('pt-BR')}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-600">Valor pago</span><span className="font-medium text-green-600">R$ {stats.guias.valorPago.toLocaleString('pt-BR')}</span></div>
              </div>
            </div>
          </div>

          {/* Modo Detalhado com Gráficos */}
          {viewMode === 'detailed' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
              <ComposicaoFinanceira conciliacao={conciliacao} stats={stats} />
              <Timeline conciliacao={conciliacao} stats={stats} />
            </div>
          )}

          {/* Performance Indicators */}
          <PerformanceIndicators conciliacao={conciliacao} stats={stats} taxaGlosa={taxaGlosa} taxaRecurso={taxaRecurso} taxaRecuperacao={taxaRecuperacao} />

          {/* Informações Gerais e Nota Fiscal */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm"><Building2 className="w-4 h-4 text-blue-600" />Informações Gerais</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-xs text-gray-500">Unidade</p><p className="font-medium">{conciliacao?.unidades?.nome || 'N/A'}</p></div>
                <div><p className="text-xs text-gray-500">Convênio</p><p className="font-medium">{conciliacao?.convenios?.nome || 'N/A'}</p></div>
                <div><p className="text-xs text-gray-500">Competência</p><p className="font-medium">{conciliacao?.data_competencia ? new Date(conciliacao.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                <div><p className="text-xs text-gray-500">Processamento</p><p className="font-medium">{conciliacao?.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                <div><p className="text-xs text-gray-500">Previsão Pagamento</p><p className="font-medium">{conciliacao?.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                <div><p className="text-xs text-gray-500">Status</p><p className="font-medium capitalize">{conciliacao?.status || 'N/A'}</p></div>
              </div>
            </div>

            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-sm"><Receipt className="w-4 h-4 text-green-600" />Notas Fiscais</h3>
              {(() => {
                const notas = Array.isArray(conciliacao?.metadata?.notas_fiscais) && conciliacao.metadata.notas_fiscais.length
                  ? conciliacao.metadata.notas_fiscais
                  : (conciliacao?.metadata?.nota_fiscal ? [conciliacao.metadata.nota_fiscal] : [])
                return notas.length ? (
                  <div className="space-y-3">
                    <p className="text-xs text-gray-500">{notas.length} nota(s) fiscal(is) vinculada(s)</p>
                    {notas.map((nota, index) => {
                      const nf = typeof nota === 'string' ? { numero: nota } : (nota || {})
                      return (
                        <div key={`resumo-nf-${index}-${nf.numero || ''}`} className="rounded-lg border border-gray-100 p-3 space-y-2 text-sm">
                          <div className="flex justify-between gap-3"><span className="text-gray-600">Número:</span><span className="font-medium text-right">{nf.numero || nf.nota_fiscal || 'N/A'}</span></div>
                          {nf.data_emissao && <div className="flex justify-between gap-3"><span className="text-gray-600">Data Emissão:</span><span className="font-medium text-right">{new Date(nf.data_emissao).toLocaleDateString('pt-BR')}</span></div>}
                          {nf.valor_total !== undefined && nf.valor_total !== null && nf.valor_total !== '' && <div className="flex justify-between gap-3"><span className="text-gray-600">Valor Total:</span><span className="font-medium text-green-600">R$ {Number(nf.valor_total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></div>}
                          {nf.url_arquivo && <a href={nf.url_arquivo} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-700 text-sm"><FileText className="w-4 h-4" />Visualizar PDF da NF {nf.numero || ''}</a>}
                        </div>
                      )
                    })}
                  </div>
                ) : <div className="text-center py-6"><Receipt className="w-10 h-10 text-gray-300 mx-auto mb-2" /><p className="text-sm text-gray-500">Nenhuma nota fiscal anexada</p></div>
              })()}
            </div>
          </div>

          {/* Observações */}
          {conciliacao?.observacoes && (
            <div className="mt-4 bg-white rounded-lg border p-4">
              <h3 className="font-semibold text-gray-900 mb-2 text-sm flex items-center gap-2"><FileText className="w-4 h-4 text-gray-600" />Observações</h3>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{conciliacao.observacoes}</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal do Espelho da Conta */}
      {showEspelho && (
        <EspelhoConta 
          conciliacao={conciliacao} 
          guias={guias} 
          glosas={glosas} 
          recursos={recursos} 
          onClose={() => setShowEspelho(false)}
          onGeneratePDF={handleGerarPDF}
        />
      )}
    </div>
  )
}
