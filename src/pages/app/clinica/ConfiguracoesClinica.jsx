import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, BellOff, BellRing, CheckCircle2, Clock3, Loader2, Save } from 'lucide-react'
import { ConfiguracaoClinicaIcon as Settings } from '../../../components/layout/MedSyncCoreIcons'
import { GuiaAutorizadaIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
import {
  ClinicLoading,
  ClinicPage,
  ClinicPageHeader,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import { disableBrowserNotifications, enableBrowserNotifications, getBrowserNotificationState } from '../../../services/browserNotificationService'
import {
  configurarProximoNumeroClinica,
  configurarProximoNumeroGuiaUnidadeClinica,
  listarProntidaoTissClinica,
  obterConfiguracaoClinica,
  obterNumeracaoClinica,
  salvarConfiguracaoClinica,
} from '../../../services/clinicaCadastrosService'
import {
  TISS_VERSAO_PREFERENCIAL_ATUAL,
  TISS_VERSOES_SUPORTADAS,
  obterDefinicaoVersaoTiss,
} from '../../../utils/tissVersionRegistry'

const defaults = {
  versaoTissPadrao: TISS_VERSAO_PREFERENCIAL_ATUAL,
  validarXsdAntesEnvio: true,
  permitirVersoesHistoricas: true,
  exigirAutorizacaoQuandoAplicavel: true,
  gerarGuiaAoEncerrar: false,
  bloquearEnvioComPendencias: true,
  timezone: 'America/Sao_Paulo',
  agendaHoraInicio: '07:00',
  agendaHoraFim: '20:00',
  agendaIntervaloMinutos: 30,
  duracaoConsultaMinutos: 30,
  duracaoRetornoMinutos: 20,
  duracaoTerapiaMinutos: 50,
  duracaoExameMinutos: 30,
  duracaoProcedimentoMinutos: 30,
}

export default function ConfiguracoesClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [form, setForm] = useState(defaults)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [prontidao, setProntidao] = useState([])
  const [numeracao, setNumeracao] = useState({
    prontuario: { proximoNumero: 1 },
    atendimentoGuia: { proximoNumero: 1 },
    guiaFaturamento: { proximoNumero: 1 },
  })
  const [numeracaoForm, setNumeracaoForm] = useState({
    prontuario: 1,
    atendimentoGuia: 1,
    guiaFaturamento: 1,
  })
  const [salvandoNumeracao, setSalvandoNumeracao] = useState(false)
  const [browserNotifications, setBrowserNotifications] = useState(() => getBrowserNotificationState())

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [data, readiness, numberConfig] = await Promise.all([
        obterConfiguracaoClinica({
          tenantId: tenantAtual.id,
          unidadeId: unidadeAtual?.id || null,
        }),
        listarProntidaoTissClinica({ tenantId: tenantAtual.id }),
        obterNumeracaoClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setProntidao(readiness)
      setNumeracao(numberConfig)
      setNumeracaoForm({
        prontuario: numberConfig.prontuario.proximoNumero,
        atendimentoGuia: numberConfig.atendimentoGuia.proximoNumero,
        guiaFaturamento: numberConfig.guiaFaturamento.proximoNumero,
      })
      if (data) {
        setForm({
          versaoTissPadrao: data.versao_tiss_padrao || TISS_VERSAO_PREFERENCIAL_ATUAL,
          validarXsdAntesEnvio: data.validar_xsd_antes_envio !== false,
          permitirVersoesHistoricas: data.permitir_versoes_historicas !== false,
          exigirAutorizacaoQuandoAplicavel: data.exigir_autorizacao_quando_aplicavel !== false,
          gerarGuiaAoEncerrar: data.gerar_guia_ao_encerrar === true,
          bloquearEnvioComPendencias: data.bloquear_envio_com_pendencias !== false,
          timezone: data.timezone || 'America/Sao_Paulo',
          agendaHoraInicio: String(data.agenda_hora_inicio || '07:00').slice(0, 5),
          agendaHoraFim: String(data.agenda_hora_fim || '20:00').slice(0, 5),
          agendaIntervaloMinutos: Number(data.agenda_intervalo_minutos || 30),
          duracaoConsultaMinutos: Number(data.duracao_consulta_minutos || 30),
          duracaoRetornoMinutos: Number(data.duracao_retorno_minutos || 20),
          duracaoTerapiaMinutos: Number(data.duracao_terapia_minutos || 50),
          duracaoExameMinutos: Number(data.duracao_exame_minutos || 30),
          duracaoProcedimentoMinutos: Number(data.duracao_procedimento_minutos || 30),
        })
      } else {
        setForm(defaults)
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar configurações da Clínica.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const alternarNotificacoesNavegador = async () => {
    try {
      if (!browserNotifications.supported) {
        notify.error('Este navegador não oferece notificações nativas.')
        return
      }

      if (browserNotifications.enabled) {
        setBrowserNotifications(disableBrowserNotifications())
        notify.success('Notificações do navegador desativadas.')
        return
      }

      const next = await enableBrowserNotifications()
      setBrowserNotifications(next)

      if (next.enabled) notify.success('Notificações do navegador ativadas.')
      else if (next.permission === 'denied') notify.error('A permissão de notificações foi bloqueada no navegador.')
      else notify.info('Permissão de notificações não concedida.')
    } catch (error) {
      notify.error(error.message || 'Falha ao configurar notificações do navegador.')
    }
  }

  const salvar = async () => {
    setSalvando(true)
    try {
      await salvarConfiguracaoClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        configuracao: form,
      })
      await clinicSuccess('Configurações salvas!', 'As regras da Clínica foram atualizadas para esta unidade.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar configurações.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarNumeracao = async () => {
    if (!unidadeAtual?.id) {
      notify.error('Selecione uma unidade para configurar o sequencial de guias.')
      return
    }
    setSalvandoNumeracao(true)
    try {
      const atualProntuario = Number(numeracao.prontuario.proximoNumero || 1)
      const atualAtendimento = Number(numeracao.atendimentoGuia.proximoNumero || 1)
      const novoProntuario = Number(numeracaoForm.prontuario)
      const novoAtendimento = Number(numeracaoForm.atendimentoGuia)
      const atualGuia = Number(numeracao.guiaFaturamento.proximoNumero || 1)
      const novoGuia = Number(numeracaoForm.guiaFaturamento)

      if (novoProntuario !== atualProntuario) {
        await configurarProximoNumeroClinica({
          tenantId: tenantAtual.id,
          tipo: 'prontuario',
          proximoNumero: novoProntuario,
        })
      }
      if (novoAtendimento !== atualAtendimento) {
        await configurarProximoNumeroClinica({
          tenantId: tenantAtual.id,
          tipo: 'atendimento_guia',
          proximoNumero: novoAtendimento,
        })
      }

      if (novoGuia !== atualGuia) {
        await configurarProximoNumeroGuiaUnidadeClinica({
          tenantId: tenantAtual.id,
          unidadeId: unidadeAtual.id,
          proximoNumero: novoGuia,
        })
      }

      const atualizado = await obterNumeracaoClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual.id })
      setNumeracao(atualizado)
      setNumeracaoForm({
        prontuario: atualizado.prontuario.proximoNumero,
        atendimentoGuia: atualizado.atendimentoGuia.proximoNumero,
        guiaFaturamento: atualizado.guiaFaturamento.proximoNumero,
      })
      await clinicSuccess('Numeração atualizada!', 'Os próximos cadastros usarão os novos números sem repetir os já utilizados.')
    } catch (error) {
      notify.error(error.message || 'Falha ao atualizar a numeração.')
    } finally {
      setSalvandoNumeracao(false)
    }
  }

  const definition = obterDefinicaoVersaoTiss(form.versaoTissPadrao)
  const pendencias = prontidao.filter((item) => !item.pronto_tiss)
  const prontas = prontidao.filter((item) => item.pronto_tiss)

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Configurações da Clínica"
        description="Preferências assistenciais, faturamento e validação TISS próprias do produto Clínica."
        icon={Settings}
        eyebrow="Clínica › Configurações"
        meta={<ClinicStatusBadge tone={unidadeAtual?.nome ? 'emerald' : 'sky'}>{unidadeAtual?.nome || 'Padrão da organização'}</ClinicStatusBadge>}
        actions={<button type="button" onClick={salvar} disabled={salvando} className={clinicPrimaryButtonClass}>{salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar alterações</button>}
      />

      <nav aria-label="Seções das configurações da Clínica" className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-4">
        <a href="#clinica-agenda" className="flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500">Agenda e atendimento</a>
        <a href="#clinica-numeracao" className="flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500">Numeração</a>
        <a href="#clinica-notificacoes" className="flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500">Notificações</a>
        <a href="#clinica-regras-tiss" className="flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500">Regras TISS</a>
      </nav>

      {loading ? <ClinicLoading label="Carregando configurações..." /> : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
            <div className="mb-5">
              <h2 className="text-base font-extrabold text-slate-950">Padrão TISS</h2>
              <p className="mt-1 text-xs text-slate-500">A versão da operadora/unidade continua prevalecendo quando houver configuração específica.</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Versão padrão</span>
                <select className={clinicFieldClass} value={form.versaoTissPadrao} onChange={(e) => setForm({ ...form, versaoTissPadrao: e.target.value })}>
                  {TISS_VERSOES_SUPORTADAS.map((version) => <option key={version} value={version}>{version}</option>)}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Fuso horário</span>
                <input className={clinicFieldClass} value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} />
              </label>
            </div>

            <div id="clinica-agenda" className="mt-5 scroll-mt-4 rounded-2xl border border-sky-200 bg-sky-50/40 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-sky-600 ring-1 ring-sky-100">
                  <Clock3 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-950">Agenda e duração dos atendimentos</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Define a grade visual e o tempo reservado automaticamente para cada tipo de atendimento
                    {unidadeAtual?.nome ? ' nesta unidade.' : ' no padrão geral da organização.'}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700">Início da agenda</span>
                  <input type="time" className={clinicFieldClass} value={form.agendaHoraInicio} onChange={(e) => setForm({ ...form, agendaHoraInicio: e.target.value })} />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700">Fim da agenda</span>
                  <input type="time" className={clinicFieldClass} value={form.agendaHoraFim} onChange={(e) => setForm({ ...form, agendaHoraFim: e.target.value })} />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700">Intervalo da grade</span>
                  <select className={clinicFieldClass} value={form.agendaIntervaloMinutos} onChange={(e) => setForm({ ...form, agendaIntervaloMinutos: Number(e.target.value) })}>
                    <option value={10}>10 minutos</option>
                    <option value={15}>15 minutos</option>
                    <option value={20}>20 minutos</option>
                    <option value={30}>30 minutos</option>
                    <option value={60}>60 minutos</option>
                  </select>
                </label>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                {[
                  ['Consulta', 'duracaoConsultaMinutos'],
                  ['Retorno', 'duracaoRetornoMinutos'],
                  ['Terapia', 'duracaoTerapiaMinutos'],
                  ['Exame', 'duracaoExameMinutos'],
                  ['Procedimento', 'duracaoProcedimentoMinutos'],
                ].map(([label, key]) => (
                  <label key={key} className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700">{label}</span>
                    <div className="relative">
                      <input
                        type="number"
                        min="5"
                        max="480"
                        step="5"
                        className={clinicFieldClass + ' pr-12'}
                        value={form[key]}
                        onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400">min</span>
                    </div>
                  </label>
                ))}
              </div>

              <p className="mt-3 text-[11px] leading-5 text-slate-500">
                Ao escolher um horário na agenda, o término é calculado automaticamente. O banco também aplica essa duração quando o horário final não é enviado.
              </p>
            </div>

            <div id="clinica-numeracao" className="mt-5 scroll-mt-4 rounded-2xl border border-amber-200 bg-amber-50/40 p-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-950">Numeração sequencial</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  O prontuário e o RA são sequenciais para todo o tenant. A guia de faturamento possui uma sequência independente para cada unidade e só avança quando a guia é criada.
                </p>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700">Próximo nº de prontuário</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className={clinicFieldClass}
                    value={numeracaoForm.prontuario}
                    onChange={(e) => setNumeracaoForm({ ...numeracaoForm, prontuario: e.target.value })}
                  />
                  <span className="block text-[10px] text-slate-400">
                    Atual: {numeracao.prontuario.proximoNumero}. O sistema impede reutilizar números já usados.
                  </span>
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700">Próximo nº de RA / atendimento</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className={clinicFieldClass}
                    value={numeracaoForm.atendimentoGuia}
                    onChange={(e) => setNumeracaoForm({ ...numeracaoForm, atendimentoGuia: e.target.value })}
                  />
                  <span className="block text-[10px] text-slate-400">
                    Sequência compartilhada entre todas as unidades do tenant. Não define o número da guia.
                  </span>
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700">Próximo nº de guia de faturamento</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    disabled={!unidadeAtual?.id}
                    className={clinicFieldClass + (!unidadeAtual?.id ? ' opacity-50' : '')}
                    value={numeracaoForm.guiaFaturamento}
                    onChange={(e) => setNumeracaoForm({ ...numeracaoForm, guiaFaturamento: e.target.value })}
                  />
                  <span className="block text-[10px] text-slate-400">
                    {unidadeAtual?.nome ? `Unidade: ${unidadeAtual.nome}. Atual: ${numeracao.guiaFaturamento.proximoNumero}.` : 'Selecione uma unidade no sistema para configurar esta sequência.'}
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={salvarNumeracao}
                disabled={salvandoNumeracao}
                className={clinicPrimaryButtonClass + ' mt-4'}
              >
                {salvandoNumeracao ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Salvar numeração
              </button>
            </div>

            <div id="clinica-notificacoes" className="mt-5 scroll-mt-4 rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-sky-600 ring-1 ring-sky-100">
                    {browserNotifications.enabled ? <BellRing className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Notificações do navegador</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">Mostra alertas do MedSync quando outra aba estiver em uso. A central interna em tempo real continua ativa.</p>
                    <p className="mt-1 text-[10px] font-semibold text-slate-400">Permissão: {browserNotifications.permission} · {browserNotifications.enabled ? 'ativadas' : 'desativadas'}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={alternarNotificacoesNavegador}
                  disabled={!browserNotifications.supported}
                  className={browserNotifications.enabled ? clinicSecondaryButtonClass : clinicPrimaryButtonClass}
                >
                  {browserNotifications.enabled ? <BellOff className="h-4 w-4" /> : <BellRing className="h-4 w-4" />}
                  {browserNotifications.enabled ? 'Desativar' : 'Ativar avisos'}
                </button>
              </div>
            </div>

            <div id="clinica-regras-tiss" className="mt-5 scroll-mt-4 space-y-3">
              {[
                ['validarXsdAntesEnvio','Validar XML pelo XSD oficial antes do envio','Bloqueia transmissão quando a mensagem não respeitar o schema aplicável.'],
                ['permitirVersoesHistoricas','Permitir versões históricas suportadas','Mantém compatibilidade de 3.05.00 até a versão atual suportada.'],
                ['exigirAutorizacaoQuandoAplicavel','Exigir autorização quando aplicável','Impede faturamento quando a regra da operadora exigir autorização.'],
                ['gerarGuiaAoEncerrar','Gerar guia automaticamente ao encerrar atendimento','Cria o rascunho da guia ao finalizar o atendimento clínico.'],
                ['bloquearEnvioComPendencias','Bloquear envio com pendências','Evita lote com carteirinha, CBO, TUSS ou dados obrigatórios faltando.'],
              ].map(([key,title,description]) => (
                <label key={key} className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200 p-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{title}</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
                  </div>
                  <input type="checkbox" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} className="mt-1 h-5 w-5 rounded border-slate-300 text-blue-600" />
                </label>
              ))}
            </div>
          </section>

          <aside className="space-y-4">
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#0757f2]">Comunicação selecionada</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-950">{definition?.version}</p>
                </div>
                <ClinicStatusBadge tone="emerald">Suportada</ClinicStatusBadge>
              </div>
              <div className="mt-4 space-y-2 text-xs text-slate-600">
                <p><strong>Pacote ANS:</strong> {definition?.ansCommunicationCode}</p>
                <p><strong>Schema efetivo:</strong> {definition?.schemaVersion}</p>
                <p><strong>Token XSD:</strong> {definition?.schemaToken}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">Prontidão cadastral TISS</p>
                  <p className="mt-1 text-[11px] text-slate-500">Corrija o dado na origem antes de liberar guia ou lote.</p>
                </div>
                <ClinicStatusBadge tone={pendencias.length ? 'amber' : 'emerald'}>{pendencias.length ? `${pendencias.length} pendência(s)` : 'Pronto'}</ClinicStatusBadge>
              </div>
              <div className="mt-3 space-y-2">
                {pendencias.slice(0,8).map((item) => (
                  <div key={`${item.tipo}-${item.entidade_id}`} className="rounded-lg border border-amber-100 bg-amber-50 p-3">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">{item.entidade_nome}</p>
                        <p className="mt-0.5 text-[10px] uppercase tracking-wide text-amber-700">{item.tipo}</p>
                        <p className="mt-1 text-[10px] leading-4 text-slate-600">{(item.pendencias || []).join(' · ')}</p>
                      </div>
                    </div>
                  </div>
                ))}
                {!pendencias.length && (
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />{prontas.length} cadastro(s) verificados para TISS.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-600" /><h3 className="text-sm font-bold text-slate-900">Validação obrigatória</h3></div>
              <p className="mt-2 text-xs leading-5 text-slate-500">A Clínica deve validar a estrutura XML contra os artefatos oficiais da versão antes de transmissão.</p>
              <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" />Configuração isolada da Conciliação</div>
            </div>
          </aside>
        </div>
      )}
    </ClinicPage>
  )
}
