import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'

const APP_URL = (Deno.env.get('MEDSYNC_APP_URL') || 'https://medsyncconciliacao.vercel.app').replace(/\/$/, '')
const EMAIL_RELAY_URL = String(Deno.env.get('MEDSYNC_EMAIL_RELAY_URL') || `${APP_URL}/api/tiss-email-send`).trim()

const asArray = (value: unknown): any[] => Array.isArray(value) ? value : []
const asObject = (value: unknown): Record<string, any> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
const money = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0
const trim = (value: unknown) => String(value ?? '').trim()
const nowIso = () => new Date().toISOString()
const uuid = (value: unknown) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trim(value))
const validEmail = (value: unknown) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trim(value))
const escapeHtml = (value: unknown) => trim(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;')

const formatMoney = (value: unknown) => new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', minimumFractionDigits: 2,
}).format(money(value))

const formatDate = (value: unknown) => {
  const text = trim(value)
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : (text || '—')
}

const formatCompetence = (value: unknown) => {
  const text = trim(value)
  const match = text.match(/^(\d{4})-(\d{2})/)
  if (!match) return text || '—'
  const names = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
  return `${names[Math.max(0, Number(match[2]) - 1)]}/${match[1]}`
}

const STATUS_LABELS: Record<string, string> = {
  pendente: 'Pendente', processada: 'Processada', conciliada: 'Conciliada', conciliada_com_glosa: 'Conciliada com glosa',
  com_glosa: 'Com glosa', quitada: 'Quitada', cancelada: 'Cancelada', em_recurso: 'Em recurso',
}
const TISS_PROTOCOL_STATUS_LABELS: Record<string, string> = {
  '1': 'Recebido',
  '2': 'Em análise',
  '3': 'Liberado para pagamento',
  '4': 'Encerrado sem pagamento',
  '5': 'Analisado e aguardando liberação para o pagamento',
  '6': 'Pagamento efetuado',
  '7': 'Não localizado',
  '8': 'Aguardando informação complementar',
  '9': 'Cancelado',
  '10': 'Bloqueio judicial – prestador',
}

const TYPE_LABELS: Record<string, string> = {
  MULTIPLOS: 'Atualizações TISS aplicadas',
  STATUS_PROTOCOLO: 'Status do protocolo atualizado',
  DEMONSTRATIVO_ANALISE_CONTA: 'Análise de contas atualizada',
  DEMONSTRATIVO_PAGAMENTO: 'Pagamento atualizado',
  DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO: 'Pagamento odontológico atualizado',
  RETORNO_RECURSO_GLOSA: 'Recurso de glosa atualizado',
  STATUS_RECURSO_GLOSA: 'Status do recurso atualizado',
  SITUACAO_DEMONSTRATIVO_RETORNO: 'Situação do demonstrativo atualizada',
}

const plural = (count: number, singular: string, pluralForm: string) => `${count} ${count === 1 ? singular : pluralForm}`

const tissFinancialSummary = (item: Record<string, any>) => {
  const metadata = asObject(item?.metadata)
  const protocol = asObject(metadata.resumo_status_protocolo_tiss)
  const analysis = asObject(metadata.resumo_analise_tiss)
  const source = Object.keys(protocol).length ? protocol : analysis
  const statusCode = trim(protocol.status_protocolo)
  const released = Object.prototype.hasOwnProperty.call(source, 'valor_liberado')
    ? money(source.valor_liberado)
    : Math.max(0, money(item?.valor_cobrado) - money(item?.valor_glosa))
  return {
    statusCode,
    statusLabel: statusCode ? (TISS_PROTOCOL_STATUS_LABELS[statusCode] || statusCode) : '',
    released,
  }
}

const retryAt = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
})

