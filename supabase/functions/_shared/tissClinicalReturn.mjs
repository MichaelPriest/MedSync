// ANS TISS 4.01/4.02/4.03, dm_statusSolicitacao and dm_simNao.
const authorization = Object.freeze({
  '1': ['autorizada', 'Autorizado'],
  '2': ['solicitada', 'Em análise'],
  '3': ['negada', 'Negado'],
  '4': ['solicitada', 'Aguardando justificativa técnica'],
  '5': ['solicitada', 'Aguardando documentação'],
  '6': ['cancelada', 'Solicitação cancelada'],
  '7': ['parcial', 'Autorizado parcialmente'],
})
export const clinicalAuthorizationStatus = value => {
  const key = String(value ?? '').trim()
  if (!Object.hasOwn(authorization, key)) return null
  const [status, descricao] = authorization[key]
  return { codigo: key, status, descricao }
}

// Only exact leaf elements are accepted: no prefix/suffix matching, no nested text concatenation.
export const clinicalXmlLeaves = (xml, name) => {
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(name)) return []
  const pattern = new RegExp('<((?:[\\w.-]+:)?' + name + ')(?:\\s[^<>]*)?>\\s*([^<>]*)\\s*</\\1\\s*>', 'g')
  return [...String(xml || '').matchAll(pattern)].map(match => match[2].trim())
}
export const clinicalXmlLeaf = (xml, name) => {
  const values = clinicalXmlLeaves(xml, name)
  return values.length === 1 ? values[0] : ''
}
export const clinicalEligibilityStatus = value => {
  const key = String(value ?? '').trim()
  return key === 'S' ? true : key === 'N' ? false : null
}
