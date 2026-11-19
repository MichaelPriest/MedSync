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


/**
 * Monta sessões independentes do mesmo paciente e mês. A duração é individual
 * (derivada das configurações da unidade para o tipo da sessão).
 * O servidor revalida todos os campos e os conflitos dentro de uma transação.
 */
export function construirSessoesPersonalizadas(sessoes) {
  if (!Array.isArray(sessoes) || sessoes.length < 2 || sessoes.length > 120) {
    throw new Error('Adicione de 2 a 120 sessões para o paciente.')
  }
  let mes = null
  const normalizadas = sessoes.map((item, index) => {
    const numero = index + 1
    const data = String(item?.data || '').trim()
    const horario = String(item?.horario || '').trim()
    const profissionalId = String(item?.profissionalId || '').trim()
    const tipo = String(item?.tipo || 'terapia').trim()
    const salaId = String(item?.salaId || '').trim()
    const minutos = Number(item?.duracaoMinutos)
    if (!profissionalId) throw new Error('Selecione o especialista da sessão ' + numero + '.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(horario)) {
      throw new Error('Informe data e horário da sessão ' + numero + '.')
    }
    if (!['consulta', 'retorno', 'terapia', 'exame', 'procedimento'].includes(tipo)) {
      throw new Error('Tipo de atendimento inválido na sessão ' + numero + '.')
    }
    if (!Number.isInteger(minutos) || minutos < 5 || minutos > 480) {
      throw new Error('Duração inválida na sessão ' + numero + '.')
    }
    const local = new Date(data + 'T' + horario + ':00')
    const dataLocal = [local.getFullYear(), String(local.getMonth() + 1).padStart(2, '0'), String(local.getDate()).padStart(2, '0')].join('-')
    const horaLocal = [String(local.getHours()).padStart(2, '0'), String(local.getMinutes()).padStart(2, '0')].join(':')
    if (Number.isNaN(local.getTime()) || dataLocal !== data || horaLocal !== horario) {
      throw new Error('Data ou horário inexistente na sessão ' + numero + '.')
    }
    if (mes === null) mes = data.slice(0, 7)
    if (data.slice(0, 7) !== mes) {
      throw new Error('Todos os agendamentos da série devem pertencer ao mesmo mês.')
    }
    return {
      profissional_id: profissionalId,
      inicio: local.toISOString(),
      duracao_minutos: minutos,
      tipo,
      sala_id: salaId || null,
      observacao: String(item?.observacao || '').trim() || null,
    }
  })
  // Não permite sessões simultâneas para o mesmo paciente, ainda que
  // sejam especialidades diferentes (a base também bloqueia sobreposição).
  const ordenadas = [...normalizadas].sort((a, b) => a.inicio.localeCompare(b.inicio))
  for (let index = 1; index < ordenadas.length; index += 1) {
    const anterior = ordenadas[index - 1]
    const fimAnterior = new Date(anterior.inicio).getTime() + anterior.duracao_minutos * 60000
    if (new Date(ordenadas[index].inicio).getTime() < fimAnterior) {
      throw new Error('Existem sessões do paciente com horários sobrepostos. Ajuste a data ou o horário.')
    }
  }
  return normalizadas
}
