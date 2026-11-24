export function especialidadesProfissional(profissional) {
  if (!profissional) return []
  const principal = profissional.cbo ? [{ cbo: profissional.cbo, especialidade: profissional.especialidade || profissional.cbo }] : []
  const adicionais = Array.isArray(profissional.especialidades_adicionais) ? profissional.especialidades_adicionais : []
  return [...new Map([...principal, ...adicionais].filter((item) => item?.cbo).map((item) => [item.cbo, item])).values()]
}

export function cboSelecionado(profissional, escolha) {
  const opcoes = especialidadesProfissional(profissional)
  if (opcoes.some((item) => item.cbo === escolha)) return escolha
  return opcoes.length === 1 ? opcoes[0].cbo : ''
}
