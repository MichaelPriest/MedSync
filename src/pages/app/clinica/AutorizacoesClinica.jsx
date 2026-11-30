import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../contexts/AuthContext'
import ClinicPatientLinks from '../../../components/clinica/ClinicPatientLinks'
import ClinicPatientPriorAuth from '../../../components/clinica/ClinicPatientPriorAuth'
import { AlertCircle, CheckCircle2, KeyRound, Loader2, XCircle } from 'lucide-react'
import { GuiaAutorizadaIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
import {
  ClinicCombobox,
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicSearch,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicDrawer, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess, clinicWarning } from '../../../lib/clinicFeedback'
import {
  consultarAutorizacaoClinica,
  registrarAutorizacaoManualClinica,
  definirPeriodoAutorizacaoClinica,
  listarGuiasAutorizacaoClinica,
  listarPacientesClinica,
  listarItensAutorizacaoClinica,
  listarItensGuiaClinica,
  salvarItemAutorizacaoClinica,
} from '../../../services/clinicaTissRuntimeService'

const statusTone = {
  autorizada: 'emerald',
  parcial: 'amber',
  negada: 'rose',
  cancelada: 'slate',
  solicitada: 'sky',
  nao_solicitada: 'slate',
}

const statusLabel = (status) => ({
  autorizada: 'Autorizada',
  parcial: 'Parcial',
  negada: 'Negada',
  cancelada: 'Cancelada',
  solicitada: 'Solicitada',
  nao_solicitada: 'Não solicitada',
}[status] || status)

export default function AutorizacoesClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const {profile}=useAuth()
  const [searchParams]=useSearchParams()
  const pacienteQuery=searchParams.get('paciente')||''
  const admin=profile?.tenant_id===tenantAtual?.id&&(profile?.role==='admin_grupo'||profile?.is_tenant_admin===true)
  const [previasOpen,setPreviasOpen]=useState(false)
  const [pacientesPrevias,setPacientesPrevias]=useState([])
  const [pacientePrevia,setPacientePrevia]=useState('')
  const [loadingPrevias,setLoadingPrevias]=useState(false)
  const [erroPrevias,setErroPrevias]=useState('')
  useEffect(()=>{setPreviasOpen(false);setPacientePrevia('');setPacientesPrevias([]);setSelecionada(null)},[tenantAtual?.id,unidadeAtual?.id,pacienteQuery])
  useEffect(()=>{
    if(!previasOpen||!admin||!tenantAtual?.id)return
    let alive=true;setLoadingPrevias(true);setErroPrevias('');setPacientesPrevias([])
    listarPacientesClinica({tenantId:tenantAtual.id}).then(rows=>{if(!alive)return;setPacientesPrevias(rows);setPacientePrevia(rows.some(p=>p.id===pacienteQuery)?pacienteQuery:'')}).catch(e=>{if(alive)setErroPrevias(e.message||'Falha ao consultar pacientes.')}).finally(()=>{if(alive)setLoadingPrevias(false)})
    return ()=>{alive=false}
  },[previasOpen,admin,tenantAtual?.id,unidadeAtual?.id,pacienteQuery])
  const [guias, setGuias] = useState([])
  const [loading, setLoading] = useState(true)
  const [consultando, setConsultando] = useState(null)
  const [busca, setBusca] = useState('')
  const [tab, setTab] = useState('todas')
  const [selecionada, setSelecionada] = useState(null)
  const [itensGuia, setItensGuia] = useState([])
  const [itensAutorizacao, setItensAutorizacao] = useState([])
  const [itemForms, setItemForms] = useState({})
  const [loadingItens, setLoadingItens] = useState(false)
  const [salvandoItem, setSalvandoItem] = useState(null)
  const [salvandoManual, setSalvandoManual] = useState(false)
  const [manualForm, setManualForm] = useState({
    status: 'autorizada',
    numeroGuiaOperadora: '',
    senhaAutorizacao: '',
    validadeSenha: '',
    dataAutorizacao:'',coberturaInicio:'',coberturaFim:'',periodoEspecifico:false,
    protocolo: '',
    observacao: '',
    dadosGuia: {
      registroAns: '', numeroGuiaPrincipal: '', numeroCarteira: '', validadeCarteira: '', nomeBeneficiario: '',
      nomeSocial: '', cartaoNacionalSaude: '', atendimentoRn: '', codigoOperadora: '',
      nomeContratado: '', profissionalSolicitante: '', conselhoProfissional: '',
      numeroConselho: '', ufConselho: '', cbo: '', assinaturaProfissional: '',
      caraterAtendimento: '', dataSolicitacao: '', indicacaoClinica: '',
    },
  })

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setGuias(await listarGuiasAutorizacaoClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null,pacienteId:pacienteQuery||null }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar autorizações.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id,pacienteQuery])

  useEffect(() => { void carregar() }, [carregar])

  const carregarItensSelecionada = useCallback(async (guia) => {
    if (!tenantAtual?.id || !guia?.id) {
      setItensGuia([])
      setItensAutorizacao([])
      setItemForms({})
      return
    }

    setLoadingItens(true)
    try {
      const autorizacaoId = guia.ultima_autorizacao?.id || null
      const [guiaItens, autorizados] = await Promise.all([
        listarItensGuiaClinica({ tenantId: tenantAtual.id, guiaId: guia.id }),
        autorizacaoId
          ? listarItensAutorizacaoClinica({
              tenantId: tenantAtual.id,
              atendimentoId: guia.atendimento_id,
              autorizacaoId,
            })
          : Promise.resolve([]),
      ])

      setItensGuia(guiaItens)
      setItensAutorizacao(autorizados)

      const forms = {}
      for (const guiaItem of guiaItens) {
        const authItem = autorizados.find((item) => item.guia_item_id === guiaItem.id)
          || autorizados.find((item) =>
            item.codigo_tabela === guiaItem.codigo_tabela
            && item.codigo_procedimento === guiaItem.codigo_procedimento
          )

        forms[guiaItem.id] = {
          quantidadeAutorizada: String(authItem?.quantidade_autorizada ?? guiaItem.quantidade ?? 1),
          status: authItem?.status || 'autorizado',
          validadeAte: authItem?.validade_ate || guia.ultima_autorizacao?.validade_senha || '',
        }
      }
      setItemForms(forms)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar os itens da autorização.')
    } finally {
      setLoadingItens(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => {
    void carregarItensSelecionada(selecionada)
  }, [carregarItensSelecionada, selecionada?.id, selecionada?.ultima_autorizacao?.id])

  useEffect(() => {
    const a = selecionada?.ultima_autorizacao
    setManualForm({
      status: a?.status && a.status !== 'nao_solicitada' ? a.status : 'autorizada',
      numeroGuiaOperadora: a?.numero_guia_operadora || selecionada?.numero_guia_operadora || '',
      senhaAutorizacao: a?.senha_autorizacao || '',
      validadeSenha: a?.validade_senha || '',
      dataAutorizacao:a?.resposta?.data_autorizacao_informada||'',coberturaInicio:a?.cobertura_inicio||'',coberturaFim:a?.cobertura_fim||'',periodoEspecifico:Boolean(a?.cobertura_inicio&&a?.cobertura_fim),
      protocolo: a?.resposta?.protocolo || selecionada?.protocolo || '',
      observacao: a?.resposta?.observacao || '',
      dadosGuia: {
        registroAns: a?.resposta?.dados_guia?.registroAns || a?.solicitacao?.dados_guia?.registroAns || selecionada?.convenios?.registro_ans || '',
        numeroGuiaPrincipal: a?.resposta?.dados_guia?.numeroGuiaPrincipal || a?.solicitacao?.dados_guia?.numeroGuiaPrincipal || selecionada?.numero_guia_prestador || '',
        numeroCarteira: a?.resposta?.dados_guia?.numeroCarteira || a?.solicitacao?.dados_guia?.numeroCarteira || selecionada?.clinica_beneficiarios?.numero_carteira || '',
        nomeBeneficiario: a?.resposta?.dados_guia?.nomeBeneficiario || a?.solicitacao?.dados_guia?.nomeBeneficiario || selecionada?.clinica_pacientes?.nome || '',
        validadeCarteira: a?.resposta?.dados_guia?.validadeCarteira || a?.solicitacao?.dados_guia?.validadeCarteira || selecionada?.clinica_beneficiarios?.validade_carteira || '',
        nomeSocial: a?.resposta?.dados_guia?.nomeSocial || a?.solicitacao?.dados_guia?.nomeSocial || '',
        cartaoNacionalSaude: a?.resposta?.dados_guia?.cartaoNacionalSaude || a?.solicitacao?.dados_guia?.cartaoNacionalSaude || '',
        atendimentoRn: a?.resposta?.dados_guia?.atendimentoRn || a?.solicitacao?.dados_guia?.atendimentoRn || (selecionada?.clinica_beneficiarios?.atendimento_rn ? 'S' : 'N'),
        codigoOperadora: a?.resposta?.dados_guia?.codigoOperadora || a?.solicitacao?.dados_guia?.codigoOperadora || '',
        nomeContratado: a?.resposta?.dados_guia?.nomeContratado || a?.solicitacao?.dados_guia?.nomeContratado || '',
        profissionalSolicitante: a?.resposta?.dados_guia?.profissionalSolicitante || a?.solicitacao?.dados_guia?.profissionalSolicitante || '',
        conselhoProfissional: a?.resposta?.dados_guia?.conselhoProfissional || a?.solicitacao?.dados_guia?.conselhoProfissional || '',
        numeroConselho: a?.resposta?.dados_guia?.numeroConselho || a?.solicitacao?.dados_guia?.numeroConselho || '',
        ufConselho: a?.resposta?.dados_guia?.ufConselho || a?.solicitacao?.dados_guia?.ufConselho || '',
        cbo: a?.resposta?.dados_guia?.cbo || a?.solicitacao?.dados_guia?.cbo || '',
        assinaturaProfissional: a?.resposta?.dados_guia?.assinaturaProfissional || a?.solicitacao?.dados_guia?.assinaturaProfissional || '',
        caraterAtendimento: a?.resposta?.dados_guia?.caraterAtendimento || a?.solicitacao?.dados_guia?.caraterAtendimento || '',
        dataSolicitacao: a?.resposta?.dados_guia?.dataSolicitacao || a?.solicitacao?.dados_guia?.dataSolicitacao || '',
        indicacaoClinica: a?.resposta?.dados_guia?.indicacaoClinica || a?.solicitacao?.dados_guia?.indicacaoClinica || '',
      },
    })
  }, [selecionada?.id, selecionada?.ultima_autorizacao?.id,selecionada?.ultima_autorizacao?.cobertura_inicio,selecionada?.ultima_autorizacao?.cobertura_fim])

  const atualizarItemForm = (guiaItemId, patch) => {
    setItemForms((current) => ({
      ...current,
      [guiaItemId]: { ...(current[guiaItemId] || {}), ...patch },
    }))
  }

  const salvarAutorizacaoItem = async (guiaItem) => {
    const autorizacao = selecionada?.ultima_autorizacao
    if (!autorizacao?.id) {
      await clinicWarning('Autorização ainda não registrada', 'Consulte a operadora ou registre manualmente a autorização antes de informar os procedimentos.')
      return
    }

    const form = itemForms[guiaItem.id] || {}
    setSalvandoItem(guiaItem.id)
    try {
      const resultado = await salvarItemAutorizacaoClinica({
        tenantId: tenantAtual.id,
        autorizacaoId: autorizacao.id,
        atendimentoId: selecionada.atendimento_id,
        guiaItem,
        quantidadeAutorizada: form.quantidadeAutorizada,
        status: form.status || 'autorizado',
        validadeAte: form.validadeAte || null,
      })

      await carregarItensSelecionada(selecionada)

      if (resultado?.status === 'autorizado') {
        await clinicSuccess(
          'Procedimento regularizado!',
          'O saldo autorizado foi sincronizado com o item executado sem dupla contabilização.'
        )
      } else {
        await clinicWarning(
          'Procedimento permanece pendente',
          resultado?.mensagem || 'Revise a quantidade autorizada, a validade ou o status antes do faturamento.'
        )
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar autorização do procedimento.')
    } finally {
      setSalvandoItem(null)
    }
  }

  const periodoValido=()=>!manualForm.periodoEspecifico||Boolean(manualForm.coberturaInicio&&manualForm.coberturaFim&&manualForm.coberturaInicio<=manualForm.coberturaFim)
  const salvarPeriodo=async()=>{
    if(!admin||!selecionada?.id||!selecionada.autorizacao_id||salvandoManual)return
    if(!periodoValido()){notify.error('Informe um período de cobertura válido.');return}
    if(['autorizada','parcial'].includes(manualForm.status)){
      if(!manualForm.numeroGuiaOperadora?.trim()||!manualForm.senhaAutorizacao?.trim()||!manualForm.dataAutorizacao){
        notify.error('Para registrar uma autorização concedida, informe o número da guia da operadora, a senha e a data efetiva da autorização.');
        return;
      }
      const hoje=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
      if(manualForm.dataAutorizacao>hoje){notify.error('A data efetiva da autorização não pode ser futura.');return}
      if(manualForm.validadeSenha&&manualForm.dataAutorizacao>manualForm.validadeSenha){notify.error('A data da autorização não pode ser posterior à validade da senha.');return}
    }
    setSalvandoManual(true)
    try{const a=await definirPeriodoAutorizacaoClinica({tenantId:tenantAtual.id,guiaId:selecionada.id,coberturaInicio:manualForm.periodoEspecifico?manualForm.coberturaInicio:null,coberturaFim:manualForm.periodoEspecifico?manualForm.coberturaFim:null});setSelecionada(old=>old?.id===selecionada.id?{...old,ultima_autorizacao:a}:old);await carregar();notify.success('Período de cobertura salvo.')}catch(e){notify.error(e.message||'Falha ao salvar período.')}finally{setSalvandoManual(false)}
  }
  const salvarManual = async () => {
    if (!admin||!selecionada?.id) return
    if(!periodoValido()){notify.error('Informe um período de cobertura válido.');return}
    setSalvandoManual(true)
    try {
      const resultado = await registrarAutorizacaoManualClinica({
        tenantId: tenantAtual.id,
        guia: selecionada,
        ...manualForm,
        coberturaInicio:manualForm.periodoEspecifico?manualForm.coberturaInicio:null,
        coberturaFim:manualForm.periodoEspecifico?manualForm.coberturaFim:null,
      })
      const autorizacao = resultado?.autorizacao || null
      await carregar()
      setSelecionada((current) => current?.id === selecionada.id
        ? {
            ...current,
            ultima_autorizacao: autorizacao,
            numero_guia_operadora: autorizacao?.numero_guia_operadora || current.numero_guia_operadora,
            autorizacao_id: autorizacao?.id||current.autorizacao_id,
          }
        : current)
      await carregarItensSelecionada({
        ...selecionada,
        ultima_autorizacao: autorizacao,
      })
      await clinicSuccess(
        'Autorização manual registrada!',
        'A autorização ficou vinculada à guia e os procedimentos já podem receber quantidades autorizadas.'
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao registrar autorização manual.')
    } finally {
      setSalvandoManual(false)
    }
  }

  const stats = useMemo(() => {
    const statuses = guias.map((g) => g.ultima_autorizacao?.status || 'nao_solicitada')
    return {
      total: guias.length,
      autorizadas: statuses.filter((s) => s === 'autorizada').length,
      pendentes: statuses.filter((s) => ['nao_solicitada', 'solicitada', 'parcial'].includes(s)).length,
      negadas: statuses.filter((s) => s === 'negada').length,
    }
  }, [guias])

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return guias.filter((g) => {
      const status = g.ultima_autorizacao?.status || 'nao_solicitada'
      if (tab === 'autorizadas' && status !== 'autorizada') return false
      if (tab === 'pendentes' && !['nao_solicitada', 'solicitada', 'parcial'].includes(status)) return false
      if (tab === 'negadas' && status !== 'negada') return false
      if (!termo) return true
      return [
        g.clinica_pacientes?.nome,
        g.convenios?.nome,
        g.numero_guia_prestador,
        g.numero_guia_operadora,
        g.clinica_beneficiarios?.numero_carteira,
      ].filter(Boolean).join(' ').toLowerCase().includes(termo)
    })
  }, [guias, busca, tab])

  const consultar = async (guia) => {
    setConsultando(guia.id)
    try {
      const registro = await consultarAutorizacaoClinica({ tenantId: tenantAtual.id, guia })
      await carregar()
      setSelecionada((current) => current?.id === guia.id ? { ...guia, ultima_autorizacao: registro } : current)
      if (registro.status === 'autorizada') {
        await clinicSuccess('Autorização confirmada!', 'A operadora confirmou a autorização desta guia.')
      } else {
        await clinicWarning('Retorno da operadora', registro.resposta?.situacao || statusLabel(registro.status))
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao consultar autorização TISS.')
    } finally {
      setConsultando(null)
    }
  }

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Autorizações TISS"
        description="Acompanhe solicitações, senhas, validade e retornos das operadoras em uma central única."
        icon={ShieldCheck}
        eyebrow="Autorizações › Central TISS"
        actions={admin&&<button type="button" className={clinicPrimaryButtonClass} onClick={()=>setPreviasOpen(true)}><ShieldCheck className="h-4 w-4"/>Solicitações e autorizações antecipadas</button>}
      />
      {pacienteQuery&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-800">Autorizações do paciente selecionado <Link to="/clinica/autorizacoes" className={clinicSecondaryButtonClass}>Ver todos</Link><ClinicPatientLinks pacienteId={pacienteQuery} exclude={['autorizacoes']} compact/></div>}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Guias" value={stats.total} hint="disponíveis para autorização" icon={ShieldCheck} tone="sky" />
        <ClinicMetricCard label="Autorizadas" value={stats.autorizadas} hint="confirmadas pela operadora" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Pendentes" value={stats.pendentes} hint="aguardando retorno" icon={AlertCircle} tone="amber" />
        <ClinicMetricCard label="Negadas" value={stats.negadas} hint="retorno negativo" icon={XCircle} tone="rose" />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <ClinicSearch value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar paciente, guia, operadora ou carteirinha..." />
          </div>
          <ClinicTabs
            value={tab}
            onChange={setTab}
            items={[
              { value:'todas', label:'Todas', count:stats.total },
              { value:'autorizadas', label:'Autorizadas', count:stats.autorizadas },
              { value:'pendentes', label:'Pendentes', count:stats.pendentes },
              { value:'negadas', label:'Negadas', count:stats.negadas },
            ]}
          />
        </div>

        <ClinicDataTable
          data={filtradas}
          loading={loading}
          loadingLabel="Carregando autorizações..."
          emptyTitle="Nenhuma guia disponível"
          emptyDescription="As guias clínicas aparecerão aqui quando estiverem aptas à consulta de autorização."
          emptyIcon={ShieldCheck}
          minWidth="980px"
          pageSize={10}
          onRowClick={setSelecionada}
          columns={[
            {
              key:'paciente',
              header:'Paciente',
              sortValue:(g)=>g.clinica_pacientes?.nome || '',
              cell:(g)=><div><p className="text-xs font-semibold text-slate-900">{g.clinica_pacientes?.nome || 'Paciente'}</p><p className="mt-0.5 text-[10px] text-slate-400">{g.tipo_guia} · Carteira {g.clinica_beneficiarios?.numero_carteira || '—'}</p></div>
            },
            { key:'operadora', header:'Operadora', sortValue:(g)=>g.convenios?.nome || '', className:'text-xs text-slate-600', cell:(g)=>g.convenios?.nome || '—' },
            { key:'numero_guia_prestador', header:'Guia prestador', className:'text-xs text-slate-600', cell:(g)=>g.numero_guia_prestador || 'Pendente' },
            { key:'guia_operadora', header:'Guia operadora', sortValue:(g)=>g.ultima_autorizacao?.numero_guia_operadora || g.numero_guia_operadora || '', className:'text-xs text-slate-600', cell:(g)=>g.ultima_autorizacao?.numero_guia_operadora || g.numero_guia_operadora || '—' },
            { key:'senha', header:'Senha', sortValue:(g)=>g.ultima_autorizacao?.senha_autorizacao || '', className:'text-xs font-semibold text-violet-700', cell:(g)=>g.ultima_autorizacao?.senha_autorizacao || '—' },
            { key:'validade', header:'Validade', sortValue:(g)=>g.ultima_autorizacao?.validade_senha || '', className:'text-xs text-slate-600', cell:(g)=>g.ultima_autorizacao?.validade_senha ? new Date(g.ultima_autorizacao.validade_senha + 'T00:00:00').toLocaleDateString('pt-BR') : '—' },
            { key:'status', header:'Status', sortValue:(g)=>g.ultima_autorizacao?.status || 'nao_solicitada', cell:(g)=>{ const value=g.ultima_autorizacao?.status || 'nao_solicitada'; return <ClinicStatusBadge tone={statusTone[value] || 'slate'}>{statusLabel(value)}</ClinicStatusBadge> } },
            { key:'acao', header:'Ação', sortable:false, headerClassName:'text-right', className:'text-right', cell:(g)=><button type="button" onClick={(e)=>{e.stopPropagation();void consultar(g)}} disabled={consultando===g.id || !g.numero_guia_prestador} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 text-[10px] font-semibold text-[#0757f2] disabled:opacity-40">{consultando===g.id?<Loader2 className="h-3.5 w-3.5 animate-spin"/>:<ShieldCheck className="h-3.5 w-3.5"/>}Consultar</button> },
          ]}
        />
      </section>

      <ClinicDrawer open={previasOpen&&admin} onOpenChange={setPreviasOpen} title="Solicitações e autorizações antecipadas" description="Mesmos registros da Central do Paciente, sem duplicar autorizações." wide width="max-w-[1500px]">
        {!unidadeAtual?.id?<ClinicEmptyState title="Selecione uma unidade" description="O cadastro de autorizações antecipadas exige uma unidade específica." icon={ShieldCheck}/>:loadingPrevias?<ClinicLoading label="Carregando pacientes..."/>:erroPrevias?<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{erroPrevias}</p>:<div className="space-y-4"><ClinicCombobox value={pacientePrevia} onChange={setPacientePrevia} placeholder="Selecione o paciente" searchPlaceholder="Buscar paciente..." options={pacientesPrevias.map(p=>({value:p.id,label:p.nome}))}/>{pacientePrevia&&pacientesPrevias.some(p=>p.id===pacientePrevia)&&<><ClinicPatientLinks pacienteId={pacientePrevia} exclude={['autorizacoes']} compact/><ClinicPatientPriorAuth key={tenantAtual.id+':'+unidadeAtual.id+':'+pacientePrevia} tenantId={tenantAtual.id} pacienteId={pacientePrevia} unidadeId={unidadeAtual.id}/></>}</div>}
      </ClinicDrawer>
      <ClinicDrawer
        open={Boolean(selecionada)}
        onOpenChange={(open) => !open && setSelecionada(null)}
        title="Detalhes da autorização"
        description={selecionada ? `${selecionada.clinica_pacientes?.nome || 'Paciente'} · ${selecionada.convenios?.nome || 'Operadora'}` : ''}
        width="max-w-lg"
        footer={selecionada && (
          <button
            type="button"
            onClick={() => consultar(selecionada)}
            disabled={consultando === selecionada.id || !selecionada.numero_guia_prestador}
            className={`${clinicPrimaryButtonClass} w-full`}
          >
            {consultando === selecionada.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Consultar operadora
          </button>
        )}
      >
        {selecionada && (() => {
          const a = selecionada.ultima_autorizacao
          const status = a?.status || 'nao_solicitada'
          return (
            <div className="space-y-4">
              <ClinicPatientLinks pacienteId={selecionada.paciente_id} exclude={['autorizacoes']} compact/>
              <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0757f2]">Situação atual</p>
                    <p className="mt-2 text-lg font-extrabold text-slate-950">{statusLabel(status)}</p>
                  </div>
                  <ClinicStatusBadge tone={statusTone[status] || 'slate'}>{statusLabel(status)}</ClinicStatusBadge>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-slate-950">Lançamento manual</p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-500">
                      Use quando a autorização chegar por portal, telefone, e-mail ou outro canal. O webservice continua disponível, mas não é obrigatório.
                    </p>
                  </div>
                  <ClinicStatusBadge tone="emerald">Contingência oficial</ClinicStatusBadge>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <label className="text-[10px] font-semibold text-slate-500">
                    Status
                    <select
                      className={clinicFieldClass + ' mt-1'}
                      value={manualForm.status}
                      onChange={(event) => setManualForm((current) => ({ ...current, status: event.target.value }))}
                    >
                      <option value="solicitada">Solicitada</option>
                      <option value="autorizada">Autorizada</option>
                      <option value="parcial">Parcial</option>
                      <option value="negada">Negada</option>
                      <option value="cancelada">Cancelada</option>
                    </select>
                  </label>
                  <label className="text-[10px] font-semibold text-slate-500">
                    Guia da operadora
                    <input className={clinicFieldClass + ' mt-1'} value={manualForm.numeroGuiaOperadora} onChange={(event) => setManualForm((current) => ({ ...current, numeroGuiaOperadora: event.target.value }))} />
                  </label>
                  <label className="text-[10px] font-semibold text-slate-500">
                    Senha / autorização
                    <input className={clinicFieldClass + ' mt-1'} value={manualForm.senhaAutorizacao} onChange={(event) => setManualForm((current) => ({ ...current, senhaAutorizacao: event.target.value }))} />
                  </label>
                  <label className="text-[10px] font-semibold text-slate-500">
                    Validade da senha
                    <input type="date" className={clinicFieldClass + ' mt-1'} value={manualForm.validadeSenha} onChange={(event) => setManualForm((current) => ({ ...current, validadeSenha: event.target.value }))} />
                  </label>
                  <label className="text-[10px] font-semibold text-slate-500">Data efetiva da autorização<input type="date" className={clinicFieldClass+' mt-1'} value={manualForm.dataAutorizacao} max={new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})} onChange={e=>setManualForm(old=>({...old,dataAutorizacao:e.target.value}))}/></label>
                  <div className="sm:col-span-2 space-y-2 rounded-lg border border-blue-200 bg-blue-50/30 p-3"><h4 className="font-semibold text-xs">Período de cobertura dos atendimentos</h4><p className="text-xs text-slate-500">Intervalo efetivamente autorizado, independente da validade da senha.</p><select aria-label="Modalidade de cobertura" className={clinicFieldClass} disabled={!admin||salvandoManual} value={manualForm.periodoEspecifico?'periodo':'sem_periodo'} onChange={e=>setManualForm(old=>({...old,periodoEspecifico:e.target.value==='periodo',coberturaInicio:'',coberturaFim:''}))}><option value="sem_periodo">Sem período adicional informado</option><option value="periodo">Período específico</option></select>{manualForm.periodoEspecifico&&<div className="grid gap-2 sm:grid-cols-2"><label className="text-xs font-semibold">Cobertura de<input type="date" disabled={!admin||salvandoManual} className={clinicFieldClass+' mt-1'} max={manualForm.coberturaFim||undefined} value={manualForm.coberturaInicio} onChange={e=>setManualForm(old=>({...old,coberturaInicio:e.target.value}))}/></label><label className="text-xs font-semibold">Cobertura até<input type="date" disabled={!admin||salvandoManual} min={manualForm.coberturaInicio||undefined} className={clinicFieldClass+' mt-1'} value={manualForm.coberturaFim} onChange={e=>setManualForm(old=>({...old,coberturaFim:e.target.value}))}/></label></div>}{admin&&selecionada.autorizacao_id&&<button type="button" disabled={salvandoManual||!periodoValido()} onClick={salvarPeriodo} className={clinicSecondaryButtonClass}>Salvar somente período</button>}</div>
                  <label className="text-[10px] font-semibold text-slate-500 sm:col-span-2">
                    Protocolo
                    <input className={clinicFieldClass + ' mt-1'} value={manualForm.protocolo} onChange={(event) => setManualForm((current) => ({ ...current, protocolo: event.target.value }))} />
                  </label>
                  <section className="sm:col-span-2 space-y-3 rounded-lg border border-slate-200 bg-white/80 p-3">
                    <div><h4 className="text-xs font-bold text-slate-800">Dados completos da guia de autorização TISS</h4><p className="mt-1 text-[10px] leading-4 text-slate-500">Campos complementares da operadora, beneficiário, solicitante e atendimento. Os valores são salvos com a autorização e recuperados ao reabri-la.</p></div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {[
                        ['registroAns','1 · Registro ANS'],['numeroGuiaPrincipal','3 · Número da guia principal'],
                        ['numeroCarteira','8 · Número da carteira'],['validadeCarteira','9 · Validade da carteira','date'],['nomeBeneficiario','10 · Nome do usuário / beneficiário'],
                        ['nomeSocial','69 · Nome social'],['cartaoNacionalSaude','11 · Cartão Nacional de Saúde'],
                        ['atendimentoRn','12 · Atendimento a RN'],['codigoOperadora','13 · Código da operadora'],
                        ['nomeContratado','14 · Nome do contratado'],['profissionalSolicitante','15 · Profissional solicitante'],
                        ['conselhoProfissional','16 · Conselho profissional'],['numeroConselho','17 · Número no conselho'],
                        ['ufConselho','18 · UF do conselho'],['cbo','19 · Código CBO'],
                        ['assinaturaProfissional','20 · Assinatura / identificação do solicitante'],
                        ['caraterAtendimento','21 · Caráter do atendimento'],['dataSolicitacao','22 · Data da solicitação','date'],
                      ].map(([key,label,type])=><label key={key} className="text-[10px] font-semibold text-slate-500">{label}<input type={type||'text'} maxLength={180} className={clinicFieldClass+' mt-1'} value={manualForm.dadosGuia?.[key]||''} onChange={event=>setManualForm(current=>({...current,dadosGuia:{...current.dadosGuia,[key]:event.target.value}}))}/></label>)}
                      <label className="text-[10px] font-semibold text-slate-500 sm:col-span-2">23 · Indicação clínica<textarea rows={2} maxLength={2000} className={clinicFieldClass+' mt-1'} value={manualForm.dadosGuia?.indicacaoClinica||''} onChange={event=>setManualForm(current=>({...current,dadosGuia:{...current.dadosGuia,indicacaoClinica:event.target.value}}))}/></label>
                    </div>
                  </section>
                  <label className="text-[10px] font-semibold text-slate-500 sm:col-span-2">
                    Observação / canal de recebimento
                    <textarea rows={2} className={clinicFieldClass + ' mt-1'} value={manualForm.observacao} onChange={(event) => setManualForm((current) => ({ ...current, observacao: event.target.value }))} placeholder="Ex.: autorização recebida no portal da operadora." />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={!admin||salvandoManual||!periodoValido()}
                  onClick={() => void salvarManual()}
                  className={clinicPrimaryButtonClass + ' mt-3 w-full'}
                >
                  {salvandoManual ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                  Salvar autorização manual
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Guia prestador', selecionada.numero_guia_prestador || 'Pendente'],
                  ['Guia operadora', a?.numero_guia_operadora || selecionada.numero_guia_operadora || '—'],
                  ['Senha autorização', a?.senha_autorizacao || '—'],
                  ['Validade senha', a?.validade_senha ? new Date(a.validade_senha + 'T00:00:00').toLocaleDateString('pt-BR') : '—'],
                  ['Período de cobertura',a?.cobertura_inicio?a.cobertura_inicio.split('-').reverse().join('/')+' a '+a.cobertura_fim.split('-').reverse().join('/'):'Sem período adicional informado'],
                  ['Carteirinha', selecionada.clinica_beneficiarios?.numero_carteira || '—'],
                  ['Tipo de guia', selecionada.tipo_guia || '—'],
                ].map(([label,value]) => (
                  <div key={label} className="rounded-lg border border-slate-200 p-3">
                    <p className="text-[10px] text-slate-400">{label}</p>
                    <p className="mt-1 text-xs font-semibold text-slate-800">{value}</p>
                  </div>
                ))}
              </div>

                            {a?.senha_autorizacao && (
                <div className="flex items-center gap-3 rounded-xl border border-violet-100 bg-violet-50 p-4 text-violet-800">
                  <KeyRound className="h-5 w-5 shrink-0" />
                  <div><p className="text-xs font-bold">Senha da autorização</p><p className="mt-1 text-sm font-extrabold">{a.senha_autorizacao}</p></div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-slate-950">Procedimentos da autorização</p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-500">
                      Quantidade solicitada, autorizada, utilizada e saldo são controlados por item para prevenção de glosa.
                    </p>
                  </div>
                  <ClinicStatusBadge tone={a?.id ? 'sky' : 'amber'}>
                    {a?.id ? String(itensGuia.length) + ' item(ns)' : 'Consulte ou lance manualmente'}
                  </ClinicStatusBadge>
                </div>

                {loadingItens ? (
                  <div className="mt-4"><ClinicLoading label="Carregando procedimentos..." /></div>
                ) : !itensGuia.length ? (
                  <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-white p-4 text-xs text-slate-500">
                    A guia ainda não possui procedimentos TUSS lançados.
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {itensGuia.map((guiaItem) => {
                      const authItem = itensAutorizacao.find((item) => item.guia_item_id === guiaItem.id)
                        || itensAutorizacao.find((item) =>
                          item.codigo_tabela === guiaItem.codigo_tabela
                          && item.codigo_procedimento === guiaItem.codigo_procedimento
                        )
                      const form = itemForms[guiaItem.id] || {}
                      const saldo = authItem
                        ? Number(authItem.quantidade_autorizada || 0) - Number(authItem.quantidade_utilizada || 0)
                        : null
                      const metadataStatus = guiaItem?.metadata?.autorizacao_status

                      return (
                        <div key={guiaItem.id} className="rounded-xl border border-slate-200 bg-white p-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                TUSS {guiaItem.codigo_procedimento}
                              </p>
                              <p className="mt-1 text-xs font-semibold text-slate-900">
                                {guiaItem.descricao || 'Procedimento'}
                              </p>
                            </div>
                            <ClinicStatusBadge tone={
                              metadataStatus === 'autorizado'
                                ? 'emerald'
                                : ['negado', 'cancelado'].includes(metadataStatus)
                                  ? 'rose'
                                  : authItem?.status === 'parcial'
                                    ? 'amber'
                                    : 'slate'
                            }>
                              {metadataStatus === 'autorizado'
                                ? 'Regularizado'
                                : metadataStatus || authItem?.status || 'Sem item autorizado'}
                            </ClinicStatusBadge>
                          </div>

                          <div className="mt-3 grid grid-cols-3 gap-2">
                            <div className="rounded-lg bg-slate-50 p-2">
                              <p className="text-[9px] uppercase text-slate-400">Solicitada</p>
                              <p className="mt-1 text-xs font-bold text-slate-800">{Number(guiaItem.quantidade || 0)}</p>
                            </div>
                            <div className="rounded-lg bg-slate-50 p-2">
                              <p className="text-[9px] uppercase text-slate-400">Utilizada</p>
                              <p className="mt-1 text-xs font-bold text-slate-800">{Number(authItem?.quantidade_utilizada || 0)}</p>
                            </div>
                            <div className="rounded-lg bg-slate-50 p-2">
                              <p className="text-[9px] uppercase text-slate-400">Saldo</p>
                              <p className="mt-1 text-xs font-bold text-slate-800">{saldo === null ? '—' : saldo}</p>
                            </div>
                          </div>

                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            <label className="text-[10px] font-semibold text-slate-500">
                              Quantidade autorizada
                              <input
                                type="number"
                                min="0"
                                step="0.0001"
                                disabled={!a?.id}
                                className={clinicFieldClass + ' mt-1'}
                                value={form.quantidadeAutorizada ?? ''}
                                onChange={(event) => atualizarItemForm(guiaItem.id, { quantidadeAutorizada: event.target.value })}
                              />
                            </label>
                            <label className="text-[10px] font-semibold text-slate-500">
                              Status
                              <select
                                disabled={!a?.id}
                                className={clinicFieldClass + ' mt-1'}
                                value={form.status || 'autorizado'}
                                onChange={(event) => atualizarItemForm(guiaItem.id, { status: event.target.value })}
                              >
                                <option value="autorizado">Autorizado</option>
                                <option value="parcial">Parcial</option>
                                <option value="pendente">Pendente</option>
                                <option value="negado">Negado</option>
                                <option value="cancelado">Cancelado</option>
                              </select>
                            </label>
                            <label className="text-[10px] font-semibold text-slate-500 sm:col-span-2">
                              Validade da autorização
                              <input
                                type="date"
                                disabled={!a?.id}
                                className={clinicFieldClass + ' mt-1'}
                                value={form.validadeAte || ''}
                                onChange={(event) => atualizarItemForm(guiaItem.id, { validadeAte: event.target.value })}
                              />
                            </label>
                          </div>

                          <button
                            type="button"
                            disabled={!a?.id || salvandoItem === guiaItem.id}
                            onClick={() => void salvarAutorizacaoItem(guiaItem)}
                            className={clinicSecondaryButtonClass + ' mt-3 w-full'}
                          >
                            {salvandoItem === guiaItem.id
                              ? <Loader2 className="h-4 w-4 animate-spin" />
                              : <ShieldCheck className="h-4 w-4" />}
                            Salvar autorização do procedimento
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )
        })()}
      </ClinicDrawer>
    </ClinicPage>
  )
}
