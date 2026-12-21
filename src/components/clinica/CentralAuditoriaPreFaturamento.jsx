import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileSearch, RefreshCw, Search, Download } from 'lucide-react'
import { ClinicLoading, ClinicMetricCard, ClinicStatusBadge, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import ClinicDataTable from './ClinicDataTable'
import { PRAZOS_INTERNOS,classificarPrazoInterno,rotuloPrazoInterno,resumirPrazosInternos } from '../../lib/clinica/auditoriaPrazoInterno.js'
import TratamentoAuditoriaGuia from './TratamentoAuditoriaGuia'
import IndicadoresAuditoria from './IndicadoresAuditoria'
import { chaveResponsavelAuditoria, resumirCarteiraAuditoria } from '../../lib/clinica/indicadoresAuditoria.js'
import { consultarTratamentosAuditoria } from '../../services/clinicaAuditoriaTratamentoService'
import { SITUACOES_TRATAMENTO, situacaoTratamentoAuditoria, rotuloTratamentoAuditoria } from '../../lib/clinica/auditoriaTratamento.js'
import { consultarAuditoriaClinica, conferirPrecosAuditoriaClinica, conferirAnexosAuditoriaClinica, conferirAutorizacaoAuditoriaClinica, conferirCboAuditoriaClinica, conferirDocumentaisAuditoriaClinica } from '../../services/clinicaAuditoriaService'
import { conferirChecklistDocumental, CATEGORIAS_ANEXOS_AUDITORIA, ESCOPOS_ANEXOS_AUDITORIA } from '../../lib/clinica/auditoriaDocumentos.js'
import { resumirAuditoria, avaliarAutorizacaoAuditoria, consolidarAuditoria, periodoExecucaoAuditoria, resumirPrecosAuditoria, conferirItensAutorizacaoAuditoria, resumirCategoriasAuditoria, montarExportacaoAuditoria, montarWorkbookAuditoria, prioridadeAuditoria, rotuloPrioridadeAuditoria, ordenarPrioridadeAuditoria } from '../../lib/clinica/auditoriaPreFaturamento.js'

const money = v => Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const status = {
  pendencia: ['Pendências', 'rose'], revisao: ['Revisão sugerida', 'amber'], sem_alerta: ['Sem alerta inicial', 'slate'],
}

function EvidenciasGuia({ tenantId, registro }) {
  const [revisao, setRevisao] = useState(0)
  const [dados, setDados] = useState(null)
  useEffect(() => {
    if (!revisao) return
    let ativo = true
    setDados(null)
    const args = { tenantId, registro, ativo: () => ativo }
    Promise.allSettled([
      conferirPrecosAuditoriaClinica(args), conferirAnexosAuditoriaClinica(args), conferirAutorizacaoAuditoriaClinica(args), conferirCboAuditoriaClinica(args), conferirDocumentaisAuditoriaClinica(args),
    ]).then(res => { if (ativo) setDados(res) })
    return () => { ativo = false }
  }, [tenantId, registro, revisao])
  const erro = r => r?.status === 'rejected' ? 'Não foi possível conferir esta fonte. ' + (r.reason?.message || '') : ''
  const autorizacao = dados?.[2]?.status==='fulfilled' && dados[2].value ? conferirItensAutorizacaoAuditoria(dados[2].value,registro.itens) : null
  const checklist = dados?.[4]?.status==='fulfilled'?conferirChecklistDocumental(registro.guia,dados[4].value,dados[1]?.status==='fulfilled'?dados[1].value:null):[]
  const precos = dados?.[0]?.status==='fulfilled'?resumirPrecosAuditoria(dados[0].value):null
  return <div className="space-y-3 rounded-xl border border-slate-200 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="text-sm font-bold">Conferência detalhada da guia {registro.guia.numero_guia_prestador}</h3><p className="text-xs text-slate-500">Preço por execução, autorização, CBO e documentos contratuais.</p></div>
      <button type="button" disabled={revisao > 0 && !dados} onClick={() => setRevisao(v => v + 1)} className={clinicSecondaryButtonClass}><Search className="h-4 w-4"/>Conferir fontes</button>
    </div>
    {registro.historicoDuplicidades && <section className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
      <h4 className="font-semibold">Possíveis cobranças anteriores ({registro.historicoDuplicidades.total})</h4>
      {registro.historicoDuplicidades.guias.map(g=><p key={g.id}>Guia {g.numero || g.id} · {g.status==='enviada_lote'?'Enviada em lote':'Enviada'} · Lote {g.lote||'—'} · Protocolo {g.protocolo||'—'}</p>)}
      {registro.historicoDuplicidades.total>20&&<p>Exibindo as primeiras 20 referências.</p>}
      <p>Coincidência não confirma pagamento nem duplicidade. Confira o histórico antes de faturar.</p>
    </section>}
    {revisao > 0 && !dados && <ClinicLoading label="Consultando fontes da guia..."/>}
    {dados && <>
      <section className="space-y-2">
        <h4 className="text-sm font-semibold">Valores do contrato</h4>
        <p className="text-xs text-slate-500">Comparação indicativa com a configuração disponível hoje para a data executada; não substitui o valor histórico registrado.</p>
        {precos && <div className="grid gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-lg border p-2">Cobrado abaixo da referência<strong className="block text-sm text-amber-700">{money(precos.abaixo)}</strong></div>
          <div className="rounded-lg border p-2">Cobrado acima da referência<strong className="block text-sm text-amber-700">{money(precos.acima)}</strong></div>
          <div className="rounded-lg border p-2">Itens comparados: {precos.comparados}<p>Inconclusivos: {precos.inconclusivos}</p></div>
        </div>}
        {erro(dados[0]) ? <p role="alert" className="text-sm text-rose-700">{erro(dados[0])}</p> : dados[0].value.length ? <div className="space-y-1">{dados[0].value.map(r => <div key={r.item.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-2 text-xs"><strong>{r.item.codigo_procedimento}</strong><span>{r.item.data_execucao}</span><span>Cobrado: {money(r.item.valor_total)}</span>{r.esperado !== undefined && <span>Referência: {money(r.esperado)}</span>}<ClinicStatusBadge tone={r.situacao==='igual'?'emerald':r.situacao==='divergente'?'amber':'slate'}>{r.situacao==='igual'?'Coincide':r.situacao==='divergente'?'Divergência indicativa':'Inconclusivo'}</ClinicStatusBadge><span>{r.tabela || r.motivo}</span></div>)}</div> : <p className="text-xs">Sem lançamentos.</p>}
      </section>
      <section className="space-y-2 border-t pt-3">
        <h4 className="text-sm font-semibold">Autorização vinculada</h4>
        {erro(dados[2]) ? <p role="alert" className="text-sm text-rose-700">{erro(dados[2])}</p> : dados[2].value ? <div className="space-y-1 text-xs">
          <p>Status: {dados[2].value.status} · Senha: {dados[2].value.temSenha?'informada':'não informada'} · Validade: {dados[2].value.validade_senha || 'não informada'}</p>
          <p>Cobertura: {dados[2].value.cobertura_inicio || '—'} a {dados[2].value.cobertura_fim || '—'}</p>
          {dados[2].value.itens.map(i => <p key={i.id}>Item {i.id.slice(0,8)} · {i.status} · Autorizado: {i.quantidade_autorizada ?? '—'} · Utilizado: {i.quantidade_utilizada ?? '—'} · Saldo: {i.quantidade_autorizada != null && i.quantidade_utilizada != null ? Number(i.quantidade_autorizada)-Number(i.quantidade_utilizada) : "—"} · Validade: {i.validade_ate || '—'}</p>)}
          {avaliarAutorizacaoAuditoria(dados[2].value, registro.itens).map(aviso=><p key={aviso} className="font-semibold text-amber-700">{aviso}</p>)}
          {autorizacao && <>
            <h5 className="pt-2 font-semibold">Conferência por lançamento</h5>
            {autorizacao.linhas.length ? autorizacao.linhas.map(r=><div key={r.item.id} className="space-y-1 rounded-lg border p-2">
              <div className="flex flex-wrap items-center gap-2"><strong>{r.item.codigo_tabela}/{r.item.codigo_procedimento}</strong><span>Quantidade: {r.item.quantidade}</span><ClinicStatusBadge tone={r.avisos.length?'amber':'slate'}>{r.vinculo}</ClinicStatusBadge></div>
              {r.autorizacaoItem&&<p>Referência: {r.autorizacaoItem.codigo_tabela}/{r.autorizacaoItem.codigo_procedimento} · Validade: {r.autorizacaoItem.validade_ate||'—'} · {r.autorizacaoItem.status}</p>}
              {r.avisos.map(a=><p key={a} className="text-amber-700">{a}</p>)}
            </div>):<p>Sem procedimentos para conferir.</p>}
            {autorizacao.consumos.length>0&&<h5 className="pt-2 font-semibold">Consumo explicitamente vinculado na guia</h5>}
            {autorizacao.consumos.map(c=><div key={c.id} className="space-y-1 rounded-lg border p-2">
              <p><strong>{c.tabela}/{c.codigo}</strong> · Nesta guia: {c.quantidadeGuia} · Autorizado: {Number.isFinite(c.autorizada)?c.autorizada:'—'} · Utilizado registrado: {Number.isFinite(c.utilizada)?c.utilizada:'—'}</p>
              {c.avisos.map(a=><p key={a} className="font-semibold text-amber-700">{a}</p>)}
            </div>)}
            <p className="text-slate-500">A quantidade da guia não é descontada novamente do saldo. Vínculo apenas por código não comprova consumo; autorizações de outras origens exigem conferência.</p>
          </>}
          <p className="text-slate-500">Saldo já consumido pode corresponder à própria guia. Não implica glosa por si só.</p>
        </div> : <p className="text-xs">Sem vínculo explícito. Confirme se a operadora exige autorização.</p>}
      </section>
      <section className="space-y-1 border-t pt-3">
        <h4 className="text-sm font-semibold">CBO por procedimento</h4>
        <p className="text-xs text-slate-500">Referência cadastral atual do convênio e unidade; não confirma cobertura ou autorização histórica.</p>
        {erro(dados[3]) ? <p role="alert" className="text-sm text-rose-700">{erro(dados[3])}</p> : dados[3].value.length ? dados[3].value.map(r => <div key={r.item.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-2 text-xs">
          <strong>{r.item.codigo_tabela}/{r.item.codigo_procedimento}</strong><span>CBO lançado: {r.item.cbo || '—'}</span><span>Referências: {r.cbos.join(', ') || '—'}</span>
          <ClinicStatusBadge tone={['sem_cbo','revisar'].includes(r.situacao)?'amber':'slate'}>{{corresponde:'Correspondência cadastrada',sem_referencia:'Sem referência cadastrada',sem_cbo:'Conferir CBO ausente',revisar:'Conferir divergência'}[r.situacao]}</ClinicStatusBadge>
        </div>) : <p className="text-xs">Sem procedimentos para comparar.</p>}
      </section>
      <section className="space-y-1 border-t pt-3">
        <h4 className="text-sm font-semibold">Documentos</h4>
        {erro(dados[1]) ? <p role="alert" className="text-sm text-rose-700">{erro(dados[1])}</p> : <>
          <p className="text-xs">{dados[1].value.length} anexo(s) localizado(s). Confira as exigências específicas do contrato.</p>
          {dados[1].value.map(a => <p key={a.id} className="text-xs">{a.categoria || 'Documento'} · {a.nome_arquivo}</p>)}
        </>}
        <h4 className="pt-3 text-sm font-semibold">Checklist de anexos exigidos</h4>
        <p className="text-xs text-slate-500">Presença por categoria e origem, conforme configuração ativa do contrato. Não valida conteúdo, assinatura ou período do documento; quando contratos se sobrepõem, confirme qual se aplica.</p>
        {erro(dados[4])?<p className="text-xs text-rose-700">Checklist não consultado: falha na leitura contratual.</p>:checklist.length?checklist.map((r,i)=><div key={r.contratoId+':'+(r.codigo||i)} className="space-y-1 rounded-lg border p-2 text-xs">
          <div className="flex flex-wrap items-center gap-2"><strong>{r.titulo}</strong><ClinicStatusBadge tone={r.situacao==='localizado'?'emerald':r.situacao==='revisar_ausencia'?'amber':'slate'}>{{localizado:'Presença localizada',revisar_ausencia:'Conferir ausência',inconclusivo:'Inconclusivo',configuracao_invalida:'Configuração inválida'}[r.situacao]}</ClinicStatusBadge></div>
          <p>{r.contrato}</p>
          {r.categoria&&<p>{CATEGORIAS_ANEXOS_AUDITORIA[r.categoria]} · {ESCOPOS_ANEXOS_AUDITORIA[r.escopo]} · Mínimo: {r.quantidade_minima} · Localizados: {r.encontrados??'—'}</p>}
        </div>):<p className="text-xs">Nenhuma exigência estruturada aplicável cadastrada.</p>}
        <h4 className="pt-3 text-sm font-semibold">Condições documentais cadastradas</h4>
        <p className="text-xs text-slate-500">Contratos atualmente ativos com vigência nas datas executadas. Confira a aplicabilidade das regras, inclusive quando há mais de um contrato. As condições não são bloqueios automáticos.</p>
        {erro(dados[4]) ? <p role="alert" className="text-sm text-rose-700">{erro(dados[4])}</p> : dados[4].value.length ? dados[4].value.map(c => <div key={c.id} className="space-y-1 rounded-lg border p-2 text-xs">
          <strong>{c.nome} · {c.unidadeEspecifica?'Contrato da unidade':'Contrato geral'}</strong>
          <p>Datas cobertas: {c.dias.join(', ')}</p>
          {c.regras.length ? c.regras.map((r,i)=><div key={r.codigo||i} className="border-t pt-1"><strong>{r.titulo||r.codigo||'Condição'}</strong><p className="whitespace-pre-wrap">{r.regra}</p>{(r.clausula||r.pagina)&&<p className="text-slate-500">{r.clausula} {r.pagina}</p>}</div>) : <p>Nenhuma condição documental ativa cadastrada.</p>}
        </div>) : <p className="text-xs">Nenhum contrato ativo correspondente às datas dos lançamentos foi localizado.</p>}
      </section>
    </>}
  </div>
}

export default function CentralAuditoriaPreFaturamento({ tenantId, unidadeId, pacienteId, onAbrirGuia, prazoInicial }) {
  const [revisao, setRevisao] = useState(0)
  const [registros, setRegistros] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [categoria, setCategoria] = useState('')
  const [prioridade, setPrioridade] = useState('')
  const [operadora, setOperadora] = useState('')
  const [detalheId, setDetalheId] = useState(null)
  const [incluirHistorico, setIncluirHistorico] = useState(false)
  const [periodo, setPeriodo] = useState('')
  const [visao, setVisao] = useState('guias')
  const [exportando, setExportando] = useState(false)
  const [erroExportacao, setErroExportacao] = useState('')
  const [filtroTratamento,setFiltroTratamento]=useState('')
  const [filtroPrazo,setFiltroPrazo]=useState(()=>Object.hasOwn(PRAZOS_INTERNOS,prazoInicial)?prazoInicial:'')
  const [responsavel,setResponsavel]=useState('')
  const [tratamentos,setTratamentos]=useState(null)
  const [erroTratamentos,setErroTratamentos]=useState('')
  const [revisaoTratamento,setRevisaoTratamento]=useState(0)
  useEffect(() => {
    let ativo = true
    setLoading(true); setErro(''); setRegistros([]); setDetalheId(null)
    consultarAuditoriaClinica({ tenantId, unidadeId, pacienteId, incluirHistorico, ativo: () => ativo }).then(rows => {
      if (ativo) setRegistros(rows)
    }).catch(error => { if (ativo) setErro(error.message || 'Falha na consulta de auditoria.') }).finally(() => { if (ativo) setLoading(false) })
    return () => { ativo = false }
  }, [tenantId, unidadeId, pacienteId, revisao, incluirHistorico])
  useEffect(()=>{
    let ativo=true
    setTratamentos(null);setErroTratamentos('')
    if(!loading&&!erro&&registros.length) consultarTratamentosAuditoria({tenantId,registros,ativo:()=>ativo})
      .then(rows=>{if(ativo)setTratamentos(rows)})
      .catch(()=>{if(ativo)setErroTratamentos('Tratamento não consultado. Verifique a disponibilidade da atualização do banco ou tente atualizar.')})
    return ()=>{ativo=false}
  },[tenantId,loading,erro,registros,revisaoTratamento])
  const registrosComTratamento=tratamentos||registros
  const opcoesResponsavel=useMemo(()=>resumirCarteiraAuditoria(registrosComTratamento).responsaveis,[registrosComTratamento])
  const filtrados = useMemo(() => ordenarPrioridadeAuditoria(registrosComTratamento.filter(r => {
    const g = r.guia
    return (!filtroPrazo||classificarPrazoInterno(r)===filtroPrazo) && (!responsavel||chaveResponsavelAuditoria(r)===responsavel) && (!filtroTratamento||situacaoTratamentoAuditoria(r)===filtroTratamento) && (!prioridade||prioridadeAuditoria(r)===prioridade) && (filtro==='todos'||r.situacao===filtro) && (!categoria||r.alertas.some(a=>a.categoria===categoria)) &&
      (!operadora||g.convenio_nome===operadora) && (!periodo||periodoExecucaoAuditoria(r.itens)===periodo) &&
      (!busca.trim() || [g.numero_guia_prestador,g.paciente_nome,g.convenio_nome].join(' ').toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR')))
  })), [registrosComTratamento,filtro,categoria,operadora,busca,periodo,prioridade,filtroTratamento,responsavel,filtroPrazo])
  const prazosInternos=useMemo(()=>resumirPrazosInternos(filtrados),[filtrados])
  const resumo = useMemo(() => resumirAuditoria(filtrados), [filtrados])
  const grupos = useMemo(()=>consolidarAuditoria(filtrados),[filtrados])
  const categoriasResumo = useMemo(()=>resumirCategoriasAuditoria(filtrados),[filtrados])
  const exportar = async () => {
    setExportando(true);setErroExportacao('')
    try {
      const abas = montarExportacaoAuditoria(filtrados,{incluirHistorico,geradoEm:new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})})
      const XLSX = await import('xlsx')
      const livro = montarWorkbookAuditoria(XLSX,abas)
      XLSX.writeFile(livro,'MedSync_Auditoria_Pre_Faturamento_'+new Date().toISOString().slice(0,10)+'.xlsx')
    } catch(error) {setErroExportacao(error.message||'Não foi possível exportar a auditoria.')}
    finally {setExportando(false)}
  }
  const detalhe = filtrados.find(r=>r.guia.id===detalheId)
  return <div className="space-y-4 p-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-bold">Central de Auditoria Pré-Faturamento</h2><p className="text-xs text-slate-500">Guias abertas da unidade selecionada. Consulta e acompanhamento; não libera, altera valores ou transmite guias.</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={loading||exportando||Boolean(erro)||!filtrados.length} className={clinicSecondaryButtonClass} onClick={exportar}><Download className="h-4 w-4"/>{exportando?'Exportando…':'Exportar Excel'}</button>
        <button type="button" disabled={loading||exportando} className={clinicSecondaryButtonClass} onClick={()=>{setLoading(true);setRevisao(v=>v+1)}}><RefreshCw className="h-4 w-4"/>Atualizar análise</button>
      </div>
    </div>
    {erroTratamentos&&<p role="alert" className="text-xs text-amber-700">{erroTratamentos} A auditoria inicial permanece disponível.</p>}
    {erroExportacao&&<p role="alert" className="text-sm text-rose-700">{erroExportacao}</p>}
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={incluirHistorico} disabled={loading} onChange={e=>{setLoading(true);setIncluirHistorico(e.target.checked)}}/> Cruzar com guias enviadas ou enviadas em lote</label>
    <p className="text-xs text-slate-500">{incluirHistorico?'Consulta histórica ativada para o escopo das guias abertas.':'Consulta histórica desativada. Ative para conferir possíveis cobranças anteriores.'}</p>
    {loading ? <ClinicLoading label={incluirHistorico?'Conferindo guias, lançamentos e histórico...':'Conferindo guias e lançamentos...'}/> : erro ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{erro} Nenhum resultado parcial foi apresentado. Tente atualizar.</p> : <>
      <div className="grid gap-2 md:grid-cols-3 xl:grid-cols-6">
        <input aria-label="Buscar guia" placeholder="Guia, paciente, convênio" className={clinicFieldClass} value={busca} onChange={e=>setBusca(e.target.value)}/>
        <select aria-label="Situação" className={clinicFieldClass} value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="todos">Todas as situações</option>{Object.entries(status).map(([k,v])=><option key={k} value={k}>{v[0]}</option>)}</select>
        <select aria-label="Tratamento" className={clinicFieldClass} value={filtroTratamento} onChange={e=>setFiltroTratamento(e.target.value)}><option value="">Todos os tratamentos</option>{Object.entries(SITUACOES_TRATAMENTO).map(([k,v])=><option key={k} value={k}>{v}</option>)}<option value="indisponivel">Não consultado</option></select>
        <select aria-label="Prazo interno" className={clinicFieldClass} value={filtroPrazo} onChange={e=>setFiltroPrazo(e.target.value)}><option value="">Todos os prazos internos</option>{Object.entries(PRAZOS_INTERNOS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
        <select aria-label="Responsável atual" className={clinicFieldClass} value={responsavel} onChange={e=>setResponsavel(e.target.value)}><option value="">Todos os responsáveis</option>{opcoesResponsavel.map(r=><option key={r.id} value={r.id}>{r.nome}</option>)}</select>
        <select aria-label="Prioridade de revisão" className={clinicFieldClass} value={prioridade} onChange={e=>setPrioridade(e.target.value)}><option value="">Todas as prioridades</option>{['alta','revisao','sem_alerta'].map(p=><option key={p} value={p}>{rotuloPrioridadeAuditoria(p)}</option>)}</select>
        <select aria-label="Categoria" className={clinicFieldClass} value={categoria} onChange={e=>setCategoria(e.target.value)}><option value="">Todas as categorias</option>{[...new Set(registros.flatMap(r=>r.alertas.map(a=>a.categoria)))].sort().map(c=><option key={c}>{c}</option>)}</select>
        <select aria-label="Convênio" className={clinicFieldClass} value={operadora} onChange={e=>setOperadora(e.target.value)}><option value="">Todos os convênios</option>{[...new Set(registros.map(r=>r.guia.convenio_nome).filter(Boolean))].sort().map(c=><option key={c}>{c}</option>)}</select>
        <select aria-label="Período de execução" className={clinicFieldClass} value={periodo} onChange={e=>setPeriodo(e.target.value)}><option value="">Todos os períodos</option>{[...new Set(registros.map(r=>periodoExecucaoAuditoria(r.itens)))].sort().map(p=><option key={p}>{p}</option>)}</select>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Guias analisadas" value={resumo.total} icon={FileSearch} tone="sky"/>
        <ClinicMetricCard label="Com pendências" value={resumo.pendencia} icon={AlertTriangle} tone="rose"/>
        <ClinicMetricCard label="Revisão sugerida" value={resumo.revisao} icon={CheckCircle2} tone="amber"/>
        <ClinicMetricCard label="Valor das guias com pendências" value={money(resumo.valorPendencias)} hint="Não representa glosa prevista" icon={FileSearch} tone="violet"/>
      </div>
      <div className="flex flex-wrap gap-2 text-xs"><span className="font-semibold">Data-alvo interna no filtro:</span>{['vencido','hoje','proximo','sem_prazo','indisponivel'].map(k=><button type="button" key={k} className={clinicSecondaryButtonClass} onClick={()=>setFiltroPrazo(filtroPrazo===k?'':k)}>{PRAZOS_INTERNOS[k]}: {prazosInternos[k]}</button>)}</div>
      {categoriasResumo.length>0&&<details className="space-y-2 rounded-xl border p-3">
        <summary className="cursor-pointer text-sm font-semibold">Pendências e revisões por categoria</summary>
        <p className="text-xs text-slate-500">Guias únicas por categoria. Uma guia pode aparecer em mais de uma categoria; os valores não representam glosa prevista.</p>
        <ClinicDataTable data={categoriasResumo} getRowId={r=>r.categoria} minWidth="420px" pageSize={10} columns={[
          {key:'categoria',header:'Categoria',cell:r=>r.categoria},
          {key:'guias',header:'Guias',cell:r=>r.guias},
          {key:'valor',header:'Valor das guias',cell:r=>money(r.valor)},
          {key:'acao',header:'Ação',sortable:false,cell:r=><button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setCategoria(r.categoria);setVisao('guias')}}>Filtrar</button>},
        ]}/>
      </details>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={clinicSecondaryButtonClass} aria-pressed={visao==='guias'} onClick={()=>setVisao('guias')}>Guias</button>
        <button type="button" className={clinicSecondaryButtonClass} aria-pressed={visao==='consolidado'} onClick={()=>setVisao('consolidado')}>Consolidado</button>
        <button type="button" className={clinicSecondaryButtonClass} aria-pressed={visao==='indicadores'} onClick={()=>setVisao('indicadores')}>Indicadores operacionais</button>
      </div>
      {visao==='indicadores' ? <IndicadoresAuditoria tenantId={tenantId} unidadeId={unidadeId} pacienteId={pacienteId} registros={filtrados} onAbrirGuia={onAbrirGuia}/> : visao==='consolidado' ? <>
        <p className="text-xs text-slate-500">Agrupado por unidade, convênio, lote e mês de execução. Guias com vários meses aparecem em um único grupo, sem duplicar valores. Não é a competência fiscal do lote.</p>
        <ClinicDataTable data={grupos} getRowId={g=>g.id} minWidth="950px" pageSize={15} emptyTitle="Nenhum grupo no filtro" columns={[
          {key:'unidade',header:'Unidade',cell:g=>g.unidade},
          {key:'convenio',header:'Convênio',cell:g=>g.convenio},
          {key:'lote',header:'Lote',cell:g=>g.lote},
          {key:'periodo',header:'Execução',cell:g=>g.periodo},
          {key:'total',header:'Guias',cell:g=>g.total},
          {key:'pendencia',header:'Pendências',cell:g=>g.pendencia},
          {key:'revisao',header:'Revisão',cell:g=>g.revisao},
          {key:'duplicidadesHistoricas',header:'Coincidências históricas',cell:g=>incluirHistorico?g.duplicidadesHistoricas:'Não consultado'},
          {key:'valorTotal',header:'Valor total',cell:g=>money(g.valorTotal)},
          {key:'valorPendencias',header:'Valor com pendências',cell:g=>money(g.valorPendencias)},
        ]}/>
      </> : <>
      <ClinicDataTable data={filtrados} getRowId={r=>r.guia.id} minWidth="850px" pageSize={15} emptyTitle="Nenhuma guia no filtro" columns={[
        {key:'guia',header:'Guia / paciente',cell:r=><div><strong>{r.guia.numero_guia_prestador || '—'}</strong><p className="text-xs">{r.guia.paciente_nome}</p><p className="text-xs text-slate-500">{r.guia.convenio_nome}</p></div>},
        {key:'prioridade',header:'Prioridade',sortable:false,cell:r=><ClinicStatusBadge tone={prioridadeAuditoria(r)==='alta'?'rose':prioridadeAuditoria(r)==='revisao'?'amber':'slate'}>{rotuloPrioridadeAuditoria(prioridadeAuditoria(r))}</ClinicStatusBadge>},
        {key:'situacao',header:'Auditoria',cell:r=><ClinicStatusBadge tone={status[r.situacao][1]}>{status[r.situacao][0]}</ClinicStatusBadge>},
        {key:'tratamento',header:'Tratamento',sortable:false,cell:r=><div className="space-y-1 text-xs"><ClinicStatusBadge tone={situacaoTratamentoAuditoria(r)==='revisado'?'emerald':'slate'}>{rotuloTratamentoAuditoria(r)}</ClinicStatusBadge><p>{r.tratamento?.responsavel_nome||'—'}</p></div>},
        {key:'alertas',header:'Críticas iniciais',cell:r=><div className="space-y-1 whitespace-normal">{r.alertas.length?r.alertas.map((a,i)=><p key={i} className="text-xs"><strong>{a.categoria}:</strong> {a.mensagem}</p>):<span className="text-xs text-slate-500">Sem alerta nas regras iniciais; fontes ainda não conferidas.</span>}</div>},
        {key:'prazo',header:'Data-alvo interna',sortable:false,cell:r=><div><ClinicStatusBadge tone={classificarPrazoInterno(r)==='vencido'?'rose':['hoje','proximo'].includes(classificarPrazoInterno(r))?'amber':'slate'}>{rotuloPrazoInterno(r)}</ClinicStatusBadge><p className="text-xs">{r.tratamento?.prazo_ate||'—'}</p></div>},
        {key:'valor',header:'Valor da guia',cell:r=>money(r.guia.valor_total)},
        {key:'acoes',header:'Ações',sortable:false,cell:r=><div className="flex flex-wrap gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setDetalheId(r.guia.id)}>Detalhar</button><button type="button" className={clinicSecondaryButtonClass} onClick={()=>onAbrirGuia(r.guia,r.alertas[0]?.aba||'procedimentos')}>Abrir guia</button></div>},
      ]}/>
      {detalhe && <>
        <TratamentoAuditoriaGuia key={tenantId+':'+detalhe.guia.id} tenantId={tenantId} guiaId={detalhe.guia.id} onSalvo={()=>setRevisaoTratamento(v=>v+1)}/>
        <EvidenciasGuia key={detalhe.guia.id} registro={detalhe} tenantId={tenantId}/>
      </>}
      </>}
      <p className="text-xs text-slate-500">Prioridade é uma ordem operacional pelas críticas iniciais, não probabilidade de glosa. Sem alerta inicial não significa guia homologada. Coincidências exigem beneficiário, horário e executante identificados; o histórico inclui somente situações enviada/enviada em lote quando ativado. XSD, regras documentais e consumo de saldo exigem conferência.</p>
    </>}
  </div>
}
