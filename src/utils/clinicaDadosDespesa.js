// A unidade faturada corresponde à unidade de cobrança do item precificado,
// nunca ao volume, concentração ou embalagem inferidos da descrição.
import { TISS_UNIDADES_MEDIDA } from '../data/clinicaTissCatalogs.js'

const clean = value => String(value ?? '').trim()
const normalizar = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
const unidades = {
  AMP: '001', AMPOLA: '001', BISNAGA: '003', BOLSA: '004',
  CX: '005', CAIXA: '005', CAP: '006', CAPSULA: '006', CARPULE: '007',
  CP: '008', COMP: '008', COMPRIMIDO: '008', DOSE: '009',
  DRAGEA: '010', ENVELOPE: '011', FLACONETE: '012',
  FR: '013', FRASCO: '013', 'FRASCO AMPOLA': '014', 'FRASCO-AMPOLA': '014',
  GOTAS: '017', G: '018', GRAMA: '018', L: '019', LITRO: '019',
  MCG: '020', MICROGRAMAS: '020', MG: '022', MILIGRAMA: '022',
  ML: '023', MILILITRO: '023', KG: '030', QUILOGRAMA: '030',
  SERINGA: '031', SUPOSITORIO: '032', TUBO: '035', UN: '036',
  UND: '036', UNIDADE: '036', UI: '037', 'UNIDADE INTERNACIONAL': '037',
  CM: '038', CONJUNTO: '039', KIT: '040', PACOTE: '043',
  PECA: '044', ROLO: '045', PAR: '048', SACHE: '052',
  'M2': '054', 'M²': '054', 'M3': '055', 'M³': '055', 'CM3': '061', 'CM³': '061',
}
const unidadesValidas = new Set(TISS_UNIDADES_MEDIDA.map(u => u.value))

export function codigoUnidadeTiss60(valor) {
  const unidade = normalizar(valor)
  const codigo = /^\d{1,3}$/.test(unidade) ? unidade.padStart(3, '0') : unidades[unidade]
  if (unidadesValidas.has(codigo)) return codigo
  // Aceita os nomes oficiais quando a correspondência é inequívoca.
  const matches = TISS_UNIDADES_MEDIDA.filter(u => normalizar(u.label.split(' · ')[1]) === unidade)
  return matches.length === 1 ? matches[0].value : ''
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
