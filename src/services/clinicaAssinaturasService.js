import { supabase } from '../lib/supabase/client'

const dataUrlToBlob = async (dataUrl) => {
  const response = await fetch(dataUrl)
  if (!response.ok) throw new Error('Não foi possível preparar a imagem da assinatura.')
  return response.blob()
}

const sha256Hex = async (blob) => {
  const buffer = await blob.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, '0')).join('')
}

const safePart = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-zA-Z0-9_-]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 60) || 'assinatura'

export async function salvarAssinaturaDigitalClinica({
  tenantId,
  assinatura,
  atendimentoId = null,
  pacienteId = null,
  profissionalId = null,
  guiaId = null,
  tipoDocumento,
  referenciaId = null,
  papelAssinante,
  nomeAssinante,
  documentoAssinante = null,
  metadata = {},
}) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  if (!assinatura?.dataUrl) throw new Error('Capture a assinatura antes de salvar.')
  if (!tipoDocumento) throw new Error('Tipo do documento assinado não informado.')
  if (!papelAssinante) throw new Error('Papel do assinante não informado.')
  if (!String(nomeAssinante || '').trim()) throw new Error('Nome do assinante é obrigatório.')

  const blob = await dataUrlToBlob(assinatura.dataUrl)
  const hash = await sha256Hex(blob)
  const day = new Date().toISOString().slice(0, 10)
  const uuid = crypto.randomUUID()
  const storagePath = `${tenantId}/clinica/assinaturas/${day}/${safePart(tipoDocumento)}-${uuid}.png`

  const { error: uploadError } = await supabase.storage
    .from('anexos')
    .upload(storagePath, blob, {
      cacheControl: '3600',
      contentType: 'image/png',
      upsert: false,
    })
  if (uploadError) throw uploadError

  const dispositivo = {
    userAgent: navigator.userAgent,
    platform: navigator.platform || null,
    touchPoints: navigator.maxTouchPoints || 0,
    capturedAtClient: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('clinica_assinaturas_digitais')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId || null,
      paciente_id: pacienteId || null,
      profissional_id: profissionalId || null,
      guia_id: guiaId || null,
      tipo_documento: tipoDocumento,
      referencia_id: referenciaId || null,
      papel_assinante: papelAssinante,
      nome_assinante: String(nomeAssinante).trim(),
      documento_assinante: String(documentoAssinante || '').trim() || null,
      storage_path: storagePath,
      mime_type: 'image/png',
      sha256: hash,
      largura: assinatura.width || null,
      altura: assinatura.height || null,
      dispositivo,
      metadata: {
        ...metadata,
        stroke_count: Array.isArray(assinatura.strokes) ? assinatura.strokes.length : null,
      },
    })
    .select('*')
    .single()

  if (error) {
    await supabase.storage.from('anexos').remove([storagePath])
    throw error
  }

  return data
}

export async function listarAssinaturasDigitaisClinica({
  tenantId,
  atendimentoId = null,
  pacienteId = null,
  guiaId = null,
}) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_assinaturas_digitais')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('capturada_em', { ascending: false })

  if (atendimentoId) query = query.eq('atendimento_id', atendimentoId)
  if (pacienteId) query = query.eq('paciente_id', pacienteId)
  if (guiaId) query = query.eq('guia_id', guiaId)

  const { data, error } = await query
  if (error) throw error
  return data || []
}
