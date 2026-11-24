import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import * as XLSX from 'xlsx'
import { ArrowLeft, CheckCircle2, Plus, Save, Trash2 } from 'lucide-react'
import { DocumentoClinicoIcon as FileText, ImportarDemonstrativoIcon as Upload, SemXmlIcon } from '../../components/layout/MedSyncCoreIcons'
import { TabelaTissIcon as FileSpreadsheet } from '../../components/layout/MedSyncTissIcons'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { calcularPrevisaoPagamentoConvenio, resolverRegrasConvenioUnidade, snapshotRegrasConvenio } from '../../lib/operacao/prazosConvenio'
import { lerLinhasContas, MAX_CONTAS_SEM_XML, novaContaVazia, parseValorConta, validarContasSemXml } from '../../lib/operacao/contasSemXml'
import { buildConciliationLot, canonicalConciliationLot } from '../../utils/conciliacaoIdentity'
import { uploadAnexoPrivado } from '../../services/anexosService'

const campo = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100'
const moeda = (valor) => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const hoje = () => {
  const agora = new Date()
  return new Date(agora.getTime() - agora.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const obterErro = (error) => {
  if (error?.code === '23505') return 'Este lote já está cadastrado para o convênio e unidade selecionados.'
  return error?.message || 'Não foi possível salvar as contas.'
}

export default function ContasSemXml() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual, unidades = [] } = useTenant()
  const [convenios, setConvenios] = useState([])
  const [regraUnidade, setRegraUnidade] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const bloqueioSalvar = useRef(false)
  const [alerta, setAlerta] = useState(null)
  const [conciliacaoCriada, setConciliacaoCriada] = useState(null)
  const [documento, setDocumento] = useState(null)
  const [contas, setContas] = useState([novaContaVazia()])
  const [form, setForm] = useState({
    convenio_id: '', unidade_id: unidadeAtual?.id || '',
    tipo_lote: 'AMB', numero_lote: '', competencia: hoje().slice(0, 7),
    data_apresentacao: hoje(), data_pagamento: '',
    protocolo: '', nota_fiscal: '', observacoes: '',
  })

  const conferencia = useMemo(() => validarContasSemXml(contas), [contas])
  const convenioBase = convenios.find((item) => item.id === form.convenio_id) || null
  const convenio = resolverRegrasConvenioUnidade(convenioBase, regraUnidade)
  const unidadesDisponiveis = unidades.filter((item) => item.status !== 'inativo' && (!tenantAtual?.id || item.tenant_id === tenantAtual.id || !item.tenant_id))
  const previsaoAutomatica = calcularPrevisaoPagamentoConvenio(convenio, form.data_apresentacao)

  useEffect(() => {
    let active = true
    const carregar = async () => {
      if (!tenantAtual?.id) return
      setCarregando(true)
      const { data, error } = await supabase.from('convenios')
        .select('id, nome, prazo_pagamento_dias, prazo_faturamento_dias, prazo_recurso_glosa_dias, tolerancia_atraso_dias, limite_glosa_percentual, limite_diferenca_pagamento_percentual, faturamento_minimo_mensal, procedimentos_fora_faturamento_minimo')
        .eq('tenant_id', tenantAtual.id).eq('status', 'ativo').order('nome')
      if (!active) return
      if (error) setAlerta({ tipo: 'erro', texto: error.message })
      else setConvenios(data || [])
      setCarregando(false)
    }
    carregar()
    return () => { active = false }
  }, [tenantAtual?.id])

  useEffect(() => {
    let active = true
    setRegraUnidade(null)
    if (tenantAtual?.id && form.convenio_id && form.unidade_id) {
      supabase.from('convenios_unidades')
        .select('unidade_id, faturamento_minimo_mensal, procedimentos_fora_faturamento_minimo')
        .eq('tenant_id', tenantAtual.id).eq('convenio_id', form.convenio_id).eq('unidade_id', form.unidade_id)
        .maybeSingle().then(({ data, error }) => {
          if (!active) return
          if (error) setAlerta({ tipo: 'erro', texto: 'Não foi possível consultar a regra da unidade: ' + error.message })
          else setRegraUnidade(data)
        })
    }
    return () => { active = false }
  }, [tenantAtual?.id, form.convenio_id, form.unidade_id])

  useEffect(() => {
    if (unidadeAtual?.id) setForm((anterior) => anterior.unidade_id ? anterior : { ...anterior, unidade_id: unidadeAtual.id })
  }, [unidadeAtual?.id])

  const atualizarForm = (chave, valor) => {
    setForm((anterior) => ({ ...anterior, [chave]: valor, ...(['convenio_id', 'data_apresentacao'].includes(chave) ? { data_pagamento: '' } : {}) }))
    setAlerta(null)
  }

  const atualizarConta = (indice, chave, valor) => {
    setContas((anterior) => anterior.map((conta, posicao) => posicao === indice ? { ...conta, [chave]: valor } : conta))
  }

  const importarPlanilha = async (event) => {
    const arquivo = event.target.files?.[0]
    event.target.value = ''
    if (!arquivo) return
    try {
      if (arquivo.size > 10 * 1024 * 1024) throw new Error('A planilha pode ter no máximo 10 MB.')
      if (!/\.(xlsx|xls|csv)$/i.test(arquivo.name)) throw new Error('Escolha um arquivo Excel ou CSV.')
      const workbook = XLSX.read(await arquivo.arrayBuffer(), { type: 'array', cellDates: true })
      const primeira = workbook.Sheets[workbook.SheetNames[0]]
      if (!primeira) throw new Error('A planilha não possui abas.')
      const linhas = XLSX.utils.sheet_to_json(primeira, { defval: '', raw: true })
      const encontradas = lerLinhasContas(linhas)
      setContas(encontradas)
      setAlerta({ tipo: 'sucesso', texto: encontradas.length + ' conta(s) importada(s). Confira as guias e os valores antes de salvar.' })
    } catch (error) {
      setAlerta({ tipo: 'erro', texto: error.message })
    }
  }

  const verificarGuiasExistentes = async () => {
    // Evita que a mesma guia de uma operadora seja cobrada novamente em outro lote.
    for (const [coluna, numeros] of [
      ['numero_guia_operadora', contas.map((c) => String(c.numero_guia_operadora || '').trim()).filter(Boolean)],
      ['numero_guia_prestador', contas.map((c) => String(c.numero_guia_prestador || '').trim()).filter(Boolean)],
    ]) {
      for (let i = 0; i < numeros.length; i += 75) {
        const { data, error } = await supabase.from('guias_tiss')
          .select('id, numero_lote, ' + coluna)
          .eq('tenant_id', tenantAtual.id)
          .eq('convenio_id', form.convenio_id)
          .in(coluna, numeros.slice(i, i + 75))
          .limit(1)
        if (error) throw error
        if (data?.length) throw new Error('Guia já cadastrada neste convênio: ' + data[0][coluna] + '. Confira o lote anterior.')
      }
    }
  }

  const salvar = async (event) => {
    event.preventDefault()
    if (bloqueioSalvar.current || conciliacaoCriada) return
    if (!tenantAtual?.id || !form.convenio_id || !form.unidade_id || !form.tipo_lote || !form.numero_lote.trim() || !form.competencia || !form.data_apresentacao) {
      setAlerta({ tipo: 'erro', texto: 'Preencha convênio, unidade, tipo, pré-nota/lote, competência e apresentação.' })
      return
    }
    if (conferencia.erros.length) {
      setAlerta({ tipo: 'erro', texto: conferencia.erros.slice(0, 4).join(' ') })
      return
    }
    if (documento && (documento.size > 20 * 1024 * 1024 || (!/\.pdf$/i.test(documento.name) || (documento.type && documento.type !== 'application/pdf')))) {
      setAlerta({ tipo: 'erro', texto: 'O comprovante deve ser um PDF de até 20 MB.' })
      return
    }
    bloqueioSalvar.current = true
    setSalvando(true)
    setAlerta(null)
    let novoId = null
    try {
      const lote = buildConciliationLot(form.tipo_lote, form.numero_lote)
      const { data: duplicados, error: erroDuplicado } = await supabase.rpc('find_conciliacao_duplicate', {
        p_tenant_id: tenantAtual.id, p_convenio_id: form.convenio_id,
        p_unidade_id: form.unidade_id, p_numero_lote: lote, p_exclude_id: null,
      })
      if (erroDuplicado) throw erroDuplicado
      if (duplicados?.length) throw new Error('A pré-nota/lote já existe neste convênio e unidade.')
      await verificarGuiasExistentes()

      const regras = snapshotRegrasConvenio(convenio)
      const metadata = {
        origem_cadastro: 'sem_xml', documento_origem: documento ? 'pdf' : 'manual_ou_planilha',
        tipo_pre_nota: form.tipo_lote, identidade_lote: canonicalConciliationLot(lote),
        tipo_atendimento: ({ AMB: 'Ambulatorial', EXA: 'Exames', PS: 'Pronto Socorro', INT: 'Internação', LIMINAR: 'Fechamento Liminar' })[form.tipo_lote],
        qtd_contas: conferencia.quantidade, nota_fiscal: form.nota_fiscal.trim() || null,
        regras_convenio_snapshot: regras,
        previsao_pagamento_origem: form.data_pagamento ? 'manual' : previsaoAutomatica ? 'convenio_automatico' : null,
      }
      const observacoes = [
        'Qtd Contas: ' + conferencia.quantidade,
        form.nota_fiscal && 'Nota Fiscal: ' + form.nota_fiscal.trim(),
        form.observacoes.trim(),
      ].filter(Boolean).join(' | ')
      const { data: criada, error: erroCriacao } = await supabase.from('conciliacoes').insert({
        tenant_id: tenantAtual.id, unidade_id: form.unidade_id, convenio_id: form.convenio_id,
        numero_lote: lote, data_competencia: form.competencia + '-01',
        data_processamento: form.data_apresentacao, data_pagamento: form.data_pagamento || previsaoAutomatica || null,
        protocolo: form.protocolo.trim() || null,
        valor_cobrado: conferencia.totalCentavos / 100,
        valor_pago: 0, valor_glosa: 0, valor_recurso: 0, status: 'pendente',
        observacoes, metadata, created_by: profile?.id || null,
      }).select('id').single()
      if (erroCriacao) throw erroCriacao
      novoId = criada.id

      const guias = contas.map((conta) => ({
        tenant_id: tenantAtual.id, conciliacao_id: novoId, convenio_id: form.convenio_id,
        unidade_id: form.unidade_id, numero_lote: lote,
        numero_guia_operadora: String(conta.numero_guia_operadora || '').trim() || null,
        numero_guia_prestador: String(conta.numero_guia_prestador || '').trim() || null,
        numero_carteira: String(conta.numero_carteira || '').trim() || null,
        nome_beneficiario: String(conta.nome_beneficiario || '').trim() || null,
        data_inicio_fat: conta.data_inicio_fat || null,
        valor_informado_guia: parseValorConta(conta.valor), valor_processado_guia: 0,
        valor_liberado_guia: 0, valor_glosa_guia: 0, valor_pago_guia: 0, status_conciliacao: 'pendente',
        observacoes: String(conta.observacoes || '').trim() || null,
        metadata: { origem_cadastro: 'sem_xml' },
      }))
      for (let i = 0; i < guias.length; i += 100) {
        const { error } = await supabase.from('guias_tiss').insert(guias.slice(i, i + 100))
        if (error) throw error
      }
      // A conciliação continua válida mesmo se o anexo falhar; o usuário pode anexá-lo posteriormente.
      if (documento) {
        try {
          await uploadAnexoPrivado({ tenantId: tenantAtual.id, conciliacaoId: novoId, categoria: 'contas_sem_xml', file: documento })
        } catch (error) {
          setConciliacaoCriada(novoId)
          setAlerta({ tipo: 'aviso', texto: 'As contas foram cadastradas, mas não foi possível anexar o PDF: ' + error.message })
          return
        }
      }
      navigate('/conciliacao/guias/' + novoId)
    } catch (error) {
      let falhaLimpeza = false
      if (novoId) {
        const { error: erroGuias } = await supabase.from('guias_tiss').delete().eq('tenant_id', tenantAtual.id).eq('conciliacao_id', novoId)
        const { error: erroConc } = erroGuias ? { error: erroGuias } : await supabase.from('conciliacoes').delete().eq('tenant_id', tenantAtual.id).eq('id', novoId)
        falhaLimpeza = Boolean(erroGuias || erroConc)
      }
      if (falhaLimpeza) setConciliacaoCriada(novoId)
      setAlerta({ tipo: 'erro', texto: obterErro(error) + (falhaLimpeza ? ' O cadastro pode ter sido parcialmente salvo: abra a conciliação para conferir antes de tentar novamente.' : ' Nenhuma conta deste lote foi mantida.') })
    } finally {
      bloqueioSalvar.current = false
      setSalvando(false)
    }
  }

  if (carregando) return <div className="flex min-h-80 items-center justify-center text-slate-500">Carregando convênios...</div>

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-7">
      <div className="mx-auto max-w-7xl space-y-6">
        <Link to="/conciliacao" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-sky-700"><ArrowLeft size={16} /> Voltar às conciliações</Link>
        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2"><SemXmlIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>Faturamento sem XML</h1><p className="mt-1 max-w-2xl text-sm text-slate-600">Cadastre guias manuais ou importe Excel/CSV. As contas entram na conciliação, glosas, recursos e financeiro existentes, sem registrar pagamentos automaticamente.</p></div>
            <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">Cadastro de contas</span>
          </div>
        </header>

        {alerta && <div role="alert" className={`rounded-xl border p-4 text-sm ${alerta.tipo === 'erro' ? 'border-rose-200 bg-rose-50 text-rose-800' : alerta.tipo === 'aviso' ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{alerta.texto}{conciliacaoCriada && <Link className="ml-2 font-semibold underline" to={'/conciliacao/guias/' + conciliacaoCriada}>Abrir conciliação</Link>}</div>}

        <form onSubmit={salvar} className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold text-slate-900">Identificação do faturamento</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <label className="text-sm font-medium text-slate-700">Convênio *<select required value={form.convenio_id} onChange={(e) => atualizarForm('convenio_id', e.target.value)} className={campo}><option value="">Selecione</option>{convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
              <label className="text-sm font-medium text-slate-700">Unidade *<select required value={form.unidade_id} onChange={(e) => atualizarForm('unidade_id', e.target.value)} className={campo}><option value="">Selecione</option>{unidadesDisponiveis.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
              <label className="text-sm font-medium text-slate-700">Tipo de pré-nota *<select required value={form.tipo_lote} onChange={(e) => atualizarForm('tipo_lote', e.target.value)} className={campo}><option value="AMB">Ambulatorial</option><option value="EXA">Exames</option><option value="PS">Pronto Socorro</option><option value="INT">Internação</option><option value="LIMINAR">Fechamento Liminar (LIMINAR)</option></select></label>
              <label className="text-sm font-medium text-slate-700">Número da pré-nota/lote *<input required value={form.numero_lote} onChange={(e) => atualizarForm('numero_lote', e.target.value)} className={campo} placeholder="Ex.: 126" maxLength={100} /></label>
              <label className="text-sm font-medium text-slate-700">Competência *<input required type="month" value={form.competencia} onChange={(e) => atualizarForm('competencia', e.target.value)} className={campo} /></label>
              <label className="text-sm font-medium text-slate-700">Data de apresentação *<input required type="date" value={form.data_apresentacao} onChange={(e) => atualizarForm('data_apresentacao', e.target.value)} className={campo} /></label>
              <label className="text-sm font-medium text-slate-700">Previsão de pagamento<input type="date" value={form.data_pagamento || previsaoAutomatica || ''} onChange={(e) => atualizarForm('data_pagamento', e.target.value)} className={campo} />{previsaoAutomatica && <span className="block text-xs font-normal text-sky-700">Prazo do convênio: {convenio.prazo_pagamento_dias} dias</span>}</label>
              <label className="text-sm font-medium text-slate-700">Protocolo / referência<input value={form.protocolo} onChange={(e) => atualizarForm('protocolo', e.target.value)} className={campo} maxLength={100} /></label>
              <label className="text-sm font-medium text-slate-700">Nota fiscal<input value={form.nota_fiscal} onChange={(e) => atualizarForm('nota_fiscal', e.target.value)} className={campo} maxLength={100} /></label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2 xl:col-span-3">Observações<input value={form.observacoes} onChange={(e) => atualizarForm('observacoes', e.target.value)} className={campo} maxLength={1000} /></label>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-lg font-semibold text-slate-900">Guias e contas</h2><p className="text-sm text-slate-500">Pelo menos um número de guia e valor cobrado por conta. Limite de {MAX_CONTAS_SEM_XML} guias por lote.</p></div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-700 hover:bg-sky-100"><FileSpreadsheet size={16} /> Importar Excel/CSV<input type="file" accept=".xlsx,.xls,.csv" onChange={importarPlanilha} className="sr-only" /></label>
                <button type="button" disabled={contas.length >= MAX_CONTAS_SEM_XML} onClick={() => setContas((anterior) => [...anterior, novaContaVazia()])} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Plus size={16} /> Adicionar conta</button>
              </div>
            </div>
            <div className="mb-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">Modelo de planilha: <strong>Conta</strong>, <strong>Guia Operadora</strong> ou <strong>Guia Prestador</strong>, <strong>Valor</strong>, e opcionalmente Carteira, Paciente, Data Atendimento e Observações. A importação substitui as linhas que estiverem na tela.</div>
            <div className="max-h-[540px] overflow-auto rounded-xl border border-slate-200">
              <table className="min-w-[1200px] w-full text-left text-sm">
                <thead className="sticky top-0 bg-slate-100 text-xs uppercase tracking-wide text-slate-600"><tr><th className="p-3">#</th><th className="p-3">Conta / Guia operadora</th><th className="p-3">Guia prestador</th><th className="p-3">Carteira</th><th className="p-3">Paciente (opcional)</th><th className="p-3">Atendimento</th><th className="p-3">Valor cobrado *</th><th className="p-3">Observações</th><th className="p-3">Ações</th></tr></thead>
                <tbody>{contas.map((conta, i) => <tr key={i} className="border-t border-slate-100 align-top">
                  <td className="p-2 text-slate-500">{i + 1}</td>
                  {['numero_guia_operadora', 'numero_guia_prestador', 'numero_carteira', 'nome_beneficiario', 'data_inicio_fat', 'valor', 'observacoes'].map((chave) => <td key={chave} className="p-1.5"><input type={chave === 'data_inicio_fat' ? 'date' : 'text'} aria-label={chave.replaceAll('_', ' ') + ' conta ' + (i + 1)} inputMode={chave === 'valor' ? 'decimal' : undefined} value={conta[chave] ?? ''} onChange={(e) => atualizarConta(i, chave, e.target.value)} className="w-full min-w-[112px] rounded-lg border border-slate-200 p-2 text-sm focus:border-sky-500 focus:outline-none" /></td>)}
                  <td className="p-1.5"><button type="button" aria-label={'Remover conta ' + (i + 1)} disabled={contas.length === 1} onClick={() => setContas((anterior) => anterior.filter((_, pos) => pos !== i))} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-30"><Trash2 size={17} /></button></td>
                </tr>)}</tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="font-medium text-slate-600">{conferencia.quantidade} contas · {conferencia.erros.length ? <span className="text-rose-700">{conferencia.erros.length} pendência(s) nos dados</span> : <span className="text-emerald-700">Prontas para cadastrar</span>}</div>
              <div className="text-lg font-bold text-slate-900">Total cobrado: {moeda(conferencia.totalCentavos / 100)}</div>
            </div>
            {!!conferencia.erros.length && <ul className="mt-3 list-disc pl-5 text-xs text-rose-700">{conferencia.erros.slice(0, 6).map((erro, i) => <li key={i}>{erro}</li>)}</ul>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2"><FileText size={18} className="text-slate-500" /><h2 className="font-semibold text-slate-900">Documento de apoio (opcional)</h2></div>
            <p className="mt-1 text-sm text-slate-500">Anexe o relatório ou demonstrativo em PDF para consulta privada posteriormente. O PDF é comprovante, não é considerado pagamento.</p>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><Upload size={16} />{documento?.name || 'Selecionar PDF'}<input type="file" accept=".pdf,application/pdf" className="sr-only" onChange={(e) => setDocumento(e.target.files?.[0] || null)} /></label>
            {documento && <button type="button" className="ml-3 text-sm text-rose-700 underline" onClick={() => setDocumento(null)}>Remover</button>}
          </section>
          <div className="flex flex-wrap items-center justify-end gap-3 pb-8">
            <Link to="/conciliacao" className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700">Cancelar</Link>
            <button type="submit" disabled={salvando || !!conciliacaoCriada || !!conferencia.erros.length} className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50">{salvando ? 'Salvando...' : <><Save size={17} /> Salvar contas sem XML</>}</button>
          </div>
        </form>
        <div className="pb-4 text-xs text-slate-500"><CheckCircle2 size={14} className="mr-1 inline" />Valores pagos, glosas e tributos só serão atualizados após a conciliação e os documentos de retorno.</div>
      </div>
    </div>
  )
}
