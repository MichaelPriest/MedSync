import { exigeUnidadeTiss60, normalizarUnidadeClinica } from './clinicaDadosDespesa.js'
export { exigeUnidadeTiss60, normalizarUnidadeClinica } from './clinicaDadosDespesa.js'
// Regras compartilhadas pela prévia e pelo serviço de vinculação.
const categorias = {
  material: 'material', medicamento: 'medicamento', opme: 'opme',
  taxa: 'taxa', diaria: 'outro', gas_medicinal: 'outro', procedimento: 'sadt',
  exame: 'sadt', honorario: 'honorario', pacote: 'pacote', servico: 'outro', outro: 'outro',
}
const tabelaPorTipo = { material: 19, medicamento: 20, opme: 19, diaria: 18, taxa: 18, gas_medicinal: 18 }
const trim = (v) => String(v ?? '').trim()
// A vigência civil da clínica usa o fuso padrão do motor de precificação.
// Não usar toISOString().slice(0, 10): após 21h no Brasil a data UTC já é amanhã.
const calendarioPrecificacao = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
})
export function dataCivilPrecificacaoClinica(agora = new Date()) {
  const partes = Object.fromEntries(calendarioPrecificacao.formatToParts(agora).map(p => [p.type, p.value]))
  return `${partes.year}-${partes.month}-${partes.day}`
}

