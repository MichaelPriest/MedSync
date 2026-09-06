from pathlib import Path


def patch(path, old, new, expected=1):
    p = Path(path)
    text = p.read_text(encoding='utf-8')
    found = text.count(old)
    if found != expected:
        raise SystemExit(f'{path}: esperado {expected} ocorrência(s), encontrado {found}: {old[:140]!r}')
    p.write_text(text.replace(old, new), encoding='utf-8')


# -----------------------------------------------------------------------------
# Competência no detalhe: Janeiro/2026
# -----------------------------------------------------------------------------
patch(
    'src/pages/app/DetalhesConciliacao.jsx',
    """const formatarCompetencia = (value) => {\n  if (!value) return 'N/A'\n  const match = String(value).trim().match(/^(\\d{4})-(\\d{2})/)\n  if (!match) return 'N/A'\n  return `${match[2]}/${match[1]}`\n}\n""",
    """const MESES_COMPETENCIA = [\n  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',\n  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'\n]\n\nconst formatarCompetencia = (value) => {\n  if (!value) return 'N/A'\n  const match = String(value).trim().match(/^(\\d{4})-(\\d{2})/)\n  if (!match) return 'N/A'\n  const mes = Number(match[2])\n  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return 'N/A'\n  return `${MESES_COMPETENCIA[mes - 1]}/${match[1]}`\n}\n""",
)


LOT_HELPERS_OLD = """const normalizeLot = (value: unknown) => {\n  const text = trim(value)\n  if (!text) return ''\n  const numericSuffix = text.match(/(\\d+)\\s*$/)?.[1]\n  return normalizeIdentifier(numericSuffix || text)\n}\n"""

LOT_HELPERS_NEW = """const LOT_TYPE_ALIASES = [\n  { type: 'PS', aliases: ['PRONTOSOCORRO', 'PS'] },\n  { type: 'INT', aliases: ['INTERNACAO', 'INT'] },\n  { type: 'AMB', aliases: ['AMBULATORIAL', 'AMB'] },\n  { type: 'EXA', aliases: ['EXAMES', 'EXAME', 'EXA'] },\n]\n\nconst compactLot = (value: unknown) => trim(value)\n  .normalize('NFD')\n  .replace(/[\\u0300-\\u036f]/g, '')\n  .toUpperCase()\n  .replace(/[^A-Z0-9]/g, '')\n\nconst normalizeLotReference = (value: unknown) => {\n  const source = compactLot(value)\n  if (!source) return ''\n  return /^\\d+$/.test(source) ? source.replace(/^0+(?=\\d)/, '') : source\n}\n\nconst parseLotIdentity = (value: unknown) => {\n  const source = compactLot(value)\n  if (!source) return { type: '', reference: '', canonical: '' }\n  for (const entry of LOT_TYPE_ALIASES) {\n    for (const alias of [...entry.aliases].sort((a, b) => b.length - a.length)) {\n      if (!source.startsWith(alias) || source.length === alias.length) continue\n      const reference = normalizeLotReference(source.slice(alias.length))\n      if (reference) return { type: entry.type, reference, canonical: `${entry.type}:${reference}` }\n    }\n  }\n  const reference = normalizeLotReference(source)\n  return { type: '', reference, canonical: reference ? `REF:${reference}` : '' }\n}\n\nconst normalizeLot = (value: unknown) => parseLotIdentity(value).canonical\n"""

LOT_ROWS_OLD_AUTO = """const lotsFromConciliation = (row: Record<string, any>) => {\n  const metadata = row?.metadata && typeof row.metadata === 'object' ? row.metadata : {}\n  return [\n    row.numero_lote,\n    metadata.numero_lote,\n    metadata.lote,\n    metadata.pre_nota,\n    metadata.preNota,\n    metadata?.xml_processado?.numero_lote,\n  ].map(normalizeLot).filter(Boolean)\n}\n"""

