// Conservative comparison for scheduled informational TISS observations.
// Only the transport transaction sequence, registration date/time and envelope MD5
// are normalized. Business data, provider identity, message version and errors stay intact.
const tagPattern = (name: string) => new RegExp(
  '<((?:[A-Za-z_][\\w.-]*:)?)' + name + '(?:\\s[^<>]*)?>([\\s\\S]*?)<\\/\\1' + name + '\\s*>',
  'g',
)

const singleTag = (value: string, name: string) => {
  const matches = [...value.matchAll(tagPattern(name))]
  return matches.length === 1 ? matches[0] : null
}

function replaceContent(source: string, match: RegExpMatchArray, replacement: string) {
  const start = match.index! + match[0].indexOf('>') + 1
  return source.slice(0, start) + replacement + source.slice(start + match[2].length)
}

export function canonicalScheduledObservation(xml: string): string | null {
  // Do not attempt regex-based normalization on entities, comments or CDATA.
  if (!xml || /<!/.test(xml)) return null
  const header = singleTag(xml, 'cabecalho')
  if (!header) return null
  const transaction = singleTag(header[2], 'identificacaoTransacao')
  if (!transaction) return null
  let normalizedTransaction = transaction[2]
  for (const [name, allowed] of [
    ['sequencialTransacao', /^\d+$/],
    ['dataRegistroTransacao', /^\d{4}-\d{2}-\d{2}$/],
    ['horaRegistroTransacao', /^\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/],
  ] as const) {
    const leaf = singleTag(normalizedTransaction, name)
    if (!leaf || !allowed.test(leaf[2].trim())) return null
    normalizedTransaction = replaceContent(normalizedTransaction, leaf, '')
  }
  const normalizedHeader = replaceContent(header[2], transaction, normalizedTransaction)
  const normalizedXml = replaceContent(xml, header, normalizedHeader)
  const checksum = singleTag(normalizedXml, 'hash')
  if (!checksum || !/^[0-9a-f]{32}$/i.test(checksum[2].trim())) return null
  // The envelope checksum must be the last data element, outside the header.
  const newHeader = singleTag(normalizedXml, 'cabecalho')!
  if (checksum.index! <= newHeader.index! + newHeader[0].length) return null
  const afterChecksum = normalizedXml.slice(checksum.index! + checksum[0].length)
  if (!/^(?:\s*<\/(?:[A-Za-z_][\w.-]*:)?[A-Za-z_][\w.-]*\s*>)+\s*$/.test(afterChecksum)) return null
  return replaceContent(normalizedXml, checksum, '')
}

export function isScheduledObservationCandidate({
  scope, origin, httpStatus, type, classification, expectedType, manualTest,
}: {
  scope: unknown; origin: string; httpStatus: unknown; type: string; classification: string;
  expectedType: string; manualTest: boolean;
}) {
  if (!Array.isArray(scope) || !scope.length || scope.some(value => typeof value !== 'string') ||
      origin !== 'webservice' || manualTest || !Number.isInteger(Number(httpStatus)) ||
      Number(httpStatus) < 200 || Number(httpStatus) >= 300 || type !== expectedType) return false
  return (type === 'STATUS_PROTOCOLO' && classification === 'tecnico_informativo') ||
    (['DEMONSTRATIVO_ANALISE_CONTA', 'DEMONSTRATIVO_PAGAMENTO', 'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO'].includes(type) &&
     classification === 'sem_dados')
}
