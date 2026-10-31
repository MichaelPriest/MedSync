import {
  Activity,
  Download,
  ArrowLeftRight,
  ArrowRightLeft,
  Upload,
  ShieldCheck,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  ClipboardCheck,
  Settings,
  CreditCard,
  FileText,
  FileSpreadsheet,
  FileWarning,
  Filter,
  HeartPulse,
  HelpCircle,
  Inbox,
  Layers3,
  LayoutDashboard,
  ListTodo,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Stethoscope,
  Trash2,
  UserCog,
  UsersRound,
  WalletCards,
  XCircle,
  Eye, Info, DollarSign, Receipt, Hash, FileCode, List, PieChart,
  Check, Edit, FilterX, Sliders, LayoutGrid, Calendar, GitBranch,
  Thermometer, Clock, History, X
} from 'lucide-react'
import './MedSyncIcon.css'

// Biblioteca visual transversal a todos os produtos MedSync.
// Ícones "glyph" são vetoriais e mantêm a nitidez em telas retina,
// além de permitirem adaptação responsiva ao tema claro e escuro.
export const MEDSYNC_ICON_GLYPHS = {
  dashboard: LayoutDashboard,
  indicadores: BarChart3,
  pacientes: UsersRound,
  beneficiarios: UsersRound,
  medicos: Stethoscope,
  profissionais: UserCog,
  agenda: CalendarDays,
  unidades: Building2,
  convenios: ShieldCheck,
  faturamento: FileSpreadsheet,
  relatorios: BarChart3,
  configuracoes: Settings,
  usuarios: UsersRound,
  internacoes: HeartPulse,
  pronto_atendimento: Activity,
  conciliacoes: ArrowLeftRight,
  glosas: FileWarning,
  recursos: FileText,
  replica: ArrowRightLeft,
  treplica: RefreshCw,
  fechamento_mensal: ClipboardCheck,
  pagamentos: WalletCards,
  notas_fiscais: CreditCard,
  exportacoes: Download,
  importacao_csv: Download,
  auditoria: Search,
  guias_tiss: FileText,
  lotes: Layers3,
  xml_importar: Download,
  xml_exportar: Upload,
  retornos_tiss: Inbox,
  demonstrativos: FileSpreadsheet,
  protocolos: ClipboardCheck,
  senhas: ShieldCheck,
  operadoras: Building2,
  integracoes_api: Settings,
  validacao_xml: ShieldCheck,
  novo: Plus,
  editar: Pencil,
  excluir: Trash2,
  salvar: Save,
  buscar: Search,
  filtrar: Filter,
  atualizar: RefreshCw,
  upload: Upload,
  download: Download,
  aprovar: CheckCircle2,
  deferido: ShieldCheck,
  indeferir: XCircle,
  permissoes: ShieldCheck,
  notificacoes: Bell,
  clinica: Stethoscope,
  ajuda: HelpCircle,
  catalogo: Package,
  checklist: ListTodo,
  livro: BookOpen,
  valores: CircleDollarSign,
  documentos: FileText,
  expandir: ChevronDown,
  // Ações operacionais e filtros da página Conciliações
  detalhes: Eye,
  visualizacao_rapida: Info,
  recebimento: DollarSign,
  pagamento_recurso: CheckCircle2,
  nota_fiscal: Receipt,
  protocolo: Hash,
  xml: FileCode,
  conciliacoes_associadas: List,
  resumo_estatistico: PieChart,
  finalizar: CheckCircle2,
  salvar_filtro: Save,
  sem_xml: FileText,
  processar: RefreshCw,
  cancelar: XCircle,
  observacao: FileText,
  historico: History,
  limpar: FilterX,
  tabela: List,
  kanban: LayoutGrid,
  calendario: Calendar,
  gantt: BarChart3,
  timeline: GitBranch,
  mapa_calor: Thermometer,
  tributos: Receipt,
  pendentes: Clock,
  processadas: RefreshCw,
  finalizadas: CheckCircle2,
  pagas: DollarSign,
  canceladas: X,
  avancados: Sliders,
}

export const medsyncIconKey = (value = '') => String(value || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

function resolveIcon(key, route, fallback) {
  if (MEDSYNC_ICON_GLYPHS[key]) return MEDSYNC_ICON_GLYPHS[key]
  const path = String(route || '').toLowerCase()
  if (/glosas.recursos/.test(path)) return MEDSYNC_ICON_GLYPHS.glosas
  if (/recurso/.test(path)) return MEDSYNC_ICON_GLYPHS.recursos
  if (/conciliacao\/fechamento/.test(path)) return MEDSYNC_ICON_GLYPHS.fechamento_mensal
  if (/conciliacao\/bancaria/.test(path)) return MEDSYNC_ICON_GLYPHS.pagamentos
  if (/conciliacao/.test(path)) return MEDSYNC_ICON_GLYPHS.conciliacoes
  if (/integracoes\/tiss\/retornos/.test(path)) return MEDSYNC_ICON_GLYPHS.retornos_tiss
  if (/integracoes\/tiss/.test(path)) return MEDSYNC_ICON_GLYPHS.integracoes_api
  if (/clinica\/pacientes/.test(path)) return MEDSYNC_ICON_GLYPHS.pacientes
  if (/clinica\/agenda/.test(path)) return MEDSYNC_ICON_GLYPHS.agenda
  if (/clinica\/faturamento/.test(path)) return MEDSYNC_ICON_GLYPHS.faturamento
  if (/relatorios/.test(path)) return MEDSYNC_ICON_GLYPHS.relatorios
  return fallback || Activity
}

export default function MedSyncIcon({
  name, label, href, icon: FallbackIcon, size = 'md',
  active = false, variant = 'blue', className = '', glyphClassName = '',
}) {
  const key = medsyncIconKey(name || label)
  const Glyph = resolveIcon(key, href, FallbackIcon)
  return (
    <span
      className={`medsync-icon medsync-icon--${size} medsync-icon--${variant} ${active ? 'medsync-icon--active' : ''} ${className}`.trim()}
      data-medsync-icon={key || undefined}
      aria-hidden="true"
    >
      <span className="medsync-icon__gloss" />
      <Glyph className={`medsync-icon__glyph ${glyphClassName}`.trim()} strokeWidth={2.1} />
    </span>
  )
}
