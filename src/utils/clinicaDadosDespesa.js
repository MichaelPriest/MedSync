// A unidade faturada corresponde à unidade de cobrança do item precificado,
// nunca ao volume, concentração ou embalagem inferidos da descrição.
import { TISS_UNIDADES_MEDIDA } from '../data/clinicaTissCatalogs.js'

const clean = value => String(value ?? '').trim()
const normalizar = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
// Siglas da TUSS 60 (códigos 001 a 061), conforme o CodeSystem da ANS.
// Não confundir siglas semelhantes: PC é pacote e PÇ é peça; M é ambíguo.
const siglasOficiais = [
  'AMP','BUI','BG','BOLS','CX','CAP','CARP','COM','DOSE','DRG','ENV','FLAC','FR','FA','GAL',
  'GLOB','GTS','G','L','MCG','MUI','MG','ML','OVL','PAS','LT','PER','PIL','PT','KG','SER',
  'SUP','TABLE','TUB','TB','UN','UI','CM','CONJ','KIT','MÇ','M','PC','PÇ','RL','GY','CGY',
  'PAR','ADES','COM EFEV','COM MST','SACHE','M','M²','M³','MG/peso','MG/M²','CAL','UI/M²','UI/ML','CM³',
]
const unidades = {
  CP: '008', COMP: '008', UND: '036',
  'FRASCO-AMPOLA': '014', 'FRASCO AMPOLA': '014',
  'M2': '054', 'M3': '055', 'CM3': '061', 'MG/M2': '057', 'UI/M2': '059',
}
const unidadesValidas = new Set(TISS_UNIDADES_MEDIDA.map(u => u.value))
const unidadesComSigla = TISS_UNIDADES_MEDIDA.map(u => ({
  ...u, sigla: siglasOficiais[Number(u.value) - 1], descricao: u.label.split(' · ')[1],
}))

export function codigoUnidadeTiss60(valor) {
  const unidade = normalizar(valor)
  if (!unidade) return ''
  const codigo = /^\d{1,3}$/.test(unidade) ? unidade.padStart(3, '0') : unidades[unidade]
  if (unidadesValidas.has(codigo)) return codigo
  // Preserva a diferença entre PÇ e PC, MÇ e MC mesmo quando removemos acentos
  // de nomes extensos. Metro continua ambíguo: exige selecionar o código.
  const sigla = clean(valor).toUpperCase()
  const matches = unidadesComSigla.filter(u => u.sigla.toUpperCase() === sigla || normalizar(u.descricao) === unidade)
  return matches.length === 1 ? matches[0].value : ''
}

export const unidadesInternasClinica = [
  ['H','Hora (uso interno)'], ['DIA','Dia (uso interno)'],
  ['SESSAO','Sessão (uso interno)'], ['EXAME','Exame (uso interno)'],
  ['PROCEDIMENTO','Procedimento (uso interno)'],
]
const categoriasDespesa = new Set(['material','medicamento','opme','taxa','taxa_aluguel','diaria','gas_medicinal','gases'])
export const exigeUnidadeTiss60 = (categoria, tabelaTuss) => categoriasDespesa.has(categoria) || [18,19,20].includes(Number(tabelaTuss))

export function normalizarUnidadeClinica(valor, exigirTiss = false) {
  const codigo = codigoUnidadeTiss60(valor)
  if (codigo) return codigo
  if (exigirTiss) return ''
  const texto = clean(valor)
  return unidadesInternasClinica.find(([v]) => normalizar(v) === normalizar(texto))?.[0] || texto
}

export function rotuloUnidadeClinica(valor) {
  const codigo = codigoUnidadeTiss60(valor)
  const oficial = unidadesComSigla.find(u => u.value === codigo)
  return oficial ? `${oficial.value} · ${oficial.sigla} — ${oficial.descricao}` : clean(valor)
}

export function opcoesUnidadeClinica({ exigirTiss = true, valorLegado = '' } = {}) {
  const opcoes = unidadesComSigla.map(u => [u.value, `${u.value} · ${u.sigla} — ${u.descricao}`])
  if (!exigirTiss) opcoes.push(...unidadesInternasClinica)
  const valor = normalizarUnidadeClinica(valorLegado, exigirTiss) || clean(valorLegado)
  if (valor && !opcoes.some(([v]) => v === valor)) opcoes.push([valor, `${valor} — unidade legada; confira a correspondência`])
  return opcoes
}

export const dadosDespesaVazios = () => ({
  unidadeMedida: '', registroAnvisa: '', referenciaFabricante: '', autorizacaoFuncionamento: '',
})

const categoriaCatalogo = { taxa_aluguel: 'taxa', diaria: 'diaria', gases: 'gas_medicinal', material: 'material', opme: 'opme', medicamento: 'medicamento' }
const catalogoValido = (item, { unidadeId, data, categoria, codigoTuss, tabelaTuss }) => item
  && item.ativo && !item.bloqueado_cobranca
  && (!item.unidade_id || item.unidade_id === unidadeId)
  && (!item.vigencia_inicio || item.vigencia_inicio <= data)
  && (!item.vigencia_fim || item.vigencia_fim >= data)
  && item.tipo_item === categoriaCatalogo[categoria]
  && clean(item.codigo_tuss) === clean(codigoTuss)
  && Number(item.tabela_tuss) === Number(tabelaTuss)