// Campos datetime-local devem receber a hora local, não uma hora UTC sem sufixo.
export function dataHoraInputLocalClinica(agora = new Date()) {
  return new Date(agora.getTime() - agora.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export const chaveTussCatalogo = (tabela, codigo) => `${Number(tabela)}:${trim(codigo)}`
export const tabelaReferencialCatalogo = (tabela) => ['SIMPRO', 'BRASINDICE'].includes(tabela?.tipo) || tabela?.metodo_calculo === 'referencial'
export function ajustePercentualNegociado(valor, modo = 'ajuste') {
  const texto = trim(valor)
  if (!/^-?\d+(?:[.,]\d{1,4})?$/.test(texto)) return null
  const numero = Number(texto.replace(',', '.'))
  const ajuste = modo === 'percentual_base' ? numero - 100 : numero
  return Number.isFinite(ajuste) && ajuste > -100 ? Number(ajuste.toFixed(4)) : null
}

export const permiteVinculoValorDireto = (tabela) => ['valor_direto', 'referencial'].includes(tabela?.metodo_calculo)

export function mapaDuplicidadesCatalogo(itens = [], deparas = []) {
  return {
    catalogo: new Set(itens.map(i => i.catalogo_item_id).filter(Boolean)),
    origem: new Set(itens.map(i => trim(i.codigo_origem)).filter(Boolean)),
    tuss: new Set(deparas.map(d => chaveTussCatalogo(d.tabela_tuss, d.codigo_tuss))),
  }
}

export function prepararVinculoCatalogo(item, existentes, tabelaComercial = null) {
  if (!item?.ativo || item.bloqueado_cobranca) return { erro: 'Item inativo ou bloqueado para cobrança.' }
  const codigo = trim(item.codigo_tuss)
  const tabela = trim(item.tabela_tuss)
  const referencia = tabelaComercial?.tipo === 'SIMPRO' ? item.codigo_simpro : tabelaComercial?.tipo === 'BRASINDICE' ? item.codigo_brasindice : null
  const origem = trim(referencia) || trim(item.codigo_interno) || codigo
  if (!codigo || !/^\d{1,2}$/.test(tabela)) return { erro: 'Sem código ou tabela TUSS válidos.' }
  const tipo = item.tipo_item
  if (tabelaPorTipo[tipo] !== undefined && Number(tabela) !== tabelaPorTipo[tipo]) return { erro: 'Tipo de item incompatível com a tabela TUSS.' }
  if (!categorias[tipo]) return { erro: 'Categoria não reconhecida.' }
  if (existentes.catalogo.has(item.id) || existentes.origem.has(origem) || existentes.tuss.has(chaveTussCatalogo(tabela, codigo))) return { erro: 'Já consta na tabela comercial ou possui código em uso.', duplicado: true }
  const exigeTiss = exigeUnidadeTiss60(tipo, tabela)
  const unidade = normalizarUnidadeClinica(trim(item.unidade_cobranca) || trim(item.unidade_medida), exigeTiss)
  if (exigeTiss && !unidade) return { erro: 'Configure a unidade de cobrança TUSS 60 no cadastro do item.' }
  return { origem, codigo, tabela: Number(tabela), categoria: categorias[tipo], unidade: unidade || null }
}

export function registrarVinculoCatalogo(existentes, item, dados) {
  existentes.catalogo.add(item.id)
  existentes.origem.add(dados.origem)
  existentes.tuss.add(chaveTussCatalogo(dados.tabela, dados.codigo))
}

export function valorVinculoCatalogo(valor) {
  const texto = trim(valor)
  if (!/^\d+(?:[.,]\d{1,4})?$/.test(texto)) return null
  const numero = Number(texto.replace(',', '.'))
  return Number.isFinite(numero) && numero > 0 && numero <= 9999999999.9999 ? numero : null
}

export function calcularPrecoCatalogo(item, fonte, ajuste = 0, fixo = '') {
  if (fonte === 'fixo') return valorVinculoCatalogo(fixo)
  if (!['venda', 'referencia'].includes(fonte)) return null
  const base = valorVinculoCatalogo(fonte === 'venda' ? item.valor_venda : item.valor_referencia)
  const percentual = Number(ajuste)
  if (base === null || !Number.isFinite(percentual) || percentual <= -100) return null
  const resultado = base * (1 + percentual / 100)
  return Number.isFinite(resultado) ? valorVinculoCatalogo(resultado.toFixed(4)) : null
}

const normalizarColuna = value => trim(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
// Arquivos fornecidos pelo usuário: mapeia exclusivamente códigos explícitos e únicos.
// Nenhuma descrição similar é usada como equivalência de item.
export function prepararImportacaoPrecosCatalogo(linhas, catalogo, existentes, tabelaComercial) {
  const precos = {}
  const falhas = []
  const repetidos = new Set()
  const indices = { tuss: new Map(), origem: new Map(), simpro: new Map(), brasindice: new Map() }
  function adicionar(indice, codigo, item) {
    const key = trim(codigo)
    if (!key) return
    if (!indice.has(key)) indice.set(key, [])
    indice.get(key).push(item)
  }
  for (const item of catalogo) {
    adicionar(indices.tuss, item.codigo_tuss, item)
    adicionar(indices.origem, item.codigo_interno, item)
    adicionar(indices.simpro, item.codigo_simpro, item)
    adicionar(indices.brasindice, item.codigo_brasindice, item)
  }
  for (let i=0; i<linhas.length; i++) {
    const row = Object.fromEntries(Object.entries(linhas[i]).map(([k,v]) => [normalizarColuna(k), v]))
    const campo = row.codigosimpro ? 'simpro' : row.codigobrasindice ? 'brasindice' : row.codigointerno ? 'origem' : 'tuss'
    const codigo = trim(row.codigosimpro || row.codigobrasindice || row.codigointerno || row.codigotuss || row.tuss || row.codigo)
    const filtroTabela = trim(row.tabelatuss || row.tabela)
    const matches = (indices[campo].get(codigo) || []).filter(item => !filtroTabela || Number(item.tabela_tuss) === Number(filtroTabela))
    const item = matches.length === 1 ? matches[0] : null
    const valorBruto = trim(row.valorbase ?? row.valor ?? row.preco ?? row.precounitario ?? row.valorreferencia)
    const valorLimpo = valorBruto.replace(/^R\$\s*/, '').replace(/\s/g, '').replace(/\.(?=\d{3}(?:\.|,))/g, '')
    const preco = valorVinculoCatalogo(valorLimpo)
    const erro = item ? prepararVinculoCatalogo(item, existentes, tabelaComercial).erro : 'Código não encontrado ou ambíguo.'
    if (!codigo || erro || preco === null) {
      falhas.push({ linha: i+2, codigo, motivo: erro || 'Valor positivo inválido.' })
      continue
    }
    if (Object.hasOwn(precos, item.id) || repetidos.has(item.id)) {
      delete precos[item.id]
      repetidos.add(item.id)
      falhas.push({ linha: i+2, codigo, motivo: 'Item repetido no arquivo; revise o valor antes de importar.' })
      continue
    }
    precos[item.id] = String(preco)
  }
  return { precos, falhas }
}