function applicationChange(application: Record<string, any>, conciliationId: string) {
  const candidates = [
    ...asArray(application.aplicacoes),
    ...asArray(application.aplicacoes).flatMap((item) => asArray(item?.aplicacoes)),
    application,
  ].map(asObject)
  const match = candidates.find((item) => item.conciliacao_id === conciliationId || asArray(item.conciliacoes).includes(conciliationId)) || {}
  const parts: string[] = []
  if (money(match.valor_pago_adicionado) > 0) parts.push(`Pagamento identificado neste retorno: ${formatMoney(match.valor_pago_adicionado)}`)
  if (money(match.valor_glosa_retorno) > 0) parts.push(`Glosa informada neste retorno: ${formatMoney(match.valor_glosa_retorno)}`)
  if (Number(match.guias_inseridas || 0) > 0) parts.push(plural(Number(match.guias_inseridas), 'guia incluída', 'guias incluídas'))
  if (Number(match.guias_atualizadas || 0) > 0) parts.push(plural(Number(match.guias_atualizadas), 'guia atualizada', 'guias atualizadas'))
  if (Number(match.glosas_inseridas || 0) > 0) parts.push(plural(Number(match.glosas_inseridas), 'glosa incluída', 'glosas incluídas'))
  return parts.join(' • ')
}