LOT_ROWS_NEW_AUTO = """const lotIdentitiesFromConciliation = (row: Record<string, any>) => {\n  const metadata = row?.metadata && typeof row.metadata === 'object' ? row.metadata : {}\n  return [\n    row.numero_lote,\n    metadata.numero_lote,\n    metadata.lote,\n    metadata.pre_nota,\n    metadata.preNota,\n    metadata?.xml_processado?.numero_lote,\n  ].map(parseLotIdentity).filter((item) => item.reference)\n}\n\nconst lotMatchesConciliation = (row: Record<string, any>, incomingLot: unknown) => {\n  const incoming = parseLotIdentity(incomingLot)\n  if (!incoming.reference) return false\n  return lotIdentitiesFromConciliation(row).some((candidate) => (\n    candidate.reference === incoming.reference && (!incoming.type || candidate.type === incoming.type)\n  ))\n}\n"""

# Auto-conciliação: preserva categoria do lote e cruza protocolo+lote por interseção.
path = 'supabase/functions/_shared/tissAutoConciliation.ts'
patch(path, LOT_HELPERS_OLD, LOT_HELPERS_NEW)
patch(path, LOT_ROWS_OLD_AUTO, LOT_ROWS_NEW_AUTO)
patch(
    path,
    """  const normalizedProtocol = normalizeIdentifier(seed.protocol)\n  const normalizedLot = normalizeLot(seed.lot)\n  const matches = (data || []).filter((row: any) => {\n    const protocolMatch = normalizedProtocol && protocolsFromConciliation(row).includes(normalizedProtocol)\n    const lotMatch = normalizedLot && lotsFromConciliation(row).includes(normalizedLot)\n    return Boolean(protocolMatch || lotMatch)\n  })\n\n  if (matches.length === 1) return matches[0]\n  if (matches.length > 1) {\n    throw new Error(`AUTO_CONCILIACAO_REVISAO: ${matches.length} conciliações já correspondem ao protocolo/lote retornado.`)\n  }\n  return null\n""",
    """  const normalizedProtocol = normalizeIdentifier(seed.protocol)\n  const incomingLot = parseLotIdentity(seed.lot)\n  const rows = data || []\n  const protocolMatches = normalizedProtocol\n    ? rows.filter((row: any) => protocolsFromConciliation(row).includes(normalizedProtocol))\n    : rows\n  const lotMatches = incomingLot.reference\n    ? rows.filter((row: any) => lotMatchesConciliation(row, seed.lot))\n    : rows\n  const matches = rows.filter((row: any) => (\n    (!normalizedProtocol || protocolsFromConciliation(row).includes(normalizedProtocol)) &&\n    (!incomingLot.reference || lotMatchesConciliation(row, seed.lot))\n  ))\n\n  if (matches.length === 1) return matches[0]\n  if (matches.length > 1) {\n    throw new Error(`AUTO_CONCILIACAO_REVISAO: ${matches.length} conciliações já correspondem ao protocolo/lote retornado.`)\n  }\n  if (normalizedProtocol && incomingLot.reference && (protocolMatches.length || lotMatches.length)) {\n    throw new Error('AUTO_CONCILIACAO_REVISAO: protocolo e lote do retorno apontam para conciliações diferentes; vínculo automático bloqueado.')\n  }\n  return null\n""",
)

