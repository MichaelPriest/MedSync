import { useCallback, useEffect, useMemo, useState } from 'react'
import { Boxes, ClipboardList, PackagePlus, RefreshCw, ShoppingCart, Truck, Users } from 'lucide-react'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { ClinicLoading, ClinicPage, ClinicPageHeader, ClinicStatusBadge, clinicPrimaryButtonClass, clinicSecondaryButtonClass } from '../../../components/clinica/ClinicUI'
import { ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { carregarComprasEstoqueClinica, criarFornecedorClinica, criarProdutoEstoqueClinica } from '../../../services/clinicaComprasEstoqueService'

const money = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const date = value => value ? new Date(value).toLocaleDateString('pt-BR') : '—'

export default function ComprasEstoqueClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [dados, setDados] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState('resumo')
  const [showFornecedor, setShowFornecedor] = useState(false)
  const [showProduto, setShowProduto] = useState(false)
  const [fornecedor, setFornecedor] = useState({ razaoSocial: '', nomeFantasia: '', documento: '', email: '', telefone: '', contato: '' })
  const [produto, setProduto] = useState({ sku: '', nome: '', categoria: 'material clínico', unidadeMedida: 'un', estoqueMinimo: '0', controlaLote: true, controlaValidade: false })

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) { setDados(null); setLoading(false); return }
    setLoading(true)
    try {
      setDados(await carregarComprasEstoqueClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id }))
    } catch (error) {
      notify.error(error.message || 'Não foi possível carregar compras e estoque.')
    } finally { setLoading(false) }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const baixoEstoque = useMemo(() => (dados?.saldos || []).filter(s => Number(s.quantidade || 0) <= Number(s.clinica_estoque_produtos?.estoque_minimo || 0)), [dados?.saldos])

  async function salvarFornecedor(event) {
    event.preventDefault()
    if (!tenantAtual?.id) return
    setSaving(true)
    try {
      await criarFornecedorClinica({ tenantId: tenantAtual.id, ...fornecedor })
      notify.success('Fornecedor cadastrado.')
      setFornecedor({ razaoSocial: '', nomeFantasia: '', documento: '', email: '', telefone: '', contato: '' })
      setShowFornecedor(false)
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao cadastrar fornecedor.') }
    finally { setSaving(false) }
  }

  async function salvarProduto(event) {
    event.preventDefault()
    if (!tenantAtual?.id) return
    setSaving(true)
    try {
      await criarProdutoEstoqueClinica({ tenantId: tenantAtual.id, ...produto })
      notify.success('Produto cadastrado no catálogo. O saldo só será criado por recebimento/ajuste auditado.')
      setProduto({ sku: '', nome: '', categoria: 'material clínico', unidadeMedida: 'un', estoqueMinimo: '0', controlaLote: true, controlaValidade: false })
      setShowProduto(false)
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao cadastrar produto.') }
    finally { setSaving(false) }
  }

  const fieldClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
  const labelClass = 'mb-1 block text-xs font-semibold text-slate-600'
  const statusTone = { rascunho: 'slate', solicitada: 'sky', em_cotacao: 'violet', aguardando_aprovacao: 'amber', aprovada: 'emerald', pedido_emitido: 'sky', recebimento_parcial: 'amber', recebida: 'emerald', cancelada: 'rose', solicitada_transferencia: 'sky', em_transito: 'amber' }

  if (loading && !dados) return <ClinicPage><ClinicLoading label="Carregando compras e estoque..." /></ClinicPage>

  return <ClinicPage>
    <ClinicPageHeader
      title="Compras, Estoque e Fornecedores"
      description="Gestão ambulatorial por organização e unidade, com catálogo, fornecedores, saldos, compras e transferências rastreáveis."
      icon={Boxes}
      eyebrow="Clínica › Suprimentos"
      meta={<ClinicStatusBadge tone="sky">{unidadeAtual?.nome || 'Visão de todas as unidades'}</ClinicStatusBadge>}
      actions={<button type="button" onClick={() => void carregar()} className={clinicSecondaryButtonClass}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>}
    />
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
      <strong>Controle de integridade:</strong> esta versão cadastra fornecedores e catálogo e consulta saldos/históricos. Recebimento de compras, baixa de estoque e transferência serão liberados por operações transacionais que validem saldo, unidade e tenant; não são simulados nesta tela. Receitas de convênios continuam vindo da Conciliação TISS oficial.
    </div>
    <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {[
        ['Fornecedores', dados?.fornecedores?.length || 0, Users],
        ['Produtos ativos', (dados?.produtos || []).filter(p => p.ativo).length, Boxes],
        ['Itens em estoque', dados?.saldos?.length || 0, PackagePlus],
        ['Abaixo do mínimo', baixoEstoque.length, ClipboardList],
      ].map(([label, value, Icon]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><Icon className="h-4 w-4" />{label}</div><div className="mt-2 text-2xl font-bold text-slate-900">{value}</div></div>)}
    </section>
    <ClinicTabs value={tab} onChange={setTab} items={[
      { value: 'resumo', label: 'Visão geral' },
      { value: 'fornecedores', label: 'Fornecedores', count: dados?.fornecedores?.length || 0 },
      { value: 'produtos', label: 'Catálogo', count: dados?.produtos?.length || 0 },
      { value: 'estoque', label: 'Estoque', count: dados?.saldos?.length || 0 },
      { value: 'compras', label: 'Compras', count: dados?.compras?.length || 0 },
      { value: 'transferencias', label: 'Transferências', count: dados?.transferencias?.length || 0 },
      { value: 'movimentos', label: 'Movimentos', count: dados?.movimentos?.length || 0 },
    ]} />
    {tab === 'resumo' && <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="font-bold text-slate-900">Próximas etapas do fluxo</h2><ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-600"><li>Cadastro e qualificação do fornecedor.</li><li>Catálogo de materiais e níveis mínimos por unidade.</li><li>Solicitação, cotação e aprovação da compra.</li><li>Conferência da nota fiscal e recebimento por lote/validade.</li><li>Entrada no estoque e criação idempotente da conta a pagar.</li><li>Transferência entre unidades com saída e entrada vinculadas.</li></ol></section>
      <section className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="font-bold text-slate-900">Atenções do estoque</h2><p className="mt-2 text-sm text-slate-600">Itens abaixo do mínimo: <strong>{baixoEstoque.length}</strong>. A posição exibida respeita o filtro de unidade selecionado. Produtos controlados por lote/validade precisam manter esses dados no recebimento.</p></section>
    </div>}
    {tab === 'fornecedores' && <section className="space-y-3">
      <div className="flex justify-end"><button type="button" onClick={() => setShowFornecedor(v => !v)} className={clinicPrimaryButtonClass}><Users className="h-4 w-4" />{showFornecedor ? 'Fechar cadastro' : 'Novo fornecedor'}</button></div>
      {showFornecedor && <form onSubmit={salvarFornecedor} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2">
        <label><span className={labelClass}>Razão social / Nome *</span><input required maxLength={180} className={fieldClass} value={fornecedor.razaoSocial} onChange={e => setFornecedor(v => ({...v, razaoSocial:e.target.value}))} /></label>
        <label><span className={labelClass}>Nome fantasia</span><input maxLength={180} className={fieldClass} value={fornecedor.nomeFantasia} onChange={e => setFornecedor(v => ({...v, nomeFantasia:e.target.value}))} /></label>
        <label><span className={labelClass}>CNPJ/CPF</span><input maxLength={30} className={fieldClass} value={fornecedor.documento} onChange={e => setFornecedor(v => ({...v, documento:e.target.value}))} /></label>
        <label><span className={labelClass}>E-mail</span><input type="email" maxLength={254} className={fieldClass} value={fornecedor.email} onChange={e => setFornecedor(v => ({...v, email:e.target.value}))} /></label>
        <label><span className={labelClass}>Telefone</span><input maxLength={40} className={fieldClass} value={fornecedor.telefone} onChange={e => setFornecedor(v => ({...v, telefone:e.target.value}))} /></label>
        <label><span className={labelClass}>Contato</span><input maxLength={120} className={fieldClass} value={fornecedor.contato} onChange={e => setFornecedor(v => ({...v, contato:e.target.value}))} /></label>
        <div className="md:col-span-2 flex justify-end"><button disabled={saving} className={clinicPrimaryButtonClass}>{saving ? 'Salvando...' : 'Salvar fornecedor'}</button></div>
      </form>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.fornecedores || []} loading={loading} emptyTitle="Nenhum fornecedor cadastrado" emptyDescription="Cadastre os fornecedores utilizados pela clínica." columns={[
        { key:'razao_social',header:'Fornecedor',cell:r=><div><div className="font-semibold text-slate-900">{r.razao_social}</div>{r.nome_fantasia && <div className="text-xs text-slate-500">{r.nome_fantasia}</div>}</div> },
        { key:'documento',header:'Documento',cell:r=>r.documento || '—' },
        { key:'contato',header:'Contato',cell:r=>r.email || r.telefone || '—' },
        { key:'ativo',header:'Status',cell:r=><ClinicStatusBadge tone={r.ativo?'emerald':'slate'}>{r.ativo?'Ativo':'Inativo'}</ClinicStatusBadge> },
      ]} /></div>
    </section>}
    {tab === 'produtos' && <section className="space-y-3">
      <div className="flex justify-end"><button type="button" onClick={() => setShowProduto(v => !v)} className={clinicPrimaryButtonClass}><PackagePlus className="h-4 w-4" />{showProduto ? 'Fechar cadastro' : 'Novo produto'}</button></div>
      {showProduto && <form onSubmit={salvarProduto} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2">
        <label><span className={labelClass}>SKU / Código *</span><input required maxLength={80} className={fieldClass} value={produto.sku} onChange={e => setProduto(v => ({...v,sku:e.target.value}))} /></label>
        <label><span className={labelClass}>Nome do produto *</span><input required maxLength={180} className={fieldClass} value={produto.nome} onChange={e => setProduto(v => ({...v,nome:e.target.value}))} /></label>
        <label><span className={labelClass}>Categoria</span><input maxLength={100} className={fieldClass} value={produto.categoria} onChange={e => setProduto(v => ({...v,categoria:e.target.value}))} /></label>
        <label><span className={labelClass}>Unidade de medida</span><input maxLength={20} className={fieldClass} value={produto.unidadeMedida} onChange={e => setProduto(v => ({...v,unidadeMedida:e.target.value}))} /></label>
        <label><span className={labelClass}>Estoque mínimo</span><input type="number" min="0" step="0.001" className={fieldClass} value={produto.estoqueMinimo} onChange={e => setProduto(v => ({...v,estoqueMinimo:e.target.value}))} /></label>
        <div className="flex flex-wrap gap-4 self-center text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={produto.controlaLote} onChange={e=>setProduto(v=>({...v,controlaLote:e.target.checked}))}/>Controla lote</label><label className="flex items-center gap-2"><input type="checkbox" checked={produto.controlaValidade} onChange={e=>setProduto(v=>({...v,controlaValidade:e.target.checked}))}/>Controla validade</label></div>
        <div className="md:col-span-2 flex justify-end"><button disabled={saving} className={clinicPrimaryButtonClass}>{saving ? 'Salvando...' : 'Salvar produto'}</button></div>
      </form>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.produtos || []} loading={loading} emptyTitle="Catálogo vazio" emptyDescription="Cadastre materiais e produtos para compras e controle de estoque." columns={[
        {key:'sku',header:'SKU',cell:r=><span className="font-mono text-xs">{r.sku}</span>},
        {key:'nome',header:'Produto',cell:r=><span className="font-semibold text-slate-900">{r.nome}</span>},
        {key:'categoria',header:'Categoria',cell:r=>r.categoria},
        {key:'unidade_medida',header:'Unidade',cell:r=>r.unidade_medida},
        {key:'estoque_minimo',header:'Mínimo',cell:r=>r.estoque_minimo},
        {key:'ativo',header:'Status',cell:r=><ClinicStatusBadge tone={r.ativo?'emerald':'slate'}>{r.ativo?'Ativo':'Inativo'}</ClinicStatusBadge>},
      ]} /></div>
    </section>}
    {tab === 'estoque' && <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.saldos || []} loading={loading} emptyTitle="Sem saldo registrado" emptyDescription="O saldo será criado por recebimento, ajuste ou transferência transacional." columns={[
      {key:'produto',header:'Produto',cell:r=><div className="font-semibold text-slate-900">{r.clinica_estoque_produtos?.nome || r.produto_id}</div>},
      {key:'unidade',header:'Unidade',cell:r=>r.unidades?.nome || '—'},
      {key:'lote',header:'Lote / validade',cell:r=><span>{r.lote || '—'} / {date(r.validade)}</span>},
      {key:'quantidade',header:'Quantidade',cell:r=><span className={Number(r.quantidade)<=Number(r.clinica_estoque_produtos?.estoque_minimo||0)?'font-bold text-rose-700':'font-semibold text-slate-800'}>{r.quantidade}</span>},
      {key:'custo_unitario',header:'Custo unitário',cell:r=>money(r.custo_unitario)},
    ]} /></div>}
    {tab === 'compras' && <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.compras || []} loading={loading} emptyTitle="Nenhuma compra registrada" emptyDescription="O fluxo de solicitação, cotação, aprovação e recebimento será habilitado com RPC transacional." columns={[
      {key:'numero',header:'Pedido',cell:r=><span className="font-mono text-xs">{r.numero}</span>},
      {key:'fornecedor',header:'Fornecedor',cell:r=>r.clinica_fornecedores?.razao_social || 'A definir'},
      {key:'unidade',header:'Unidade',cell:r=>r.unidades?.nome || 'Central'},
      {key:'solicitada_em',header:'Solicitada em',cell:r=>date(r.solicitada_em)},
      {key:'total',header:'Total',cell:r=>money(r.total)},
      {key:'status',header:'Status',cell:r=><ClinicStatusBadge tone={statusTone[r.status]||'slate'}>{r.status}</ClinicStatusBadge>},
    ]} /></div>}
    {tab === 'transferencias' && <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.transferencias || []} loading={loading} emptyTitle="Nenhuma transferência registrada" emptyDescription="Transferências só serão movimentadas quando a operação transacional de envio/recebimento estiver habilitada." columns={[
      {key:'solicitada_em',header:'Solicitada em',cell:r=>date(r.solicitada_em)},
      {key:'origem_unidade_id',header:'Origem',cell:r=>r.origem_unidade_id},
      {key:'destino_unidade_id',header:'Destino',cell:r=>r.destino_unidade_id},
      {key:'status',header:'Status',cell:r=><ClinicStatusBadge tone={statusTone[r.status]||'slate'}>{r.status}</ClinicStatusBadge>},
      {key:'observacao',header:'Observação',cell:r=>r.observacao||'—'},
    ]} /></div>}
    {tab === 'movimentos' && <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.movimentos || []} loading={loading} emptyTitle="Sem movimentações" emptyDescription="Entradas e saídas aparecerão aqui após operações auditadas." columns={[
      {key:'created_at',header:'Data',cell:r=>date(r.created_at)},
      {key:'produto',header:'Produto',cell:r=>r.clinica_estoque_produtos?.nome || r.produto_id},
      {key:'unidade',header:'Unidade',cell:r=>r.unidades?.nome || '—'},
      {key:'tipo',header:'Movimento',cell:r=>r.tipo},
      {key:'quantidade',header:'Quantidade',cell:r=>r.quantidade},
      {key:'origem_tipo',header:'Origem',cell:r=>r.origem_tipo},
    ]} /></div>}
  </ClinicPage>
}