function renderEmail(params: {
  recipientName: string; tenantName: string; typeLabel: string; demonstrative: string;
  conciliations: any[]; convenioNames: Map<string, string>; unidadeNames: Map<string, string>;
  guideStats: Map<string, { total: number; comGlosa: number }>; resourceStats: Map<string, any>;
  application: Record<string, any>;
}) {
  const { recipientName, tenantName, typeLabel, demonstrative, conciliations, convenioNames, unidadeNames, guideStats, resourceStats, application } = params
  const lotCards = conciliations.map((item) => {
    const charged = money(item.valor_cobrado)
    const paid = money(item.valor_pago)
    const glosa = money(item.valor_glosa)
    const taxes = money(item.valor_tributos)
    const tiss = tissFinancialSummary(item)
    const net = Math.max(0, paid - taxes)
    const guide = guideStats.get(item.id) || { total: 0, comGlosa: 0 }
    const resource = resourceStats.get(item.id) || { solicitado: 0, deferido: 0, indeferido: 0, aberto: 0 }
    const change = applicationChange(application, item.id)
    const detailUrl = `${APP_URL}/conciliacao/detalhes/${encodeURIComponent(item.id)}`
    return `
      <div style="border:1px solid #e5e7eb;border-radius:14px;margin:16px 0;overflow:hidden;background:#ffffff">
        <div style="padding:16px 18px;background:#f8fafc;border-bottom:1px solid #e5e7eb">
          <div style="font-size:18px;font-weight:700;color:#0f172a">${escapeHtml(item.numero_lote || 'Lote sem número')}</div>
          <div style="font-size:13px;color:#475569;margin-top:4px">Protocolo: <strong>${escapeHtml(item.protocolo || '—')}</strong> · ${escapeHtml(convenioNames.get(item.convenio_id) || 'Convênio')}</div>
          ${change ? `<div style="font-size:13px;color:#0369a1;margin-top:8px">${escapeHtml(change)}</div>` : ''}
        </div>
        <div style="padding:16px 18px">
          <table role="presentation" style="width:100%;border-collapse:collapse;font-size:13px;color:#334155">
            <tr><td style="padding:5px 0">Unidade</td><td style="padding:5px 0;text-align:right;font-weight:600">${escapeHtml(unidadeNames.get(item.unidade_id) || '—')}</td></tr>
            <tr><td style="padding:5px 0">Competência</td><td style="padding:5px 0;text-align:right;font-weight:600">${escapeHtml(formatCompetence(item.data_competencia))}</td></tr>
            ${tiss.statusLabel ? `<tr><td style="padding:5px 0">Status TISS da operadora</td><td style="padding:5px 0;text-align:right;font-weight:700">${escapeHtml(tiss.statusLabel)}</td></tr>` : ''}
            <tr><td style="padding:5px 0">Status da conciliação</td><td style="padding:5px 0;text-align:right;font-weight:700">${escapeHtml(STATUS_LABELS[trim(item.status)] || item.status || '—')}</td></tr>
            <tr><td style="padding:5px 0">Valor cobrado</td><td style="padding:5px 0;text-align:right;font-weight:600">${formatMoney(charged)}</td></tr>
            <tr><td style="padding:5px 0">Valor liberado pela operadora</td><td style="padding:5px 0;text-align:right;font-weight:600">${formatMoney(tiss.released)}</td></tr>
            <tr><td style="padding:5px 0">Valor pago bruto</td><td style="padding:5px 0;text-align:right;font-weight:700">${formatMoney(paid)}</td></tr>
            <tr><td style="padding:5px 0">Glosa</td><td style="padding:5px 0;text-align:right;font-weight:600">${formatMoney(glosa)}</td></tr>
            <tr><td style="padding:5px 0">Glosa aceita</td><td style="padding:5px 0;text-align:right;font-weight:600">${formatMoney(item.valor_glosa_aceito)}</td></tr>
            <tr><td style="padding:5px 0">Tributos retidos</td><td style="padding:5px 0;text-align:right;font-weight:600">${formatMoney(taxes)}</td></tr>
            <tr><td style="padding:5px 0">Valor líquido</td><td style="padding:5px 0;text-align:right;font-weight:700">${formatMoney(net)}</td></tr>
            <tr><td style="padding:5px 0">Pagamento realizado</td><td style="padding:5px 0;text-align:right;font-weight:600">${escapeHtml(formatDate(item.data_pagamento_realizada))}</td></tr>
            <tr><td style="padding:5px 0">Guias</td><td style="padding:5px 0;text-align:right;font-weight:600">${guide.total} (${guide.comGlosa} com glosa)</td></tr>
            <tr><td style="padding:5px 0">Recurso solicitado</td><td style="padding:5px 0;text-align:right;font-weight:600">${formatMoney(resource.solicitado)}</td></tr>
            <tr><td style="padding:5px 0">Recurso deferido</td><td style="padding:5px 0;text-align:right;font-weight:600">${formatMoney(resource.deferido)}</td></tr>
            <tr><td style="padding:5px 0">Recurso indeferido</td><td style="padding:5px 0;text-align:right;font-weight:600">${formatMoney(resource.indeferido)}</td></tr>
            <tr><td style="padding:5px 0">Recurso em aberto</td><td style="padding:5px 0;text-align:right;font-weight:600">${formatMoney(resource.aberto)}</td></tr>
          </table>
          <div style="margin-top:16px"><a href="${detailUrl}" style="display:inline-block;background:#0284c7;color:white;text-decoration:none;padding:9px 14px;border-radius:9px;font-weight:700;font-size:13px">Abrir conciliação</a></div>
        </div>
      </div>`
  }).join('')

  const totalPaid = conciliations.reduce((sum, item) => sum + money(item.valor_pago), 0)
  const totalGlosa = conciliations.reduce((sum, item) => sum + money(item.valor_glosa), 0)
  const subject = `[MedSync] ${typeLabel} — ${conciliations.length} lote${conciliations.length === 1 ? '' : 's'}`
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
    <div style="max-width:720px;margin:0 auto;padding:24px 12px">
      <div style="background:#0f172a;color:white;padding:22px;border-radius:16px 16px 0 0">
        <div style="font-size:22px;font-weight:800">MedSync</div>
        <div style="font-size:14px;margin-top:6px;color:#cbd5e1">Atualização automática via WebService TISS</div>
      </div>
      <div style="background:#ffffff;padding:22px;border-radius:0 0 16px 16px">
        <p style="margin-top:0">Olá, ${escapeHtml(recipientName || 'usuário')}.</p>
        <p>O MedSync recebeu e aplicou uma atualização automática para <strong>${escapeHtml(tenantName)}</strong>.</p>
        <div style="background:#e0f2fe;border-radius:12px;padding:14px 16px;margin:16px 0;font-size:14px">
          <strong>${escapeHtml(typeLabel)}</strong>${demonstrative ? ` · Demonstrativo ${escapeHtml(demonstrative)}` : ''}<br>
          ${plural(conciliations.length, 'lote afetado', 'lotes afetados')} · Pago atualmente: <strong>${formatMoney(totalPaid)}</strong> · Glosa atual: <strong>${formatMoney(totalGlosa)}</strong>
        </div>
        ${lotCards}
        <p style="font-size:12px;color:#64748b;margin-top:22px">Este e-mail é automático e contém somente dados operacionais e financeiros da conciliação. Dados pessoais de pacientes não são enviados por e-mail.</p>
      </div>
    </div>
  </body></html>`
  const textLines = conciliations.map((item) => {
    const guide = guideStats.get(item.id) || { total: 0, comGlosa: 0 }
    const resource = resourceStats.get(item.id) || { solicitado: 0, deferido: 0, indeferido: 0, aberto: 0 }
    return [
      `${item.numero_lote || 'Lote'} | Protocolo ${item.protocolo || '—'} | ${convenioNames.get(item.convenio_id) || 'Convênio'}`,
      `${tissFinancialSummary(item).statusLabel ? `Status TISS: ${tissFinancialSummary(item).statusLabel} | ` : ''}Status da conciliação: ${STATUS_LABELS[trim(item.status)] || item.status || '—'} | Competência: ${formatCompetence(item.data_competencia)}`,
      `Cobrado: ${formatMoney(item.valor_cobrado)} | Liberado pela operadora: ${formatMoney(tissFinancialSummary(item).released)} | Pago: ${formatMoney(item.valor_pago)} | Glosa: ${formatMoney(item.valor_glosa)} | Tributos: ${formatMoney(item.valor_tributos)} | Líquido: ${formatMoney(money(item.valor_pago) - money(item.valor_tributos))}`,
      `Guias: ${guide.total} (${guide.comGlosa} com glosa) | Recurso solicitado: ${formatMoney(resource.solicitado)} | Deferido: ${formatMoney(resource.deferido)} | Indeferido: ${formatMoney(resource.indeferido)} | Em aberto: ${formatMoney(resource.aberto)}`,
      `${APP_URL}/conciliacao/detalhes/${item.id}`,
    ].join('\n')
  }).join('\n\n')
  const text = `MedSync — Atualização automática via WebService TISS\n${typeLabel}${demonstrative ? ` — Demonstrativo ${demonstrative}` : ''}\n\n${textLines}\n\nDados pessoais de pacientes não são enviados por e-mail.`
  return { subject, html, text }
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ success: false, error: 'Método não permitido.' }, 405)
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  if (!supabaseUrl || !serviceRoleKey) return json({ success: false, error: 'Runtime interno indisponível.' }, 500)
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })

  try {
    const body = await req.json().catch(() => ({}))
    const eventId = trim(body?.evento_id)
    const dispatchToken = trim(body?.dispatch_token)
    if (!uuid(eventId) || !/^[0-9a-f]{48}$/i.test(dispatchToken)) return json({ success: false, error: 'Evento inválido.' }, 400)

    const { data: current, error: eventError } = await admin.from('tiss_email_notificacoes')
      .select('*').eq('id', eventId).eq('dispatch_token', dispatchToken).maybeSingle()
    if (eventError) throw eventError
    if (!current) return json({ success: false, error: 'Evento não encontrado.' }, 404)
    if (current.status === 'enviado' || current.status === 'sem_destinatarios') return json({ success: true, status: current.status, idempotente: true })

    const claimable = ['pendente','parcial','erro','aguardando_configuracao']
    const { data: event, error: claimError } = await admin.from('tiss_email_notificacoes').update({
      status: 'enviando', tentativas: Number(current.tentativas || 0) + 1, ultimo_erro: null, updated_at: nowIso(),
    }).eq('id', eventId).eq('dispatch_token', dispatchToken).in('status', claimable).select('*').maybeSingle()
    if (claimError) throw claimError
    if (!event) return json({ success: true, status: 'em_processamento', idempotente: true }, 202)

    const sourceMessageIds = [...new Set(
      (asArray(event.tiss_mensagem_ids).length ? asArray(event.tiss_mensagem_ids) : [event.tiss_mensagem_id])
        .map(trim)
        .filter(uuid),
    )]
    const { data: messages, error: messageError } = await admin.from('tiss_mensagens_recebidas')
      .select('id, tenant_id, tipo_mensagem, numero_demonstrativo, numero_protocolo, status_processamento, metadata')
      .eq('tenant_id', event.tenant_id)
      .in('id', sourceMessageIds)
    if (messageError) throw messageError
    const automaticProcessed = (messages || []).filter((item: any) =>
      item.status_processamento === 'processado' && String(item.metadata?.coleta_automatica || '') === 'true'
    )
    if (!sourceMessageIds.length || automaticProcessed.length !== sourceMessageIds.length) {
      await admin.from('tiss_email_notificacoes').update({ status: 'erro', ultimo_erro: 'Uma ou mais mensagens TISS agregadas ainda não estão processadas.', proxima_tentativa_em: retryAt(5), updated_at: nowIso() }).eq('id', event.id)
      return json({ success: true, status: 'adiado' }, 202)
    }

    const conciliationIds = asArray(event.conciliacao_ids).map(trim).filter(uuid)
    if (!conciliationIds.length) throw new Error('Evento sem conciliações vinculadas.')
    const { data: conciliations, error: concError } = await admin.from('conciliacoes')
      .select('id, tenant_id, convenio_id, unidade_id, numero_lote, protocolo, data_competencia, data_processamento, data_pagamento, data_pagamento_realizada, valor_cobrado, valor_pago, valor_glosa, valor_tributos, valor_glosa_aceito, valor_recurso_deferido, valor_recurso_indeferido, valor_recurso_em_aberto, status, metadata')
      .eq('tenant_id', event.tenant_id).in('id', conciliationIds)
    if (concError) throw concError
    if (!conciliations?.length) throw new Error('Nenhuma conciliação válida encontrada para o evento.')

    const convenioIds = [...new Set(conciliations.map((item: any) => item.convenio_id).filter(Boolean))]
    const unidadeIds = [...new Set(conciliations.map((item: any) => item.unidade_id).filter(Boolean))]
    const [{ data: convenios, error: convError }, { data: unidades, error: unitError }, { data: tenants, error: tenantError }] = await Promise.all([
      convenioIds.length ? admin.from('convenios').select('id,nome').in('id', convenioIds) : Promise.resolve({ data: [], error: null }),
      unidadeIds.length ? admin.from('unidades').select('id,nome').in('id', unidadeIds) : Promise.resolve({ data: [], error: null }),
      admin.from('tenants').select('id,nome').eq('id', event.tenant_id).limit(1),
    ])
    if (convError) throw convError
    if (unitError) throw unitError
    if (tenantError) throw tenantError
    const convenioNames = new Map((convenios || []).map((item: any) => [item.id, item.nome]))
    const unidadeNames = new Map((unidades || []).map((item: any) => [item.id, item.nome]))
    const tenantName = trim(tenants?.[0]?.nome) || 'sua organização'

    const [{ data: guides, error: guideError }, { data: resources, error: resourceError }, { data: profiles, error: profileError }] = await Promise.all([
      admin.from('guias_tiss').select('conciliacao_id, valor_glosa_guia').eq('tenant_id', event.tenant_id).in('conciliacao_id', conciliationIds),
      admin.from('recursos').select('conciliacao_id, valor_solicitado, valor_deferido, valor_indeferido, status').eq('tenant_id', event.tenant_id).in('conciliacao_id', conciliationIds),
      admin.from('profiles').select('id,email,nome_completo,preferencias,status').eq('tenant_id', event.tenant_id).eq('status', 'ativo'),
    ])
    if (guideError) throw guideError
    if (resourceError) throw resourceError
    if (profileError) throw profileError

    const guideStats = new Map<string, { total: number; comGlosa: number }>()
    for (const guide of guides || []) {
      const currentGuide = guideStats.get(guide.conciliacao_id) || { total: 0, comGlosa: 0 }
      currentGuide.total += 1
      if (money(guide.valor_glosa_guia) > 0) currentGuide.comGlosa += 1
      guideStats.set(guide.conciliacao_id, currentGuide)
    }
    const resourceStats = new Map<string, { solicitado: number; deferido: number; indeferido: number; aberto: number }>()
    for (const resource of resources || []) {
      const currentResource = resourceStats.get(resource.conciliacao_id) || { solicitado: 0, deferido: 0, indeferido: 0, aberto: 0 }
      const requested = Math.max(0, money(resource.valor_solicitado))
      const deferred = Math.max(0, money(resource.valor_deferido))
      const denied = Math.max(0, money(resource.valor_indeferido))
      currentResource.solicitado += requested
      currentResource.deferido += deferred
      currentResource.indeferido += denied
      currentResource.aberto += Math.max(0, requested - deferred - denied)
      resourceStats.set(resource.conciliacao_id, currentResource)
    }

    const recipients = (profiles || []).filter((profile: any) => {
      if (!validEmail(profile.email)) return false
      const preferences = asObject(profile.preferencias)
      return preferences.notificacoes_tiss_email !== false
    })
    if (!recipients.length) {
      await admin.from('tiss_email_notificacoes').update({
        status: 'sem_destinatarios', destinatarios_total: 0, destinatarios_enviados: 0,
        provider: 'gmail_smtp_vercel', ultimo_erro: null, enviado_em: nowIso(), updated_at: nowIso(),
      }).eq('id', event.id)
      return json({ success: true, status: 'sem_destinatarios' })
    }

    const typeLabel = TYPE_LABELS[trim(event.tipo_mensagem)] || 'Conciliação atualizada'
    const application = {
      aplicacoes: automaticProcessed.map((item: any) => asObject(item.metadata?.aplicacao)),
    }
    const sentMap = { ...asObject(event.provider_message_ids) }
    const failures: string[] = []

    for (const recipient of recipients) {
      if (sentMap[recipient.id]) continue
      const rendered = renderEmail({
        recipientName: trim(recipient.nome_completo), tenantName, typeLabel,
        demonstrative: trim(event.numero_demonstrativo), conciliations,
        convenioNames, unidadeNames, guideStats, resourceStats, application,
      })
      try {
        const response = await fetch(EMAIL_RELAY_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            evento_id: event.id,
            dispatch_token: event.dispatch_token,
            to: trim(recipient.email),
            subject: rendered.subject,
            html: rendered.html,
            text: rendered.text,
          }),
        })
        const responseText = await response.text()
        let payload: any = null
        try { payload = responseText ? JSON.parse(responseText) : null } catch { payload = null }
        if (!response.ok || payload?.success !== true) throw new Error(trim(payload?.error || responseText || `HTTP ${response.status}`).slice(0, 500))
        sentMap[recipient.id] = trim(payload?.id) || `gmail:${nowIso()}`
      } catch (error) {
        failures.push(`${recipient.id}: ${(error instanceof Error ? error.message : 'Falha no envio').slice(0, 500)}`)
      }
    }

    const delivered = recipients.filter((recipient: any) => Boolean(sentMap[recipient.id])).length
    const complete = delivered === recipients.length
    await admin.from('tiss_email_notificacoes').update({
      status: complete ? 'enviado' : (delivered > 0 ? 'parcial' : 'erro'),
      provider: 'gmail_smtp_vercel', provider_message_ids: sentMap,
      destinatarios_total: recipients.length, destinatarios_enviados: delivered,
      ultimo_erro: failures.length ? failures.join(' | ').slice(0, 1500) : null,
      proxima_tentativa_em: complete ? nowIso() : retryAt(10),
      enviado_em: complete ? nowIso() : null, updated_at: nowIso(),
    }).eq('id', event.id)

    return json({ success: true, status: complete ? 'enviado' : 'parcial', destinatarios: recipients.length, enviados: delivered })
  } catch (error) {
    const message = (error instanceof Error ? error.message : 'Falha ao enviar notificação TISS.').slice(0, 1500)
    console.error('tiss-email-notifier:', message)
    return json({ success: false, error: message }, 500)
  }
})