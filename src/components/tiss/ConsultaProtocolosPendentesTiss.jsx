import { useEffect, useMemo, useState } from 'react'
import { CreditCard, FlaskConical, Loader2, RefreshCw, SearchCheck, ShieldCheck } from 'lucide-react'
import { integracaoTissService } from '../../services/integracaoTissService'
import {
  swalClose,
  swalConfirm,
  swalError,
  swalLoading,
  swalSuccess,
} from '../../lib/swal'
import {
  competenciaTissDaConciliacao,
  listarProtocolosPendentesTiss,
} from '../../services/tissProtocolosPendentesService'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const operadoraDo = (item) => Array.isArray(item?.convenios) ? item.convenios[0] : item?.convenios
const competenciaAtual = () => new Date().toISOString().slice(0, 7)

export default function ConsultaProtocolosPendentesTiss({ tenantId, onConsultaConcluida }) {
  const [itens, setItens] = useState([])
  const [selecionadoId, setSelecionadoId] = useState('')
  const [loading, setLoading] = useState(true)
  const [consultando, setConsultando] = useState('')
  const [resultado, setResultado] = useState(null)
  const [operadorasDescoberta, setOperadorasDescoberta] = useState([])
  const [convenioDescobertaId, setConvenioDescobertaId] = useState('')
  const [competenciaDescoberta, setCompetenciaDescoberta] = useState(competenciaAtual())
  const [descobrindo, setDescobrindo] = useState(false)
  const [resultadoDescoberta, setResultadoDescoberta] = useState(null)

  const carregar = async () => {
    if (!tenantId) {
      setItens([])
      setSelecionadoId('')
      setOperadorasDescoberta([])
      setConvenioDescobertaId('')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [rows, operadores] = await Promise.all([
        listarProtocolosPendentesTiss({ tenantId }),
        integracaoTissService.listarOperadorasDescobertaLotes(),
      ])
      setItens(rows)
      setSelecionadoId((atual) => rows.some((item) => item.id === atual) ? atual : (rows[0]?.id || ''))
      setOperadorasDescoberta(Array.isArray(operadores) ? operadores : [])
      setConvenioDescobertaId((atual) => (operadores || []).some((item) => item.id === atual) ? atual : (operadores?.[0]?.id || ''))
    } catch (error) {
      console.error('Erro ao carregar Laboratório TISS:', error)
      void swalError('Não foi possível carregar o Laboratório TISS', error?.message || 'Tente novamente em instantes.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId])

  const selecionado = useMemo(
    () => itens.find((item) => item.id === selecionadoId) || null,
    [itens, selecionadoId],
  )

  const operadoraDescoberta = useMemo(
    () => operadorasDescoberta.find((item) => item.id === convenioDescobertaId) || null,
    [operadorasDescoberta, convenioDescobertaId],
  )

  const executar = async (tipo) => {
    if (!selecionado) return
    const competencia = competenciaTissDaConciliacao(selecionado)
    const operadora = operadoraDo(selecionado)?.nome || 'operadora'
    const nomeTeste = tipo === 'analise' ? 'análise de conta' : 'pagamento'
    const confirmado = await swalConfirm({
      title: `Testar ${nomeTeste}?`,
      text: `Será feita uma consulta real e somente leitura em ${operadora}, usando o protocolo ${selecionado.protocolo}. O retorno será marcado como teste e não atualizará valores financeiros.`,
      confirmText: 'Executar teste seguro',
      icon: 'info',
    })
    if (!confirmado) return

    setConsultando(tipo)
    setResultado(null)
    void swalLoading(`Consultando ${operadora}`, `Teste TISS de ${nomeTeste} em andamento. Nenhum valor financeiro será aplicado.`)
    try {
      const data = tipo === 'analise'
        ? await integracaoTissService.solicitarDemonstrativoAnaliseConta(
          selecionado.convenio_id,
          selecionado.protocolo,
          selecionado.id,
          { modoTeste: true },
        )
        : await integracaoTissService.solicitarDemonstrativoPagamento(
          selecionado.convenio_id,
          { competencia, conciliacaoId: selecionado.id, modoTeste: true },
        )

      const novoResultado = { tipo, data, protocolo: selecionado.protocolo, lote: selecionado.numero_lote, competencia }
      setResultado(novoResultado)
      swalClose()
      await swalSuccess(
        'Teste TISS concluído',
        `HTTP ${data?.http_status ?? 'N/A'} · protocolo ${selecionado.protocolo} · nenhum valor financeiro foi aplicado.`,
      )
      onConsultaConcluida?.()
    } catch (error) {
      console.error('Erro na consulta TISS segura:', error)
      swalClose()
      await swalError('Falha no teste TISS', error?.message || 'A operadora não respondeu de forma válida ao teste seguro.')
    } finally {
      setConsultando('')
    }
  }

  const testarDescoberta = async () => {
    if (!convenioDescobertaId || !competenciaDescoberta) return
    const nome = operadoraDescoberta?.nome || 'operadora'
    const confirmado = await swalConfirm({
      title: 'Testar descoberta de lotes?',
      text: `Será consultado o demonstrativo TISS de pagamento de ${competenciaDescoberta} em ${nome}, sem persistir retorno, criar conciliação ou alterar pagamento/glosa. O teste verifica se a operadora expõe lotes que ainda não existem no MedSync.`,
      confirmText: 'Testar descoberta',
      icon: 'info',
    })
    if (!confirmado) return

    setDescobrindo(true)
    setResultadoDescoberta(null)
    void swalLoading(`Procurando lotes em ${nome}`, `Competência ${competenciaDescoberta} · consulta somente leitura.`)
    try {
      const data = await integracaoTissService.diagnosticarDescobertaLotes(convenioDescobertaId, competenciaDescoberta)
      setResultadoDescoberta(data)
      const grupos = Array.isArray(data?.resultados) ? data.resultados : []
      const encontrados = grupos.reduce((total, item) => total + Number(item?.total_encontrado || 0), 0)
      const novos = grupos.reduce((total, item) => total + Number(item?.novos_no_medsync || 0), 0)
      swalClose()
      await swalSuccess(
        'Diagnóstico de lotes concluído',
        `${encontrados} lote(s) exposto(s) pelo WebService nessa consulta; ${novos} ainda não existe(m) no MedSync. Nenhum dado financeiro foi alterado.`,
      )
    } catch (error) {
      console.error('Erro no diagnóstico de descoberta de lotes:', error)
      swalClose()
      await swalError('Falha ao procurar lotes', error?.message || 'Não foi possível executar o diagnóstico de descoberta.')
    } finally {
      setDescobrindo(false)
    }
  }

  return (
    <section className="rounded-2xl border border-violet-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-violet-50 p-2.5 text-violet-700"><FlaskConical className="h-5 w-5" /></div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-gray-900">Laboratório TISS — diagnóstico seguro</h2>
              <span className="rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-700">MODO SEGURO</span>
            </div>
            <p className="mt-1 max-w-3xl text-sm text-gray-500">
              Ferramenta de diagnóstico das integrações. Consulte protocolos reais e procure lotes por competência sem alterar pagamento, glosa ou conciliação.
            </p>
          </div>
        </div>
        <button type="button" onClick={carregar} disabled={loading || Boolean(consultando) || descobrindo} className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar laboratório
        </button>
      </div>

      {loading ? (
        <div className="mt-5 flex items-center gap-2 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Carregando diagnóstico TISS...</div>
      ) : itens.length === 0 ? (
        <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">Nenhuma conciliação pendente com protocolo e pagamento zerado foi encontrada para os testes por protocolo.</div>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_auto_auto]">
            <select value={selecionadoId} onChange={(event) => { setSelecionadoId(event.target.value); setResultado(null) }} className="min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500">
              {itens.map((item) => {
                const operadora = operadoraDo(item)
                return <option key={item.id} value={item.id}>{operadora?.nome || 'Operadora'} · {item.numero_lote || 'Sem lote'} · protocolo {item.protocolo}</option>
              })}
            </select>
            <button type="button" onClick={() => executar('analise')} disabled={!selecionado || Boolean(consultando)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50">
              {consultando === 'analise' ? <Loader2 className="h-4 w-4 animate-spin" /> : <SearchCheck className="h-4 w-4" />}Testar análise
            </button>
            <button type="button" onClick={() => executar('pagamento')} disabled={!selecionado || Boolean(consultando) || !competenciaTissDaConciliacao(selecionado)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50">
              {consultando === 'pagamento' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}Testar pagamento
            </button>
          </div>

          {selecionado && (
            <div className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm sm:grid-cols-2 xl:grid-cols-5">
              <div><p className="text-xs uppercase tracking-wide text-gray-500">Operadora</p><p className="mt-1 font-medium text-gray-900">{operadoraDo(selecionado)?.nome || '—'}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-gray-500">Lote</p><p className="mt-1 font-medium text-gray-900">{selecionado.numero_lote || '—'}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-gray-500">Protocolo</p><p className="mt-1 font-medium text-gray-900">{selecionado.protocolo}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-gray-500">Competência</p><p className="mt-1 font-medium text-gray-900">{competenciaTissDaConciliacao(selecionado) || '—'}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-gray-500">Valor apresentado</p><p className="mt-1 font-medium text-gray-900">{dinheiro(selecionado.valor_cobrado)}</p></div>
            </div>
          )}

          {resultado && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
              <p className="font-semibold">Último teste: {resultado.tipo === 'analise' ? 'análise de conta' : 'pagamento'}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <span>HTTP: <strong>{resultado.data?.http_status ?? '—'}</strong></span>
                <span>Protocolo: <strong>{resultado.protocolo}</strong></span>
                <span>Lote: <strong>{resultado.lote || '—'}</strong></span>
                <span>Mensagem: <strong>{resultado.data?.mensagem_recebida?.id ? String(resultado.data.mensagem_recebida.id).slice(0, 8) : (resultado.data?.mensagem_recebida?.duplicate ? 'duplicada' : 'registrada')}</strong></span>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-6 border-t border-violet-100 pt-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="font-semibold text-gray-900">Descoberta de lotes fora do MedSync</h3>
            <p className="mt-1 text-sm text-gray-500">Testa uma competência mesmo quando o lote ainda não existe no sistema. A consulta não persiste XML nem cria conciliação.</p>
          </div>
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800">SOMENTE LEITURA</span>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_180px_auto]">
          <select value={convenioDescobertaId} onChange={(event) => { setConvenioDescobertaId(event.target.value); setResultadoDescoberta(null) }} className="min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500">
            {operadorasDescoberta.length === 0 && <option value="">Nenhuma integração TISS ativa</option>}
            {operadorasDescoberta.map((item) => <option key={item.id} value={item.id}>{item.nome} · ANS {item.registro_ans || '—'} · TISS {item.versao_tiss}</option>)}
          </select>
          <input type="month" value={competenciaDescoberta} onChange={(event) => { setCompetenciaDescoberta(event.target.value); setResultadoDescoberta(null) }} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500" />
          <button type="button" onClick={testarDescoberta} disabled={!convenioDescobertaId || !competenciaDescoberta || descobrindo} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-50">
            {descobrindo ? <Loader2 className="h-4 w-4 animate-spin" /> : <SearchCheck className="h-4 w-4" />}Procurar lotes
          </button>
        </div>

        {resultadoDescoberta && (
          <div className="mt-4 space-y-3">
            {(resultadoDescoberta.resultados || []).map((grupo, index) => (
              <div key={`${grupo.codigo_prestador_operadora || 'prestador'}-${index}`} className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-gray-900">Prestador {grupo.codigo_prestador_operadora || 'configurado'} · HTTP {grupo.http_status}</p>
                  <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${grupo.novos_no_medsync > 0 ? 'bg-amber-100 text-amber-800' : grupo.resultado === 'erro_operadora' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                    {grupo.novos_no_medsync > 0 ? `${grupo.novos_no_medsync} NOVO(S)` : grupo.resultado === 'erro_operadora' ? 'ERRO OPERADORA' : 'SEM NOVOS'}
                  </span>
                </div>
                {grupo.fault_code && <p className="mt-2 text-red-700">Fault: <strong>{grupo.fault_code}</strong>{grupo.fault_message ? ` · ${grupo.fault_message}` : ''}</p>}
                {grupo.lotes?.length > 0 ? (
                  <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {grupo.lotes.map((item, loteIndex) => (
                      <div key={`${item.protocolo || ''}-${item.lote || ''}-${loteIndex}`} className={`rounded-lg border px-3 py-2 ${item.novo_no_medsync ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-white'}`}>
                        <p>Lote: <strong>{item.lote || '—'}</strong></p>
                        <p>Protocolo: <strong>{item.protocolo || '—'}</strong></p>
                        <p className="text-xs text-gray-500">{item.novo_no_medsync ? 'Ainda não existe no MedSync' : 'Já existe no MedSync'}</p>
                      </div>
                    ))}
                  </div>
                ) : <p className="mt-2 text-gray-600">Nenhum lote foi exposto pelo demonstrativo de pagamento dessa competência.</p>}
              </div>
            ))}
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <strong>Limite do TISS padrão:</strong> {resultadoDescoberta.limite_tiss_padrao}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 flex-none" />
        <span><strong>Proteção ativa:</strong> testes por protocolo continuam separados da Caixa de Retorno; a descoberta por competência nem sequer persiste o XML recebido. Nenhum dos dois caminhos aplica pagamento, glosa ou conciliação automaticamente.</span>
      </div>
    </section>
  )
}