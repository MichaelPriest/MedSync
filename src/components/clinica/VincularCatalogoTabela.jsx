import { useEffect, useMemo, useState } from 'react'
import { Link2, Loader2 } from 'lucide-react'
import { ClinicModal } from './ClinicOverlay'
import { ClinicFormField, ClinicFormGrid, ClinicSearch, ClinicStatusBadge, clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass } from './ClinicUI'
import { listarCatalogoParaTabelaClinica, vincularItensCatalogoTabelaClinica } from '../../services/clinicaContratosService'
import { calcularPrecoCatalogo, prepararVinculoCatalogo, valorVinculoCatalogo, tabelaReferencialCatalogo, prepararImportacaoPrecosCatalogo, dataCivilPrecificacaoClinica } from '../../utils/clinicaVinculoCatalogo'

import { rotuloUnidadeClinica } from '../../utils/clinicaDadosDespesa'

const normalizar = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const hoje = dataCivilPrecificacaoClinica
const dinheiro = (value) => value == null ? '—' : Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 4 })
const nomes = { material: 'Materiais', medicamento: 'Medicamentos', opme: 'OPME', procedimento: 'Procedimentos', exame: 'Exames', honorario: 'Honorários', diaria: 'Diárias', taxa: 'Taxas', gas_medicinal: 'Gases medicinais', pacote: 'Pacotes', servico: 'Serviços', outro: 'Outros' }

