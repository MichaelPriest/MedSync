import { supabase } from '../lib/supabase/client'

export const FOTO_BUCKET = 'clinica-fotos-perfil'
export const FOTO_MAX_BYTES = 32 * 1024
export const FOTO_ALVO_BYTES = 20 * 1024
const TIPOS = { pacientes: 'clinica_pacientes', profissionais: 'clinica_profissionais' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function caminhoFotoClinica({ tenantId, tipo, id }) {
  if (!Object.hasOwn(TIPOS, tipo) || !UUID.test(tenantId || '') || !UUID.test(id || '')) throw new Error('Identificação da foto inválida.')
  return tenantId + '/' + tipo + '/' + id + '.webp'
}

export function validarArquivoFoto(file) {
  if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Selecione uma imagem JPG, PNG ou WebP.')
  if (!file.size || file.size > 12 * 1024 * 1024) throw new Error('Selecione uma imagem de até 12 MB.')
}

export async function compactarFotoClinica(file) {
  validarArquivoFoto(file)
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const { naturalWidth: w, naturalHeight: h } = image
    if (!w || !h || w * h > 40_000_000) throw new Error('Imagem inválida ou com resolução muito alta.')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('Não foi possível preparar a foto.')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 256, 256)
    const lado = Math.min(w,h)
    ctx.drawImage(image,(w-lado)/2,(h-lado)/2,lado,lado,0,0,256,256)
    let menor = null
    for (const qualidade of [0.82,0.72,0.62,0.52,0.42,0.32,0.22,0.12]) {
      const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/webp',qualidade))
      if (!blob || blob.type !== 'image/webp') throw new Error('Seu navegador não suporta a conversão WebP. Utilize um navegador atualizado.')
      if (!menor || blob.size < menor.size) menor = blob
      if (blob.size <= FOTO_ALVO_BYTES) return blob
    }
    if (menor?.size <= FOTO_MAX_BYTES) return menor
    throw new Error('Não foi possível comprimir a foto para 32 KB. Selecione outra imagem.')
  } finally { URL.revokeObjectURL(url) }
}

export async function carregarFotoClinica(args) {
  const { data,error } = await supabase.storage.from(FOTO_BUCKET).download(caminhoFotoClinica(args))
  if (error) throw error
  return data
}

// A operação ocorre após o cadastro existir. Nunca recria o cadastro se a foto falhar.
export async function salvarFotoClinica({ tenantId,tipo,id,blob,remover = false }) {
  const path = caminhoFotoClinica({tenantId,tipo,id})
  if (!blob && !remover) return
  const storage = supabase.storage.from(FOTO_BUCKET)
  if (blob && (blob.type !== 'image/webp' || !blob.size || blob.size > FOTO_MAX_BYTES)) throw new Error('Foto WebP inválida.')
  const { error } = blob
    ? await storage.upload(path,blob,{upsert:true,contentType:'image/webp',cacheControl:'0'})
    : await storage.remove([path])
  if (error) throw error
  const { error: updateError } = await supabase.from(TIPOS[tipo])
    .update({foto_atualizada_em: blob ? new Date().toISOString() : null})
    .eq('tenant_id',tenantId).eq('id',id).select('id').single()
  if (updateError) throw updateError
}
