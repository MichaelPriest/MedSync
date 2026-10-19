import { obterChaveBeneficiario } from '../utils/tissPagamento'

const num = (valor) => Number(valor) || 0
const PAGE_SIZE = 1000

const buscarTodasPaginas = async (criarQuery) => {
  const linhas = []
  for (let inicio = 0; ; inicio += PAGE_SIZE) {
    const { data, error } = await criarQuery().range(inicio, inicio + PAGE_SIZE - 1)
    if (error) throw error
    const pagina = data || []
    linhas.push(...pagina)
    if (pagina.length < PAGE_SIZE) break
  }
  return linhas
}

const dataAtendimentoGuia = (guia) => (
  guia?.data_realizacao ||
  guia?.data_inicio_fat ||
  guia?.data_atendimento ||
  guia?.data_execucao ||
  guia?.created_at ||
  null
)

export const gerarRelatorioAtendimentosBeneficiario = async (supabase, tenantId) => {
  if (!tenantId) return { atendimentos: [], beneficiarios: [], totais: { beneficiarios: 0, atendimentos: 0 } }

  // Histórico longitudinal não pode depender do limite padrão de 1000 registros do PostgREST.
  // Todas as páginas do tenant são carregadas antes da consolidação por carteira.
  const [guias, conciliacoes] = await Promise.all([
    buscarTodasPaginas(() => supabase
      .from('guias_tiss')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('id', { ascending: true })),
    buscarTodasPaginas(() => supabase
      .from('conciliacoes')
      .select('id, numero_lote, protocolo, unidade_id, convenio_id, metadata, unidades(id,nome), convenios(id,nome)')
      .eq('tenant_id', tenantId)
      .order('id', { ascending: true }))
  ])

  const conciliacoesMap = new Map((conciliacoes || []).map(item => [String(item.id), item]))

  const atendimentos = (guias || []).map((guia) => {
    const conciliacao = conciliacoesMap.get(String(guia.conciliacao_id)) || {}
    const valorApresentado = num(guia.valor_informado_guia || guia.valor_informado || guia.valor)
    const valorPago = num(guia.valor_pago_guia)
    const valorGlosa = num(guia.valor_glosa_guia)
    const valorGlosaAceita = num(guia.valor_glosa_aceito)
    const valorRecursoDeferido = num(guia.valor_recurso_deferido)
    const valorRecursoIndeferido = num(guia.valor_recurso_indeferido)
    const valorRecursado = num(
      guia.valor_recursado ??
      guia.valor_recurso_solicitado ??
      guia.metadata?.valor_recursado ??
      (valorRecursoDeferido + valorRecursoIndeferido)
    )

    return {
      id: guia.id,
      carteira: String(guia.numero_carteira || '').trim() || 'N/A',
      chaveBeneficiario: obterChaveBeneficiario(guia),
      beneficiario: guia.nome_beneficiario || 'N/A',
      dataAtendimento: dataAtendimentoGuia(guia),
      unidade: conciliacao.unidades?.nome || 'N/A',
      convenio: conciliacao.convenios?.nome || 'N/A',
      lote: conciliacao.numero_lote || 'N/A',
      protocolo: conciliacao.protocolo || 'N/A',
      numeroGuiaPrestador: guia.numero_guia_prestador || 'N/A',
      numeroGuiaOperadora: guia.numero_guia_operadora || 'N/A',
      senha: guia.senha || 'N/A',
      tipoGuia: guia.tipo_guia || guia.tipoGuia || 'N/A',
      procedimento: guia.descricao_procedimento || guia.procedimento || guia.metadata?.descricao_procedimento || 'N/A',
      status: guia.status_conciliacao || guia.status || 'N/A',
      valorApresentado,
      valorPago,
      valorGlosa,
      valorGlosaAceita,
      valorRecursado,
      valorRecursoDeferido,
      valorRecursoIndeferido,
      link: conciliacao.id ? `/conciliacao/guia/${guia.id}` : null
    }
  }).sort((a, b) => {
    const carteira = a.chaveBeneficiario.localeCompare(b.chaveBeneficiario, 'pt-BR')
    if (carteira !== 0) return carteira
    return String(b.dataAtendimento || '').localeCompare(String(a.dataAtendimento || ''))
  })

  const grupos = new Map()
  for (const item of atendimentos) {
    const atual = grupos.get(item.chaveBeneficiario) || {
      carteira: item.carteira,
      beneficiario: item.beneficiario,
      qtdAtendimentos: 0,
      valorApresentado: 0,
      valorPago: 0,
      valorGlosa: 0,
      valorRecursado: 0,
      primeiraData: null,
      ultimaData: null
    }
    atual.qtdAtendimentos += 1
    atual.valorApresentado += item.valorApresentado
    atual.valorPago += item.valorPago
    atual.valorGlosa += item.valorGlosa
    atual.valorRecursado += item.valorRecursado
    if (item.beneficiario && item.beneficiario !== 'N/A') atual.beneficiario = item.beneficiario
    const data = item.dataAtendimento
    if (data && (!atual.primeiraData || data < atual.primeiraData)) atual.primeiraData = data
    if (data && (!atual.ultimaData || data > atual.ultimaData)) atual.ultimaData = data
    grupos.set(item.chaveBeneficiario, atual)
  }

  const beneficiarios = [...grupos.values()].sort((a, b) => b.qtdAtendimentos - a.qtdAtendimentos || a.beneficiario.localeCompare(b.beneficiario, 'pt-BR'))

  return {
    atendimentos,
    beneficiarios,
    totais: {
      beneficiarios: beneficiarios.length,
      atendimentos: atendimentos.length,
      valorApresentado: atendimentos.reduce((s, item) => s + item.valorApresentado, 0),
      valorPago: atendimentos.reduce((s, item) => s + item.valorPago, 0),
      valorGlosa: atendimentos.reduce((s, item) => s + item.valorGlosa, 0),
      valorRecursado: atendimentos.reduce((s, item) => s + item.valorRecursado, 0)
    }
  }
}
