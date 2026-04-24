import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import { useAuth } from './contexts/AuthContext'
import { useTenant } from './contexts/TenantContext'
import { initializeTheme, getSavedTheme, applyTheme, applyFontSize, getSavedFontSize, applyAnimations, getSavedAnimations } from './lib/theme'

// Contextos
import { AuthProvider } from './contexts/AuthContext'
import { TenantProvider } from './contexts/TenantContext'

// Layouts
import AuthLayout from './layouts/AuthLayout'
import AppLayout from './layouts/AppLayout'
import SaasLayout from './layouts/SaasLayout'
import HospitalarLayout from './layouts/HospitalarLayout'

// Landing Page
import LandingPage from './pages/LandingPage'
import Termos from './pages/legal/Termos'
import Privacidade from './pages/legal/Privacidade'
import Lgpd from './pages/legal/Lgpd'

// Páginas Públicas
import Login from './pages/auth/Login'
import Registro from './pages/auth/Registro'
import EsqueciSenha from './pages/auth/EsqueciSenha'

// Páginas SaaS
import SelecionarTenant from './pages/saas/SelecionarTenant'
import ConfiguracoesConta from './pages/saas/ConfiguracoesConta'
import Planos from './pages/saas/Planos'
import Assinaturas from './pages/saas/assinaturas'
import Faturamento from './pages/saas/faturamento'
import Tenants from './pages/saas/tenants'
import DashboardSaaS from './pages/saas/dashboard'

// Páginas do Sistema
import Dashboard from './pages/app/Dashboard'
import Unidades from './pages/app/Unidades'
import Convenios from './pages/app/Convenios'
import Conciliacao from './pages/app/Conciliacao'
import Relatorios from './pages/app/Relatorios'
import Notificacoes from './pages/Notificacoes'
import NovaConciliacao from './pages/app/NovaConciliacao'
import EditarConciliacao from './pages/app/EditarConciliacao'
import DetalhesConciliacao from './pages/app/DetalhesConciliacao'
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
import CentralAjuda from './pages/app/CentralAjuda'
import Atendimento from './pages/app/Atendimento'
import Pacientes from './pages/app/Pacientes'
import CadastroHospitalar from './pages/app/CadastroHospitalar'
import FaturamentoTiss from './pages/app/FaturamentoTiss'
import BaixaContas from './pages/app/BaixaContas'
import LotesTiss from './pages/app/LotesTiss'
import Financeiro from './pages/app/Financeiro'
import RelacaoContas from './pages/app/RelacaoContas'
import HospitalarComandos from './pages/app/HospitalarComandos'
import HospitalarHub from './pages/app/hospitalar/HospitalarHub'
import ProntuarioEletronico from './pages/app/hospitalar/ProntuarioEletronico'
import AssistencialClinico from './pages/app/hospitalar/AssistencialClinico'
import LeitosInternacao from './pages/app/hospitalar/LeitosInternacao'
import AgendaAmbulatorial from './pages/app/hospitalar/AgendaAmbulatorial'
import ExamesLaboratorio from './pages/app/hospitalar/ExamesLaboratorio'
import FarmaciaSuprimentos from './pages/app/hospitalar/FarmaciaSuprimentos'
import GlosasRecursos from './pages/app/hospitalar/GlosasRecursos'
import IntegracoesInterop from './pages/app/hospitalar/IntegracoesInterop'
import SegurancaAuditoria from './pages/app/hospitalar/SegurancaAuditoria'
import BIAnalytics from './pages/app/hospitalar/BIAnalytics'
import CentroCirurgicoTelemedicina from './pages/app/hospitalar/CentroCirurgicoTelemedicina'

// Página de Teste
import TesteSaaS from './pages/TesteSaaS'

// =============================================
// COMPONENTE: ProtectedRoute (com regras de plano)
// =============================================
const ProtectedRoute = ({ children, requiredPlan = null, feature = null }) => {
  const { user, profile, loading } = useAuth()
  const { tenantAtual } = useTenant()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  // Verificar plano do tenant
  const planoAtual = tenantAtual?.plano || 'trial'

  // Se requiredPlan foi especificado, verificar se o plano atual tem acesso
  if (requiredPlan) {
    const planosHierarquia = ['trial', 'basic', 'pro', 'enterprise']
    const nivelAtual = planosHierarquia.indexOf(planoAtual)
    const nivelRequerido = planosHierarquia.indexOf(requiredPlan)

    if (nivelAtual < nivelRequerido) {
      return <Navigate to="/planos" replace state={{ required: requiredPlan, feature }} />
    }
  }

  // Verificar limites de features baseado no plano
  if (feature) {
    const limites = {
      trial: { unidades: 1, usuarios: 1, xmlPorMes: 100 },
      basic: { unidades: 3, usuarios: 5, xmlPorMes: Infinity },
      pro: { unidades: 10, usuarios: Infinity, xmlPorMes: Infinity },
      enterprise: { unidades: Infinity, usuarios: Infinity, xmlPorMes: Infinity }
    }
  }

  return children
}

