import { TISS_CLINICAL_VERSIONS, tissServiceMatrix } from '../../supabase/functions/_shared/tissWebserviceCatalog.mjs'

export const ESTADOS_LABORATORIO = Object.freeze({
  pendente: 'Não executado',
  validado: 'XML sintético validado',
  somente_xml: 'Validação de XML existente',
  schema_indisponivel: 'XSD indisponível',
  catalogo_divergente: 'Catálogo divergente',
  falha: 'Falha na simulação',
  resposta_invalida: 'Resposta incompatível',
  manifesto_divergente: 'Manifestos divergentes na mesma versão',
})

export function criarMatrizLaboratorio(versoes = TISS_CLINICAL_VERSIONS) {
  return TISS_CLINICAL_VERSIONS.filter(v => versoes.includes(v)).flatMap(version =>
    Object.values(tissServiceMatrix(version)).map(metadata => ({
      version, service: metadata.id, metadata, estado: 'pendente', manifest: null,
    }))
  )
}
const camposCatalogo = ['id','version','wsdl','requestRoot','responseRoot','xsdPackaged','wsdlPackaged','wsdlVerified','status','transportImplemented','localGeneration']

export function conferirCatalogoLaboratorio(linha, capacidades) {
  const entries = Array.isArray(capacidades?.webservices) ? capacidades.webservices.filter(v => v?.version === linha.version) : []
  const remoto = entries.length === 1 ? entries[0].services?.[linha.service] : null
  if (!remoto || !camposCatalogo.every(c => remoto[c] === linha.metadata[c])) return 'catalogo_divergente'
  if (!linha.metadata.xsdPackaged) return 'schema_indisponivel'
  return linha.metadata.localGeneration ? 'pendente' : 'somente_xml'
}

export function conferirSimulacaoLaboratorio(linha, resposta) {
  const schema = 'tissWebServicesV' + linha.version.replaceAll('.', '_') + '.xsd'
  const manifest = resposta?.source_manifest_sha256
  const root = typeof resposta?.root === 'string' ? resposta.root.split(':').pop() : null
  if (resposta?.validated !== true || resposta.modo_teste !== true || resposta.transmitido !== false ||
      resposta.version !== linha.version || resposta.servico !== linha.service || root !== linha.metadata.requestRoot ||
      resposta.schema !== schema || typeof manifest !== 'string' || !/^[a-f0-9]{64}$/i.test(manifest)) {
    return { estado: 'resposta_invalida', manifest: null }
  }
  return { estado: 'validado', manifest: manifest.toLowerCase() }
}

// Only synthetic requests. One at a time, no automatic retry, no persistence.
// An interrupted request may finish at the server; its output is discarded.
export async function executarMatrizLaboratorio({ linhas, obterCapacidades, simular, ativo = () => true, atualizar = () => {} }) {
  const resultado = linhas.map(linha => ({ ...linha, estado:'pendente', manifest:null }))
  let capacidades
  try { capacidades = await obterCapacidades() } catch { return { linhas: resultado, erroCatalogo: true, interrompido: !ativo() } }
  if (!ativo()) return { linhas: resultado, erroCatalogo:false, interrompido:true }
  for (let i = 0; i < resultado.length; i++) {
    if (!ativo()) break
    const linha = resultado[i]
    let estado = conferirCatalogoLaboratorio(linha, capacidades)
    let evidencia = { estado, manifest:null }
    if (estado === 'pendente') {
      try {
        const resposta = await simular({ versao: linha.version, servico: linha.service })
        evidencia = conferirSimulacaoLaboratorio(linha, resposta)
      } catch {
        estado = 'falha'
        evidencia = { estado, manifest:null }
      }
    }
    if (!ativo()) break
    resultado[i] = { ...linha, ...evidencia }
    // A rolling deploy may serve different bundles in one run. Do not certify
    // a version with inconsistent evidence, even if each XML validated locally.
    const comprovadas = resultado.filter(r => r.version === linha.version && r.manifest)
    if (new Set(comprovadas.map(r => r.manifest)).size > 1) {
      for (let j = 0; j < resultado.length; j++) {
        if (resultado[j].version === linha.version && resultado[j].manifest) resultado[j] = { ...resultado[j], estado:'manifesto_divergente' }
      }
    }
    atualizar([...resultado])
  }
  return { linhas: resultado, erroCatalogo:false, interrompido:!ativo() }
}

export function relatorioLaboratorio(linhas, emitidoEm = new Date().toISOString()) {
  // Never export raw server responses, XML, credentials, identifiers or error text.
  return {
    emitido_em: emitidoEm, escopo: 'Pré-homologação técnica offline; não comprova homologação por operadora.',
    modo_solicitado: 'simulacao_sem_transmissao', dados: linhas.map(({version,service,metadata,estado,manifest}) => ({
      versao:version, servico:service, wsdl:metadata.wsdl, raiz_esperada:metadata.requestRoot,
      estado:ESTADOS_LABORATORIO[estado] || ESTADOS_LABORATORIO.pendente,
      manifesto_sha256:['validado','manifesto_divergente'].includes(estado) && typeof manifest === 'string' && /^[a-f0-9]{64}$/.test(manifest) ? manifest : null,
    })),
  }
}
