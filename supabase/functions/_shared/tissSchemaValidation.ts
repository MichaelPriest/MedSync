import {
  XmlDocument,
  XsdValidator,
  xmlRegisterInputProvider,
} from 'npm:libxml2-wasm@0.7.1'
import type { XmlInputProvider } from 'npm:libxml2-wasm@0.7.1'
import { ungzip } from 'npm:pako@2.1.0'
import { HttpError } from './auth.ts'
import {
  TISS_XSD_401_GZIP_BASE64_CHUNKS,
  TISS_XSD_401_MAIN,
  TISS_XSD_401_SOURCE_MANIFEST_SHA256,
  TISS_XSD_401_VERSION,
} from './tissSchemas401.generated.ts'
import {
  TISS_XSD_403_GZIP_BASE64_CHUNKS,
  TISS_XSD_403_MAIN,
  TISS_XSD_403_SOURCE_MANIFEST_SHA256,
  TISS_XSD_403_VERSION,
} from './tissSchemas403.generated.ts'

import {
  TISS_XSD_402_GZIP_BASE64_CHUNKS,
  TISS_XSD_402_MAIN,
  TISS_XSD_402_SOURCE_MANIFEST_SHA256,
  TISS_XSD_402_VERSION,
} from './tissSchemas402.generated.ts'
import { TISS_PACKAGED_XSD_VERSIONS } from './tissSchemaAvailability.mjs'

const TISS_NAMESPACE = 'http://www.ans.gov.br/padroes/tiss/schemas'
const trim = (value: unknown) => String(value ?? '').trim()
type SchemaBundle = { chunks: Readonly<Record<string, readonly string[]>>; ws: string; message: string; manifest: string }
const schemaBundles: Record<string, SchemaBundle> = {
  [TISS_XSD_401_VERSION]: { chunks: TISS_XSD_401_GZIP_BASE64_CHUNKS, ws: TISS_XSD_401_MAIN, message: 'tissV4_01_00.xsd', manifest: TISS_XSD_401_SOURCE_MANIFEST_SHA256 },
  [TISS_XSD_402_VERSION]: { chunks: TISS_XSD_402_GZIP_BASE64_CHUNKS, ws: TISS_XSD_402_MAIN, message: 'tissV4_02_00.xsd', manifest: TISS_XSD_402_SOURCE_MANIFEST_SHA256 },
  [TISS_XSD_403_VERSION]: { chunks: TISS_XSD_403_GZIP_BASE64_CHUNKS, ws: TISS_XSD_403_MAIN, message: 'tissV4_03_00.xsd', manifest: TISS_XSD_403_SOURCE_MANIFEST_SHA256 },
}
const availableBundle = (version: string) => {
  const bundle = Object.hasOwn(schemaBundles, version) ? schemaBundles[version] : null
  return TISS_PACKAGED_XSD_VERSIONS.includes(version) && bundle?.manifest && bundle.chunks[bundle.ws]?.length && bundle.chunks[bundle.message]?.length ? bundle : null
}
// libxml resolves relative imports synchronously during schema compilation.
// The context prevents common filenames (signature schemas) from crossing versions.
let activeSchemaVersion = ''
const schemaBytes = new Map<string, Uint8Array>()
const fileDescriptors = new Map<number, { bytes: Uint8Array; offset: number }>()
let nextDescriptor = 1
let inputProviderReady = false
const validators = new Map<string, XsdValidator>()

const decodeBase64 = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0))