// =============================================
// COMPONENTE: AppRoutes (separado para usar hooks)
// =============================================
const AppRoutes = () => {
  useEffect(() => {
    initializeTheme()

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const syncAppearance = () => {
      if (getSavedTheme() === 'system') applyTheme('system')
      applyFontSize(getSavedFontSize())
      applyAnimations(getSavedAnimations())
    }

    media.addEventListener('change', syncAppearance)
    window.addEventListener('storage', syncAppearance)

    return () => {
      media.removeEventListener('change', syncAppearance)
      window.removeEventListener('storage', syncAppearance)
    }
  }, [])

  return (
    <>
      <Toaster position="top-right" />
      <Routes>
        {/* Landing Page - Página Principal */}
        <Route path="/" element={<LandingPage />} />
      <Route path="/termos" element={<Termos />} />
      <Route path="/privacidade" element={<Privacidade />} />
      <Route path="/lgpd" element={<Lgpd />} />

      {/* Rotas Públicas (sem autenticação) */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/esqueci-senha" element={<EsqueciSenha />} />
      </Route>

      {/* Rotas SaaS (gestão da conta - requer autenticação) */}
      <Route element={<SaasLayout />}>
        <Route path="/selecionar-tenant" element={
          <ProtectedRoute>
            <SelecionarTenant />
          </ProtectedRoute>
        } />
        <Route path="/configuracoes/conta" element={
          <ProtectedRoute>
            <ConfiguracoesConta />
          </ProtectedRoute>
        } />
        <Route path="/planos" element={
          <ProtectedRoute>
            <Planos />
          </ProtectedRoute>
        } />
        <Route path="/assinaturas" element={
          <ProtectedRoute>
            <Assinaturas />
          </ProtectedRoute>
        } />
        <Route path="/faturamento" element={
          <ProtectedRoute>
            <Faturamento />
          </ProtectedRoute>
        } />
        <Route path="/tenants" element={
          <ProtectedRoute requiredPlan="enterprise">
            <Tenants />
          </ProtectedRoute>
        } />
        <Route path="/dashboard-saas" element={
          <ProtectedRoute>
            <DashboardSaaS />
          </ProtectedRoute>
        } />
      </Route>

      {/* Rotas do Sistema (requer autenticação) */}
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        } />
        <Route path="/atendimento" element={<Navigate to="/hospitalar/atendimento" replace />} />
        <Route path="/pacientes" element={<Navigate to="/hospitalar/pacientes" replace />} />
        <Route path="/cadastro-hospitalar" element={<Navigate to="/hospitalar/cadastro" replace />} />
        <Route path="/faturamento-tiss" element={<Navigate to="/hospitalar/faturamento" replace />} />
        <Route path="/baixa-contas" element={<Navigate to="/hospitalar/baixa" replace />} />
        <Route path="/lotes-tiss" element={<Navigate to="/hospitalar/lotes" replace />} />
        <Route path="/relacao-contas" element={<Navigate to="/hospitalar/relacao-contas" replace />} />
        <Route path="/financeiro" element={<Navigate to="/hospitalar/financeiro" replace />} />
        
        {/* Unidades - com limite por plano */}
        <Route path="/unidades" element={
          <ProtectedRoute requiredPlan="trial" feature="unidades">
            <Unidades />
          </ProtectedRoute>
        } />
        
        {/* Convênios - disponível para todos */}
        <Route path="/convenios" element={
          <ProtectedRoute>
            <Convenios />
          </ProtectedRoute>
        } />
        
        {/* Conciliações - disponível para todos */}
        <Route path="/conciliacao" element={
          <ProtectedRoute>
            <Conciliacao />
          </ProtectedRoute>
        } />
        
        {/* Relatórios - Basic+ */}
        <Route path="/relatorios" element={
          <ProtectedRoute requiredPlan="basic">
            <Relatorios />
          </ProtectedRoute>
        } />
        
        <Route path="/notificacoes" element={
          <ProtectedRoute>
            <Notificacoes />
          </ProtectedRoute>
        } />
        <Route path="/ajuda" element={
          <ProtectedRoute>
            <CentralAjuda />
          </ProtectedRoute>
        } />
        
        {/* Conciliações - Ações */}
        <Route path="/conciliacao/nova" element={
          <ProtectedRoute>
            <NovaConciliacao />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/editar/:id" element={
          <ProtectedRoute>
            <EditarConciliacao />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/detalhes/:id" element={
          <ProtectedRoute>
            <DetalhesConciliacao />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/recebimento/:id" element={
          <ProtectedRoute>
            <Recebimento />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/glosas/:id" element={
          <ProtectedRoute>
            <Glosas />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/recursos/:id" element={
          <ProtectedRoute requiredPlan="basic">
            <Recursos />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/recebimento-recurso/:id" element={
          <ProtectedRoute requiredPlan="basic">
            <RecebimentoRecurso />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/upload-nota-fiscal/:id" element={
          <ProtectedRoute>
            <UploadNotaFiscal />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/upload-protocolo/:id" element={
          <ProtectedRoute>
            <UploadProtocolo />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/upload-xml/:id" element={
          <ProtectedRoute>
            <UploadXML />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/listar/:id" element={
          <ProtectedRoute>
            <ListarConciliacoes />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/resumo/:id" element={
          <ProtectedRoute>
            <ResumoConciliacao />
          </ProtectedRoute>
        } />
        
        {/* Guias TISS */}
        <Route path="/conciliacao/guias/:id" element={
          <ProtectedRoute>
            <GuiasConciliacao />
          </ProtectedRoute>
        } />
        <Route path="/conciliacao/guia/:guiaId" element={
          <ProtectedRoute>
            <DetalhesGuia />
          </ProtectedRoute>
        } />
        <Route path="/configuracoes/integracao" element={
          <ProtectedRoute requiredPlan="basic">
            <ConfiguracoesIntegracao />
          </ProtectedRoute>
        } />
        <Route path="/configuracoes/sistema" element={
          <ProtectedRoute requiredPlan="basic">
            <ConfiguracoesSistema />
          </ProtectedRoute>
        } />
      </Route>

      <Route element={<HospitalarLayout />}>
        <Route path="/hospitalar" element={<Navigate to="/hospitalar/hub" replace />} />
        <Route path="/hospitalar/hub" element={<ProtectedRoute><HospitalarHub /></ProtectedRoute>} />
        <Route path="/hospitalar/comandos" element={<ProtectedRoute><HospitalarComandos /></ProtectedRoute>} />
        <Route path="/hospitalar/pacientes" element={<ProtectedRoute><Pacientes /></ProtectedRoute>} />
        <Route path="/hospitalar/cadastro" element={<ProtectedRoute><CadastroHospitalar /></ProtectedRoute>} />
        <Route path="/hospitalar/atendimento" element={<ProtectedRoute><Atendimento /></ProtectedRoute>} />
        <Route path="/hospitalar/prontuario" element={<ProtectedRoute><ProntuarioEletronico /></ProtectedRoute>} />
        <Route path="/hospitalar/assistencial" element={<ProtectedRoute><AssistencialClinico /></ProtectedRoute>} />
        <Route path="/hospitalar/leitos" element={<ProtectedRoute><LeitosInternacao /></ProtectedRoute>} />
        <Route path="/hospitalar/agenda" element={<ProtectedRoute><AgendaAmbulatorial /></ProtectedRoute>} />
        <Route path="/hospitalar/exames" element={<ProtectedRoute><ExamesLaboratorio /></ProtectedRoute>} />
        <Route path="/hospitalar/farmacia" element={<ProtectedRoute><FarmaciaSuprimentos /></ProtectedRoute>} />
        <Route path="/hospitalar/faturamento" element={<ProtectedRoute><FaturamentoTiss /></ProtectedRoute>} />
        <Route path="/hospitalar/lotes" element={<ProtectedRoute><LotesTiss /></ProtectedRoute>} />
        <Route path="/hospitalar/relacao-contas" element={<ProtectedRoute><RelacaoContas /></ProtectedRoute>} />
        <Route path="/hospitalar/glosas" element={<ProtectedRoute><GlosasRecursos /></ProtectedRoute>} />
        <Route path="/hospitalar/baixa" element={<ProtectedRoute><BaixaContas /></ProtectedRoute>} />
        <Route path="/hospitalar/financeiro" element={<ProtectedRoute><Financeiro /></ProtectedRoute>} />
        <Route path="/hospitalar/bi" element={<ProtectedRoute><BIAnalytics /></ProtectedRoute>} />
        <Route path="/hospitalar/integracoes" element={<ProtectedRoute><IntegracoesInterop /></ProtectedRoute>} />
        <Route path="/hospitalar/seguranca" element={<ProtectedRoute><SegurancaAuditoria /></ProtectedRoute>} />
        <Route path="/hospitalar/cirurgia-telemedicina" element={<ProtectedRoute><CentroCirurgicoTelemedicina /></ProtectedRoute>} />
      </Route>

      {/* Rota de Teste */}
      <Route path="/teste-saas" element={<TesteSaaS />} />

      {/* Redirecionamento para rotas não encontradas */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
function App() {
  return (
    <Router>
      <AuthProvider>
        <TenantProvider>
          <AppRoutes />
        </TenantProvider>
      </AuthProvider>
    </Router>
  )
}

export default App
