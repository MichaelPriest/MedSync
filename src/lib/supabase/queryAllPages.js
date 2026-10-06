export const SUPABASE_PAGE_SIZE = 1000

export async function buscarTodasPaginas(criarQuery, { pageSize = SUPABASE_PAGE_SIZE } = {}) {
  const data = []
  let inicio = 0

  for (;;) {
    const result = await criarQuery().range(inicio, inicio + pageSize - 1)
    if (result.error) return { data: null, error: result.error }

    const pagina = result.data || []
    data.push(...pagina)

    if (pagina.length < pageSize) break
    inicio += pageSize
  }

  return { data, error: null }
}
