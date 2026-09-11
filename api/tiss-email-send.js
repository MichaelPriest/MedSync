import net from 'node:net'
import tls from 'node:tls'

const SUPABASE_URL = String(process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const SUPABASE_ANON_KEY = String(process.env.VITE_SUPABASE_ANON_KEY || '')
const SMTP_USER = String(process.env.GMAIL_SMTP_USER || '').trim()
const SMTP_PASSWORD = String(process.env.GMAIL_SMTP_APP_PASSWORD || '').replace(/\s+/g, '')
const EMAIL_FROM = String(process.env.MEDSYNC_EMAIL_FROM || '').trim()
const SMTP_HOST = 'smtp.gmail.com'
const SMTP_PORT = 587

const json = (res, status, body) => res.status(status).json(body)
const validUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || '').trim())
const validToken = (value) => /^[0-9a-f]{48}$/i.test(String(value || '').trim())
const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim())
const encodeHeader = (value) => `=?UTF-8?B?${Buffer.from(String(value || ''), 'utf8').toString('base64')}?=`
const normalizeCrlf = (value) => String(value || '').replace(/\r?\n/g, '\r\n')
const dotStuff = (value) => normalizeCrlf(value).replace(/^\./gm, '..')
const extractAddress = (value) => {
  const text = String(value || '').trim()
  const match = text.match(/<([^<>\s]+@[^<>\s]+)>/)
  return match ? match[1] : text
}
const gmailConfigured = () => Boolean(SMTP_USER && SMTP_PASSWORD && EMAIL_FROM && SUPABASE_URL && SUPABASE_ANON_KEY)

