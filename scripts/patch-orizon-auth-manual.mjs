import fs from 'node:fs'

const replaceOnce = (file, from, to) => {
  let source = fs.readFileSync(file, 'utf8')
  const count = source.split(from).length - 1
  if (count !== 1) throw new Error(`${file}: esperava 1 ocorrência, encontrei ${count}`)
  source = source.replace(from, to)
  fs.writeFileSync(file, source)
}

replaceOnce(
  'supabase/functions/_shared/tiss.ts',
  `export const providerIdentityXml = (config: any) => {
  const cnpj = providerCnpj(config)
  const globalCode = globalProviderCode(config)

  if (globalCode && !sameProviderIdentity(globalCode, cnpj)) return providerCodeIdentity(globalCode)`,
  `export const providerIdentityXml = (config: any) => {
  const cnpj = providerCnpj(config)
  const globalCode = globalProviderCode(config)
  const explicitCode = explicitProviderCode(config)

  // O manual Orizon/Fature usa codigoPrestadorNaOperadora no remetente e no corpo.
  // Quando o fluxo já resolveu uma identidade explícita (guia/lote/protocolo),
  // ela deve prevalecer no cabeçalho Orizon mesmo que exista CNPJ global.
  if (isOrizonProvider(config) && explicitCode) return providerCodeIdentity(resolveProviderCode(config, explicitCode))
  if (globalCode && !sameProviderIdentity(globalCode, cnpj)) return providerCodeIdentity(globalCode)`,
)

replaceOnce(
  'supabase/functions/_shared/tissTransport.ts',
  `    const orizon = isOrizonProvider(config)
    if (orizon) {
      if (!trim(config?.certificado_base64)) {
        throw new HttpError(400, 'Certificado digital Orizon não configurado. O WebService exige autenticação cliente mTLS com certificado previamente cadastrado na Orizon.')
      }
      const { cert, key } = pfxToPem(config)
      client = Deno.createHttpClient({ cert, key })
    } else if (String(config?.auth_type || '').toUpperCase() === 'CERTIFICATE') {
      const { cert, key } = pfxToPem(config)
      client = Deno.createHttpClient({ cert, key })
    }`,
  `    const orizon = isOrizonProvider(config)
    const authType = String(config?.auth_type || 'BASIC').toUpperCase()
    if (orizon && authType === 'CERTIFICATE') {
      if (!trim(config?.certificado_base64)) {
        throw new HttpError(400, 'Certificado digital Orizon não configurado para o modo de autenticação por certificado.')
      }
      const { cert, key } = pfxToPem(config)
      client = Deno.createHttpClient({ cert, key })
    } else if (!orizon && authType === 'CERTIFICATE') {
      const { cert, key } = pfxToPem(config)
      client = Deno.createHttpClient({ cert, key })
    }`,
)

replaceOnce(
  'supabase/functions/integracao-orizon/index.ts',
  `  versao_padrao: config?.versao_padrao || '4.03.00',
  url_lote_guias: config?.url_lote_guias || '',`,
  `  versao_padrao: config?.versao_padrao || '4.03.00',
  auth_type: String(config?.auth_type || 'BASIC').toUpperCase(),
  url_lote_guias: config?.url_lote_guias || '',`,
)

replaceOnce(
  'src/components/integracoes/OrizonProviderPanel.jsx',
  `  const active = provider?.integration_provider === 'ORIZON'
  const credentialsReady = Boolean(provider?.certificado_configurado && provider?.login_configurado && provider?.chave_transmissao_configurada)
  const multipleCodes = providerCodes.length > 1`,
  `  const active = provider?.integration_provider === 'ORIZON'
  const authType = String(provider?.auth_type || 'BASIC').toUpperCase()
  const credentialsReady = authType === 'CERTIFICATE'
    ? Boolean(provider?.certificado_configurado)
    : Boolean(provider?.login_configurado && provider?.chave_transmissao_configurada)
  const credentialModeLabel = authType === 'CERTIFICATE' ? 'Certificado digital' : 'Login + Chave MD5'
  const multipleCodes = providerCodes.length > 1`,
)

replaceOnce(
  'src/components/integracoes/OrizonProviderPanel.jsx',
  'Presets 4.02/4.03, gzip, login/chave TISS e certificado cliente mTLS.',
  'Presets 4.02/4.03, gzip e autenticação por Login + Chave MD5 ou Certificado Digital, conforme homologação.',
)

replaceOnce(
  'src/components/integracoes/OrizonProviderPanel.jsx',
  'Login + Chave de Transmissão entram no cabeçalho TISS e o certificado digital cliente autentica a conexão TLS. Os três itens são necessários para o canal Orizon; a chave é convertida para MD5 no servidor.',
  'O manual Orizon permite Login + Chave de Transmissão (MD5 no cabeçalho TISS) ou Certificado Digital previamente homologado. O MedSync usa somente o modo selecionado na configuração.',
)

replaceOnce(
  'src/components/integracoes/OrizonProviderPanel.jsx',
  `<span className="rounded-lg bg-white px-2 py-1 text-gray-700">TISS {provider.versao_padrao}</span>`,
  `<span className="rounded-lg bg-white px-2 py-1 text-gray-700">TISS {provider.versao_padrao}</span>
                  <span className="rounded-lg bg-white px-2 py-1 text-gray-700">{credentialModeLabel}</span>`,
)

replaceOnce(
  'src/components/integracoes/OrizonProviderPanel.jsx',
  `{!credentialsReady && <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />Cadastre Login + Chave de Transmissão e certificado digital cliente antes de testar.</div>}`,
  `{!credentialsReady && <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />{authType === 'CERTIFICATE' ? 'Cadastre o Certificado Digital homologado na Orizon antes de testar.' : 'Cadastre Login e Chave de Transmissão antes de testar.'}</div>}`,
)
