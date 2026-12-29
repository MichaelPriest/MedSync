import { BrowserRouter, HashRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import { useAuth } from './contexts/AuthContext'
import { useTenant } from './contexts/TenantContext'
import { initializeTheme, getSavedTheme, applyTheme, applyFontSize, getSavedFontSize, applyAnimations, getSavedAnimations } from './lib/theme'

import { AuthProvider } from './contexts/AuthContext'
import { TenantProvider } from './contexts/TenantContext'
import { EntitlementsProvider, useEntitlements } from './contexts/EntitlementsContext'

import BackButton from './components/layout/BackButton'
import AuthLayout from './layouts/AuthLayout'
import AppLayout from './layouts/AppLayout'
import SubscriberPortal from './pages/assinante/Portal'
import { Requests } from './components/assinaturas/Solicitacoes'
import SubscriberLayout from './layouts/SubscriberLayout'
import SaasLayout from './layouts/SaasLayout'

import LandingPage from './pages/LandingPage'
import Termos from './pages/legal/Termos'
import Privacidade from './pages/legal/Privacidade'
import Lgpd from './pages/legal/Lgpd'

import { CompanyPicker, CompanyAdmin } from './pages/auth/Companies'
import Login from './pages/auth/Login'
import Registro from './pages/auth/Registro'
import EsqueciSenha from './pages/auth/EsqueciSenha'
import ResetPassword from './pages/auth/ResetPassword'

import SelecionarTenant from './pages/saas/SelecionarTenant'
import ConfiguracoesConta from './pages/saas/ConfiguracoesConta'
import Planos from './pages/saas/Planos'
import Assinaturas from './pages/saas/assinaturas'
import Faturamento from './pages/saas/faturamento'
import Tenants from './pages/saas/tenants'
import DashboardSaaS from './pages/saas/dashboard'
import RelatoriosSaaS from './pages/saas/relatorios'
import FuncionalidadesSaaS from './pages/saas/Funcionalidades'
import UsoLimitesSaaS from './pages/saas/UsoLimites'
import BillingOperacaoSaaS from './pages/saas/BillingOperacao'
import LeadsSaaS from './pages/saas/Leads'
import AdministradoresSaaS from './pages/saas/Administradores'

import Dashboard from './pages/app/Dashboard'
import Unidades from './pages/app/Unidades'
import Convenios from './pages/app/Convenios'
import Conciliacao from './pages/app/Conciliacao'
import DivergenciasLiberacoes from './pages/app/DivergenciasLiberacoes'
import Relatorios from './pages/app/Relatorios'
import Notificacoes from './pages/Notificacoes'
import NovaConciliacao from './pages/app/NovaConciliacao'
import ContasSemXml from './pages/app/ContasSemXml'
import EditarConciliacao from './pages/app/EditarConciliacao'
import DetalhesConciliacao from './pages/app/DetalhesConciliacaoAtualizado'
import Recebimento from './pages/app/Recebimento'
import Glosas from './pages/app/Glosas'
import Recursos from './pages/app/Recursos'
import RecebimentoRecurso from './pages/app/RecebimentoRecurso'
import UploadNotaFiscal from './pages/app/UploadNotaFiscal'
import UploadProtocolo from './pages/app/UploadProtocolo'
import UploadXML from './pages/app/UploadXML'
import ListarConciliacoes from './pages/app/ListarConciliacoes'
import ResumoConciliacao from './pages/app/ResumoConciliacao'
import GuiasConciliacao from './pages/app/GuiasConciliacao'
import DetalhesGuia from './pages/app/DetalhesGuia'
import ConfiguracoesSistema from './pages/app/ConfiguracoesSistema'
import ConfiguracoesIntegracao from './pages/app/ConfiguracoesIntegracao'
import RetornosTiss from './pages/app/RetornosTiss'
import DetalheRetornoTiss from './pages/app/DetalheRetornoTiss'
import ModelosTiss from './pages/app/ModelosTiss'
import AtualizacaoTiss from './pages/app/AtualizacaoTiss'
import AutomacaoTiss from './pages/app/AutomacaoTiss'
import CentralPendencias from './pages/app/CentralPendencias'
import ConciliacaoBancaria from './pages/app/ConciliacaoBancaria'
import CentralGlosasRecursos from './pages/app/CentralGlosasRecursos'
import FechamentoMensal from './pages/app/FechamentoMensal'
import DashboardExecutivo from './pages/app/DashboardExecutivo'
import CentralAjuda from './pages/app/CentralAjuda'
import ImportarDemonstrativo from './pages/app/ImportarDemonstrativo'
import DashboardClinica from './pages/app/clinica/DashboardClinica'
import PacientesClinica from './pages/app/clinica/PacientesClinica'
import ProfissionaisClinica from './pages/app/clinica/ProfissionaisClinica'
import AgendaClinica from './pages/app/clinica/AgendaClinica'
import RecepcaoTabletClinica from './pages/app/clinica/RecepcaoTabletClinica'
import PainelChamadasClinica from './pages/app/clinica/PainelChamadasClinica'
import TransmissaoDlnaClinica from './pages/app/clinica/TransmissaoDlnaClinica'
import AtendimentosClinica from './pages/app/clinica/AtendimentosClinica'
import AutorizacoesClinica from './pages/app/clinica/AutorizacoesClinica'
import ProntuarioClinica from './pages/app/clinica/ProntuarioClinica'
import AnexosClinica from './pages/app/clinica/AnexosClinica'
import FaturamentoClinicaTiss from './pages/app/clinica/FaturamentoClinicaTiss'
import LotesClinicaTiss from './pages/app/clinica/LotesClinicaTiss'
import GlosasRecursosClinica from './pages/app/clinica/GlosasRecursosClinica'
import FinanceiroClinica from './pages/app/clinica/FinanceiroClinica'
import ComprasEstoqueClinica from './pages/app/clinica/ComprasEstoqueClinica'
import CatalogoItensClinica from './pages/app/clinica/CatalogoItensClinica'
import EstruturaFisicaClinica from './pages/app/clinica/EstruturaFisicaClinica'
import UnidadesClinica from './pages/app/clinica/UnidadesClinica'
import ConveniosClinica from './pages/app/clinica/ConveniosClinica'
import TabelasClinica from './pages/app/clinica/TabelasClinica'
import ContratosTabelasClinica from './pages/app/clinica/ContratosTabelasClinica'
import ConfiguracoesClinica from './pages/app/clinica/ConfiguracoesClinica'
import RegrasXmlOperadorasClinica from './pages/app/clinica/RegrasXmlOperadorasClinica'
import RelatoriosClinica from './pages/app/clinica/RelatoriosClinica'
import TesteSaaS from './pages/TesteSaaS'

const ADMIN_ROLES = ['admin_grupo']
const PLANOS_HIERARQUIA = ['trial', 'basic', 'pro', 'enterprise']

const AccessBlocked = ({ message, onLogout }) => (
  <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
    <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-sm text-center">
      <h1 className="text-xl font-semibold text-gray-900">Acesso indisponível</h1>
      <p className="mt-2 text-sm text-gray-600">{message}</p>
      <button type="button" onClick={onLogout} className="mt-5 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800">Sair da conta</button>
    </div>
  </div>
)

const RouteLoading = () => <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" /></div>

const ProtectedRoute = ({ children, requiredPlan = null, requiredRoles = null, feature = null, platformAdminOnly = false, subscriberArea = false }) => {
  const { user, profile, profileError, loading, logout, isPlatformAdmin, platformAccessLoading } = useAuth()
  const { tenantAtual, loading: tenantLoading, tenantError } = useTenant()
  const { hasFeature, hasProduct, loading: entitlementsLoading, planSlug, source: entitlementSource, error: entitlementError } = useEntitlements()
  const tenantRestoring = Boolean(user && profile?.tenant_id && !tenantError && (tenantLoading || tenantAtual?.id !== profile.tenant_id))
  const entitlementsRestoring = Boolean(user && profile && feature && (entitlementsLoading || (tenantAtual?.id && entitlementSource === 'initial')))
  if (loading || tenantRestoring || entitlementsRestoring || (user && profile && platformAdminOnly && platformAccessLoading) || (user && profile && requiredPlan && (tenantLoading || entitlementsLoading))) return <RouteLoading />
  if (!user) return <Navigate to={platformAdminOnly ? '/login?acesso=saas' : subscriberArea ? '/login?acesso=assinante' : '/login'} replace />
  if (!profile) return <AccessBlocked message={profileError || 'Seu usuário não possui um perfil de acesso configurado. Procure um administrador.'} onLogout={logout} />
  if (profile.status && profile.status !== 'ativo') return <AccessBlocked message="Seu usuário está inativo. Procure um administrador." onLogout={logout} />
  if (!profile.tenant_id) return <AccessBlocked message="Seu usuário não está associado a uma organização." onLogout={logout} />
  if (tenantError) return <AccessBlocked message={`Não foi possível restaurar sua organização: ${tenantError}`} onLogout={logout} />
  if (feature && entitlementError) return <AccessBlocked message="Não foi possível validar as permissões da organização. Atualize a página ou procure o administrador." onLogout={logout} />
  const fallbackPath = hasProduct('clinica') && hasFeature('clinica_dashboard') && (!hasProduct('conciliacao') || !hasFeature('dashboard')) ? '/clinica' : hasFeature('dashboard') ? '/dashboard' : '/configuracoes/conta'
  if (platformAdminOnly && !isPlatformAdmin) return <Navigate to={fallbackPath} replace state={{ denied: true, platformAdminRequired: true }} />
  if (requiredRoles?.length && !requiredRoles.includes(profile.role)) return <Navigate to={fallbackPath} replace state={{ denied: true }} />
  if (feature === 'dashboard' && !hasFeature(feature) && fallbackPath !== '/dashboard') return <Navigate to={fallbackPath} replace />
  if (feature && !hasFeature(feature)) return <AccessBlocked message="Seu perfil ou plano não possui acesso a esta funcionalidade." onLogout={logout} />
  if (requiredPlan) {
    const planoAtual = planSlug || tenantAtual?.plano || 'trial'
    if (PLANOS_HIERARQUIA.indexOf(requiredPlan) >= 0 && PLANOS_HIERARQUIA.indexOf(planoAtual) < PLANOS_HIERARQUIA.indexOf(requiredPlan)) return <Navigate to={fallbackPath} replace state={{ required: requiredPlan, feature }} />
  }
  return children
}

const AppRoutes = () => {
  useEffect(() => {
    initializeTheme()
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const syncAppearance = () => { applyTheme(getSavedTheme()); applyFontSize(getSavedFontSize()); applyAnimations(getSavedAnimations()) }
    media.addEventListener('change', syncAppearance); window.addEventListener('storage', syncAppearance)
    return () => { media.removeEventListener('change', syncAppearance); window.removeEventListener('storage', syncAppearance) }
  }, [])
  return <><Toaster position="top-right" /><Routes>
    <Route element={<><BackButton floating home="/" /><Outlet /></>}>
    <Route path="/" element={<LandingPage />} /><Route path="/termos" element={<Termos />} /><Route path="/privacidade" element={<Privacidade />} /><Route path="/lgpd" element={<Lgpd />} />
    <Route element={<AuthLayout />}><Route path="/login" element={<Login />} /><Route path="/registro" element={<Registro />} /><Route path="/esqueci-senha" element={<EsqueciSenha />} /><Route path="/redefinir-senha" element={<ResetPassword />} /></Route>
    </Route>
    <Route path="/escolher-empresa" element={<ProtectedRoute><CompanyPicker /></ProtectedRoute>} />
    <Route element={<ProtectedRoute><SubscriberLayout /></ProtectedRoute>}>
      <Route path="/configuracoes/conta" element={<ConfiguracoesConta />} />
    </Route>
    <Route element={<ProtectedRoute requiredRoles={ADMIN_ROLES} subscriberArea><SubscriberLayout /></ProtectedRoute>}>
      <Route path="/assinante" element={<SubscriberPortal />} />
      <Route path="/assinante/assinaturas" element={<SubscriberPortal section="subscriptions" />} />
      <Route path="/assinante/faturas" element={<SubscriberPortal section="invoices" />} />
      <Route path="/assinante/pagamentos" element={<SubscriberPortal section="payments" />} />
      <Route path="/assinante/solicitacoes" element={<div className="mx-auto max-w-5xl p-4 sm:p-7"><Requests /></div>} />
    </Route>
    <Route element={<ProtectedRoute platformAdminOnly><SaasLayout /></ProtectedRoute>}>
      <Route path="/saas/atendimento" element={<ProtectedRoute platformAdminOnly><Requests manager /></ProtectedRoute>} />
      <Route path="/saas/vinculos" element={<ProtectedRoute platformAdminOnly><CompanyAdmin /></ProtectedRoute>} />
      <Route path="/selecionar-tenant" element={<ProtectedRoute platformAdminOnly><SelecionarTenant /></ProtectedRoute>} /><Route path="/saas/minha-conta" element={<ConfiguracoesConta personalOnly />} /><Route path="/planos" element={<ProtectedRoute platformAdminOnly><Planos /></ProtectedRoute>} /><Route path="/assinaturas" element={<ProtectedRoute platformAdminOnly><Assinaturas /></ProtectedRoute>} /><Route path="/faturamento" element={<ProtectedRoute platformAdminOnly><Faturamento /></ProtectedRoute>} /><Route path="/tenants" element={<ProtectedRoute platformAdminOnly><Tenants /></ProtectedRoute>} /><Route path="/dashboard-saas" element={<ProtectedRoute platformAdminOnly><DashboardSaaS /></ProtectedRoute>} /><Route path="/relatorios-saas" element={<ProtectedRoute platformAdminOnly><RelatoriosSaaS /></ProtectedRoute>} /><Route path="/saas/funcionalidades" element={<ProtectedRoute platformAdminOnly><FuncionalidadesSaaS /></ProtectedRoute>} /><Route path="/saas/uso" element={<ProtectedRoute platformAdminOnly><UsoLimitesSaaS /></ProtectedRoute>} /><Route path="/saas/billing" element={<ProtectedRoute platformAdminOnly><BillingOperacaoSaaS /></ProtectedRoute>} /><Route path="/saas/leads" element={<ProtectedRoute platformAdminOnly><LeadsSaaS /></ProtectedRoute>} /><Route path="/saas/administradores" element={<ProtectedRoute platformAdminOnly><AdministradoresSaaS /></ProtectedRoute>} /></Route>
    <Route element={<AppLayout />}>
      <Route path="/dashboard" element={<ProtectedRoute feature="dashboard"><Dashboard /></ProtectedRoute>} /><Route path="/unidades" element={<ProtectedRoute feature="unidades"><Unidades /></ProtectedRoute>} /><Route path="/convenios" element={<ProtectedRoute feature="convenios"><Convenios /></ProtectedRoute>} /><Route path="/conciliacao" element={<ProtectedRoute feature="conciliacoes"><Conciliacao /></ProtectedRoute>} /><Route path="/conciliacao/revisao" element={<ProtectedRoute feature="conciliacoes"><DivergenciasLiberacoes /></ProtectedRoute>} /><Route path="/conciliacao/pendencias" element={<ProtectedRoute feature="conciliacoes"><CentralPendencias /></ProtectedRoute>} /><Route path="/conciliacao/bancaria" element={<ProtectedRoute feature="conciliacoes"><ConciliacaoBancaria /></ProtectedRoute>} /><Route path="/conciliacao/glosas-recursos" element={<ProtectedRoute feature="conciliacoes"><CentralGlosasRecursos /></ProtectedRoute>} /><Route path="/conciliacao/fechamento-mensal" element={<ProtectedRoute feature="conciliacoes"><FechamentoMensal /></ProtectedRoute>} /><Route path="/conciliacao/dashboard-executivo" element={<ProtectedRoute feature="conciliacoes"><DashboardExecutivo /></ProtectedRoute>} />
      <Route path="/clinica" element={<ProtectedRoute feature="clinica_dashboard"><DashboardClinica /></ProtectedRoute>} />
      <Route path="/clinica/pacientes" element={<ProtectedRoute feature="clinica_pacientes"><PacientesClinica /></ProtectedRoute>} />
      <Route path="/clinica/profissionais" element={<ProtectedRoute feature="clinica_profissionais"><ProfissionaisClinica /></ProtectedRoute>} />
      <Route path="/clinica/agenda" element={<ProtectedRoute feature="clinica_agenda"><AgendaClinica /></ProtectedRoute>} />
      <Route path="/clinica/recepcao-tablet" element={<ProtectedRoute feature="clinica_agenda"><RecepcaoTabletClinica /></ProtectedRoute>} />
      <Route path="/clinica/fila-chamadas" element={<ProtectedRoute feature="clinica_agenda"><PainelChamadasClinica /></ProtectedRoute>} />
      <Route path="/clinica/painel-chamadas" element={<ProtectedRoute feature="clinica_agenda"><PainelChamadasClinica /></ProtectedRoute>} />
      <Route path="/clinica/transmissao" element={<ProtectedRoute feature="clinica_dashboard"><TransmissaoDlnaClinica /></ProtectedRoute>} />
      <Route path="/clinica/atendimentos" element={<ProtectedRoute feature="clinica_atendimentos"><AtendimentosClinica /></ProtectedRoute>} />
      <Route path="/clinica/autorizacoes" element={<ProtectedRoute feature="clinica_autorizacoes"><AutorizacoesClinica /></ProtectedRoute>} />
      <Route path="/clinica/prontuario" element={<ProtectedRoute feature="clinica_prontuario"><ProntuarioClinica /></ProtectedRoute>} />
      <Route path="/clinica/anexos" element={<ProtectedRoute feature="clinica_prontuario"><AnexosClinica /></ProtectedRoute>} />
      <Route path="/clinica/faturamento-tiss" element={<ProtectedRoute feature="clinica_faturamento_tiss"><FaturamentoClinicaTiss /></ProtectedRoute>} />
      <Route path="/clinica/lotes-tiss" element={<ProtectedRoute feature="clinica_lotes_tiss"><LotesClinicaTiss /></ProtectedRoute>} />
      <Route path="/clinica/modelos-tiss" element={<ProtectedRoute feature="clinica_faturamento_tiss"><ModelosTiss /></ProtectedRoute>} />
      <Route path="/conciliacao/modelos-tiss" element={<ProtectedRoute feature="recursos"><ModelosTiss /></ProtectedRoute>} />
      <Route path="/integracoes/tiss/modelos" element={<ProtectedRoute feature="tiss_retornos"><ModelosTiss /></ProtectedRoute>} />
      <Route path="/clinica/glosas-recursos" element={<ProtectedRoute feature="clinica_faturamento_tiss"><GlosasRecursosClinica /></ProtectedRoute>} />
      <Route path="/clinica/financeiro" element={<ProtectedRoute feature="clinica_faturamento_tiss"><FinanceiroClinica /></ProtectedRoute>} />
      <Route path="/clinica/compras-estoque" element={<ProtectedRoute feature="clinica_faturamento_tiss"><ComprasEstoqueClinica /></ProtectedRoute>} />
      <Route path="/clinica/catalogo-itens" element={<ProtectedRoute feature="clinica_faturamento_tiss"><CatalogoItensClinica /></ProtectedRoute>} />
      <Route path="/clinica/estrutura-fisica" element={<ProtectedRoute feature="clinica_agenda"><EstruturaFisicaClinica /></ProtectedRoute>} />
      <Route path="/clinica/conciliacao/:id/glosas" element={<ProtectedRoute feature="clinica_faturamento_tiss"><Glosas /></ProtectedRoute>} />
      <Route path="/clinica/conciliacao/:id/recursos" element={<ProtectedRoute feature="clinica_faturamento_tiss"><Recursos /></ProtectedRoute>} />
      <Route path="/clinica/unidades" element={<ProtectedRoute feature="clinica_unidades"><UnidadesClinica /></ProtectedRoute>} />
      <Route path="/clinica/convenios" element={<ProtectedRoute feature="clinica_convenios"><ConveniosClinica /></ProtectedRoute>} />
      <Route path="/clinica/tabelas" element={<ProtectedRoute feature="clinica_tabelas"><TabelasClinica /></ProtectedRoute>} />
      <Route path="/clinica/contratos" element={<ProtectedRoute feature="clinica_tabelas"><ContratosTabelasClinica /></ProtectedRoute>} />
      <Route path="/clinica/configuracoes" element={<ProtectedRoute feature="clinica_configuracoes"><ConfiguracoesClinica /></ProtectedRoute>} />
      <Route path="/clinica/regras-xml" element={<ProtectedRoute feature="clinica_configuracoes" requiredRoles={ADMIN_ROLES}><RegrasXmlOperadorasClinica /></ProtectedRoute>} />
      <Route path="/clinica/relatorios" element={<ProtectedRoute feature="relatorios"><RelatoriosClinica /></ProtectedRoute>} />
      <Route path="/relatorios" element={<ProtectedRoute feature="relatorios"><Relatorios /></ProtectedRoute>} /><Route path="/notificacoes" element={<ProtectedRoute feature="notificacoes"><Notificacoes /></ProtectedRoute>} /><Route path="/ajuda" element={<ProtectedRoute><CentralAjuda /></ProtectedRoute>} /><Route path="/conciliacao/nova" element={<ProtectedRoute feature="conciliacoes"><NovaConciliacao /></ProtectedRoute>} /><Route path="/conciliacao/sem-xml" element={<ProtectedRoute feature="conciliacoes"><ContasSemXml /></ProtectedRoute>} /><Route path="/conciliacao/editar/:id" element={<ProtectedRoute feature="conciliacoes"><EditarConciliacao /></ProtectedRoute>} /><Route path="/conciliacao/detalhes/:id" element={<ProtectedRoute feature="conciliacoes"><DetalhesConciliacao /></ProtectedRoute>} /><Route path="/conciliacao/recebimento/:id" element={<ProtectedRoute feature="conciliacoes"><Recebimento /></ProtectedRoute>} /><Route path="/conciliacao/glosas/:id" element={<ProtectedRoute feature="glosas"><Glosas /></ProtectedRoute>} /><Route path="/conciliacao/recursos/:id" element={<ProtectedRoute feature="recursos"><Recursos /></ProtectedRoute>} /><Route path="/conciliacao/recebimento-recurso/:id" element={<ProtectedRoute feature="recebimento_recurso"><RecebimentoRecurso /></ProtectedRoute>} /><Route path="/conciliacao/upload-nota-fiscal/:id" element={<ProtectedRoute feature="conciliacoes"><UploadNotaFiscal /></ProtectedRoute>} /><Route path="/conciliacao/upload-protocolo/:id" element={<ProtectedRoute feature="conciliacoes"><UploadProtocolo /></ProtectedRoute>} /><Route path="/conciliacao/upload-xml/:id" element={<ProtectedRoute feature="conciliacoes"><UploadXML /></ProtectedRoute>} /><Route path="/conciliacao/listar/:id" element={<ProtectedRoute feature="conciliacoes"><ListarConciliacoes /></ProtectedRoute>} /><Route path="/conciliacao/resumo/:id" element={<ProtectedRoute feature="conciliacoes"><ResumoConciliacao /></ProtectedRoute>} /><Route path="/conciliacao/importar-demonstrativo" element={<ProtectedRoute feature="importar_demonstrativo"><ImportarDemonstrativo /></ProtectedRoute>} /><Route path="/conciliacao/guias/:id" element={<ProtectedRoute feature="conciliacoes"><GuiasConciliacao /></ProtectedRoute>} /><Route path="/conciliacao/guia/:guiaId" element={<ProtectedRoute feature="conciliacoes"><DetalhesGuia /></ProtectedRoute>} /><Route path="/integracoes/tiss/retornos" element={<ProtectedRoute feature="tiss_retornos"><RetornosTiss /></ProtectedRoute>} /><Route path="/integracoes/tiss/retornos/:id" element={<ProtectedRoute feature="tiss_retornos"><DetalheRetornoTiss /></ProtectedRoute>} /><Route path="/integracoes/tiss/atualizacao" element={<ProtectedRoute feature="tiss_retornos"><AtualizacaoTiss /></ProtectedRoute>} /><Route path="/integracoes/tiss/automacao" element={<ProtectedRoute feature="tiss_retornos"><AutomacaoTiss /></ProtectedRoute>} /><Route path="/configuracoes/integracao" element={<ProtectedRoute feature="configuracoes_integracao" requiredRoles={ADMIN_ROLES}><ConfiguracoesIntegracao /></ProtectedRoute>} /><Route path="/configuracoes/sistema" element={<ProtectedRoute feature="configuracoes_sistema" requiredRoles={ADMIN_ROLES}><ConfiguracoesSistema /></ProtectedRoute>} />
    </Route>
    <Route path="/teste-saas" element={<ProtectedRoute platformAdminOnly><><BackButton floating home="/dashboard-saas" /><TesteSaaS /></></ProtectedRoute>} /><Route path="*" element={<Navigate to="/" replace />} />
  </Routes></>
}

const Router = String(import.meta.env.VITE_CLINICA_PREVIEW || '').toLowerCase() === 'true' ? HashRouter : BrowserRouter

function App() { return <Router><AuthProvider><TenantProvider><EntitlementsProvider><AppRoutes /></EntitlementsProvider></TenantProvider></AuthProvider></Router> }
export default App