export default function VincularCatalogoTabela({ tenantId, tabela, onClose, onChanged }) {
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState('todos')
  const [grupo, setGrupo] = useState('todos')
  const [subgrupo, setSubgrupo] = useState('todos')
  const [somenteSelecionados, setSomenteSelecionados] = useState(false)
  const [mostrarIndisponiveis, setMostrarIndisponiveis] = useState(false)
  const [selecionados, setSelecionados] = useState({})
  const referencial = tabelaReferencialCatalogo(tabela)
  const [fonte, setFonte] = useState(referencial ? 'referencia' : 'venda')
  const [percentual, setPercentual] = useState('0')
  const [fixo, setFixo] = useState('')
  const [inicio, setInicio] = useState([hoje(), tabela.vigencia_inicio].sort().at(-1))
  const [fim, setFim] = useState(tabela.vigencia_fim || '')
  const [pagina, setPagina] = useState(0)
  const [salvando, setSalvando] = useState(false)
  const [progresso, setProgresso] = useState(null)
  const [resultado, setResultado] = useState(null)
  const [importacao, setImportacao] = useState(null)
  const [importando, setImportando] = useState(false)

  useEffect(() => {
    let ativo = true
    listarCatalogoParaTabelaClinica({ tenantId, tabelaId: tabela.id })
      .then(value => { if (ativo) setDados(value) })
      .catch(error => { if (ativo) setErro(error.message || 'Falha ao carregar catálogo.') })
    return () => { ativo = false }
  }, [tenantId, tabela.id])

  const rows = useMemo(() => (dados?.catalogo || []).map(item => ({ ...item, vinculo: prepararVinculoCatalogo(item, dados.existentes, tabela) })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [dados, tabela])
  const grupos = useMemo(() => [...new Map(rows.filter(i => (tipo === 'todos' || tipo === i.tipo_item) && i.grupo_id).map(i => [i.grupo_id, i.grupo?.nome || 'Grupo'])).entries()], [rows, tipo])
  const subgrupos = useMemo(() => [...new Map(rows.filter(i => (grupo === 'todos' || grupo === i.grupo_id) && (tipo === 'todos' || tipo === i.tipo_item) && i.subgrupo_id).map(i => [i.subgrupo_id, i.subgrupo?.nome || 'Subgrupo'])).entries()], [rows, grupo, tipo])
  const selecionadosRows = useMemo(() => rows.filter(item => Object.hasOwn(selecionados, item.id)), [rows, selecionados])
  const filtrados = useMemo(() => rows.filter(item =>
    (mostrarIndisponiveis || !item.vinculo.erro || Object.hasOwn(selecionados, item.id)) &&
    (!somenteSelecionados || Object.hasOwn(selecionados, item.id)) &&
    (tipo === 'todos' || item.tipo_item === tipo) &&
    (grupo === 'todos' || item.grupo_id === grupo) &&
    (subgrupo === 'todos' || item.subgrupo_id === subgrupo) &&
    normalizar([item.nome, item.codigo_interno, item.codigo_tuss, item.grupo?.nome, item.subgrupo?.nome].join(' ')).includes(normalizar(busca))
  ), [rows, mostrarIndisponiveis, somenteSelecionados, selecionados, tipo, grupo, subgrupo, busca])
  const pendentes = selecionadosRows.filter(i => valorVinculoCatalogo(selecionados[i.id]) === null).length
  const tamanho = 25
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / tamanho))
  const paginaAtual = Math.min(pagina, totalPaginas - 1)
  const visiveis = filtrados.slice(paginaAtual * tamanho, (paginaAtual + 1) * tamanho)
  const elegiveis = filtrados.filter(item => !item.vinculo.erro)
  const todosSelecionados = elegiveis.length > 0 && elegiveis.every(item => Object.hasOwn(selecionados, item.id))

  function alternar(item) {
    setSelecionados(atual => {
      const proximo = { ...atual }
      if (Object.hasOwn(proximo, item.id)) delete proximo[item.id]
      else proximo[item.id] = ''
      return proximo
    })
  }
  function alternarTodos() {
    setSelecionados(atual => {
      const proximo = { ...atual }
      for (const item of elegiveis) {
        if (todosSelecionados) delete proximo[item.id]
        else if (!Object.hasOwn(proximo, item.id)) proximo[item.id] = ''
      }
      return proximo
    })
  }
  function aplicarPreco() {
    setSelecionados(atual => {
      const proximo = { ...atual }
      for (const item of selecionadosRows) {
        const calculado = calcularPrecoCatalogo(item, fonte, referencial ? 0 : percentual, fixo)
        // Uma referência ausente não deve apagar um preço já informado.
        if (calculado !== null) proximo[item.id] = String(calculado)
      }
      return proximo
    })
  }

  async function importarPlanilha(event) {
    const arquivo = event.target.files?.[0]
    event.target.value = ''
    if (!arquivo || !dados) return
    setImportando(true)
    setErro('')
    setImportacao(null)
    try {
      const XLSX = await import('xlsx')
      const workbook = XLSX.read(await arquivo.arrayBuffer(), { type: 'array' })
      const linhas = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: '', raw: false })
      const resultado = prepararImportacaoPrecosCatalogo(linhas, dados.catalogo, dados.existentes, tabela)
      setSelecionados(atual => ({ ...atual, ...resultado.precos }))
      setImportacao(resultado)
      setSomenteSelecionados(true)
      setTipo('todos'); setGrupo('todos'); setSubgrupo('todos'); setBusca(''); setPagina(0)
    } catch (error) { setErro(error.message || 'Falha ao interpretar a planilha.') }
    finally { setImportando(false) }
  }

  async function salvar(event) {
    event.preventDefault()
    if (!selecionadosRows.length || pendentes || salvando || importando) return
    setSalvando(true)
    setErro('')
    setProgresso({ feitos: 0, total: selecionadosRows.length })
    setResultado(null)
    try {
      const result = await vincularItensCatalogoTabelaClinica({
        tenantId, tabelaId: tabela.id, vigenciaInicio: inicio, vigenciaFim: fim || null,
        selecionados: selecionadosRows.map(item => ({ id: item.id, preco: selecionados[item.id] })),
        onProgress: setProgresso,
      })
      setResultado(result)
      setSelecionados(atual => {
        const proximo = { ...atual }
        for (const id of result.concluidos) delete proximo[id]
        return proximo
      })
      if (result.concluidos.length) onChanged?.()
      setDados(await listarCatalogoParaTabelaClinica({ tenantId, tabelaId: tabela.id }))
    } catch (error) {
      setErro(error.message || 'Falha ao vincular itens. Confira a tabela antes de tentar novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return <ClinicModal open onOpenChange={open => { if (!open && !salvando) onClose() }} title="Vincular itens cadastrados" description={tabela.nome} size="xl">
    {erro && <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{erro}</div>}
    {!dados && !erro ? <p className="flex items-center gap-2 p-5 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin"/>Carregando catálogo e vínculos...</p> : dados && <form className="space-y-4" onSubmit={salvar}>
      {resultado && <div role="status" className="space-y-2 rounded-lg border border-slate-200 p-3">
        <p className="text-sm font-semibold">{resultado.concluidos.length} vinculado(s) · {resultado.falhas.length} não vinculado(s)</p>
        {!!resultado.falhas.length && <ul className="max-h-32 overflow-auto text-xs text-red-700 list-disc pl-4">{resultado.falhas.map((f, i) => <li key={i}>{f.nome}: {f.motivo}</li>)}</ul>}
      </div>}
      <fieldset disabled={salvando || importando} className="space-y-3">
        <div className="rounded-lg border border-slate-200 p-3 space-y-2">
          <label className="text-xs font-semibold block">Importar valores dos itens já cadastrados (Excel ou CSV)<input aria-label="Importar valores de edição" className="block mt-2 w-full text-xs" type="file" accept=".xlsx,.xls,.csv" onChange={importarPlanilha}/></label>
          <p className="text-xs text-slate-500">Colunas: codigo_tuss (ou codigo_simpro / codigo_brasindice / codigo_interno), tabela_tuss (opcional) e valor_base. Os valores entram na prévia; revise antes de vincular.</p>
          {importando && <p role="status" className="text-xs">Lendo planilha…</p>}
          {importacao && <div role="status" className="text-xs"><p className="font-semibold">{Object.keys(importacao.precos).length} preço(s) reconhecido(s) · {importacao.falhas.length} linha(s) com pendência</p>
            {!!importacao.falhas.length && <ul className="mt-1 max-h-24 overflow-auto text-amber-700">{importacao.falhas.map((row,i)=><li key={i}>Linha {row.linha} ({row.codigo || "sem código"}): {row.motivo}</li>)}</ul>}
          </div>}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <ClinicSearch value={busca} onChange={e => { setBusca(e.target.value); setPagina(0) }} placeholder="Buscar nome ou código..."/>
          <select aria-label="Tipo de item" className={clinicFieldClass} value={tipo} onChange={e => { setTipo(e.target.value); setGrupo('todos'); setSubgrupo('todos'); setPagina(0) }}><option value="todos">Todos os tipos</option>{Object.entries(nomes).map(([key, nome]) => <option key={key} value={key}>{nome}</option>)}</select>
          <select aria-label="Grupo" className={clinicFieldClass} value={grupo} onChange={e => { setGrupo(e.target.value); setSubgrupo('todos'); setPagina(0) }}><option value="todos">Todos os grupos</option>{grupos.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select>
          <select aria-label="Subgrupo" className={clinicFieldClass} value={subgrupo} onChange={e => { setSubgrupo(e.target.value); setPagina(0) }}><option value="todos">Todos os subgrupos</option>{subgrupos.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1"><input type="checkbox" checked={somenteSelecionados} onChange={e => { setSomenteSelecionados(e.target.checked); setPagina(0) }}/>Somente selecionados</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={mostrarIndisponiveis} onChange={e => { setMostrarIndisponiveis(e.target.checked); setPagina(0) }}/>Mostrar já vinculados e indisponíveis</label>
          <span className="font-semibold">{selecionadosRows.length} selecionado(s) · {pendentes} sem preço</span>
          <button type="button" className={clinicSecondaryButtonClass} onClick={() => setSelecionados({})} disabled={!selecionadosRows.length}>Limpar seleção</button>
        </div>
        <div className="rounded-xl border border-slate-200 p-3">
          <ClinicFormGrid columns={3}>
            <ClinicFormField label="Origem do preço"><select className={clinicFieldClass} value={fonte} onChange={e => setFonte(e.target.value)}>{!referencial && <option value="venda">Valor de venda cadastrado</option>}<option value="referencia">Valor de referência cadastrado</option><option value="fixo">{referencial ? "Valor-base informado para todos" : "Valor fixo para todos"}</option></select></ClinicFormField>
            {fonte === 'fixo' ? <ClinicFormField label="Valor unitário (R$)"><input className={clinicFieldClass} type="number" min="0.0001" step="0.0001" value={fixo} onChange={e => setFixo(e.target.value)}/></ClinicFormField> : !referencial ? <ClinicFormField label="Ajuste percentual (+/-)"><input className={clinicFieldClass} type="number" min="-99.99" step="0.01" value={percentual} onChange={e => setPercentual(e.target.value)}/></ClinicFormField> : null}
            <button type="button" className={clinicSecondaryButtonClass + ' self-end'} disabled={!selecionadosRows.length} onClick={aplicarPreco}>Aplicar aos selecionados</button>
          </ClinicFormGrid>
          <p className="mt-2 text-xs text-slate-500">{referencial ? "Confira se o valor-base corresponde à edição licenciada. O percentual negociado é parametrizado no contrato, não nesta tabela." : "Tabela própria: informe o preço negociado. Se houver ajuste no vínculo contratual, ele será aplicado pelo motor; evite duplicar o desconto ou acréscimo."}</p>
        </div>
        <div className="max-h-[42vh] overflow-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="sticky top-0 bg-slate-100 text-slate-700"><tr>
              <th className="p-2"><input type="checkbox" aria-label="Selecionar todos os resultados elegíveis" checked={todosSelecionados} disabled={!elegiveis.length} onChange={alternarTodos}/></th>
              <th className="p-2">Item / TUSS</th><th className="p-2">Tipo</th><th className="p-2">Venda / referência</th><th className="p-2 w-36">{referencial ? "Valor-base referencial" : "Preço da tabela"}</th>
            </tr></thead>
            <tbody>{visiveis.map(item => {
              const escolhido = Object.hasOwn(selecionados, item.id)
              return <tr key={item.id} className={'border-t border-slate-100 ' + (escolhido ? 'bg-sky-50' : '')}>
                <td className="p-2"><input type="checkbox" aria-label={'Selecionar ' + item.nome} disabled={Boolean(item.vinculo.erro) && !escolhido} checked={escolhido} onChange={() => alternar(item)}/></td>
                <td className="p-2"><p className="font-semibold text-slate-800">{item.nome}</p><p className="text-slate-500">{item.tabela_tuss || '—'} · {item.codigo_tuss || 'Sem TUSS'} · {rotuloUnidadeClinica(item.unidade_cobranca || item.unidade_medida) || '—'}</p>{item.vinculo.erro && <span className="text-amber-700">{item.vinculo.erro}</span>}</td>
                <td className="p-2"><ClinicStatusBadge tone="sky">{nomes[item.tipo_item] || item.tipo_item}</ClinicStatusBadge></td>
                <td className="p-2 whitespace-nowrap">{dinheiro(item.valor_venda)} / {dinheiro(item.valor_referencia)}</td>
                <td className="p-2">{escolhido ? <input aria-label={(referencial ? 'Valor-base de ' : 'Preço de ') + item.nome} className={clinicFieldClass} type="number" min="0.0001" step="0.0001" value={selecionados[item.id]} onChange={e => setSelecionados(atual => ({ ...atual, [item.id]: e.target.value }))}/> : '—'}</td>
              </tr>
            })}{!visiveis.length && <tr><td colSpan={5} className="p-4 text-center text-slate-500">Nenhum item encontrado com esses filtros.</td></tr>}</tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>{filtrados.length} resultado(s) · Página {paginaAtual + 1} de {totalPaginas}</span>
          <div className="flex gap-2"><button type="button" className={clinicSecondaryButtonClass} disabled={paginaAtual === 0} onClick={() => setPagina(paginaAtual - 1)}>Anterior</button><button type="button" className={clinicSecondaryButtonClass} disabled={paginaAtual >= totalPaginas - 1} onClick={() => setPagina(paginaAtual + 1)}>Próxima</button></div>
        </div>
        <ClinicFormGrid columns={2}>
          <ClinicFormField required label="Vigência inicial"><input className={clinicFieldClass} type="date" required min={tabela.vigencia_inicio} max={tabela.vigencia_fim || undefined} value={inicio} onChange={e => setInicio(e.target.value)}/></ClinicFormField>
          <ClinicFormField label="Vigência final (opcional)"><input className={clinicFieldClass} type="date" min={inicio} max={tabela.vigencia_fim || undefined} value={fim} onChange={e => setFim(e.target.value)}/></ClinicFormField>
        </ClinicFormGrid>
      </fieldset>
      {salvando && progresso && <p role="status" className="text-xs text-slate-600">Processando {progresso.feitos} de {progresso.total} itens...</p>}
      <div className="flex justify-end gap-2"><button type="button" className={clinicSecondaryButtonClass} disabled={salvando} onClick={onClose}>Fechar</button><button type="submit" className={clinicPrimaryButtonClass} disabled={salvando || importando || !selecionadosRows.length || Boolean(pendentes)}>{salvando ? <Loader2 className="h-4 w-4 animate-spin"/> : <Link2 className="h-4 w-4"/>}Vincular {selecionadosRows.length} item(ns)</button></div>
    </form>}
  </ClinicModal>
}
