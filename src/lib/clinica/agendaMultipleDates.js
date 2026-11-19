// Validação no cliente; o backend repete a checagem e insere tudo em uma transação.
export function construirDatasMesmoMes(inicio, extras = []) {
  const inicial = String(inicio || '')
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(inicial)) {
    throw new Error('Informe a data e o horário inicial.')
  }
  const diaInicial = inicial.slice(0, 10)
  const mes = inicial.slice(0, 7)
  const horario = inicial.slice(11, 16)
  if (!Array.isArray(extras)) throw new Error('Datas adicionais inválidas.')
  const datas = [...new Set([diaInicial, ...extras])].sort()
  if (datas.length < 2 || datas.length > 31) {
    throw new Error('Selecione de 2 a 31 sessões no mesmo mês.')
  }
  return datas.map((dia) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia.slice(0, 7) !== mes) {
      throw new Error('Todas as sessões devem estar no mesmo mês.')
    }
    const local = new Date(dia + 'T' + horario + ':00')
    const diaLocal = [local.getFullYear(), String(local.getMonth() + 1).padStart(2,'0'), String(local.getDate()).padStart(2,'0')].join('-')
    const horaLocal = [String(local.getHours()).padStart(2,'0'), String(local.getMinutes()).padStart(2,'0')].join(':')
    if (Number.isNaN(local.getTime()) || diaLocal !== dia || horaLocal !== horario) {
      throw new Error('Data ou horário inválido para o agendamento.')
    }
    return local.toISOString()
  })
}