async function authorizeDelivery({ eventoId, dispatchToken, email }) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error('Configuração pública do Supabase ausente na Vercel.')
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/authorize_tiss_email_delivery`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({ p_evento_id: eventoId, p_dispatch_token: dispatchToken, p_email: email }),
  })
  if (!response.ok) throw new Error(`Falha ao validar autorização do e-mail (${response.status}).`)
  return (await response.json()) === true
}

function smtpConversation() {
  let socket = null
  let buffer = ''
  let waiter = null

  const feed = (chunk) => {
    buffer += chunk.toString('utf8')
    if (waiter) waiter()
  }

  const attach = (next) => {
    if (socket) socket.removeAllListeners('data')
    socket = next
    socket.on('data', feed)
  }

  const waitResponse = async (expected, timeoutMs = 10000) => {
    const started = Date.now()
    for (;;) {
      const lines = buffer.split(/\r?\n/)
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i]
        const match = line.match(/^(\d{3})([ -])(.*)$/)
        if (!match) continue
        const code = Number(match[1])
        if (match[2] === '-') continue
        buffer = lines.slice(i + 1).join('\r\n')
        if (!expected.includes(code)) throw new Error(`SMTP ${code}: ${match[3]}`)
        return { code, message: match[3] }
      }
      if (Date.now() - started > timeoutMs) throw new Error('Timeout aguardando resposta SMTP.')
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 100)
        waiter = () => { clearTimeout(timer); waiter = null; resolve() }
      })
    }
  }

  const write = (line) => socket.write(`${line}\r\n`)
  return { attach, waitResponse, write }
}

async function sendGmail({ to, subject, html, text }) {
  if (!gmailConfigured()) throw new Error('GMAIL_SMTP_USER, GMAIL_SMTP_APP_PASSWORD, MEDSYNC_EMAIL_FROM ou Supabase público ausente na Vercel.')
  const fromAddress = extractAddress(EMAIL_FROM)
  if (!validEmail(fromAddress)) throw new Error('MEDSYNC_EMAIL_FROM não contém um endereço de e-mail válido.')
  if (fromAddress.toLowerCase() !== SMTP_USER.toLowerCase()) throw new Error('MEDSYNC_EMAIL_FROM deve usar o mesmo Gmail configurado em GMAIL_SMTP_USER.')

  const smtp = smtpConversation()
  const boundary = `medsync_${Date.now()}_${Math.random().toString(16).slice(2)}`
  const fromHeader = EMAIL_FROM.includes('<') ? EMAIL_FROM : `${encodeHeader('MedSync')} <${fromAddress}>`
  const message = [
    `From: ${fromHeader}`,
    `To: ${to}`,
    `Subject: ${encodeHeader(subject)}`,
    'MIME-Version: 1.0',
    `Message-ID: <${Date.now()}.${Math.random().toString(16).slice(2)}@medsync>`,
    `Date: ${new Date().toUTCString()}`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    normalizeCrlf(text),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    normalizeCrlf(html),
    `--${boundary}--`,
    '',
  ].join('\r\n')

  const raw = net.createConnection({ host: SMTP_HOST, port: SMTP_PORT })
  raw.setTimeout(15000)
  raw.on('timeout', () => raw.destroy(new Error('Timeout de conexão SMTP.')))
  smtp.attach(raw)
  await smtp.waitResponse([220])
  smtp.write('EHLO medsyncconciliacao.vercel.app')
  await smtp.waitResponse([250])
  smtp.write('STARTTLS')
  await smtp.waitResponse([220])

  const secure = tls.connect({ socket: raw, servername: SMTP_HOST, rejectUnauthorized: true })
  secure.setTimeout(15000)
  secure.on('timeout', () => secure.destroy(new Error('Timeout TLS SMTP.')))
  await new Promise((resolve, reject) => {
    secure.once('secureConnect', resolve)
    secure.once('error', reject)
  })
  smtp.attach(secure)
  smtp.write('EHLO medsyncconciliacao.vercel.app')
  await smtp.waitResponse([250])
  smtp.write('AUTH LOGIN')
  await smtp.waitResponse([334])
  smtp.write(Buffer.from(SMTP_USER, 'utf8').toString('base64'))
  await smtp.waitResponse([334])
  smtp.write(Buffer.from(SMTP_PASSWORD, 'utf8').toString('base64'))
  await smtp.waitResponse([235])
  smtp.write(`MAIL FROM:<${SMTP_USER}>`)
  await smtp.waitResponse([250])
  smtp.write(`RCPT TO:<${to}>`)
  await smtp.waitResponse([250, 251])
  smtp.write('DATA')
  await smtp.waitResponse([354])
  secure.write(`${dotStuff(message)}\r\n.\r\n`)
  const result = await smtp.waitResponse([250], 15000)
  smtp.write('QUIT')
  await smtp.waitResponse([221]).catch(() => null)
  secure.end()
  return result.message
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'GET') {
    return json(res, 200, {
      success: true,
      provider: 'gmail_smtp',
      configured: gmailConfigured(),
      smtp_user: Boolean(SMTP_USER),
      app_password: Boolean(SMTP_PASSWORD),
      email_from: Boolean(EMAIL_FROM),
      supabase: Boolean(SUPABASE_URL && SUPABASE_ANON_KEY),
    })
  }
  if (req.method !== 'POST') return json(res, 405, { success: false, error: 'Método não permitido.' })

  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const eventoId = String(body.evento_id || '').trim()
    const dispatchToken = String(body.dispatch_token || '').trim()
    const to = String(body.to || '').trim().toLowerCase()
    const subject = String(body.subject || '').trim().slice(0, 240)
    const html = String(body.html || '')
    const text = String(body.text || '')

    if (!validUuid(eventoId) || !validToken(dispatchToken) || !validEmail(to)) return json(res, 400, { success: false, error: 'Requisição inválida.' })
    if (!subject.startsWith('[MedSync]') || !html || !text || html.length > 300000 || text.length > 100000) return json(res, 400, { success: false, error: 'Conteúdo de e-mail inválido.' })

    const allowed = await authorizeDelivery({ eventoId, dispatchToken, email: to })
    if (!allowed) return json(res, 403, { success: false, error: 'Entrega não autorizada.' })

    const providerMessage = await sendGmail({ to, subject, html, text })
    return json(res, 200, { success: true, provider: 'gmail_smtp', id: providerMessage || `gmail:${Date.now()}` })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Falha no envio SMTP.'
    console.error('tiss-email-send:', message)
    return json(res, 502, { success: false, error: message.slice(0, 500) })
  }
}
