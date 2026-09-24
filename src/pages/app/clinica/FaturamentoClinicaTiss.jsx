import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileText, Loader2, Plus, Save } from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { adicionarItemGuiaClinica, atualizarGuiaClinica, avaliarPendenciasGuia, listarGuiasClinica, listarItensGuiaClinica, listarProfissionaisClinica } from '../../../services/clinicaTissRuntimeService'

export default function FaturamentoClinicaTiss() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [guias, setGuias] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [selecionada, setSelecionada] = useState(null)
  const [itens, setItens] = useState([])
  const [loading, setLoading] = useState(true)
  const [cab, setCab] = useState({ numeroGuiaPrestador: '', numeroGuiaOperadora: '', numeroLote: '', protocolo: '' })
  const [item, setItem] = useState({ codigoTabela: '22', codigoProcedimento: '', descricao: '', quantidade: '1', valorUnitario: '', profissionalId: '', cbo: '' })

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [g, p] = await Promise.all([
        listarGuiasClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setGuias(g); setProfissionais(p)
      setSelecionada((anterior) => {
        if (!anterior) return anterior
        return g.find((x) => x.id === anterior.id) || anterior
      })
    } catch (error) { notify.error(error.message || 'Falha ao carregar faturamento TISS.') }
    finally { setLoading(false) }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const abrirGuia = async (guia) => {
    setSelecionada(guia)
    setCab({ numeroGuiaPrestador: guia.numero_guia_prestador || '', numeroGuiaOperadora: guia.numero_guia_operadora || '', numeroLote: guia.numero_lote || '', protocolo: guia.protocolo || '' })
    try { setItens(await listarItensGuiaClinica({ tenantId: tenantAtual.id, guiaId: guia.id })) }
    catch (error) { notify.error(error.message || 'Falha ao carregar itens da guia.') }
  }

  const salvarCabecalho = async () => {
    try {
      await atualizarGuiaClinica({ tenantId: tenantAtual.id, guiaId: selecionada.id, patch: cab })
      notify.success('Cabeçalho da guia atualizado.')
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao atualizar guia.') }
  }

  const adicionarItem = async (event) => {
    event.preventDefault()
    try {
      const prof = profissionais.find((p) => p.id === item.profissionalId)
      await adicionarItemGuiaClinica({ tenantId: tenantAtual.id, guiaId: selecionada.id, item: { ...item, cbo: item.cbo || prof?.cbo || '' } })
      notify.success('Procedimento incluído na guia.')
      setItem({ codigoTabela: '22', codigoProcedimento: '', descricao: '', quantidade: '1', valorUnitario: '', profissionalId: '', cbo: '' })
      setItens(await listarItensGuiaClinica({ tenantId: tenantAtual.id, guiaId: selecionada.id }))
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao incluir procedimento.') }
  }

  const marcarPronta = async () => {
    const guiaAtual = guias.find((g) => g.id === selecionada.id) || selecionada
    const pendencias = avaliarPendenciasGuia({ ...guiaAtual, numero_guia_prestador: cab.numeroGuiaPrestador || guiaAtual.numero_guia_prestador, tem_itens: itens.length > 0 })
    if (pendencias.length) {
      notify.error(`Não é possível liberar: ${pendencias.join(', ')}.`)
      return
    }
    try {
      await atualizarGuiaClinica({ tenantId: tenantAtual.id, guiaId: selecionada.id, patch: { ...cab, status: 'pronta_envio' } })
      notify.success('Guia liberada para montagem/envio do lote TISS.')
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao liberar guia.') }
  }

  return (
    <div className="min-h-full bg-slate-50 p-4 md:p-6"><div className="mx-auto max-w-7xl space-y-5">
      <ClinicaTissNav />
      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <h1 className="flex items-center gap-2 text-xl font-bold"><FileText className="h-5 w-5 text-violet-600" />Faturamento TISS</h1>
        <p className="mt-1 text-sm text-slate-500">Fila formada pelos atendimentos clínicos. A versão TISS é herdada da configuração da operadora/unidade.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(420px,0.9fr)]">
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div> : <div className="space-y-3">
            {guias.map((g) => {
              const pend = avaliarPendenciasGuia(g)
              return <button key={g.id} onClick={() => abrirGuia(g)} className={`w-full rounded-xl border p-4 text-left transition hover:border-sky-300 ${selecionada?.id === g.id ? 'border-sky-400 bg-sky-50/50' : ''}`}><div className="flex justify-between gap-3"><div><p className="font-semibold">{g.paciente_nome}</p><p className="text-sm text-slate-500">{g.convenio_nome} · {g.tipo_guia} · TISS {g.versao_tiss}</p><p className="mt-1 text-xs text-slate-500">{g.codigo_atendimento} · R$ {Number(g.valor_total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div><div className="text-right">{pend.length ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-700"><AlertTriangle className="h-3 w-3" />{pend.length} pendência(s)</span> : <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700"><CheckCircle2 className="h-3 w-3" />Completa</span>}<p className="mt-2 text-xs uppercase text-slate-400">{g.status}</p></div></div></button>
            })}
            {!guias.length && <p className="py-10 text-center text-sm text-slate-500">Nenhuma guia na fila clínica.</p>}
          </div>}
        </div>

        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          {!selecionada ? <p className="py-16 text-center text-sm text-slate-500">Selecione uma guia para editar.</p> : <div className="space-y-5">
            <div><h2 className="font-semibold">{selecionada.paciente_nome}</h2><p className="text-sm text-slate-500">{selecionada.convenio_nome} · {selecionada.tipo_guia} · TISS {selecionada.versao_tiss}</p></div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input className="rounded-xl border px-3 py-2" placeholder="Nº guia prestador" value={cab.numeroGuiaPrestador} onChange={(e) => setCab({ ...cab, numeroGuiaPrestador: e.target.value })} />
              <input className="rounded-xl border px-3 py-2" placeholder="Nº guia operadora" value={cab.numeroGuiaOperadora} onChange={(e) => setCab({ ...cab, numeroGuiaOperadora: e.target.value })} />
              <input className="rounded-xl border px-3 py-2" placeholder="Lote" value={cab.numeroLote} onChange={(e) => setCab({ ...cab, numeroLote: e.target.value })} />
              <input className="rounded-xl border px-3 py-2" placeholder="Protocolo" value={cab.protocolo} onChange={(e) => setCab({ ...cab, protocolo: e.target.value })} />
              <button onClick={salvarCabecalho} className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 px-4 py-2 text-sm font-medium text-sky-700"><Save className="h-4 w-4" />Salvar cabeçalho</button>
            </div>

            <form onSubmit={adicionarItem} className="space-y-2 rounded-xl bg-slate-50 p-4">
              <p className="text-sm font-semibold">Adicionar procedimento/TUSS</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input required className="rounded-lg border px-3 py-2" placeholder="Código TUSS *" value={item.codigoProcedimento} onChange={(e) => setItem({ ...item, codigoProcedimento: e.target.value })} />
                <input className="rounded-lg border px-3 py-2" placeholder="Descrição" value={item.descricao} onChange={(e) => setItem({ ...item, descricao: e.target.value })} />
                <input type="number" min="0.0001" step="0.0001" className="rounded-lg border px-3 py-2" placeholder="Quantidade" value={item.quantidade} onChange={(e) => setItem({ ...item, quantidade: e.target.value })} />
                <input type="number" min="0" step="0.01" className="rounded-lg border px-3 py-2" placeholder="Valor unitário" value={item.valorUnitario} onChange={(e) => setItem({ ...item, valorUnitario: e.target.value })} />
                <select className="rounded-lg border px-3 py-2 sm:col-span-2" value={item.profissionalId} onChange={(e) => setItem({ ...item, profissionalId: e.target.value })}><option value="">Executante da guia</option>{profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome} · CBO {p.cbo || 'pendente'}</option>)}</select>
                <button className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white"><Plus className="h-4 w-4" />Adicionar item</button>
              </div>
            </form>

            <div className="space-y-2">
              {itens.map((i) => <div key={i.id} className="flex justify-between gap-3 rounded-lg border p-3 text-sm"><div><strong>{i.codigo_procedimento}</strong><p className="text-xs text-slate-500">{i.descricao || 'Sem descrição'} · qtd. {Number(i.quantidade)}</p></div><strong>R$ {Number(i.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></div>)}
            </div>
            <button onClick={marcarPronta} className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700">Liberar para envio TISS</button>
          </div>}
        </div>
      </div>
    </div></div>
  )
}