// Sem vínculo explícito, admite apenas um cadastro inequívoco para a unidade
// e a data. Um cadastro específico da unidade prevalece sobre o geral.
export function localizarCatalogoDespesa(itens, contexto, catalogoId = null) {
  const validos = (itens || []).filter(item => catalogoValido(item, contexto))
  if (catalogoId) return validos.find(item => item.id === catalogoId) || null
  const locais = validos.filter(item => item.unidade_id && item.unidade_id === contexto.unidadeId)
  const candidatos = locais.length ? locais : validos
  return candidatos.length === 1 ? candidatos[0] : null
}

export function montarDadosDespesa(itemComercial, catalogo, categoria) {
  const unidadeOrigem = clean(itemComercial?.unidade_cobranca) || clean(catalogo?.unidade_cobranca) || clean(catalogo?.unidade_medida)
  const dados = { ...dadosDespesaVazios(), unidadeMedida: codigoUnidadeTiss60(unidadeOrigem) }
  if (['medicamento', 'material', 'opme'].includes(categoria) && catalogo) {
    dados.registroAnvisa = clean(catalogo.registro_anvisa)
    dados.referenciaFabricante = clean(catalogo.modelo_referencia)
    dados.autorizacaoFuncionamento = clean(catalogo.metadata?.autorizacao_funcionamento)
  }
  const avisos = []
  if (!dados.unidadeMedida) avisos.push(unidadeOrigem ? 'A unidade cadastrada (' + unidadeOrigem + ') não tem correspondência inequívoca na TUSS 60. Selecione a unidade correta.' : 'Unidade de cobrança não cadastrada. Selecione a unidade TISS 60.')
  if (['medicamento', 'material', 'opme'].includes(categoria)) {
    if (!catalogo) avisos.push('Cadastro regulatório não localizado de forma inequívoca para a unidade e a data.')
    else if (!dados.registroAnvisa && !dados.referenciaFabricante && !dados.autorizacaoFuncionamento) avisos.push('Identificação regulatória não cadastrada. Complemente somente quando aplicável.')
  }
  return { dados, aviso: avisos.join(' '), catalogoLocalizado: Boolean(catalogo) }
}

// Consulta apenas o item efetivamente escolhido pelo motor de precificação,
// e usa filtros de organização também nas consultas do catálogo.
export async function buscarDadosDespesaClinica(cliente, { tenantId, itemPrecoId, ...contexto }) {
  const { data: comercial, error } = await cliente.from('clinica_tabela_itens_precificacao')
    .select('id,catalogo_item_id,unidade_cobranca').eq('tenant_id', tenantId).eq('id', itemPrecoId).maybeSingle()
  if (error) throw error
  if (!comercial) throw new Error('Item da tabela comercial não localizado.')
  if (!categoriaCatalogo[contexto.categoria]) return montarDadosDespesa(comercial, null, contexto.categoria)
  let query = cliente.from('clinica_itens_catalogo')
    .select('id,tipo_item,codigo_tuss,tabela_tuss,unidade_id,unidade_medida,unidade_cobranca,registro_anvisa,modelo_referencia,metadata,ativo,bloqueado_cobranca,vigencia_inicio,vigencia_fim')
    .eq('tenant_id', tenantId).eq('ativo', true).eq('bloqueado_cobranca', false)
  if (comercial.catalogo_item_id) {
    query = query.eq('id', comercial.catalogo_item_id)
  } else {
    query = query.eq('codigo_tuss', clean(contexto.codigoTuss)).eq('tabela_tuss', String(contexto.tabelaTuss))
      .eq('tipo_item', categoriaCatalogo[contexto.categoria])
      .or(contexto.unidadeId ? 'unidade_id.is.null,unidade_id.eq.' + contexto.unidadeId : 'unidade_id.is.null')
      .or('vigencia_inicio.is.null,vigencia_inicio.lte.' + contexto.data)
      .or('vigencia_fim.is.null,vigencia_fim.gte.' + contexto.data)
  }
  // Nunca escolher silenciosamente o primeiro de vários resultados. Consulta
  // paginada para não perder um registro específico quando há muitos gerais.
  const candidatos = []
  for (let offset = 0; ; offset += 100) {
    const { data, error: erroCatalogo } = await query.order('id').range(offset, offset + 99)
    if (erroCatalogo) throw erroCatalogo
    candidatos.push(...(data || []))
    if (!data || data.length < 100) break
  }
  const catalogo = localizarCatalogoDespesa(candidatos, contexto, comercial.catalogo_item_id)
  return montarDadosDespesa(comercial, catalogo, contexto.categoria)
}
