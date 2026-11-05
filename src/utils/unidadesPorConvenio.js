/**
 * Restringe as unidades disponíveis na conciliação às associações explícitas
 * entre o convênio selecionado e as unidades ativas acessíveis do tenant.
 */
export const filtrarUnidadesVinculadas = (unidades = [], idsVinculados = []) => {
  const idsPermitidos = new Set((Array.isArray(idsVinculados) ? idsVinculados : []).map(String))
  return (Array.isArray(unidades) ? unidades : [])
    .filter((unidade) => unidade?.id && unidade.status === 'ativo' && idsPermitidos.has(String(unidade.id)))
}

export const unidadeEstaVinculada = (unidadeId, unidadesPermitidas = []) =>
  Boolean(unidadeId) && unidadesPermitidas.some((unidade) => String(unidade.id) === String(unidadeId))
