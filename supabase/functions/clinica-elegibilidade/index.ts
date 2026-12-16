import { createClient } from 'npm:@supabase/supabase-js@2.102.1'
import {
  assertAllowedOrigin,
  corsHeadersForRequest,
  errorResponse,
  HttpError,
  jsonResponse,
  requireActiveProfile,
} from '../_shared/auth.ts'

const trim = (value: unknown) => String(value ?? '').trim()

const publishableKey = () => {
  const legacy = Deno.env.get('SUPABASE_ANON_KEY') || ''
  if (legacy) return legacy

  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}')
    const name = String(keys?.default || '')
    return name ? String(Deno.env.get(name) || '') : ''
  } catch {
    return ''
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    try {
      assertAllowedOrigin(req)
      return new Response('ok', { headers: corsHeadersForRequest(req) })
    } catch (error) {
      return errorResponse(error, req)
    }
  }

  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Método não permitido.' }, 405, req)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  try {
    const { user, profile } = await requireActiveProfile(req, admin)
    const body = await req.json().catch(() => ({}))
    const beneficiarioId = trim(body?.beneficiario_id)
    const requestedUnitId = trim(body?.unidade_id)

    if (!beneficiarioId) {
      throw new HttpError(400, 'Beneficiário não informado.')
    }

    const { data: beneficiario, error: beneficiaryError } = await admin
      .from('clinica_beneficiarios')
      .select('id,paciente_id,convenio_id,unidade_id,numero_carteira,validade_carteira,atendimento_rn,ativo')
      .eq('tenant_id', profile.tenant_id)
      .eq('id', beneficiarioId)
      .maybeSingle()

    if (beneficiaryError) throw beneficiaryError
    if (!beneficiario) throw new HttpError(404, 'Beneficiário não encontrado nesta organização.')
    if (beneficiario.ativo === false) throw new HttpError(409, 'Beneficiário está inativo.')
    if (!trim(beneficiario.numero_carteira)) throw new HttpError(400, 'Beneficiário sem número de carteirinha.')

    if (requestedUnitId && beneficiario.unidade_id && requestedUnitId !== String(beneficiario.unidade_id)) {
      throw new HttpError(409, 'A unidade informada não corresponde à unidade do beneficiário.')
    }

    const { data: paciente, error: patientError } = await admin
      .from('clinica_pacientes')
      .select('id,nome')
      .eq('tenant_id', profile.tenant_id)
      .eq('id', beneficiario.paciente_id)
      .maybeSingle()

    if (patientError) throw patientError
    if (!paciente) throw new HttpError(404, 'Paciente do beneficiário não encontrado nesta organização.')

    const unidadeId = requestedUnitId || trim(beneficiario.unidade_id)
    const authHeader = req.headers.get('Authorization') || ''
    const apiKey = publishableKey()

    const upstream = await fetch(`${supabaseUrl}/functions/v1/integracao-tiss`, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        ...(apiKey ? { apikey: apiKey } : {}),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        acao: 'verificar_elegibilidade',
        contexto: 'clinica',
        clinica_beneficiario_id: beneficiario.id,
        convenio_id: beneficiario.convenio_id,
        unidade_id: unidadeId || undefined,
        numero_carteira: beneficiario.numero_carteira,
        validade_carteira: beneficiario.validade_carteira || undefined,
        atendimento_rn: beneficiario.atendimento_rn ? 'S' : 'N',
        nome_beneficiario: paciente.nome,
      }),
    })

    const payload = await upstream.json().catch(() => null)
    if (!upstream.ok || payload?.success === false) {
      throw new HttpError(
        upstream.status >= 400 ? upstream.status : 502,
        payload?.error || 'Falha na verificação TISS de elegibilidade.',
      )
    }

    const result = payload?.data ?? payload ?? {}
    if (result?.validado_xsd !== true || typeof result?.elegivel !== 'boolean') throw new HttpError(422, 'Retorno sem validação conclusiva. Elegibilidade anterior preservada.')
    const elegivel = result.elegivel
    const validade = /^\d{4}-\d{2}-\d{2}$/.test(trim(result?.validade_carteira))
      ? trim(result.validade_carteira)
      : null
    const protocolo = trim(result?.protocolo || result?.numero_protocolo)

    const { data: persisted, error: persistError } = await admin.rpc(
      'clinica_registrar_resultado_elegibilidade',
      {
        p_tenant_id: profile.tenant_id,
        p_beneficiario_id: beneficiario.id,
        p_unidade_id: result?.unidade_id || unidadeId || null,
        p_elegivel: elegivel,
        p_resposta: result?.resposta || null,
        p_motivo_negativa: result?.motivo_negativa || null,
        p_codigo_glosa: result?.codigo_glosa || null,
        p_validade_carteira: validade,
        p_http_status: Number(result?.http_status || upstream.status || 200),
        p_protocolo: protocolo || null,
        p_dados_operacionais: {
          integracao_escopo: result?.integracao_escopo || null,
          integracao_herdada_padrao: Boolean(result?.integracao_herdada_padrao),
          unidade_id: result?.unidade_id || unidadeId || null,
          fonte: 'integracao-tiss',
        },
        p_consultado_por: user.id,
      },
    )

    if (persistError) throw persistError

    return jsonResponse({
      success: true,
      data: {
        ...result,
        beneficiario_id: beneficiario.id,
        paciente_id: paciente.id,
        historico_id: persisted?.historico_id || null,
        status_persistido: persisted?.status || (elegivel ? 'ativa' : 'inativa'),
        consultado_em: persisted?.consultado_em || new Date().toISOString(),
        persistido: Boolean(persisted?.historico_id),
      },
    }, 200, req)
  } catch (error) {
    return errorResponse(error, req)
  }
})
