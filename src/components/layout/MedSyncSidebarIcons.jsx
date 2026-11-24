import {
  LayoutDashboard, BarChart3, CalendarDays, Tablet, ListTodo, Monitor,
  UsersRound, UserCog, Stethoscope, BookOpen, ShieldCheck, FileText,
  Layers3, WalletCards, Boxes, Package, DoorOpen, Building2,
  FileSpreadsheet, Settings, Bell, CreditCard, Scale,
  Landmark, CircleDollarSign, User, Crown, TrendingUp, Gauge,
  ServerCog, Users, ArrowLeft, LogOut, HelpCircle, RefreshCw, Upload, ClipboardList, Activity, Calendar, Folder, Briefcase, Network,
} from 'lucide-react'
import { ConvenioCardIcon, GuiaAutorizadaIcon, GuiaFaturamentoIcon, LoteGuiasIcon, RetornoTissIcon, ContratoConvenioIcon, TabelaTissIcon, AutomacaoTissIcon, GlosaGuiaIcon } from './MedSyncTissIcons'

// Paleta MedSync: azul/ciano institucional, verde financeiro, violeta TISS,
// âmbar suprimentos e rosa alertas. Classes literais para o scanner Tailwind.
const palette = {
  blue: 'bg-blue-100/80 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
  cyan: 'bg-cyan-100/80 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-300',
  emerald: 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  violet: 'bg-violet-100/80 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  teal: 'bg-teal-100/80 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300',
  indigo: 'bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  amber: 'bg-amber-100/80 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  rose: 'bg-rose-100/80 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300',
}

const routes = {
  '/clinica': [LayoutDashboard, 'blue'],
  '/clinica/recepcao-tablet': [Tablet, 'blue'],
  '/clinica/agenda': [CalendarDays, 'blue'],
  '/clinica/fila-chamadas': [ListTodo, 'blue'],
  '/clinica/painel-chamadas': [Monitor, 'blue'],
  '/clinica/pacientes': [UsersRound, 'cyan'],
  '/clinica/profissionais': [UserCog, 'cyan'],
  '/clinica/atendimentos': [Stethoscope, 'cyan'],
  '/clinica/prontuario': [BookOpen, 'cyan'],
  '/clinica/autorizacoes': [GuiaAutorizadaIcon, 'teal'],
  '/clinica/faturamento-tiss': [GuiaFaturamentoIcon, 'violet'],
  '/clinica/lotes-tiss': [LoteGuiasIcon, 'indigo'],
  '/clinica/glosas-recursos': [GlosaGuiaIcon, 'rose'],
  '/clinica/financeiro': [WalletCards, 'emerald'],
  '/clinica/compras-estoque': [Boxes, 'amber'],
  '/clinica/catalogo-itens': [Package, 'amber'],
  '/clinica/estrutura-fisica': [DoorOpen, 'slate'],
  '/clinica/unidades': [Building2, 'slate'],
  '/clinica/convenios': [ConvenioCardIcon, 'violet'],
  '/clinica/tabelas': [TabelaTissIcon, 'indigo'],
  '/clinica/contratos': [ContratoConvenioIcon, 'violet'],
  '/clinica/configuracoes': [Settings, 'slate'],
  '/clinica/relatorios': [BarChart3, 'blue'],
  '/dashboard': [LayoutDashboard, 'blue'],
  '/conciliacao/dashboard-executivo': [BarChart3, 'blue'],
  '/conciliacao': [FileText, 'blue'],
  '/conciliacao/sem-xml': [FileSpreadsheet, 'cyan'],
  '/conciliacao/pendencias': [ListTodo, 'rose'],
  '/conciliacao/importar-demonstrativo': [Upload, 'cyan'],
  '/conciliacao/revisao': [Scale, 'emerald'],
  '/conciliacao/bancaria': [Landmark, 'emerald'],
  '/conciliacao/glosas-recursos': [GlosaGuiaIcon, 'rose'],
  '/conciliacao/fechamento-mensal': [Calendar, 'emerald'],
  '/integracoes/tiss/retornos': [RetornoTissIcon, 'blue'],
  '/integracoes/tiss/atualizacao': [RefreshCw, 'blue'],
  '/integracoes/tiss/automacao': [AutomacaoTissIcon, 'blue'],
  '/unidades': [Building2, 'slate'],
  '/convenios': [ConvenioCardIcon, 'violet'],
  '/relatorios': [BarChart3, 'blue'],
  '/notificacoes': [Bell, 'rose'],
  '/configuracoes/conta': [User, 'slate'],
  '/configuracoes/sistema': [Settings, 'slate'],
  '/ajuda': [HelpCircle, 'blue'],
  '/dashboard-saas': [LayoutDashboard, 'blue'],
  '/tenants': [Building2, 'cyan'],
  '/assinaturas': [CreditCard, 'emerald'],
  '/faturamento': [TrendingUp, 'emerald'],
  '/saas/billing': [ServerCog, 'violet'],
  '/planos': [Crown, 'amber'],
  '/saas/funcionalidades': [Layers3, 'violet'],
  '/saas/uso': [Gauge, 'cyan'],
  '/saas/leads': [Users, 'blue'],
  '/saas/administradores': [ShieldCheck, 'slate'],
  '/relatorios-saas': [BarChart3, 'blue'],
  'produto-conciliacao': [CircleDollarSign, 'emerald'],
  'produto-clinica': [Stethoscope, 'cyan'],
  'sair': [LogOut, 'rose'],
  'voltar': [ArrowLeft, 'slate'],
}