# Processador financeiro: mesma identidade estrita de lote.
path = 'supabase/functions/processar-tiss-retorno/index.ts'
patch(path, LOT_HELPERS_OLD.replace('  const text = trim(value)\n', "  const text = String(value ?? '').trim()\n"), LOT_HELPERS_NEW.replace('const compactLot = (value: unknown) => trim(value)\n', "const compactLot = (value: unknown) => String(value ?? '').trim()\n"))
patch(
    path,
    """const lotsFromConciliation = (row: Record<string, any>) => {\n  const metadata = asObject(row.metadata)\n  return [\n    row.numero_lote,\n    metadata.numero_lote,\n    metadata.lote,\n    metadata.pre_nota,\n    metadata.preNota,\n    asObject(metadata.xml_processado).numero_lote,\n  ].map(normalizeLot).filter(Boolean)\n}\n""",
    """const lotIdentitiesFromConciliation = (row: Record<string, any>) => {\n  const metadata = asObject(row.metadata)\n  return [\n    row.numero_lote,\n    metadata.numero_lote,\n    metadata.lote,\n    metadata.pre_nota,\n    metadata.preNota,\n    asObject(metadata.xml_processado).numero_lote,\n  ].map(parseLotIdentity).filter((item) => item.reference)\n}\n\nconst lotMatchesConciliation = (row: Record<string, any>, incomingLot: unknown) => {\n  const incoming = parseLotIdentity(incomingLot)\n  if (!incoming.reference) return false\n  return lotIdentitiesFromConciliation(row).some((candidate) => (\n    candidate.reference === incoming.reference && (!incoming.type || candidate.type === incoming.type)\n  ))\n}\n""",
)
patch(
    path,
    """  if (explicitId) {\n    const explicit = candidates.filter((row) => String(row.id) === String(explicitId))\n    if (explicit.length === 1) return { row: explicit[0], criterion: 'conciliacao_id' }\n    if (explicit.length > 1) throw new Error('Conciliação explícita duplicada no conjunto de candidatos.')\n  }\n\n  const normalizedProtocol = normalizeIdentifier(protocol)\n  const normalizedLot = normalizeLot(lot)\n\n  let matches = candidates\n  const criteria: string[] = []\n\n  if (normalizedProtocol) {\n    const byProtocol = candidates.filter((row) => protocolsFromConciliation(row).includes(normalizedProtocol))\n    if (byProtocol.length) {\n      matches = byProtocol\n      criteria.push('protocolo')\n    }\n  }\n\n  if (normalizedLot) {\n    const base = matches.length ? matches : candidates\n    const byLot = base.filter((row) => lotsFromConciliation(row).includes(normalizedLot))\n    if (byLot.length) {\n      matches = byLot\n      criteria.push('lote')\n    }\n  }\n\n  if (matches.length === 1 && criteria.length) return { row: matches[0], criterion: criteria.join('+') }\n""",
    """  const normalizedProtocol = normalizeIdentifier(protocol)\n  const incomingLot = parseLotIdentity(lot)\n\n  if (explicitId) {\n    const explicit = candidates.filter((row) => String(row.id) === String(explicitId))\n    if (explicit.length === 1) {\n      const row = explicit[0]\n      if (normalizedProtocol && !protocolsFromConciliation(row).includes(normalizedProtocol)) {\n        throw new Error('Conciliação vinculada não corresponde ao protocolo informado no retorno TISS.')\n      }\n      if (incomingLot.reference && !lotMatchesConciliation(row, lot)) {\n        throw new Error('Conciliação vinculada não corresponde ao lote/pré-nota informado no retorno TISS.')\n      }\n      return { row, criterion: 'conciliacao_id' }\n    }\n    if (explicit.length > 1) throw new Error('Conciliação explícita duplicada no conjunto de candidatos.')\n  }\n\n  let matches = candidates\n  const criteria: string[] = []\n\n  if (normalizedProtocol) {\n    matches = matches.filter((row) => protocolsFromConciliation(row).includes(normalizedProtocol))\n    criteria.push('protocolo')\n  }\n\n  if (incomingLot.reference) {\n    matches = matches.filter((row) => lotMatchesConciliation(row, lot))\n    criteria.push('lote')\n  }\n\n  if (matches.length === 1 && criteria.length) return { row: matches[0], criterion: criteria.join('+') }\n""",
)

# Guardas de regressão do pacote.
path = 'tests/tissEdgeScopeGuards.test.mjs'
p = Path(path)
text = p.read_text(encoding='utf-8')
append = """\ntest('lote tipado não perde PS/AMB/INT/EXA no vínculo financeiro', () => {\n  const auto = read('supabase/functions/_shared/tissAutoConciliation.ts')\n  const processor = read('supabase/functions/processar-tiss-retorno/index.ts')\n  for (const source of [auto, processor]) {\n    assert.match(source, /parseLotIdentity/)\n    assert.match(source, /lotMatchesConciliation/)\n    assert.match(source, /candidate\.reference === incoming\.reference/)\n    assert.match(source, /!incoming\.type \\|\\| candidate\.type === incoming\.type/)\n  }\n  assert.doesNotMatch(processor, /const base = matches\.length \? matches : candidates/)\n})\n\ntest('detalhe exibe competência por mês e ano em linguagem humana', () => {\n  const details = read('src/pages/app/DetalhesConciliacao.jsx')\n  assert.match(details, /'Janeiro'.*'Fevereiro'.*'Março'/s)\n  assert.match(details, /MESES_COMPETENCIA\\[mes - 1\\]/)\n})\n"""
if "lote tipado não perde PS/AMB/INT/EXA" not in text:
    p.write_text(text.rstrip() + '\n' + append, encoding='utf-8')