const basename = (value: string) => {
  const clean = String(value || '').split(/[?#]/, 1)[0].replaceAll('\\', '/')
  const encoded = clean.slice(clean.lastIndexOf('/') + 1)
  try { return decodeURIComponent(encoded) } catch { return encoded }
}

const bytesForSchema = (name: string, explicitVersion = '') => {
  const file = basename(name)
  const versionFromUrl = String(name).match(/tiss:\/\/medsync\/(4\.0[123]\.00)\//)?.[1]
  const version = explicitVersion || versionFromUrl || activeSchemaVersion
  const bundle = availableBundle(version)
  if (!bundle || !Object.hasOwn(bundle.chunks, file)) return null
  const cacheKey = `${version}:${file}`
  const cached = schemaBytes.get(cacheKey)
  if (cached) return cached
  const encoded = bundle.chunks[file]?.join('')
  if (!encoded) return null
  const bytes = ungzip(decodeBase64(encoded))
  schemaBytes.set(cacheKey, bytes)
  return bytes
}

const ensureInputProvider = () => {
  if (inputProviderReady) return
  const provider: XmlInputProvider = {
    match: (filename: string) => Boolean(bytesForSchema(filename)),
    open: (filename: string) => {
      const bytes = bytesForSchema(filename)
      if (!bytes) return undefined
      const descriptor = nextDescriptor++
      fileDescriptors.set(descriptor, { bytes, offset: 0 })
      return descriptor
    },
    read: (descriptor: number, buffer: Uint8Array) => {
      const state = fileDescriptors.get(descriptor)
      if (!state) return -1
      if (state.offset >= state.bytes.byteLength) return 0
      const length = Math.min(buffer.byteLength, state.bytes.byteLength - state.offset)
      buffer.set(state.bytes.subarray(state.offset, state.offset + length))
      state.offset += length
      return length
    },
    close: (descriptor: number) => fileDescriptors.delete(descriptor),
  }
  if (!xmlRegisterInputProvider(provider)) {
    throw new Error('Não foi possível registrar o provedor local dos schemas TISS.')
  }
  inputProviderReady = true
}

const getValidator = (version: string, mainSchema: string) => {
  const cacheKey = `${version}:${mainSchema}`
  const cached = validators.get(cacheKey)
  if (cached) return cached
  ensureInputProvider()
  const main = bytesForSchema(mainSchema, version)
  if (!main) throw new Error(`Schema principal TISS ${version} não disponível no bundle runtime: ${mainSchema}.`)
  const schemaDocument = XmlDocument.fromBuffer(main, {
    url: `tiss://medsync/${version}/${mainSchema}`,
  })
  const previousVersion = activeSchemaVersion
  activeSchemaVersion = version
  try {
    const validator = XsdValidator.fromDoc(schemaDocument)
    validators.set(cacheKey, validator)
    return validator
  } finally {
    activeSchemaVersion = previousVersion
    schemaDocument.dispose()
  }
}

const normalizeVersion = (value: unknown) => {
  const raw = trim(value).replace(/^v/i, '').replaceAll('_', '.')
  const match = raw.match(/^0?([34])\.(\d{2})\.(\d{2})$/)
  return match ? `${Number(match[1])}.${match[2]}.${match[3]}` : ''
}

// Resolve the real payload by XML namespace and location, never by searching text.
// A SOAP header or comment cannot choose the version; multiple body payloads fail closed.
const payloadNamespaces = {
  t: TISS_NAMESPACE,
  s11: 'http://schemas.xmlsoap.org/soap/envelope/',
  s12: 'http://www.w3.org/2003/05/soap-envelope',
}
const inspectPayload = (xml: string) => {
  // JavaScript strings are Unicode; libxml2-wasm encodes fromString as UTF-8.
  // Align the declaration in the validation copy, without changing the exported XML or hash.
  const raw = trim(xml).replace(/^(<\?xml\b[^?]*?\bencoding\s*=\s*)(["'])[^"']+\2/i, '$1$2UTF-8$2')
  if (/<!DOCTYPE|<!ENTITY/i.test(raw)) throw new HttpError(400, 'DTD e entidades XML não são permitidas.')
  if (!raw.startsWith('<')) throw new HttpError(400, 'Payload TISS não é um XML válido para validação XSD.')
  let document: XmlDocument
  try { document = XmlDocument.fromString(raw) } catch {
    throw new HttpError(400, 'XML TISS malformado; confira a estrutura do documento.')
  }
  try {
    const isSoap = document.find('/s11:Envelope | /s12:Envelope', payloadNamespaces).length === 1
    const bodies = document.find('/s11:Envelope/s11:Body | /s12:Envelope/s12:Body', payloadNamespaces)
    const payloads = isSoap
      ? (bodies.length === 1 ? bodies[0].find('./*', payloadNamespaces) : [])
      : document.find('/*', payloadNamespaces)
    if (payloads.length !== 1 || payloads[0].find('self::t:*', payloadNamespaces).length !== 1) {
      throw new HttpError(400, 'XML TISS deve conter um único payload no namespace oficial da ANS.')
    }
    const payload = payloads[0]
    if (isSoap && bodies[0].find('./text()[normalize-space(.) != ""]', payloadNamespaces).length) {
      throw new HttpError(400, 'SOAP Body contém texto fora do payload TISS.')
    }
    const headers = payload.find('./t:cabecalho/t:Padrao', payloadNamespaces)
    const version = headers.length === 1 ? normalizeVersion(headers[0].content) : ''
    const isFault = payload.find('self::t:tissFaultWS', payloadNamespaces).length === 1
    if (!version && !isFault) throw new HttpError(400, 'XML TISS sem versão única e válida no cabeçalho.')
    const canonical = payload.canonicalizeToString()
    const root = canonical.match(/^<((?:[\w.-]+:)?[\w.-]+)/)?.[1] || null
    return { payload: isSoap ? canonical : raw, root, version }
  } finally { document.dispose() }
}

const firstValidationDetail = (error: any) => {
  const details = Array.isArray(error?.details) ? error.details : []
  return details[0] || {}
}

const validationLocation = (error: any) => {
  const first = firstValidationDetail(error)
  const line = Number(first?.line || 0)
  const xpath = trim(first?.xpath)
  if (line > 0 && xpath) return ` (linha ${line}, elemento ${xpath})`
  if (line > 0) return ` (linha ${line})`
  if (xpath) return ` (elemento ${xpath})`
  return ''
}

// O libxml pode incluir o conteúdo inválido no texto do erro. Redigimos somente
// o valor rejeitado, preservando nome do elemento, facet e pattern para diagnóstico.
// Assim nenhum login/senha TISS é devolvido mesmo quando a falha ocorre no cabeçalho.
const validationHint = (error: any) => {
  const first = firstValidationDetail(error)
  const raw = trim(first?.message || first?.msg || '')
  if (!raw) return ''
  const sanitized = raw
    .replace(/(The value\s+)'[^']*'/gi, "$1'[valor]'")
    .replace(/(The value\s+)"[^"]*"/gi, '$1"[valor]"')
    .replace(/(value\s+)'[^']*'/gi, "$1'[valor]'")
    .replace(/(value\s+)"[^"]*"/gi, '$1"[valor]"')
    .replace(/\s+/g, ' ')
    .slice(0, 400)
  return sanitized ? ` Motivo XSD: ${sanitized}` : ''
}

export type TissSchemaValidationResult = {
  validated: boolean
  version: string
  schema: string | null
  source_manifest_sha256: string | null
  root: string | null
}

export const validateTissPayload = (xml: string, version: string): TissSchemaValidationResult => {
  const supportedVersion = normalizeVersion(version)
  const bundle = availableBundle(supportedVersion)
  if (!bundle) throw new HttpError(400, `Validação XSD oficial não disponível para TISS ${version}.`)
  const { payload, root, version: detectedVersion } = inspectPayload(xml)
  if (detectedVersion && detectedVersion !== supportedVersion) {
    throw new HttpError(400, `XML TISS ${detectedVersion} incompatível com a integração configurada em ${supportedVersion}.`)
  }
  const localRoot = String(root || '').split(':').pop() || ''
  const mainSchema = localRoot === 'mensagemTISS' ? bundle.message : bundle.ws
  const document = XmlDocument.fromString(payload)
  try {
    getValidator(supportedVersion, mainSchema).validate(document)
  } catch (error) {
    const location = validationLocation(error)
    const hint = validationHint(error)
    throw new HttpError(
      400,
      `XML TISS ${supportedVersion} inválido conforme o XSD oficial da ANS${location}.${hint} Corrija a estrutura antes do envio.`,
    )
  } finally {
    document.dispose()
  }
  return {
    validated: true,
    version: supportedVersion,
    schema: mainSchema,
    source_manifest_sha256: bundle.manifest,
    root,
  }
}

export const validateTiss401Payload = (xml: string): TissSchemaValidationResult => (
  validateTissPayload(xml, TISS_XSD_401_VERSION)
)

export const assertTissPayloadBeforeTransport = (config: any, xml: string): TissSchemaValidationResult => {
  const configuredVersion = normalizeVersion(config?.versao_padrao)
  if (trim(config?.versao_padrao) && !configuredVersion) {
    throw new HttpError(400, 'Versão TISS configurada inválida.')
  }
  const effectiveVersion = configuredVersion || inspectPayload(xml).version
  if (!availableBundle(effectiveVersion)) {
    throw new HttpError(400, `Validação XSD oficial indisponível para TISS ${effectiveVersion || 'não identificada'}. O XML não pode ser liberado nem transmitido sem o schema exato da ANS.`)
  }
  return validateTissPayload(xml, effectiveVersion)
}
