// Visão administrativa de contestação, sem modificar saldo de caixa nem valores TISS originais.
const n = (valor) => Math.max(0, Math.round((Number(valor) || 0) * 100) / 100)
const terminal = (status) => ['indeferido', 'parcialmente_deferido'].includes(String(status || '').toLowerCase())
const indeferidoOriginal = (recurso) => {
  const registrado = n(recurso?.valor_indeferido)
  if (registrado > 0) return registrado
  if (String(recurso?.status || '').toLowerCase() === 'indeferido') {
    return n(n(recurso?.valor_solicitado) - n(recurso?.valor_deferido))
  }
  return 0
}

export const nomeInstancia = (numero) => ({ 1: 'Recurso inicial', 2: 'Réplica', 3: 'Tréplica' })[numero] || 'Contestação'

export const calcularElegibilidadeReanalise = ({ recurso, glosa = {}, instancias = [] } = {}) => {
  if (['aceito', 'aceita'].includes(String(glosa?.status || '').toLowerCase()) || glosa?.data_aceite) {
    return { proxima: null, saldo: 0, motivo: 'Glosa aceita: não cabe reapresentação administrativa.' }
  }
  const replica = instancias.find((row) => Number(row.instancia) === 2)
  const treplica = instancias.find((row) => Number(row.instancia) === 3)
  const valido = recurso?.id && recurso?.glosa_id && terminal(recurso.status)
  const saldoInicial = indeferidoOriginal(recurso)
  if (!valido || !saldoInicial) return { proxima: null, saldo: 0, motivo: 'Recurso sem glosa vinculada ou sem indeferimento elegível.' }

  if (!replica) return {
    proxima: 2, saldo: saldoInicial, instanciaAnteriorId: null,
    motivo: 'Réplica disponível para preparação de rascunho. Prazo e canal exigem conferência.',
  }

  if (!terminal(replica.status) || n(replica.valor_indeferido) <= 0) {
    return { proxima: null, saldo: 0,
      motivo: replica.status === 'deferido' ? 'Réplica deferida integralmente.' : 'Aguarde decisão indeferida da réplica.' }
  }

  if (treplica) return { proxima: null, saldo: 0, motivo: 'Tréplica já cadastrada.' }

  return {
    proxima: 3, saldo: Math.min(n(replica.valor_indeferido), n(replica.valor_contestado)),
    instanciaAnteriorId: replica.id,
    motivo: 'Tréplica disponível para preparação. Prazo e canal exigem conferência.',
  }
}

// Deferimentos são resultados administrativos sucessivos sobre o MESMO valor.
// Não somar valores contestados das instâncias como recursos novos.
export const consolidarInstancias = (recurso, instancias = []) => {
  const orig = n(recurso?.valor_solicitado)
  const deferido1 = Math.min(orig, n(recurso?.valor_deferido))
  const indeferido1 = Math.min(n(orig - deferido1), indeferidoOriginal(recurso))
  const replica = instancias.find((row) => Number(row.instancia) === 2)
  const treplica = instancias.find((row) => Number(row.instancia) === 3)
  const deferido2 = Math.min(indeferido1, n(replica?.valor_deferido))
  const deferido3 = Math.min(n(indeferido1 - deferido2), n(treplica?.valor_deferido))
  return {
    valor_original: orig,
    deferido_acumulado: n(deferido1 + deferido2 + deferido3),
    indeferido_original: indeferido1,
    indeferido_residual: n(indeferido1 - deferido2 - deferido3),
    reapresentado_2: n(replica?.valor_contestado),
    reapresentado_3: n(treplica?.valor_contestado),
    // Indicador exclusivamente administrativo, NÃO comprovação de recebimento.
  }
}
