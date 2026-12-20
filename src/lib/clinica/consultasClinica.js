// Leitura por cursor de chave primária: não depende do limite de linhas da API,
// nem usa OFFSET que pode deslocar registros quando outros usuários inserem dados.
export async function listarPorIdClinica(criarConsulta, { tamanho = 500 } = {}) {
  const registros = []
  let cursor = null
  for (;;) {
    let query = criarConsulta().order('id', { ascending: true }).limit(tamanho)
    if (cursor !== null) query = query.gt('id', cursor)
    const { data, error } = await query
    if (error) throw error
    if (!data?.length) return registros
    const ultimo = data.at(-1)?.id
    if (!ultimo || ultimo === cursor || data.some(row => !row.id)) {
      throw new Error('Não foi possível confirmar a paginação completa dos registros.')
    }
    registros.push(...data)
    cursor = ultimo
    // Continua até uma resposta vazia: a API pode impor um limite inferior a tamanho.
  }
}

// Cache efêmero de um único escopo; nunca persiste dados em storage.
export function criarCacheConsultaClinica({ ttl = 60000, agora = Date.now } = {}) {
  let atual = null
  return {
    carregar(escopo, consultar) {
      if (atual?.escopo === escopo && (!atual.concluido || agora() < atual.expira)) return atual.promise
      const entrada = { escopo, concluido: false, expira: 0, promise: null }
      atual = entrada
      entrada.promise = Promise.resolve().then(consultar).then(resultado => {
        entrada.concluido = true
        entrada.expira = agora() + ttl
        return resultado
      }, erro => {
        if (atual === entrada) atual = null
        throw erro
      })
      return entrada.promise
    },
    limpar() { atual = null },
  }
}

// Limita somente consultas independentes de leitura; mantém a ordem de saída.
export async function mapearComLimiteClinica(lista, limite, consultar, ativo = () => true) {
  if (!Number.isInteger(limite) || limite < 1) throw new Error('Limite de concorrência inválido.')
  let proximo = 0
  let falha = false
  const resultados = new Array(lista.length)
  async function worker() {
    while (!falha && ativo() && proximo < lista.length) {
      const indice = proximo++
      try {
        resultados[indice] = await consultar(lista[indice])
      } catch (error) {
        falha = true
        throw error
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limite, lista.length) }, worker))
  return resultados
}

const calendarioSaoPaulo = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
})

export function diaClinica(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : calendarioSaoPaulo.format(date)
}

export function janelaDashboardClinica(now = new Date()) {
  const hoje = diaClinica(now)
  const base = new Date(hoje + 'T12:00:00Z')
  const dia = (offset) => {
    const data = new Date(base)
    data.setUTCDate(data.getUTCDate() + offset)
    return data.toISOString().slice(0, 10)
  }
  // Em São Paulo, datas operacionais contemporâneas usam UTC-03.
  const meiaNoite = key => new Date(key + 'T00:00:00-03:00').toISOString()
  return {
    hoje, inicioDia: meiaNoite(hoje), fimDia: meiaNoite(dia(1)),
    inicio: meiaNoite(dia(-6)), fim: meiaNoite(dia(1)),
    dias: Array.from({ length: 7 }, (_, i) => dia(i - 6)),
  }
}
