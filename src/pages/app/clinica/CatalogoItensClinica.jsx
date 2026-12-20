import { useCallback, useEffect, useMemo, useState } from 'react'
import { Archive, Check, ClipboardList, Pencil, Plus, Search, Tags, X } from 'lucide-react'
import { ProntuarioClinicoIcon as BookOpen, EstoqueClinicoIcon as Boxes, CatalogoClinicoIcon as Package, AtendimentoClinicoIcon as Stethoscope } from '../../../components/layout/MedSyncCoreIcons'
import { GuiaAutorizadaIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
import { useTenant } from '../../../contexts/TenantContext'
import { useAuth } from '../../../contexts/AuthContext'
import { supabase } from '../../../lib/supabase/client'
import { notify } from '../../../lib/notify'
import { swalConfirm } from '../../../lib/swal'
import { ClinicMetricCard, ClinicPage, ClinicPageHeader } from '../../../components/clinica/ClinicUI'
import { ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import { exigeUnidadeTiss60, normalizarUnidadeClinica, opcoesUnidadeClinica, rotuloUnidadeClinica } from '../../../utils/clinicaDadosDespesa'

const TIPOS = [
  ['material', 'Material / consumo'], ['medicamento', 'Medicamento'], ['diaria', 'Diária'],
  ['taxa', 'Taxa / aluguel'], ['procedimento', 'Procedimento'], ['honorario', 'Honorário profissional'],
  ['exame', 'Exame / SADT'], ['pacote', 'Pacote / conjunto'], ['opme', 'OPME'],
  ['gas_medicinal', 'Gás medicinal'], ['servico', 'Serviço'], ['outro', 'Outro'],
]
const exigeUnidadeMedidaTiss = tipo => ['material','medicamento','opme'].includes(tipo)
const exigeTissCampo = (campo, item) => campo === 'unidade_medida' ? exigeUnidadeMedidaTiss(item.tipo_item) : exigeUnidadeTiss60(item.tipo_item, item.tabela_tuss)
const blankItem = (tenantId, unidadeId) => ({
  tenant_id: tenantId, unidade_id: unidadeId || '', tipo_item: 'material', codigo_interno: '', nome: '',
  nome_reduzido: '', descricao: '', especificacao_tecnica: '', sinonimos: [], grupo_id: '', subgrupo_id: '',
  marca: '', fabricante: '', modelo_referencia: '', apresentacao: '', principio_ativo: '', concentracao: '',
  forma_farmaceutica: '', via_administracao: '', registro_anvisa: '', autorizacao_funcionamento: '', controlado_anvisa: false, classe_terapeutica: '',
  codigo_barras_ean: '', codigo_tuss: '', tabela_tuss: '', codigo_cbhpm: '', codigo_sigtap: '', codigo_simpro: '',
  codigo_brasindice: '', codigo_proprio_operadora: '', codigo_cnes_servico: '', codigo_ncm: '', codigo_cest: '',
  cfop_padrao: '', cst_icms: '', csosn: '', cst_pis: '', cst_cofins: '', cst_ipi: '', aliquota_icms: '',
  aliquota_iss: '', aliquota_pis: '', aliquota_cofins: '', aliquota_ipi: '', unidade_medida: '036',
  unidade_cobranca: '036', fator_conversao: '1', quantidade_embalagem: '', controla_estoque: false,
  controla_lote: false, controla_validade: false, estoque_minimo: '0', estoque_maximo: '',
  exige_rastreabilidade: false, exige_lote: false, exige_validade: false, exige_prescricao: false,
  exige_autorizacao: false, exige_laudo: false, exige_anvisa: false, exige_profissional_executante: false,
  exige_conselho_profissional: false, exige_cid: false, permite_fracionamento: false,
  permite_cobranca_parcial: false, permite_repeticao: true, requer_preparo: '', instrucoes_uso: '',
  instrucoes_cobranca: '', tempo_estimado_minutos: '', quantidade_ch: '', quantidade_uco: '', porte: '',
  porte_anestesico: '', grau_participacao: '', percentual_repasse_padrao: '', valor_custo: '0',
  valor_venda: '0', valor_referencia: '', valor_honorario: '', valor_filme: '', valor_taxa: '',
  moeda: 'BRL', tributacao_natureza: '', centro_custo: '', conta_contabil: '',
  fornecedor_preferencial_id: '', estoque_produto_id: '', tabela_precificacao_id: '',
  ativo: true, bloqueado_cobranca: false, motivo_bloqueio: '', vigencia_inicio: '', vigencia_fim: '',
})
const BOOL_FIELDS = new Set([
  'controlado_anvisa','controla_estoque','controla_lote','controla_validade','exige_rastreabilidade','exige_lote',
  'exige_validade','exige_prescricao','exige_autorizacao','exige_laudo','exige_anvisa','exige_profissional_executante',
  'exige_conselho_profissional','exige_cid','permite_fracionamento','permite_cobranca_parcial','permite_repeticao',
  'ativo','bloqueado_cobranca',
])
const NUM_FIELDS = new Set([
  'fator_conversao','quantidade_embalagem','estoque_minimo','estoque_maximo','aliquota_icms','aliquota_iss',
  'aliquota_pis','aliquota_cofins','aliquota_ipi','tempo_estimado_minutos','quantidade_ch','quantidade_uco',
  'percentual_repasse_padrao','valor_custo','valor_venda','valor_referencia','valor_honorario','valor_filme','valor_taxa',
])
const SECTIONS = [
  { title: 'Identificação e classificação', icon: Tags, fields: [
    ['codigo_interno','Código interno'],['nome','Nome do item','required'],['nome_reduzido','Nome reduzido'],
    ['tipo_item','Tipo'],['grupo_id','Grupo'],['subgrupo_id','Subgrupo'],['unidade_id','Unidade da clínica'],
    ['descricao','Descrição'],['especificacao_tecnica','Especificação técnica'],['sinonimos','Sinônimos (separados por vírgula)'],
    ['ativo','Item ativo'],['vigencia_inicio','Início da vigência'],['vigencia_fim','Fim da vigência'],
  ]},
  { title: 'Fabricante, apresentação e medicamento', icon: Package, fields: [
    ['marca','Marca'],['fabricante','Fabricante'],['modelo_referencia','Modelo / referência'],['apresentacao','Apresentação'],
    ['principio_ativo','Princípio ativo'],['concentracao','Concentração'],['forma_farmaceutica','Forma farmacêutica'],
    ['via_administracao','Via de administração'],['registro_anvisa','Registro ANVISA'],['autorizacao_funcionamento','Autorização de funcionamento (AFE)'],['controlado_anvisa','Medicamento controlado'],
    ['classe_terapeutica','Classe terapêutica'],['exige_anvisa','Exige registro ANVISA'],
  ]},
  { title: 'Códigos e tabelas', icon: BookOpen, fields: [
    ['codigo_barras_ean','Código de barras EAN'],['tabela_tuss','Tabela TUSS'],['codigo_tuss','Código TUSS'],
    ['codigo_cbhpm','Código CBHPM'],['codigo_sigtap','Código SIGTAP'],['codigo_simpro','Código SIMPRO'],
    ['codigo_brasindice','Código Brasíndice'],['codigo_proprio_operadora','Código da operadora'],
    ['codigo_cnes_servico','Código CNES / serviço'],['tabela_precificacao_id','Tabela de precificação'],
  ]},
  { title: 'Unidades, conversão e estoque', icon: Boxes, fields: [
    ['unidade_medida','Unidade de medida (TUSS 60)'],['unidade_cobranca','Unidade de cobrança (TUSS 60)'],['fator_conversao','Fator de conversão'],
    ['quantidade_embalagem','Quantidade por embalagem'],['controla_estoque','Controla estoque'],
    ['controla_lote','Controla lote'],['controla_validade','Controla validade'],['estoque_minimo','Estoque mínimo'],
    ['estoque_maximo','Estoque máximo'],['exige_rastreabilidade','Exige rastreabilidade'],['exige_lote','Lote obrigatório'],
    ['exige_validade','Validade obrigatória'],['permite_fracionamento','Permite fracionamento'],
    ['estoque_produto_id','Produto de estoque vinculado'],
  ]},
  { title: 'Faturamento e requisitos clínicos', icon: Stethoscope, fields: [
    ['exige_prescricao','Exige prescrição'],['exige_autorizacao','Exige autorização'],
    ['exige_laudo','Exige laudo'],['exige_profissional_executante','Exige profissional executante'],
    ['exige_conselho_profissional','Exige conselho profissional'],['exige_cid','Exige CID/diagnóstico'],
    ['permite_cobranca_parcial','Permite cobrança parcial'],['permite_repeticao','Permite repetição'],
    ['tempo_estimado_minutos','Tempo estimado (minutos)'],['requer_preparo','Preparo / requisitos'],
    ['instrucoes_uso','Instruções de uso'],['instrucoes_cobranca','Regras e instruções de cobrança'],
    ['bloqueado_cobranca','Bloqueado para cobrança'],['motivo_bloqueio','Motivo do bloqueio'],
  ]},
  { title: 'Honorários, portes e componentes', icon: ClipboardList, fields: [
    ['quantidade_ch','Quantidade CH'],['quantidade_uco','Quantidade UCO'],['porte','Porte profissional'],
    ['porte_anestesico','Porte anestésico'],['grau_participacao','Grau de participação'],
    ['percentual_repasse_padrao','Repasse padrão (%)'],['valor_honorario','Valor de honorário'],
    ['valor_filme','Valor de filme'],['valor_taxa','Valor de taxa / componente'],
  ]},
  { title: 'Preços, tributação e contabilidade', icon: ShieldCheck, fields: [
    ['valor_custo','Custo unitário'],['valor_venda','Preço de venda / cobrança'],['valor_referencia','Valor de referência'],
    ['moeda','Moeda'],['codigo_ncm','NCM'],['codigo_cest','CEST'],['cfop_padrao','CFOP padrão'],
    ['cst_icms','CST ICMS'],['csosn','CSOSN'],['cst_pis','CST PIS'],['cst_cofins','CST COFINS'],['cst_ipi','CST IPI'],
    ['aliquota_icms','Alíquota ICMS (%)'],['aliquota_iss','Alíquota ISS (%)'],['aliquota_pis','Alíquota PIS (%)'],
    ['aliquota_cofins','Alíquota COFINS (%)'],['aliquota_ipi','Alíquota IPI (%)'],['tributacao_natureza','Natureza tributária'],
    ['centro_custo','Centro de custo'],['conta_contabil','Conta contábil'],['fornecedor_preferencial_id','Fornecedor preferencial'],
  ]},
]
const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100'
const labelClass = 'mb-1 block text-xs font-semibold text-slate-600'

function normalizarItem(item, tenantId, unidadeId) {
  const out = { ...item, tenant_id: tenantId, unidade_id: item.unidade_id || unidadeId || null }
  for (const campo of ['unidade_medida','unidade_cobranca']) {
    const unidade = normalizarUnidadeClinica(item[campo], exigeTissCampo(campo, item))
    if (!unidade) throw new Error('Selecione uma unidade válida para ' + (campo === 'unidade_medida' ? 'medida' : 'cobrança') + ' do item.')
    out[campo] = unidade
  }
  delete out.id
  // AFE é informação regulatória do catálogo, armazenada no metadata já
  // existente para preservar compatibilidade com cadastros anteriores.
  out.metadata = { ...(item.metadata || {}) }
  const afe = String(item.autorizacao_funcionamento || '').trim()
  if (afe) out.metadata.autorizacao_funcionamento = afe
  else delete out.metadata.autorizacao_funcionamento
  delete out.autorizacao_funcionamento
  delete out.created_at
  delete out.updated_at
  for (const key of Object.keys(out)) {
    if (out[key] === '') out[key] = null
    if (BOOL_FIELDS.has(key)) out[key] = Boolean(item[key])
    if (NUM_FIELDS.has(key)) out[key] = item[key] === '' || item[key] == null ? (['valor_custo','valor_venda','estoque_minimo','fator_conversao'].includes(key) ? 0 : null) : Number(item[key])
  }
  out.grupo_id = item.grupo_id || null
  out.subgrupo_id = item.subgrupo_id || null
  out.fornecedor_preferencial_id = item.fornecedor_preferencial_id || null
  out.estoque_produto_id = item.estoque_produto_id || null
  out.tabela_precificacao_id = item.tabela_precificacao_id || null
  out.sinonimos = Array.isArray(item.sinonimos) ? item.sinonimos : String(item.sinonimos || '').split(',').map(s => s.trim()).filter(Boolean)
  return out
}

export default function CatalogoItensClinica() {
  const { tenantAtual, unidadeAtual, unidades = [] } = useTenant()
  const { profile } = useAuth()
  const tenantId = tenantAtual?.id || profile?.tenant_id
  const [tab, setTab] = useState('itens')
  const [busca, setBusca] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState('')
  const [itens, setItens] = useState([])
  const [grupos, setGrupos] = useState([])
  const [subgrupos, setSubgrupos] = useState([])
  const [fornecedores, setFornecedores] = useState([])
  const [estoqueProdutos, setEstoqueProdutos] = useState([])
  const [tabelas, setTabelas] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editandoId, setEditandoId] = useState(null)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [form, setForm] = useState(() => blankItem(tenantId, unidadeAtual?.id))
  const [grupoForm, setGrupoForm] = useState({ codigo: '', nome: '', descricao: '', tipo_item: '', ordem: 0 })
  const [subgrupoForm, setSubgrupoForm] = useState({ grupo_id: '', codigo: '', nome: '', descricao: '', ordem: 0 })
  const [editGrupoId, setEditGrupoId] = useState(null)
  const [editSubgrupoId, setEditSubgrupoId] = useState(null)

  const carregar = useCallback(async () => {
    if (!tenantId) return
    setLoading(true)
    try {
      const [i,g,sg,f,ep,tp] = await Promise.all([
        supabase.from('clinica_itens_catalogo').select('*').eq('tenant_id',tenantId).order('nome').limit(2000),
        supabase.from('clinica_itens_grupos').select('*').eq('tenant_id',tenantId).order('ordem').order('nome'),
        supabase.from('clinica_itens_subgrupos').select('*').eq('tenant_id',tenantId).order('nome'),
        supabase.from('clinica_fornecedores').select('id,razao_social,nome_fantasia,ativo').eq('tenant_id',tenantId).eq('ativo',true).order('razao_social'),
        supabase.from('clinica_estoque_produtos').select('id,nome,sku,ativo').eq('tenant_id',tenantId).eq('ativo',true).order('nome'),
        supabase.from('clinica_tabelas_precificacao').select('id,nome,tipo,status').eq('tenant_id',tenantId).order('nome'),
      ])
      for (const res of [i,g,sg,f,ep,tp]) if (res.error) throw res.error
      setItens(i.data || []); setGrupos(g.data || []); setSubgrupos(sg.data || [])
      setFornecedores(f.data || []); setEstoqueProdutos(ep.data || []); setTabelas(tp.data || [])
    } catch (error) { notify.error(error.message || 'Não foi possível carregar o catálogo de itens.') }
    finally { setLoading(false) }
  }, [tenantId])

  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => { if (!mostrarForm) setForm(blankItem(tenantId, unidadeAtual?.id)) }, [tenantId, unidadeAtual?.id, mostrarForm])

  const filtrados = useMemo(() => {
    const q = busca.trim().toLocaleLowerCase('pt-BR')
    return itens.filter(item => (!tipoFiltro || item.tipo_item === tipoFiltro) &&
      (!q || [item.codigo_interno,item.nome,item.nome_reduzido,item.descricao,item.codigo_tuss,item.codigo_barras_ean,item.principio_ativo,item.fabricante]
        .some(v => String(v || '').toLocaleLowerCase('pt-BR').includes(q))))
  }, [itens,busca,tipoFiltro])
  const ativos = itens.filter(i => i.ativo).length
  const comTuss = itens.filter(i => i.codigo_tuss).length
  const estoqueControlado = itens.filter(i => i.controla_estoque).length

  function novoItem() {
    setEditandoId(null); setForm(blankItem(tenantId, unidadeAtual?.id)); setMostrarForm(true)
  }
  function editarItem(item) {
    setEditandoId(item.id)
    setForm({ ...blankItem(tenantId, unidadeAtual?.id), ...item, grupo_id: item.grupo_id || '', subgrupo_id: item.subgrupo_id || '',
      unidade_id: item.unidade_id || '', fornecedor_preferencial_id: item.fornecedor_preferencial_id || '',
      estoque_produto_id: item.estoque_produto_id || '', tabela_precificacao_id: item.tabela_precificacao_id || '',
      autorizacao_funcionamento: item.metadata?.autorizacao_funcionamento || '',
      unidade_medida: normalizarUnidadeClinica(item.unidade_medida),
      unidade_cobranca: normalizarUnidadeClinica(item.unidade_cobranca),
      sinonimos: (item.sinonimos || []).join(', '), vigencia_inicio: item.vigencia_inicio || '', vigencia_fim: item.vigencia_fim || '' })
    setMostrarForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function mudar(campo, valor) {
    setForm(current => ({ ...current, [campo]: valor, ...(campo === 'grupo_id' ? { subgrupo_id: '' } : {}) }))
  }
  async function salvarItem(event) {
    event.preventDefault()
    if (!tenantId) return notify.error('Organização não identificada.')
    if (!String(form.nome || '').trim()) return notify.error('Informe o nome do item.')
    if (form.subgrupo_id && !subgrupos.some(s => s.id === form.subgrupo_id && s.grupo_id === form.grupo_id)) return notify.error('O subgrupo não pertence ao grupo selecionado.')
    setSaving(true)
    try {
      const payload = normalizarItem(form, tenantId, unidadeAtual?.id)
      payload.updated_by = profile?.id || null
      if (!editandoId) payload.created_by = profile?.id || null
      const result = editandoId
        ? await supabase.from('clinica_itens_catalogo').update(payload).eq('id',editandoId).eq('tenant_id',tenantId).select('id').single()
        : await supabase.from('clinica_itens_catalogo').insert(payload).select('id').single()
      if (result.error) throw result.error
      notify.success(editandoId ? 'Item atualizado.' : 'Item cadastrado.')
      setMostrarForm(false); setEditandoId(null); await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao salvar item.') }
    finally { setSaving(false) }
  }
  async function salvarGrupo(event) {
    event.preventDefault()
    if (!tenantId || !grupoForm.nome.trim()) return notify.error('Informe o nome do grupo.')
    setSaving(true)
    try {
      const payload = { ...grupoForm, tenant_id: tenantId, tipo_item: grupoForm.tipo_item || null, updated_by: profile?.id || null }
      const result = editGrupoId
        ? await supabase.from('clinica_itens_grupos').update(payload).eq('tenant_id',tenantId).eq('id',editGrupoId)
        : await supabase.from('clinica_itens_grupos').insert({ ...payload, created_by: profile?.id || null })
      if (result.error) throw result.error
      notify.success(editGrupoId ? 'Grupo atualizado.' : 'Grupo cadastrado.')
      setGrupoForm({ codigo: '', nome: '', descricao: '', tipo_item: '', ordem: 0 }); setEditGrupoId(null); await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao salvar grupo.') }
    finally { setSaving(false) }
  }
  async function salvarSubgrupo(event) {
    event.preventDefault()
    if (!tenantId || !subgrupoForm.nome.trim() || !subgrupoForm.grupo_id) return notify.error('Informe o grupo e o nome do subgrupo.')
    setSaving(true)
    try {
      const payload = { ...subgrupoForm, tenant_id: tenantId, ordem: Number(subgrupoForm.ordem || 0), updated_by: profile?.id || null }
      const result = editSubgrupoId
        ? await supabase.from('clinica_itens_subgrupos').update(payload).eq('tenant_id',tenantId).eq('id',editSubgrupoId)
        : await supabase.from('clinica_itens_subgrupos').insert({ ...payload, created_by: profile?.id || null })
      if (result.error) throw result.error
      notify.success(editSubgrupoId ? 'Subgrupo atualizado.' : 'Subgrupo cadastrado.')
      setSubgrupoForm({ grupo_id: '', codigo: '', nome: '', descricao: '', ordem: 0 }); setEditSubgrupoId(null); await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao salvar subgrupo.') }
    finally { setSaving(false) }
  }
  async function desativarItem(item) {
    const confirmado = await swalConfirm({ title: 'Desativar item?', text: 'O histórico e os vínculos financeiros serão preservados.', confirmText: 'Desativar', cancelText: 'Manter ativo', icon: 'warning', danger: true })
    if (!confirmado) return
    try {
      const { error } = await supabase.from('clinica_itens_catalogo').update({ ativo: false, updated_by: profile?.id || null }).eq('id',item.id).eq('tenant_id',tenantId)
      if (error) throw error
      notify.success('Item desativado; histórico preservado.'); await carregar()
    } catch (error) { notify.error(error.message || 'Não foi possível desativar o item.') }
  }
  async function toggleAtivoGrupo(grupo) {
    const { error } = await supabase.from('clinica_itens_grupos').update({ ativo: !grupo.ativo, updated_by: profile?.id || null }).eq('id',grupo.id).eq('tenant_id',tenantId)
    if (error) notify.error(error.message || 'Não foi possível atualizar grupo.')
    else await carregar()
  }
  async function toggleAtivoSubgrupo(subgrupo) {
    const { error } = await supabase.from('clinica_itens_subgrupos').update({ ativo: !subgrupo.ativo, updated_by: profile?.id || null }).eq('id',subgrupo.id).eq('tenant_id',tenantId)
    if (error) notify.error(error.message || 'Não foi possível atualizar subgrupo.')
    else await carregar()
  }

  const tipoLabel = tipo => TIPOS.find(t => t[0] === tipo)?.[1] || tipo || '—'
  const grupoLabel = id => grupos.find(g => g.id === id)?.nome || '—'
  const subgrupoLabel = id => subgrupos.find(g => g.id === id)?.nome || '—'

  function renderField([key,label,required]) {
    const value = form[key] ?? ''
    const isBool = BOOL_FIELDS.has(key)
    const campoUnidade = key === 'unidade_medida' || key === 'unidade_cobranca'
    const exigirTiss = campoUnidade && exigeTissCampo(key, form)
    const options = key === 'tipo_item' ? TIPOS : key === 'grupo_id' ? grupos.filter(g => g.ativo).map(g => [g.id,g.nome])
      : key === 'subgrupo_id' ? subgrupos.filter(s => s.ativo && s.grupo_id === form.grupo_id).map(s => [s.id,s.nome])
      : key === 'unidade_id' ? unidades.map(u => [u.id,u.nome])
      : campoUnidade ? opcoesUnidadeClinica({ exigirTiss, valorLegado: value })
      : key === 'fornecedor_preferencial_id' ? fornecedores.map(f => [f.id,f.nome_fantasia || f.razao_social])
      : key === 'estoque_produto_id' ? estoqueProdutos.map(p => [p.id, (p.sku ? p.sku + ' · ' : '') + p.nome])
      : key === 'tabela_precificacao_id' ? tabelas.map(t => [t.id,t.nome])
      : null
    const selectField = Boolean(options)
    const wide = ['descricao','especificacao_tecnica','sinonimos','requer_preparo','instrucoes_uso','instrucoes_cobranca','motivo_bloqueio'].includes(key)
    return <div key={key} className={wide ? 'sm:col-span-2 xl:col-span-3' : ''}>
      <label className={labelClass} htmlFor={'catalogo-' + key}>{label}{required ? ' *' : ''}</label>
      {isBool ? <label className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
        <input id={'catalogo-' + key} type="checkbox" checked={Boolean(value)} onChange={e=>mudar(key,e.target.checked)} className="h-4 w-4 rounded border-slate-300"/>
        <span>{value ? 'Sim' : 'Não'}</span>
      </label> : selectField ? <select id={'catalogo-' + key} className={inputClass} value={value} required={required==='required' || campoUnidade} onChange={e=>mudar(key,e.target.value)}>
        <option value="">— Selecione —</option>{options.map(([v,l])=><option key={v} value={v}>{l}</option>)}
      </select> : ['descricao','especificacao_tecnica','sinonimos','requer_preparo','instrucoes_uso','instrucoes_cobranca','motivo_bloqueio'].includes(key) ? <textarea id={'catalogo-' + key} className={inputClass} rows={2} value={Array.isArray(value)?value.join(', '):value} onChange={e=>mudar(key,e.target.value)}/> :
        <input id={'catalogo-' + key} className={inputClass} type={NUM_FIELDS.has(key)?'number':['vigencia_inicio','vigencia_fim'].includes(key)?'date':'text'}
          step={NUM_FIELDS.has(key)?'any':undefined} min={NUM_FIELDS.has(key)?'0':undefined} value={value}
          required={required==='required'} onChange={e=>mudar(key,e.target.value)}/>}
      {campoUnidade && exigirTiss && value && !normalizarUnidadeClinica(value, true) && <p className="mt-1 text-xs text-amber-700">Unidade legada sem equivalência inequívoca. Selecione o código TUSS 60 correto.</p>}
    </div>
  }

  return <ClinicPage>
    <ClinicPageHeader title="Cadastro de Itens da Clínica" description="Cadastro mestre único para materiais, medicamentos, diárias, taxas, procedimentos, honorários, exames, OPME, gases medicinais e serviços. Integra classificação, estoque, faturamento e precificação." icon={Package} eyebrow="Clínica › Cadastros mestres"/>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <ClinicMetricCard label="Itens cadastrados" value={itens.length} hint="Todos os tipos de item" icon={Package} tone="sky"/>
      <ClinicMetricCard label="Ativos" value={ativos} hint="Disponíveis para seleção" icon={Check} tone="emerald"/>
      <ClinicMetricCard label="Com código TUSS" value={comTuss} hint="Vinculados à codificação TISS" icon={BookOpen} tone="violet"/>
      <ClinicMetricCard label="Controlam estoque" value={estoqueControlado} hint="Materiais, medicamentos e OPME" icon={Boxes} tone="amber"/>
    </section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-4">
        <ClinicTabs value={tab} onChange={v=>{setTab(v);setMostrarForm(false)}} items={[
          {value:'itens',label:'Itens',count:itens.length},{value:'grupos',label:'Grupos',count:grupos.length},{value:'subgrupos',label:'Subgrupos',count:subgrupos.length}
        ]}/>
      </div>
      {tab==='itens' && <div className="space-y-4 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <div><label className={labelClass}>Buscar item</label><div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400"/><input className={inputClass+' pl-9'} value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Nome, código, TUSS, EAN, princípio ativo…"/></div></div>
            <div><label className={labelClass}>Tipo de item</label><select className={inputClass} value={tipoFiltro} onChange={e=>setTipoFiltro(e.target.value)}><option value="">Todos os tipos</option>{TIPOS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
          </div>
          <button type="button" onClick={novoItem} className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"><Plus className="h-4 w-4"/>Novo item</button>
        </div>
        {mostrarForm && <form onSubmit={salvarItem} className="space-y-5 rounded-xl border border-sky-200 bg-sky-50/40 p-4">
          <div className="flex items-start justify-between gap-3"><div><h2 className="font-bold text-slate-900">{editandoId?'Editar item':'Novo item do catálogo'}</h2><p className="mt-1 text-xs text-slate-600">Campos específicos podem ficar em branco quando não se aplicarem ao tipo cadastrado.</p></div><button type="button" onClick={()=>setMostrarForm(false)} className="rounded-lg p-2 hover:bg-white" aria-label="Fechar"><X className="h-4 w-4"/></button></div>
          {SECTIONS.map(section=>{const Icon=section.icon;return <fieldset key={section.title} className="rounded-xl border border-slate-200 bg-white p-4"><legend className="px-2"><span className="inline-flex items-center gap-2 text-sm font-bold text-slate-800"><Icon className="h-4 w-4 text-sky-700"/>{section.title}</span></legend><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{section.fields.map(renderField)}</div></fieldset>})}
          <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>setMostrarForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cancelar</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving?'Salvando…':<><Check className="h-4 w-4"/>Salvar item</>}</button></div>
        </form>}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-[1000px] w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{['Código','Item','Tipo','Grupo / subgrupo','Códigos','Preço','Estoque','Situação','Ações'].map(h=><th key={h} className="px-3 py-3 font-semibold">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">
            {filtrados.map(item=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 font-mono text-xs">{item.codigo_interno||'—'}</td><td className="px-3 py-3"><div className="font-semibold text-slate-900">{item.nome}</div><div className="max-w-[280px] truncate text-xs text-slate-500">{item.descricao||item.principio_ativo||item.fabricante||'Sem descrição'}</div></td><td className="px-3 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{tipoLabel(item.tipo_item)}</span></td><td className="px-3 py-3 text-xs">{grupoLabel(item.grupo_id)}<div className="text-slate-500">{subgrupoLabel(item.subgrupo_id)}</div></td><td className="px-3 py-3 text-xs">{item.codigo_tuss?<div>TUSS: {item.codigo_tuss}</div>:null}{item.codigo_barras_ean?<div>EAN: {item.codigo_barras_ean}</div>:null}{!item.codigo_tuss&&!item.codigo_barras_ean?'—':null}</td><td className="px-3 py-3 tabular-nums">{Number(item.valor_venda||0).toLocaleString('pt-BR',{style:'currency',currency:item.moeda||'BRL'})}</td><td className="px-3 py-3 text-xs">{item.controla_estoque?'Controlado':'Não controlado'}<div className="text-slate-500">{rotuloUnidadeClinica(item.unidade_medida)}</div><div className="text-slate-500">Cobrança: {rotuloUnidadeClinica(item.unidade_cobranca)||'—'}</div></td><td className="px-3 py-3"><span className={'rounded-full px-2 py-1 text-xs '+(item.ativo?'bg-emerald-50 text-emerald-700':'bg-slate-100 text-slate-500')}>{item.ativo?'Ativo':'Inativo'}</span>{item.bloqueado_cobranca?<div className="mt-1 text-xs text-rose-600">Cobrança bloqueada</div>:null}</td><td className="px-3 py-3"><div className="flex gap-1"><button type="button" onClick={()=>editarItem(item)} className="rounded-lg border border-slate-200 p-2 hover:bg-slate-100" title="Editar"><Pencil className="h-4 w-4"/></button>{item.ativo&&<button type="button" onClick={()=>desativarItem(item)} className="rounded-lg border border-slate-200 p-2 text-rose-600 hover:bg-rose-50" title="Desativar"><Archive className="h-4 w-4"/></button>}</div></td></tr>)}
            {!filtrados.length&&<tr><td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">{loading?'Carregando catálogo…':'Nenhum item encontrado. Cadastre o primeiro item ou ajuste a busca.'}</td></tr>}
          </tbody></table>
        </div>
      </div>}
      {tab==='grupos' && <div className="grid gap-4 p-4 xl:grid-cols-[360px_1fr]">
        <form onSubmit={salvarGrupo} className="space-y-3 rounded-xl border border-slate-200 p-4"><h2 className="font-bold">{editGrupoId?'Editar grupo':'Novo grupo'}</h2><div><label className={labelClass}>Código</label><input className={inputClass} value={grupoForm.codigo} onChange={e=>setGrupoForm({...grupoForm,codigo:e.target.value})}/></div><div><label className={labelClass}>Nome *</label><input required className={inputClass} value={grupoForm.nome} onChange={e=>setGrupoForm({...grupoForm,nome:e.target.value})}/></div><div><label className={labelClass}>Tipo de item (opcional)</label><select className={inputClass} value={grupoForm.tipo_item} onChange={e=>setGrupoForm({...grupoForm,tipo_item:e.target.value})}><option value="">Todos os tipos</option>{TIPOS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div><div><label className={labelClass}>Descrição</label><textarea className={inputClass} rows={2} value={grupoForm.descricao} onChange={e=>setGrupoForm({...grupoForm,descricao:e.target.value})}/></div><div><label className={labelClass}>Ordem</label><input className={inputClass} type="number" value={grupoForm.ordem} onChange={e=>setGrupoForm({...grupoForm,ordem:e.target.value})}/></div><button disabled={saving} className="w-full rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white">{editGrupoId?'Salvar alterações':'Cadastrar grupo'}</button>{editGrupoId&&<button type="button" onClick={()=>{setEditGrupoId(null);setGrupoForm({codigo:'',nome:'',descricao:'',tipo_item:'',ordem:0})}} className="w-full rounded-lg border px-4 py-2 text-sm">Cancelar edição</button>}</form>
        <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-3">Código</th><th className="px-3 py-3">Grupo</th><th className="px-3 py-3">Tipo</th><th className="px-3 py-3">Itens</th><th className="px-3 py-3">Situação</th><th className="px-3 py-3">Ações</th></tr></thead><tbody className="divide-y">{grupos.map(g=><tr key={g.id}><td className="px-3 py-3">{g.codigo||'—'}</td><td className="px-3 py-3"><div className="font-semibold">{g.nome}</div><div className="text-xs text-slate-500">{g.descricao}</div></td><td className="px-3 py-3">{g.tipo_item?tipoLabel(g.tipo_item):'Geral'}</td><td className="px-3 py-3">{itens.filter(i=>i.grupo_id===g.id).length}</td><td className="px-3 py-3">{g.ativo?'Ativo':'Inativo'}</td><td className="px-3 py-3"><div className="flex gap-2"><button type="button" onClick={()=>{setEditGrupoId(g.id);setGrupoForm({codigo:g.codigo||'',nome:g.nome,descricao:g.descricao||'',tipo_item:g.tipo_item||'',ordem:g.ordem||0})}} className="rounded border p-2" title="Editar"><Pencil className="h-4 w-4"/></button><button type="button" onClick={()=>void toggleAtivoGrupo(g)} className="rounded border p-2" title={g.ativo?'Desativar':'Ativar'}><Archive className="h-4 w-4"/></button></div></td></tr>)}</tbody></table></div>
      </div>}
      {tab==='subgrupos' && <div className="grid gap-4 p-4 xl:grid-cols-[360px_1fr]">
        <form onSubmit={salvarSubgrupo} className="space-y-3 rounded-xl border border-slate-200 p-4"><h2 className="font-bold">{editSubgrupoId?'Editar subgrupo':'Novo subgrupo'}</h2><div><label className={labelClass}>Grupo *</label><select required className={inputClass} value={subgrupoForm.grupo_id} onChange={e=>setSubgrupoForm({...subgrupoForm,grupo_id:e.target.value})}><option value="">Selecione</option>{grupos.filter(g=>g.ativo).map(g=><option key={g.id} value={g.id}>{g.nome}</option>)}</select></div><div><label className={labelClass}>Código</label><input className={inputClass} value={subgrupoForm.codigo} onChange={e=>setSubgrupoForm({...subgrupoForm,codigo:e.target.value})}/></div><div><label className={labelClass}>Nome *</label><input required className={inputClass} value={subgrupoForm.nome} onChange={e=>setSubgrupoForm({...subgrupoForm,nome:e.target.value})}/></div><div><label className={labelClass}>Descrição</label><textarea className={inputClass} rows={2} value={subgrupoForm.descricao} onChange={e=>setSubgrupoForm({...subgrupoForm,descricao:e.target.value})}/></div><div><label className={labelClass}>Ordem</label><input className={inputClass} type="number" value={subgrupoForm.ordem} onChange={e=>setSubgrupoForm({...subgrupoForm,ordem:e.target.value})}/></div><button disabled={saving} className="w-full rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white">{editSubgrupoId?'Salvar alterações':'Cadastrar subgrupo'}</button>{editSubgrupoId&&<button type="button" onClick={()=>{setEditSubgrupoId(null);setSubgrupoForm({grupo_id:'',codigo:'',nome:'',descricao:'',ordem:0})}} className="w-full rounded-lg border px-4 py-2 text-sm">Cancelar edição</button>}</form>
        <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-3">Código</th><th className="px-3 py-3">Subgrupo</th><th className="px-3 py-3">Grupo</th><th className="px-3 py-3">Itens</th><th className="px-3 py-3">Situação</th><th className="px-3 py-3">Ações</th></tr></thead><tbody className="divide-y">{subgrupos.map(s=><tr key={s.id}><td className="px-3 py-3">{s.codigo||'—'}</td><td className="px-3 py-3"><div className="font-semibold">{s.nome}</div><div className="text-xs text-slate-500">{s.descricao}</div></td><td className="px-3 py-3">{grupoLabel(s.grupo_id)}</td><td className="px-3 py-3">{itens.filter(i=>i.subgrupo_id===s.id).length}</td><td className="px-3 py-3">{s.ativo?'Ativo':'Inativo'}</td><td className="px-3 py-3"><div className="flex gap-2"><button type="button" onClick={()=>{setEditSubgrupoId(s.id);setSubgrupoForm({grupo_id:s.grupo_id,codigo:s.codigo||'',nome:s.nome,descricao:s.descricao||'',ordem:s.ordem||0})}} className="rounded border p-2" title="Editar"><Pencil className="h-4 w-4"/></button><button type="button" onClick={()=>void toggleAtivoSubgrupo(s)} className="rounded border p-2" title={s.ativo?'Desativar':'Ativar'}><Archive className="h-4 w-4"/></button></div></td></tr>)}</tbody></table></div>
      </div>}
    </section>
  </ClinicPage>
}