const sections = {
  'Início e recepção': [CalendarDays, 'blue'],
  'Assistência ao paciente': [Activity, 'cyan'],
  'Convênios e TISS': [ConvenioCardIcon, 'violet'],
  'Financeiro e suprimentos': [WalletCards, 'emerald'],
  'Cadastros e administração': [Settings, 'slate'],
  'Relatórios e integração': [Network, 'blue'],
  'Visão Geral': [LayoutDashboard, 'blue'],
  'Clínica': [Stethoscope, 'cyan'],
  'MedSync Clínica': [Stethoscope, 'cyan'],
  'Administração': [Settings, 'slate'],
  'Operação': [ClipboardList, 'blue'],
  'Financeiro': [WalletCards, 'emerald'],
  'TISS e Integrações': [AutomacaoTissIcon, 'blue'],
  'Cadastros': [Folder, 'slate'],
  'Análises e Alertas': [BarChart3, 'rose'],
  'Plataforma': [Briefcase, 'blue'],
}

// O rótulo/aria-label fica no link; SVG decorativo, sem texto redundante.
export default function MedSyncSidebarIcon({ href, section, fallback: Fallback = Folder, active = false, compact = false, onDark = false }) {
  const [Icon, tone] = (section ? sections[section] : routes[href]) || [Fallback, 'slate']
  const colors = onDark
    ? active ? 'bg-white/20 text-white' : 'bg-slate-700 text-slate-200'
    : active ? 'bg-blue-600 text-white dark:bg-blue-500' : palette[tone]
  // A versão escura da plataforma não depende da preferência global de tema.
  const platformColors = onDark && !active ? {
    blue:'bg-blue-500/20 text-blue-300', cyan:'bg-cyan-500/20 text-cyan-300',
    emerald:'bg-emerald-500/20 text-emerald-300', violet:'bg-violet-500/20 text-violet-300',
    teal:'bg-teal-500/20 text-teal-300', indigo:'bg-indigo-500/20 text-indigo-300',
    amber:'bg-amber-500/20 text-amber-300', rose:'bg-rose-500/20 text-rose-300',
    slate:'bg-slate-500/20 text-slate-300',
  }[tone] : colors
  return <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-lg ${compact ? 'h-6 w-6' : 'h-8 w-8'} ${platformColors} ${section ? '' : 'transition-colors'}`}>
    <Icon className={compact ? 'h-3.5 w-3.5' : 'h-[18px] w-[18px]'} strokeWidth={1.9} focusable="false" />
  </span>
}
