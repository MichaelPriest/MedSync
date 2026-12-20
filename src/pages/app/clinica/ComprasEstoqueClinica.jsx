import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ClipboardList, PackagePlus, RefreshCw, Users, ShoppingCart, CheckCircle2, Truck, Plus, SlidersHorizontal, AlertTriangle, Download } from 'lucide-react'
import { EstoqueClinicoIcon as Boxes } from '../../../components/layout/MedSyncCoreIcons'
import { useTenant } from '../../../contexts/TenantContext'
import { opcoesUnidadeClinica, rotuloUnidadeClinica } from '../../../utils/clinicaDadosDespesa'
import { useAuth } from '../../../contexts/AuthContext'
import { notify } from '../../../lib/notify'
import { ClinicLoading, ClinicPage, ClinicPageHeader, ClinicStatusBadge, clinicPrimaryButtonClass, clinicSecondaryButtonClass } from '../../../components/clinica/ClinicUI'
import { ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { carregarComprasEstoqueClinica, criarFornecedorClinica, criarProdutoEstoqueClinica, criarSolicitacaoCompraClinica, transicionarCompraClinica, registrarCotacaoCompraClinica, receberCompraClinica, criarTransferenciaEstoqueClinica, enviarTransferenciaEstoqueClinica, receberTransferenciaEstoqueClinica, ajustarEstoqueClinica, definirAlcadaCompraClinica, definirMinimoEstoqueUnidadeClinica } from '../../../services/clinicaComprasEstoqueService'

const money = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const date = value => !value ? '—' : /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').reverse().join('/') : new Date(value).toLocaleDateString('pt-BR')
const diasParaVencer = value => {
  if (!value) return null
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const validade = new Date(String(value).slice(0, 10) + 'T00:00:00')
  return Math.ceil((validade.getTime() - hoje.getTime()) / 86400000)
}
const csvCell = value => { const raw = String(value ?? '').replace(/\r?\n/g, ' '); const safe = typeof value !== 'number' && /^[\s]*[=+\-@]/.test(raw) ? "'" + raw : raw; return '"' + safe.replaceAll('"', '""') + '"' }
const baixarCsv = (nome, linhas) => {
  const conteudo = '\ufeff' + linhas.map(linha => linha.map(csvCell).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export default function ComprasEstoqueClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const { profile } = useAuth()
  const [resultado, setResultado] = useState(null)
  const [erro, setErro] = useState('')
  const requestRef = useRef(0)
  const escopoRef = useRef('')
  const escopo = (tenantAtual?.id || '') + ':' + (unidadeAtual?.id || '')
  escopoRef.current = escopo
  const dados = resultado?.escopo === escopo ? resultado.dados : null
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState('resumo')
  const [showFornecedor, setShowFornecedor] = useState(false)
  const [showProduto, setShowProduto] = useState(false)
  const [fornecedor, setFornecedor] = useState({ razaoSocial: '', nomeFantasia: '', documento: '', email: '', telefone: '', contato: '' })
  const [produto, setProduto] = useState({ sku: '', nome: '', categoria: 'material clínico', unidadeMedida: '036', estoqueMinimo: '0', controlaLote: true, controlaValidade: false })
  const [showSolicitacao, setShowSolicitacao] = useState(false)
  const [solicitacao, setSolicitacao] = useState({ justificativa: '', centroCusto: '', previstaPara: '' })
  const [itensSolicitacao, setItensSolicitacao] = useState([{ produtoId: '', quantidade: '1', custoUnitario: '0' }])
  const [acaoCompraId, setAcaoCompraId] = useState(null)
  const [cotacao, setCotacao] = useState({ fornecedorId: '', subtotal: '0', frete: '0', tributos: '0', prazoDias: '7', condicaoPagamento: '', validadeProposta: '', observacoes: '' })
  const [recebimento, setRecebimento] = useState({ notaFiscal: '', chaveNfe: '', itens: [] })
  const [showTransferencia, setShowTransferencia] = useState(false)
  const [transferencia, setTransferencia] = useState({ origemUnidadeId: '', destinoUnidadeId: '', observacao: '', itens: [{ produtoId: '', quantidade: '1', lote: '', validade: '' }] })
  const [showAjuste, setShowAjuste] = useState(false)
  const [ajuste, setAjuste] = useState({ unidadeId: '', produtoId: '', tipo: 'ajuste_entrada', quantidade: '1', lote: '', validade: '', custoUnitario: '', motivo: '' })
  const [showAlcada, setShowAlcada] = useState(false)
  const [alcada, setAlcada] = useState({ alvoTipo: 'perfil', perfilRole: 'usuario', usuarioId: '', unidadeId: '', limiteValor: '5000', podeAprovar: true, ativo: true })
  const [showMinimo, setShowMinimo] = useState(false)
  const [minimo, setMinimo] = useState({ unidadeId: '', produtoId: '', estoqueMinimo: '0', ativo: true })

  const carregar = useCallback(async () => {
    if (escopoRef.current !== escopo) return
    const request = ++requestRef.current
    setErro('')
    if (!tenantAtual?.id) { setResultado(null); setLoading(false); return }
    setLoading(true)
    try {
      const novos = await carregarComprasEstoqueClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id })
      if (request === requestRef.current && escopoRef.current === escopo) setResultado({ escopo, dados: novos })
    } catch (error) {
      if (request === requestRef.current && escopoRef.current === escopo) { setResultado(null); setErro(error.message || 'Não foi possível carregar compras e estoque.'); }
    } finally { if (request === requestRef.current && escopoRef.current === escopo) setLoading(false) }
  }, [tenantAtual?.id, unidadeAtual?.id, escopo])

  useEffect(() => { void carregar(); return () => { requestRef.current += 1 } }, [carregar])
  useEffect(() => { setShowFornecedor(false); setShowProduto(false); setShowSolicitacao(false); setAcaoCompraId(null); setShowTransferencia(false); setShowAjuste(false); setShowAlcada(false); setShowMinimo(false); setTab('resumo'); setItensSolicitacao([{ produtoId: '', quantidade: '1', custoUnitario: '0' }]); setTransferencia({ origemUnidadeId: '', destinoUnidadeId: '', observacao: '', itens: [{ produtoId: '', quantidade: '1', lote: '', validade: '' }] }); setAjuste({ unidadeId: '', produtoId: '', tipo: 'ajuste_entrada', quantidade: '1', lote: '', validade: '', custoUnitario: '', motivo: '' }); setAlcada({ alvoTipo: 'perfil', perfilRole: 'usuario', usuarioId: '', unidadeId: '', limiteValor: '5000', podeAprovar: true, ativo: true }); setMinimo({ unidadeId: '', produtoId: '', estoqueMinimo: '0', ativo: true }); setRecebimento({ notaFiscal: '', chaveNfe: '', itens: [] }); setFornecedor({ razaoSocial: '', nomeFantasia: '', documento: '', email: '', telefone: '', contato: '' }); setProduto({ sku: '', nome: '', categoria: 'material clínico', unidadeMedida: '036', estoqueMinimo: '0', controlaLote: true, controlaValidade: false }); setSolicitacao({ justificativa: '', centroCusto: '', previstaPara: '' }); setCotacao({ fornecedorId: '', subtotal: '0', frete: '0', tributos: '0', prazoDias: '7', condicaoPagamento: '', validadeProposta: '', observacoes: '' }) }, [escopo])

  const minimoEstoque = (saldo) => {
    const configurado = (dados?.minimos || []).find(item => item.unidade_id === saldo.unidade_id && item.produto_id === saldo.produto_id && item.ativo)
    return Number(configurado?.estoque_minimo ?? saldo.clinica_estoque_produtos?.estoque_minimo ?? 0)
  }
  const baixoEstoque = useMemo(() => {
    const grupos = new Map()
    const minimos = new Map((dados?.minimos || []).filter(m => m.ativo).map(m => [m.unidade_id + ':' + m.produto_id, m]))
    for (const saldo of dados?.saldos || []) {
      const key = saldo.unidade_id + ':' + saldo.produto_id
      const grupo = grupos.get(key) || { ...saldo, id: key, lote: null, validade: null, quantidade: 0 }
      grupo.quantidade += Number(saldo.quantidade || 0)
      grupos.set(key, grupo)
    }
    // Inclui estoque zero quando existe um mínimo explicitamente cadastrado na unidade.
    const produtos = new Map((dados?.produtos || []).map(p => [p.id,p]))
    for (const [key,m] of minimos) {
      if (unidadeAtual?.id && m.unidade_id !== unidadeAtual.id) continue
      if (!grupos.has(key) && produtos.get(m.produto_id)?.ativo) grupos.set(key, { id: key, unidade_id: m.unidade_id, produto_id: m.produto_id, quantidade: 0, clinica_estoque_produtos: produtos.get(m.produto_id), unidades: m.unidades, lote: null, validade: null })
    }
    return [...grupos.values()].filter(s => {
      if (produtos.get(s.produto_id)?.ativo === false) return false
      const minimo = Number(minimos.get(s.id)?.estoque_minimo ?? s.clinica_estoque_produtos?.estoque_minimo ?? 0)
      return minimo > 0 && Number(s.quantidade) <= minimo
    })
  }, [dados, unidadeAtual?.id])
  const lotesVencidos = useMemo(() => (dados?.saldos || []).filter(s => Number(s.quantidade || 0) > 0 && diasParaVencer(s.validade) !== null && diasParaVencer(s.validade) < 0), [dados?.saldos])
  const lotesAVencer = useMemo(() => (dados?.saldos || []).filter(s => Number(s.quantidade || 0) > 0 && diasParaVencer(s.validade) !== null && diasParaVencer(s.validade) >= 0 && diasParaVencer(s.validade) <= 30), [dados?.saldos])

  function exportarAlertasCsv() {
    const cabecalho = ['Tipo do alerta','Unidade','Produto','SKU','Lote','Validade','Quantidade','Mínimo por unidade','Dias até validade']
    const linhas = [
      ...baixoEstoque.map(s => ['Estoque baixo', s.unidades?.nome, s.clinica_estoque_produtos?.nome, s.clinica_estoque_produtos?.sku, s.lote, s.validade, s.quantidade, minimoEstoque(s), diasParaVencer(s.validade)]),
      ...lotesVencidos.map(s => ['Lote vencido', s.unidades?.nome, s.clinica_estoque_produtos?.nome, s.clinica_estoque_produtos?.sku, s.lote, s.validade, s.quantidade, minimoEstoque(s), diasParaVencer(s.validade)]),
      ...lotesAVencer.map(s => ['Lote a vencer em até 30 dias', s.unidades?.nome, s.clinica_estoque_produtos?.nome, s.clinica_estoque_produtos?.sku, s.lote, s.validade, s.quantidade, minimoEstoque(s), diasParaVencer(s.validade)]),
    ]
    baixarCsv('medsync-alertas-estoque.csv', [cabecalho, ...linhas])
  }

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
      setProduto({ sku: '', nome: '', categoria: 'material clínico', unidadeMedida: '036', estoqueMinimo: '0', controlaLote: true, controlaValidade: false })
      setShowProduto(false)
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao cadastrar produto.') }
    finally { setSaving(false) }
  }


  async function salvarSolicitacao(event) {
    event.preventDefault()
    if (!tenantAtual?.id || !unidadeAtual?.id) { notify.error('Selecione a unidade da clínica antes de solicitar.'); return }
    setSaving(true)
    try {
      await criarSolicitacaoCompraClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual.id, itens: itensSolicitacao, justificativa: solicitacao.justificativa, centroCusto: solicitacao.centroCusto, previstaPara: solicitacao.previstaPara })
      notify.success('Solicitação criada.')
      setSolicitacao({ justificativa: '', centroCusto: '', previstaPara: '' })
      setItensSolicitacao([{ produtoId: '', quantidade: '1', custoUnitario: '0' }])
      setShowSolicitacao(false)
      await carregar()
    } catch (error) { notify.error(error.message || 'Não foi possível criar a solicitação.') }
    finally { setSaving(false) }
  }
  async function executarTransicao(compra, status, fornecedorId = null) {
    setSaving(true)
    try {
      await transicionarCompraClinica({ compraId: compra.id, novoStatus: status, fornecedorId, detalhes: { origem: 'tela_compras_clinica' } })
      notify.success('Etapa da compra atualizada.')
      setAcaoCompraId(null)
      await carregar()
    } catch (error) { notify.error(error.message || 'Não foi possível avançar a compra.') }
    finally { setSaving(false) }
  }
  async function salvarCotacao(event, compra) {
    event.preventDefault(); setSaving(true)
    try {
      await registrarCotacaoCompraClinica({ compraId: compra.id, ...cotacao })
      notify.success('Cotação registrada.')
      setCotacao({ fornecedorId: '', subtotal: '0', frete: '0', tributos: '0', prazoDias: '7', condicaoPagamento: '', validadeProposta: '', observacoes: '' })
      await carregar()
    } catch (error) { notify.error(error.message || 'Não foi possível registrar a cotação.') }
    finally { setSaving(false) }
  }
  function abrirRecebimento(compra) {
    setAcaoCompraId(compra.id)
    setRecebimento({ notaFiscal: compra.nota_fiscal || '', chaveNfe: '', itens: (compra.itens || []).filter(i => Number(i.quantidade) > Number(i.quantidade_recebida)).map(i => ({ itemId: i.id, descricao: i.descricao, quantidade: String(Number(i.quantidade) - Number(i.quantidade_recebida)), lote: i.lote || '', validade: i.validade || '' })) })
  }
  async function salvarRecebimento(event, compra) {
    event.preventDefault(); setSaving(true)
    try {
      await receberCompraClinica({ compraId: compra.id, ...recebimento })
      notify.success('Recebimento registrado e processado pelo banco.')
      setAcaoCompraId(null); await carregar()
    } catch (error) { notify.error(error.message || 'Não foi possível registrar o recebimento.') }
    finally { setSaving(false) }
  }

  async function salvarMinimo(event) {
    event.preventDefault()
    if (!tenantAtual?.id) return
    setSaving(true)
    try {
      await definirMinimoEstoqueUnidadeClinica({ tenantId: tenantAtual.id, ...minimo, unidadeId: minimo.unidadeId || unidadeAtual?.id })
      notify.success('Estoque mínimo da unidade salvo; os alertas passam a usar este limite.')
      setShowMinimo(false)
      setMinimo({ unidadeId: unidadeAtual?.id || '', produtoId: '', estoqueMinimo: '0', ativo: true })
      await carregar()
    } catch (error) { notify.error(error.message || 'Não foi possível salvar o estoque mínimo.') }
    finally { setSaving(false) }
  }

  async function salvarAlcada(event) {
    event.preventDefault()
    if (!tenantAtual?.id) return
    setSaving(true)
    try {
      await definirAlcadaCompraClinica({
        tenantId: tenantAtual.id,
        unidadeId: alcada.unidadeId || null,
        perfilRole: alcada.alvoTipo === 'perfil' ? alcada.perfilRole : null,
        usuarioId: alcada.alvoTipo === 'usuario' ? alcada.usuarioId : null,
        limiteValor: alcada.limiteValor,
        podeAprovar: alcada.podeAprovar,
        ativo: alcada.ativo,
      })
      notify.success('Alçada de aprovação salva. A validação será aplicada no banco ao aprovar compras.')
      setShowAlcada(false)
      await carregar()
    } catch (error) { notify.error(error.message || 'Não foi possível salvar a alçada.') }
    finally { setSaving(false) }
  }

  async function salvarAjuste(event) {
    event.preventDefault()
    if (!tenantAtual?.id) return
    setSaving(true)
    try {
      await ajustarEstoqueClinica({
        tenantId: tenantAtual.id,
        ...ajuste,
        unidadeId: ajuste.unidadeId || unidadeAtual?.id,
      })
      notify.success('Ajuste registrado; saldo, movimento e auditoria foram atualizados atomicamente.')
      setAjuste({ unidadeId: unidadeAtual?.id || '', produtoId: '', tipo: 'ajuste_entrada', quantidade: '1', lote: '', validade: '', custoUnitario: '', motivo: '' })
      setShowAjuste(false)
      await carregar()
    } catch (error) { notify.error(error.message || 'Não foi possível registrar o ajuste de estoque.') }
    finally { setSaving(false) }
  }

  async function salvarTransferencia(event) {
    event.preventDefault()
    if (!tenantAtual?.id) return
    setSaving(true)
    try {
      await criarTransferenciaEstoqueClinica({ tenantId: tenantAtual.id, ...transferencia })
      notify.success('Transferência solicitada. O estoque de origem só será debitado no envio.')
      setTransferencia({ origemUnidadeId: unidadeAtual?.id || '', destinoUnidadeId: '', observacao: '', itens: [{ produtoId: '', quantidade: '1', lote: '', validade: '' }] })
      setShowTransferencia(false)
      await carregar()
    } catch (error) { notify.error(error.message || 'Não foi possível solicitar a transferência.') }
    finally { setSaving(false) }
  }

  async function executarTransferencia(transferenciaId, operacao) {
    setSaving(true)
    try {
      if (operacao === 'enviar') await enviarTransferenciaEstoqueClinica(transferenciaId)
      else await receberTransferenciaEstoqueClinica(transferenciaId)
      notify.success(operacao === 'enviar' ? 'Transferência enviada; estoque de origem debitado.' : 'Transferência recebida; estoque de destino atualizado.')
      await carregar()
    } catch (error) { notify.error(error.message || 'Não foi possível processar a transferência.') }
    finally { setSaving(false) }
  }

  const fieldClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
  const labelClass = 'mb-1 block text-xs font-semibold text-slate-600'
  const statusTone = { rascunho: 'slate', solicitada: 'sky', em_cotacao: 'violet', aguardando_aprovacao: 'amber', aprovada: 'emerald', pedido_emitido: 'sky', recebimento_parcial: 'amber', recebida: 'emerald', cancelada: 'rose', solicitada_transferencia: 'sky', em_transito: 'amber' }

  if (erro && !dados) return <ClinicPage><div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Não foi possível carregar compras e estoque: {erro}. <button type="button" onClick={() => void carregar()} className="font-bold underline">Tentar novamente</button></div></ClinicPage>
  if (!dados || loading) return <ClinicPage><ClinicLoading label="Carregando compras e estoque..." /></ClinicPage>

  return <ClinicPage>
    <ClinicPageHeader
      title="Compras, Estoque e Fornecedores"
      description="Gestão ambulatorial por organização e unidade, com catálogo, fornecedores, saldos, compras e transferências rastreáveis."
      icon={Boxes}
      eyebrow="Clínica › Suprimentos"
      meta={<ClinicStatusBadge tone="sky">{unidadeAtual?.nome || 'Visão de todas as unidades'}</ClinicStatusBadge>}
      actions={<button type="button" onClick={() => void carregar()} className={clinicSecondaryButtonClass}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>}
    />
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-700">
      <strong>Controle de integridade:</strong> recebimentos de compras e transferências usam operações transacionais no banco, com validação de organização, unidade, saldo e histórico de movimentações. Receitas de convênios continuam vindo da Conciliação TISS oficial.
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
      { value: 'alertas', label: 'Alertas', count: baixoEstoque.length + lotesVencidos.length + lotesAVencer.length },
      { value: 'compras', label: 'Compras', count: dados?.compras?.length || 0 },
      { value: 'transferencias', label: 'Transferências', count: dados?.transferencias?.length || 0 },
      { value: 'ajustes', label: 'Ajustes', count: dados?.ajustes?.length || 0 },
      ...(profile?.role === 'admin_grupo' ? [{ value: 'alcadas', label: 'Alçadas', count: dados?.alcadas?.length || 0 }, { value: 'minimos', label: 'Mínimos por unidade', count: dados?.minimos?.length || 0 }] : []),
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
        <label><span className={labelClass}>Unidade de medida</span><select required className={fieldClass} value={produto.unidadeMedida} onChange={e => setProduto(v => ({...v,unidadeMedida:e.target.value}))}><option value="">Selecione</option>{opcoesUnidadeClinica({ exigirTiss: false, valorLegado: produto.unidadeMedida }).map(([codigo, label])=><option key={codigo} value={codigo}>{label}</option>)}</select></label>
        <label><span className={labelClass}>Estoque mínimo</span><input type="number" min="0" step="0.001" className={fieldClass} value={produto.estoqueMinimo} onChange={e => setProduto(v => ({...v,estoqueMinimo:e.target.value}))} /></label>
        <div className="flex flex-wrap gap-4 self-center text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={produto.controlaLote} onChange={e=>setProduto(v=>({...v,controlaLote:e.target.checked}))}/>Controla lote</label><label className="flex items-center gap-2"><input type="checkbox" checked={produto.controlaValidade} onChange={e=>setProduto(v=>({...v,controlaValidade:e.target.checked}))}/>Controla validade</label></div>
        <div className="md:col-span-2 flex justify-end"><button disabled={saving} className={clinicPrimaryButtonClass}>{saving ? 'Salvando...' : 'Salvar produto'}</button></div>
      </form>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.produtos || []} loading={loading} emptyTitle="Catálogo vazio" emptyDescription="Cadastre materiais e produtos para compras e controle de estoque." columns={[
        {key:'sku',header:'SKU',cell:r=><span className="font-mono text-xs">{r.sku}</span>},
        {key:'nome',header:'Produto',cell:r=><span className="font-semibold text-slate-900">{r.nome}</span>},
        {key:'categoria',header:'Categoria',cell:r=>r.categoria},
        {key:'unidade_medida',header:'Unidade',cell:r=>rotuloUnidadeClinica(r.unidade_medida)||'—'},
        {key:'estoque_minimo',header:'Mínimo',cell:r=>r.estoque_minimo},
        {key:'ativo',header:'Status',cell:r=><ClinicStatusBadge tone={r.ativo?'emerald':'slate'}>{r.ativo?'Ativo':'Inativo'}</ClinicStatusBadge>},
      ]} /></div>
    </section>}
    {tab === 'estoque' && <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.saldos || []} loading={loading} emptyTitle="Sem saldo registrado" emptyDescription="O saldo será criado por recebimento, ajuste ou transferência transacional." columns={[
      {key:'produto',header:'Produto',cell:r=><div className="font-semibold text-slate-900">{r.clinica_estoque_produtos?.nome || r.produto_id}</div>},
      {key:'unidade',header:'Unidade',cell:r=>r.unidades?.nome || '—'},
      {key:'lote',header:'Lote / validade',cell:r=><span>{r.lote || '—'} / {date(r.validade)}</span>},
      {key:'quantidade',header:'Quantidade',cell:r=><span className={Number(r.quantidade)<=minimoEstoque(r)?'font-bold text-rose-700':'font-semibold text-slate-800'}>{r.quantidade}</span>},
      {key:'estoque_minimo',header:'Mínimo',cell:r=>minimoEstoque(r)},
      {key:'custo_unitario',header:'Custo unitário',cell:r=>money(r.custo_unitario)},
    ]} /></div>}
    {tab === 'compras' && <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-bold text-slate-900">Fluxo de compras</h2><p className="text-sm text-slate-600">Solicitação → cotação → aprovação → pedido → recebimento → estoque e contas a pagar.</p></div><button type="button" onClick={() => setShowSolicitacao(v => !v)} className={clinicPrimaryButtonClass}><ShoppingCart className="h-4 w-4"/>{showSolicitacao ? 'Fechar' : 'Nova solicitação'}</button></div>
      {showSolicitacao && <form onSubmit={salvarSolicitacao} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 md:grid-cols-3"><label><span className={labelClass}>Justificativa *</span><input required maxLength={500} className={fieldClass} value={solicitacao.justificativa} onChange={e=>setSolicitacao(v=>({...v,justificativa:e.target.value}))}/></label><label><span className={labelClass}>Centro de custo</span><input maxLength={120} className={fieldClass} value={solicitacao.centroCusto} onChange={e=>setSolicitacao(v=>({...v,centroCusto:e.target.value}))}/></label><label><span className={labelClass}>Previsão desejada</span><input type="date" className={fieldClass} value={solicitacao.previstaPara} onChange={e=>setSolicitacao(v=>({...v,previstaPara:e.target.value}))}/></label></div>
        <div className="flex items-center justify-between"><h3 className="text-sm font-bold">Itens</h3><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setItensSolicitacao(v=>[...v,{produtoId:'',quantidade:'1',custoUnitario:'0'}])}><Plus className="h-4 w-4"/>Adicionar item</button></div>
        {itensSolicitacao.map((item,index)=><div key={index} className="grid gap-2 rounded-lg border border-slate-200 p-3 md:grid-cols-[2fr_1fr_1fr_auto]"><label><span className={labelClass}>Produto *</span><select required className={fieldClass} value={item.produtoId} onChange={e=>setItensSolicitacao(v=>v.map((x,i)=>i===index?{...x,produtoId:e.target.value}:x))}><option value="">Selecione</option>{(dados?.produtos||[]).filter(p=>p.ativo).map(p=><option key={p.id} value={p.id}>{p.sku} — {p.nome}</option>)}</select></label><label><span className={labelClass}>Quantidade *</span><input required type="number" min="0.001" step="0.001" className={fieldClass} value={item.quantidade} onChange={e=>setItensSolicitacao(v=>v.map((x,i)=>i===index?{...x,quantidade:e.target.value}:x))}/></label><label><span className={labelClass}>Custo estimado</span><input type="number" min="0" step="0.01" className={fieldClass} value={item.custoUnitario} onChange={e=>setItensSolicitacao(v=>v.map((x,i)=>i===index?{...x,custoUnitario:e.target.value}:x))}/></label><button type="button" disabled={itensSolicitacao.length===1} onClick={()=>setItensSolicitacao(v=>v.filter((_,i)=>i!==index))} className="self-end rounded-lg border p-2 disabled:opacity-40">Remover</button></div>)}
        <div className="flex justify-end"><button disabled={saving} className={clinicPrimaryButtonClass}>{saving?'Salvando...':'Criar solicitação'}</button></div></form>}
      <div className="space-y-3">{(dados?.compras||[]).map(compra=><article key={compra.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-bold">{compra.numero}</span><ClinicStatusBadge tone={statusTone[compra.status]||'slate'}>{compra.status.replaceAll('_',' ')}</ClinicStatusBadge></div><p className="mt-1 text-sm text-slate-600">{compra.unidades?.nome||'Unidade'} · {date(compra.solicitada_em)} · {money(compra.total)}</p><p className="mt-1 text-sm">{compra.observacoes||'Sem justificativa'}{compra.clinica_fornecedores?.razao_social ? ' · Fornecedor: '+compra.clinica_fornecedores.razao_social : ''}</p></div><div className="flex flex-wrap gap-2">
          {compra.status==='rascunho'&&<button disabled={saving} onClick={()=>void executarTransicao(compra,'solicitada')} className={clinicPrimaryButtonClass}>Enviar solicitação</button>}
          {compra.status==='solicitada'&&<button disabled={saving} onClick={()=>void executarTransicao(compra,'em_cotacao')} className={clinicPrimaryButtonClass}>Iniciar cotação</button>}
          {compra.status==='em_cotacao'&&<button onClick={()=>{setAcaoCompraId(acaoCompraId===compra.id?null:compra.id);setCotacao({fornecedorId:'',subtotal:String(compra.subtotal||0),frete:'0',tributos:'0',prazoDias:'7',condicaoPagamento:'',validadeProposta:'',observacoes:''})}} className={clinicSecondaryButtonClass}>Registrar cotação</button>}
          {compra.status==='em_cotacao'&&(compra.cotacoes||[]).length>0&&<button disabled={saving} onClick={()=>void executarTransicao(compra,'aguardando_aprovacao')} className={clinicPrimaryButtonClass}>Enviar para aprovação</button>}
          {compra.status==='aguardando_aprovacao'&&<><select aria-label="Fornecedor cotado" className={fieldClass} value={cotacao.fornecedorId} onChange={e=>setCotacao(v=>({...v,fornecedorId:e.target.value}))}><option value="">Fornecedor da cotação</option>{(compra.cotacoes||[]).map(q=><option key={q.id} value={q.fornecedor_id}>{q.clinica_fornecedores?.razao_social} — {money(q.total)}</option>)}</select><button disabled={saving||!cotacao.fornecedorId} onClick={()=>void executarTransicao(compra,'aprovada',cotacao.fornecedorId)} className={clinicPrimaryButtonClass}><CheckCircle2 className="h-4 w-4"/>Aprovar</button></>}
          {compra.status==='aprovada'&&<button disabled={saving} onClick={()=>void executarTransicao(compra,'pedido_emitido')} className={clinicPrimaryButtonClass}>Emitir pedido</button>}
          {['pedido_emitido','recebimento_parcial'].includes(compra.status)&&<button onClick={()=>abrirRecebimento(compra)} className={clinicPrimaryButtonClass}><Truck className="h-4 w-4"/>Receber</button>}
          {['rascunho','solicitada','em_cotacao','aguardando_aprovacao','aprovada','pedido_emitido'].includes(compra.status)&&<button disabled={saving} onClick={()=>void executarTransicao(compra,'cancelada')} className={clinicSecondaryButtonClass}>Cancelar</button>}
        </div></div><div className="mt-3 flex gap-2 text-xs text-slate-600"><span>{compra.itens?.length||0} item(ns)</span><span>•</span><span>{compra.cotacoes?.length||0} cotação(ões)</span>{compra.financeiro_titulo_id&&<span className="text-emerald-700">• Conta a pagar vinculada</span>}</div>
        {compra.itens?.length>0&&<div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b text-slate-500"><th className="py-2 pr-3">Item</th><th className="py-2 pr-3">Pedido</th><th className="py-2 pr-3">Recebido</th><th className="py-2 pr-3">Custo</th><th className="py-2">Total</th></tr></thead><tbody>{compra.itens.map(i=><tr key={i.id} className="border-b last:border-0"><td className="py-2 pr-3">{i.descricao}</td><td className="py-2 pr-3">{i.quantidade}</td><td className="py-2 pr-3">{i.quantidade_recebida}</td><td className="py-2 pr-3">{money(i.custo_unitario)}</td><td className="py-2">{money(i.total)}</td></tr>)}</tbody></table></div>}
        {(compra.cotacoes||[]).length>0&&<details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-blue-700">Comparar cotações ({compra.cotacoes.length})</summary>{compra.cotacoes.map(q=><div key={q.id} className="flex justify-between gap-2 rounded bg-slate-50 p-2 text-sm"><span>{q.clinica_fornecedores?.razao_social||'Fornecedor'} · {q.prazo_dias??'—'} dias</span><strong>{money(q.total)}</strong></div>)}</details>}
        {acaoCompraId===compra.id&&compra.status==='em_cotacao'&&<form onSubmit={e=>void salvarCotacao(e,compra)} className="mt-4 grid gap-3 rounded-lg border border-violet-200 bg-violet-50/40 p-3 md:grid-cols-3">
          <label><span className={labelClass}>Fornecedor *</span><select required className={fieldClass} value={cotacao.fornecedorId} onChange={e=>setCotacao(v=>({...v,fornecedorId:e.target.value}))}><option value="">Selecione</option>{(dados?.fornecedores||[]).filter(f=>f.ativo).map(f=><option key={f.id} value={f.id}>{f.razao_social}</option>)}</select></label>
          <label><span className={labelClass}>Subtotal *</span><input required type="number" min="0" step="0.01" className={fieldClass} value={cotacao.subtotal} onChange={e=>setCotacao(v=>({...v,subtotal:e.target.value}))}/></label><label><span className={labelClass}>Frete</span><input type="number" min="0" step="0.01" className={fieldClass} value={cotacao.frete} onChange={e=>setCotacao(v=>({...v,frete:e.target.value}))}/></label><label><span className={labelClass}>Tributos</span><input type="number" min="0" step="0.01" className={fieldClass} value={cotacao.tributos} onChange={e=>setCotacao(v=>({...v,tributos:e.target.value}))}/></label><label><span className={labelClass}>Prazo (dias)</span><input type="number" min="0" className={fieldClass} value={cotacao.prazoDias} onChange={e=>setCotacao(v=>({...v,prazoDias:e.target.value}))}/></label><label><span className={labelClass}>Condição de pagamento</span><input className={fieldClass} value={cotacao.condicaoPagamento} onChange={e=>setCotacao(v=>({...v,condicaoPagamento:e.target.value}))}/></label><label><span className={labelClass}>Validade da proposta</span><input type="date" className={fieldClass} value={cotacao.validadeProposta} onChange={e=>setCotacao(v=>({...v,validadeProposta:e.target.value}))}/></label><label className="md:col-span-2"><span className={labelClass}>Observações</span><input className={fieldClass} value={cotacao.observacoes} onChange={e=>setCotacao(v=>({...v,observacoes:e.target.value}))}/></label><div className="md:col-span-3 flex justify-end"><button disabled={saving} className={clinicPrimaryButtonClass}>{saving?'Salvando...':'Salvar cotação'}</button></div></form>}
        {acaoCompraId===compra.id&&['pedido_emitido','recebimento_parcial'].includes(compra.status)&&<form onSubmit={e=>void salvarRecebimento(e,compra)} className="mt-4 space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3"><div className="grid gap-3 md:grid-cols-2"><label><span className={labelClass}>Nota fiscal / documento *</span><input required className={fieldClass} value={recebimento.notaFiscal} onChange={e=>setRecebimento(v=>({...v,notaFiscal:e.target.value}))}/></label><label><span className={labelClass}>Chave NF-e</span><input className={fieldClass} value={recebimento.chaveNfe} onChange={e=>setRecebimento(v=>({...v,chaveNfe:e.target.value}))}/></label></div>
          {recebimento.itens.map((i,index)=><div key={i.itemId} className="grid gap-2 rounded border bg-white p-3 md:grid-cols-[2fr_1fr_1fr_1fr]"><div className="self-center text-sm font-semibold">{i.descricao}</div><label><span className={labelClass}>Qtd. receber</span><input type="number" min="0" max={i.quantidade} step="0.001" className={fieldClass} value={i.quantidade} onChange={e=>setRecebimento(v=>({...v,itens:v.itens.map((x,n)=>n===index?{...x,quantidade:e.target.value}:x)}))}/></label><label><span className={labelClass}>Lote</span><input className={fieldClass} value={i.lote} onChange={e=>setRecebimento(v=>({...v,itens:v.itens.map((x,n)=>n===index?{...x,lote:e.target.value}:x)}))}/></label><label><span className={labelClass}>Validade</span><input type="date" className={fieldClass} value={i.validade} onChange={e=>setRecebimento(v=>({...v,itens:v.itens.map((x,n)=>n===index?{...x,validade:e.target.value}:x)}))}/></label></div>)}
          <div className="flex justify-end"><button disabled={saving} className={clinicPrimaryButtonClass}>{saving?'Registrando...':'Confirmar recebimento'}</button></div></form>}
        {compra.eventos?.length>0&&<details className="mt-3"><summary className="cursor-pointer text-sm font-semibold">Histórico ({compra.eventos.length})</summary><ol className="mt-2 space-y-1 text-xs text-slate-600">{compra.eventos.map(ev=><li key={ev.id}>{date(ev.ocorrido_em)} · {ev.evento}{ev.status_anterior?' ('+ev.status_anterior+' → '+ev.status_novo+')':''}</li>)}</ol></details>}
      </article>)}{!loading&&!(dados?.compras||[]).length&&<div className="rounded-xl border border-dashed p-8 text-center"><ShoppingCart className="mx-auto h-8 w-8 text-slate-400"/><h3 className="mt-2 font-bold">Nenhuma solicitação de compra</h3><p className="mt-1 text-sm text-slate-500">Crie uma solicitação para iniciar o fluxo.</p></div>}</div></section>}
    {tab === 'transferencias' && <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-bold text-slate-900">Transferência entre unidades</h2><p className="text-sm text-slate-600">Solicitar → enviar (baixa na origem) → receber (entrada no destino).</p></div><button type="button" onClick={() => { setTransferencia(v => ({ ...v, origemUnidadeId: v.origemUnidadeId || unidadeAtual?.id || '' })); setShowTransferencia(v => !v) }} className={clinicPrimaryButtonClass}><Truck className="h-4 w-4"/>{showTransferencia ? 'Fechar' : 'Nova transferência'}</button></div>
      {showTransferencia && <form onSubmit={salvarTransferencia} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <label><span className={labelClass}>Unidade de origem *</span><select required className={fieldClass} value={transferencia.origemUnidadeId || unidadeAtual?.id || ''} onChange={e=>setTransferencia(v=>({...v,origemUnidadeId:e.target.value}))}><option value="">Selecione</option>{(dados?.unidades||[]).map(u=><option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
          <label><span className={labelClass}>Unidade de destino *</span><select required className={fieldClass} value={transferencia.destinoUnidadeId} onChange={e=>setTransferencia(v=>({...v,destinoUnidadeId:e.target.value}))}><option value="">Selecione</option>{(dados?.unidades||[]).filter(u=>u.id!==(transferencia.origemUnidadeId || unidadeAtual?.id)).map(u=><option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
          <label><span className={labelClass}>Observação</span><input maxLength={500} className={fieldClass} value={transferencia.observacao} onChange={e=>setTransferencia(v=>({...v,observacao:e.target.value}))}/></label>
        </div>
        {transferencia.itens.map((item,index)=><div key={index} className="grid gap-3 rounded-lg border border-slate-200 p-3 md:grid-cols-4">
          <label><span className={labelClass}>Produto *</span><select required className={fieldClass} value={item.produtoId} onChange={e=>setTransferencia(v=>({...v,itens:v.itens.map((x,n)=>n===index?{...x,produtoId:e.target.value}:x)}))}><option value="">Selecione</option>{(dados?.produtos||[]).filter(p=>p.ativo).map(p=><option key={p.id} value={p.id}>{p.nome} ({rotuloUnidadeClinica(p.unidade_medida)})</option>)}</select></label>
          <label><span className={labelClass}>Quantidade *</span><input required type="number" min="0.001" step="0.001" className={fieldClass} value={item.quantidade} onChange={e=>setTransferencia(v=>({...v,itens:v.itens.map((x,n)=>n===index?{...x,quantidade:e.target.value}:x)}))}/></label>
          <label><span className={labelClass}>Lote {(dados?.produtos || []).find(p => p.id === item.produtoId)?.controla_lote ? '*' : '(opcional)'}</span><input required={(dados?.produtos || []).find(p => p.id === item.produtoId)?.controla_lote === true} className={fieldClass} value={item.lote} onChange={e=>setTransferencia(v=>({...v,itens:v.itens.map((x,n)=>n===index?{...x,lote:e.target.value}:x)}))}/></label>
          <label><span className={labelClass}>Validade {(dados?.produtos || []).find(p => p.id === item.produtoId)?.controla_validade ? '*' : '(opcional)'}</span><input required={(dados?.produtos || []).find(p => p.id === item.produtoId)?.controla_validade === true} type="date" className={fieldClass} value={item.validade} onChange={e=>setTransferencia(v=>({...v,itens:v.itens.map((x,n)=>n===index?{...x,validade:e.target.value}:x)}))}/></label>
        </div>)}
        <div className="flex flex-wrap justify-between gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setTransferencia(v=>({...v,itens:[...v.itens,{produtoId:'',quantidade:'1',lote:'',validade:''}]}))}><Plus className="h-4 w-4"/>Adicionar item</button><button disabled={saving} className={clinicPrimaryButtonClass}>{saving?'Salvando...':'Solicitar transferência'}</button></div>
      </form>}
      <div className="space-y-3">{(dados?.transferencias||[]).map(t=><article key={t.id} className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="font-semibold text-slate-900">{(dados?.unidades||[]).find(u=>u.id===t.origem_unidade_id)?.nome || 'Origem'} → {(dados?.unidades||[]).find(u=>u.id===t.destino_unidade_id)?.nome || 'Destino'}</div><div className="mt-1 text-xs text-slate-500">Solicitada em {date(t.solicitada_em)} · {t.observacao || 'Sem observação'}</div><div className="mt-2"><ClinicStatusBadge tone={statusTone[t.status]||'slate'}>{t.status}</ClinicStatusBadge></div></div>
          <div className="flex gap-2">{t.status==='solicitada'&&<button type="button" disabled={saving} onClick={()=>void executarTransferencia(t.id,'enviar')} className={clinicPrimaryButtonClass}>Enviar</button>}{t.status==='em_transito'&&<button type="button" disabled={saving} onClick={()=>void executarTransferencia(t.id,'receber')} className={clinicPrimaryButtonClass}>Confirmar recebimento</button>}</div>
        </div>
      </article>)}{!loading&&!(dados?.transferencias||[]).length&&<div className="rounded-xl border border-dashed p-8 text-center"><Truck className="mx-auto h-8 w-8 text-slate-400"/><h3 className="mt-2 font-bold">Nenhuma transferência</h3><p className="mt-1 text-sm text-slate-500">Solicite uma transferência para iniciar o fluxo.</p></div>}</div>
    </section>}
    {tab === 'ajustes' && <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-bold text-slate-900">Ajustes auditados de estoque</h2><p className="text-sm text-slate-600">Entradas e saídas manuais exigem motivo e são registradas no livro de movimentos. Saídas não podem deixar saldo negativo.</p></div>
        <button type="button" onClick={() => { setAjuste(v => ({ ...v, unidadeId: v.unidadeId || unidadeAtual?.id || '' })); setShowAjuste(v => !v) }} className={clinicPrimaryButtonClass}><ClipboardList className="h-4 w-4"/>{showAjuste ? 'Fechar ajuste' : 'Novo ajuste'}</button>
      </div>
      {showAjuste && <form onSubmit={salvarAjuste} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-3">
        <label><span className={labelClass}>Unidade *</span><select required className={fieldClass} value={ajuste.unidadeId || unidadeAtual?.id || ''} onChange={e=>setAjuste(v=>({...v,unidadeId:e.target.value}))}><option value="">Selecione</option>{(dados?.unidades||[]).map(u=><option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
        <label><span className={labelClass}>Produto *</span><select required className={fieldClass} value={ajuste.produtoId} onChange={e=>setAjuste(v=>({...v,produtoId:e.target.value,lote:'',validade:''}))}><option value="">Selecione</option>{(dados?.produtos||[]).filter(p=>p.ativo).map(p=><option key={p.id} value={p.id}>{p.sku} · {p.nome}</option>)}</select></label>
        <label><span className={labelClass}>Tipo de ajuste *</span><select required className={fieldClass} value={ajuste.tipo} onChange={e=>setAjuste(v=>({...v,tipo:e.target.value}))}><option value="ajuste_entrada">Entrada / correção positiva</option><option value="ajuste_saida">Saída / perda ou correção negativa</option></select></label>
        <label><span className={labelClass}>Quantidade *</span><input required type="number" min="0.001" step="0.001" className={fieldClass} value={ajuste.quantidade} onChange={e=>setAjuste(v=>({...v,quantidade:e.target.value}))}/></label>
        <label><span className={labelClass}>Lote {(dados?.produtos||[]).find(p=>p.id===ajuste.produtoId)?.controla_lote?'*':'(opcional)'}</span><input required={(dados?.produtos||[]).find(p=>p.id===ajuste.produtoId)?.controla_lote===true} maxLength={120} className={fieldClass} value={ajuste.lote} onChange={e=>setAjuste(v=>({...v,lote:e.target.value}))}/></label>
        <label><span className={labelClass}>Validade {(dados?.produtos||[]).find(p=>p.id===ajuste.produtoId)?.controla_validade?'*':'(opcional)'}</span><input required={(dados?.produtos||[]).find(p=>p.id===ajuste.produtoId)?.controla_validade===true} type="date" className={fieldClass} value={ajuste.validade} onChange={e=>setAjuste(v=>({...v,validade:e.target.value}))}/></label>
        <label><span className={labelClass}>Custo unitário (R$)</span><input type="number" min="0" step="0.0001" className={fieldClass} value={ajuste.custoUnitario} onChange={e=>setAjuste(v=>({...v,custoUnitario:e.target.value}))} placeholder="Usar custo médio atual"/></label>
        <label className="md:col-span-2"><span className={labelClass}>Motivo / justificativa *</span><input required maxLength={500} className={fieldClass} value={ajuste.motivo} onChange={e=>setAjuste(v=>({...v,motivo:e.target.value}))} placeholder="Ex.: inventário físico, avaria, perda, correção documentada"/></label>
        <div className="md:col-span-3 flex justify-end"><button disabled={saving} className={clinicPrimaryButtonClass}>{saving?'Registrando...':'Registrar ajuste auditado'}</button></div>
      </form>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.ajustes || []} loading={loading} emptyTitle="Nenhum ajuste registrado" emptyDescription="Ajustes positivos e negativos aparecerão aqui após validação transacional." columns={[
        {key:'created_at',header:'Data',cell:r=>date(r.created_at)},
        {key:'produto',header:'Produto',cell:r=><div><div className="font-semibold">{r.clinica_estoque_produtos?.nome || r.produto_id}</div><div className="text-xs text-slate-500">{r.unidades?.nome || '—'}</div></div>},
        {key:'tipo',header:'Tipo',cell:r=><ClinicStatusBadge tone={r.tipo==='ajuste_entrada'?'emerald':'amber'}>{r.tipo==='ajuste_entrada'?'Entrada':'Saída'}</ClinicStatusBadge>},
        {key:'quantidade',header:'Quantidade',cell:r=>r.quantidade},
        {key:'lote',header:'Lote / validade',cell:r=><span>{r.lote || '—'} / {date(r.validade)}</span>},
        {key:'motivo',header:'Motivo',cell:r=>r.motivo},
        {key:'custo_unitario',header:'Custo unitário',cell:r=>money(r.custo_unitario)},
      ]} /></div>
    </section>}
    {tab === 'alcadas' && profile?.role === 'admin_grupo' && <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-bold text-slate-900">Alçadas de aprovação</h2><p className="text-sm text-slate-600">Defina quem pode aprovar compras por perfil ou usuário, unidade e valor máximo. A regra é aplicada no banco, não apenas na interface.</p></div>
        <button type="button" onClick={() => setShowAlcada(v => !v)} className={clinicPrimaryButtonClass}><CheckCircle2 className="h-4 w-4"/>{showAlcada ? 'Fechar configuração' : 'Nova alçada'}</button>
      </div>
      {showAlcada && <form onSubmit={salvarAlcada} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-3">
        <label><span className={labelClass}>Aplicar a *</span><select className={fieldClass} value={alcada.alvoTipo} onChange={e=>setAlcada(v=>({...v,alvoTipo:e.target.value,usuarioId:'',perfilRole:e.target.value==='perfil'?'usuario':''}))}><option value="perfil">Perfil</option><option value="usuario">Usuário específico</option></select></label>
        {alcada.alvoTipo === 'perfil' ? <label><span className={labelClass}>Perfil *</span><select required className={fieldClass} value={alcada.perfilRole} onChange={e=>setAlcada(v=>({...v,perfilRole:e.target.value}))}><option value="">Selecione</option>{Array.from(new Set((dados?.perfis||[]).map(p=>p.role).filter(Boolean))).map(role=><option key={role} value={role}>{role}</option>)}</select></label> : <label><span className={labelClass}>Usuário *</span><select required className={fieldClass} value={alcada.usuarioId} onChange={e=>setAlcada(v=>({...v,usuarioId:e.target.value}))}><option value="">Selecione</option>{(dados?.perfis||[]).map(p=><option key={p.id} value={p.id}>{p.nome_completo} · {p.role}</option>)}</select></label>}
        <label><span className={labelClass}>Unidade (opcional)</span><select className={fieldClass} value={alcada.unidadeId} onChange={e=>setAlcada(v=>({...v,unidadeId:e.target.value}))}><option value="">Todas as unidades</option>{(dados?.unidades||[]).map(u=><option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
        <label><span className={labelClass}>Limite de aprovação (R$) *</span><input required type="number" min="0" step="0.01" className={fieldClass} value={alcada.limiteValor} onChange={e=>setAlcada(v=>({...v,limiteValor:e.target.value}))}/></label>
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2"><input type="checkbox" checked={alcada.podeAprovar} onChange={e=>setAlcada(v=>({...v,podeAprovar:e.target.checked}))}/><span className="text-sm font-medium">Pode aprovar compras</span></label>
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2"><input type="checkbox" checked={alcada.ativo} onChange={e=>setAlcada(v=>({...v,ativo:e.target.checked}))}/><span className="text-sm font-medium">Regra ativa</span></label>
        <div className="md:col-span-3 flex justify-end"><button disabled={saving} className={clinicPrimaryButtonClass}>{saving?'Salvando...':'Salvar alçada'}</button></div>
      </form>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.alcadas || []} loading={loading} emptyTitle="Nenhuma alçada configurada" emptyDescription="A configuração inicial libera administradores do grupo; configure limites para outros perfis ou usuários." columns={[
        {key:'alvo',header:'Alvo',cell:r=>r.perfil_role ? 'Perfil: '+r.perfil_role : (r.profiles?.nome_completo || r.usuario_id)},
        {key:'unidade',header:'Escopo',cell:r=>r.unidades?.nome || 'Todas as unidades'},
        {key:'limite_valor',header:'Limite',cell:r=>money(r.limite_valor)},
        {key:'pode_aprovar',header:'Permissão',cell:r=><ClinicStatusBadge tone={r.ativo&&r.pode_aprovar?'emerald':'slate'}>{!r.ativo?'Inativa':r.pode_aprovar?'Pode aprovar':'Bloqueada'}</ClinicStatusBadge>},
        {key:'updated_at',header:'Atualizada em',cell:r=>date(r.updated_at)},
      ]} /></div>
    </section>}
    {tab === 'minimos' && profile?.role === 'admin_grupo' && <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-bold text-slate-900">Estoque mínimo por unidade</h2><p className="text-sm text-slate-600">Configure limites diferentes para cada unidade. Sem regra ativa, o sistema usa o mínimo definido no catálogo do produto.</p></div>
        <button type="button" onClick={() => setShowMinimo(v => !v)} className={clinicPrimaryButtonClass}><SlidersHorizontal className="h-4 w-4"/>{showMinimo ? 'Fechar configuração' : 'Configurar mínimo'}</button>
      </div>
      {showMinimo && <form onSubmit={salvarMinimo} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-3">
        <label><span className={labelClass}>Unidade *</span><select required className={fieldClass} value={minimo.unidadeId || unidadeAtual?.id || ''} onChange={e=>setMinimo(v=>({...v,unidadeId:e.target.value}))}><option value="">Selecione</option>{(dados?.unidades||[]).map(u=><option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
        <label><span className={labelClass}>Produto *</span><select required className={fieldClass} value={minimo.produtoId} onChange={e=>setMinimo(v=>({...v,produtoId:e.target.value}))}><option value="">Selecione</option>{(dados?.produtos||[]).filter(p=>p.ativo).map(p=><option key={p.id} value={p.id}>{p.sku} · {p.nome}</option>)}</select></label>
        <label><span className={labelClass}>Quantidade mínima *</span><input required type="number" min="0" step="0.001" className={fieldClass} value={minimo.estoqueMinimo} onChange={e=>setMinimo(v=>({...v,estoqueMinimo:e.target.value}))}/></label>
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2"><input type="checkbox" checked={minimo.ativo} onChange={e=>setMinimo(v=>({...v,ativo:e.target.checked}))}/><span className="text-sm font-medium">Regra ativa</span></label>
        <div className="md:col-span-2 flex justify-end"><button disabled={saving} className={clinicPrimaryButtonClass}>{saving?'Salvando...':'Salvar mínimo por unidade'}</button></div>
      </form>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><ClinicDataTable data={dados?.minimos || []} loading={loading} emptyTitle="Sem mínimos específicos" emptyDescription="O sistema usará o mínimo global do catálogo até você configurar uma unidade." columns={[
        {key:'unidade',header:'Unidade',cell:r=>r.unidades?.nome || '—'},
        {key:'produto',header:'Produto',cell:r=><div><div className="font-semibold">{r.clinica_estoque_produtos?.nome || r.produto_id}</div><div className="text-xs text-slate-500">{r.clinica_estoque_produtos?.sku || ''}</div></div>},
        {key:'estoque_minimo',header:'Mínimo',cell:r=>r.estoque_minimo},
        {key:'ativo',header:'Status',cell:r=><ClinicStatusBadge tone={r.ativo?'emerald':'slate'}>{r.ativo?'Ativo':'Inativo (fallback catálogo)'}</ClinicStatusBadge>},
        {key:'updated_at',header:'Atualizado',cell:r=>date(r.updated_at)},
      ]} /></div>
    </section>}
    {tab === 'alertas' && <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-bold text-slate-900">Alertas de estoque e validade</h2>
          <p className="text-sm text-slate-600">Os limites consideram a configuração ativa de cada unidade ou, na ausência dela, o mínimo global do catálogo.</p>
        </div>
        <button type="button" onClick={exportarAlertasCsv} className={clinicSecondaryButtonClass}><Download className="h-4 w-4"/>Exportar CSV</button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-amber-900"><AlertTriangle className="h-4 w-4"/>Estoque baixo</div><div className="mt-2 text-2xl font-bold text-amber-950">{baixoEstoque.length}</div></div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-rose-900"><AlertTriangle className="h-4 w-4"/>Lotes vencidos</div><div className="mt-2 text-2xl font-bold text-rose-950">{lotesVencidos.length}</div></div>
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-orange-900"><AlertTriangle className="h-4 w-4"/>Vencem em até 30 dias</div><div className="mt-2 text-2xl font-bold text-orange-950">{lotesAVencer.length}</div></div>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <ClinicDataTable data={baixoEstoque} loading={loading} emptyTitle="Nenhum item abaixo do mínimo" emptyDescription="Os saldos estão acima dos limites configurados." columns={[
          {key:'produto',header:'Produto',cell:r=><div><div className="font-semibold">{r.clinica_estoque_produtos?.nome || r.produto_id}</div><div className="text-xs text-slate-500">{r.unidades?.nome || '—'}</div></div>},
          {key:'quantidade',header:'Saldo',cell:r=>r.quantidade},
          {key:'minimo',header:'Mínimo',cell:r=>minimoEstoque(r)},
          {key:'lote',header:'Lote',cell:r=>r.lote || '—'},
          {key:'validade',header:'Validade',cell:r=>date(r.validade)},
        ]}/>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <ClinicDataTable data={lotesVencidos} loading={loading} emptyTitle="Nenhum lote vencido com saldo" emptyDescription="Não há lotes vencidos com quantidade disponível." columns={[
          {key:'produto',header:'Produto / unidade',cell:r=><div><div className="font-semibold">{r.clinica_estoque_produtos?.nome || r.produto_id}</div><div className="text-xs text-slate-500">{r.unidades?.nome || '—'}</div></div>},
          {key:'lote',header:'Lote',cell:r=>r.lote || '—'},
          {key:'validade',header:'Validade',cell:r=>date(r.validade)},
          {key:'quantidade',header:'Saldo',cell:r=>r.quantidade},
        ]}/>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <ClinicDataTable data={lotesAVencer} loading={loading} emptyTitle="Nenhum lote próximo do vencimento" emptyDescription="Não há lotes com saldo vencendo nos próximos 30 dias." columns={[
          {key:'produto',header:'Produto / unidade',cell:r=><div><div className="font-semibold">{r.clinica_estoque_produtos?.nome || r.produto_id}</div><div className="text-xs text-slate-500">{r.unidades?.nome || '—'}</div></div>},
          {key:'lote',header:'Lote',cell:r=>r.lote || '—'},
          {key:'validade',header:'Validade',cell:r=><span>{date(r.validade)} · {diasParaVencer(r.validade)} dias</span>},
          {key:'quantidade',header:'Saldo',cell:r=>r.quantidade},
        ]}/>
      </div>
    </section>}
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

