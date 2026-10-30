// A API Supabase pagina respostas. Não limitar somatórios financeiros a 1.000 linhas.
export async function buscarTodasPaginas(criarConsulta, { tamanho = 900, limite = 20000 } = {}) {
  if (typeof criarConsulta !== 'function') throw new Error('Consulta inválida')
  const registros = []
  while (registros.length < limite) {
    const { data, error } = await criarConsulta().range(registros.length, registros.length + tamanho - 1)
    if (error) return { data: [], error }
    const pagina = data || []
    registros.push(...pagina)
    if (pagina.length < tamanho) return { data: registros, error: null }
  }
  return { data: [], error: { message: 'Volume superior ao limite seguro de consulta. Não foram calculados totais parciais.' } }
}
