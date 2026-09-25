import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle, CheckCircle2, KeyRound, Loader2, Search, ShieldCheck, XCircle
} from 'lucide-react'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicDrawer, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess, clinicWarning } from '../../../lib/clinicFeedback'
import {
  consultarAutorizacaoClinica,
  registrarAutorizacaoManualClinica,
  listarGuiasAutorizacaoClinica,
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
    protocolo: '',
    observacao: '',
  })

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setGuias(await listarGuiasAutorizacaoClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar autorizações.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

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
      protocolo: a?.resposta?.protocolo || selecionada?.protocolo || '',
      observacao: a?.resposta?.observacao || '',
    })
  }, [selecionada?.id, selecionada?.ultima_autorizacao?.id])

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

  const salvarManual = async () => {
    if (!selecionada?.id) return
    setSalvandoManual(true)
    try {
      const resultado = await registrarAutorizacaoManualClinica({
        tenantId: tenantAtual.id,
        guia: selecionada,
        ...manualForm,
      })
      const autorizacao = resultado?.autorizacao || null
      await carregar()
      setSelecionada((current) => current?.id === selecionada.id
        ? {
            ...current,
            ultima_autorizacao: autorizacao,
            numero_guia_operadora: autorizacao?.numero_guia_operadora || current.numero_guia_operadora,
            protocolo: manualForm.protocolo || current.protocolo,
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
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Guias" value={stats.total} hint="disponíveis para autorização" icon={ShieldCheck} tone="sky" />
        <ClinicMetricCard label="Autorizadas" value={stats.autorizadas} hint="confirmadas pela operadora" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Pendentes" value={stats.pendentes} hint="aguardando retorno" icon={AlertCircle} tone="amber" />
        <ClinicMetricCard label="Negadas" value={stats.negadas} hint="retorno negativo" icon={XCircle} tone="rose" />
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3">
            <Search className="h-4 w-4 text-slate-400" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar paciente, guia, operadora ou carteirinha..." className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400" />
          </label>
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

        {loading ? <ClinicLoading label="Carregando autorizações..." /> : filtradas.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Paciente</th>
                  <th className="px-3 py-3">Operadora</th>
                  <th className="px-3 py-3">Guia prestador</th>
                  <th className="px-3 py-3">Guia operadora</th>
                  <th className="px-3 py-3">Senha</th>
                  <th className="px-3 py-3">Validade</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtradas.map((g) => {
                  const a = g.ultima_autorizacao
                  const status = a?.status || 'nao_solicitada'
                  return (
                    <tr key={g.id} onClick={() => setSelecionada(g)} className="cursor-pointer bg-white transition hover:bg-blue-50/40">
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-900">{g.clinica_pacientes?.nome || 'Paciente'}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">{g.tipo_guia} · Carteira {g.clinica_beneficiarios?.numero_carteira || '—'}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600">{g.convenios?.nome || '—'}</td>
                      <td className="px-3 py-3 text-xs text-slate-600">{g.numero_guia_prestador || 'Pendente'}</td>
                      <td className="px-3 py-3 text-xs text-slate-600">{a?.numero_guia_operadora || g.numero_guia_operadora || '—'}</td>
                      <td className="px-3 py-3 text-xs font-semibold text-violet-700">{a?.senha_autorizacao || '—'}</td>
                      <td className="px-3 py-3 text-xs text-slate-600">{a?.validade_senha ? new Date(a.validade_senha + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}</td>
                      <td className="px-3 py-3"><ClinicStatusBadge tone={statusTone[status] || 'slate'}>{statusLabel(status)}</ClinicStatusBadge></td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); void consultar(g) }}
                          disabled={consultando === g.id || !g.numero_guia_prestador}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 text-[10px] font-semibold text-[#0757f2] disabled:opacity-40"
                        >
                          {consultando === g.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                          Consultar
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <ClinicEmptyState title="Nenhuma guia disponível" description="As guias clínicas aparecerão aqui quando estiverem aptas à consulta de autorização." icon={ShieldCheck} />
        )}
      </section>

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
                    Validade
                    <input type="date" className={clinicFieldClass + ' mt-1'} value={manualForm.validadeSenha} onChange={(event) => setManualForm((current) => ({ ...current, validadeSenha: event.target.value }))} />
                  </label>
                  <label className="text-[10px] font-semibold text-slate-500 sm:col-span-2">
                    Protocolo
                    <input className={clinicFieldClass + ' mt-1'} value={manualForm.protocolo} onChange={(event) => setManualForm((current) => ({ ...current, protocolo: event.target.value }))} />
                  </label>
                  <label className="text-[10px] font-semibold text-slate-500 sm:col-span-2">
                    Observação / canal de recebimento
                    <textarea rows={2} className={clinicFieldClass + ' mt-1'} value={manualForm.observacao} onChange={(event) => setManualForm((current) => ({ ...current, observacao: event.target.value }))} placeholder="Ex.: autorização recebida no portal da operadora." />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={salvandoManual}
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
