import { createClient } from 'npm:@supabase/supabase-js@2.102.1'
import {
  assertAllowedOrigin,
  corsHeadersForRequest,
  errorResponse,
  HttpError,
  jsonResponse,
  requireActiveProfile,
} from '../_shared/auth.ts'

const OCL_BASE_URL = 'https://consulta-ocl.apps.sa-1a.mendixcloud.com/rest/oclservice/ANS'
const ALLOWED_TABLES = new Set(['22'])

const clean = (value: unknown) => String(value ?? '').trim()

const normalizeRows = (payload: any) => {
  const candidates = [
    payload,
    payload?.data,
    payload?.results,
    payload?.items,
    payload?.rows,
    payload?.concepts,
    payload?.content,
  ]

  const rows = candidates.find(Array.isArray) || []

  return rows
    .map((row: any) => ({
      codigo: clean(
        row?.Codigo
        ?? row?.codigo
        ?? row?.Code
        ?? row?.code
        ?? row?.id
        ?? row?.mnemonic
      ),
      descricao: clean(
        row?.Descricao
        ?? row?.descricao
        ?? row?.Display
        ?? row?.display
        ?? row?.Name
        ?? row?.name
        ?? row?.text
      ),
      versao: clean(
        row?.Versao
        ?? row?.versao
        ?? row?.Version
        ?? row?.version
        ?? row?.source_version
      ) || null,
      ativo: row?.ativo === undefined && row?.active === undefined
        ? true
        : Boolean(row?.ativo ?? row?.active),
      raw: row,
    }))
    .filter((row: any) => row.codigo && row.descricao)
}

const extractTotal = (payload: any, fallback: number) => {
  const value = payload?.total
    ?? payload?.Total
    ?? payload?.count
    ?? payload?.Count
    ?? payload?.total_count
    ?? payload?.totalCount
    ?? payload?.pagination?.total
    ?? payload?.meta?.total

  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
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
    const { profile } = await requireActiveProfile(req, admin)

    const body = await req.json().catch(() => ({}))
    const tabela = clean(body?.tabela || '22')
    const busca = clean(body?.busca || body?.q)
    const pagina = Math.max(1, Math.min(50, Number(body?.pagina || body?.page || 1) || 1))

    if (!ALLOWED_TABLES.has(tabela)) {
      throw new HttpError(400, 'Tabela TUSS não habilitada para este endpoint.')
    }

    if (busca.length < 2) {
      throw new HttpError(400, 'Digite ao menos 2 caracteres para pesquisar na TUSS.')
    }

    if (busca.length > 80) {
      throw new HttpError(400, 'Termo de busca muito longo.')
    }

    const { data: localRows, error: localError } = await admin.rpc('clinica_buscar_tuss_22_local', {
      p_tenant_id: profile.tenant_id,
      p_busca: busca,
      p_limit: 30,
    })

    if (localError) {
      console.error('TUSS 22 local fallback error', {
        message: localError.message,
        tenant_id: profile.tenant_id,
      })
    } else if (Array.isArray(localRows) && localRows.length > 0) {
      const itens = localRows.map((row: any) => ({
        codigo: clean(row?.codigo),
        descricao: clean(row?.descricao),
        versao: clean(row?.versao) || null,
        ativo: row?.ativo !== false,
        fonte: clean(row?.fonte) || 'Tabela comercial vinculada à TUSS 22',
      }))

      return jsonResponse({
        success: true,
        data: {
          tabela,
          pagina: 1,
          busca,
          total: itens.length,
          itens,
          fonte: 'Base local do convênio com códigos TUSS 22',
          fonte_url: 'https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss/codigos-da-tuss',
          atualizado_em: new Date().toISOString(),
          origem_local: true,
        },
      }, 200, req)
    }

    const url = new URL(`${OCL_BASE_URL}/concepts/tuss-${tabela}`)
    url.searchParams.set('page', String(pagina))
    url.searchParams.set('q', busca)

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 18000)

    let upstream: Response
    try {
      upstream = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return jsonResponse({
          success: true,
          data: {
            tabela,
            pagina,
            busca,
            total: 0,
            itens: [],
            fonte: 'ANS/OCL',
            fonte_url: 'https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss/codigos-da-tuss',
            atualizado_em: new Date().toISOString(),
            aviso: 'A ANS/OCL está demorando para responder. Tente novamente em alguns instantes.',
          },
        }, 200, req)
      }
      throw error
    } finally {
      clearTimeout(timeout)
    }

    const rawText = await upstream.text()

    if (!upstream.ok) {
      console.error('ANS/OCL TUSS upstream error', {
        status: upstream.status,
        tabela,
        pagina,
        busca_length: busca.length,
        body_preview: rawText.slice(0, 500),
      })

      if (upstream.status >= 500) {
        return jsonResponse({
          success: true,
          data: {
            tabela,
            pagina,
            busca,
            total: 0,
            itens: [],
            fonte: 'ANS/OCL',
            fonte_url: 'https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss/codigos-da-tuss',
            atualizado_em: new Date().toISOString(),
            aviso: `A ANS/OCL está temporariamente indisponível (HTTP ${upstream.status}).`,
          },
        }, 200, req)
      }

      throw new HttpError(424, `A ANS/OCL respondeu com status ${upstream.status}.`)
    }

    let payload: any
    try {
      payload = rawText ? JSON.parse(rawText) : []
    } catch {
      throw new HttpError(502, 'A ANS/OCL retornou uma resposta que não está em JSON.')
    }

    const itens = normalizeRows(payload).map(({ raw: _raw, ...row }: any) => row)

    return jsonResponse({
      success: true,
      data: {
        tabela,
        pagina,
        busca,
        total: extractTotal(payload, itens.length),
        itens,
        fonte: 'ANS/OCL',
        fonte_url: 'https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss/codigos-da-tuss',
        atualizado_em: new Date().toISOString(),
      },
    }, 200, req)
  } catch (error) {
    return errorResponse(error, req)
  }
})
