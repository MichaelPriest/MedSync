#!/usr/bin/env node
import http from 'node:http'
import dgram from 'node:dgram'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const PORT = Number(process.env.MEDSYNC_DLNA_PORT || 47831)
const TOKEN = process.env.MEDSYNC_DLNA_TOKEN || crypto.randomBytes(24).toString('hex')
const MEDIA_DIR = path.join(os.tmpdir(), 'medsync-dlna-media')
const DEVICES = new Map()
const APP_ORIGINS = new Set([
  'https://medsync-clinica-dev.onrender.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.MEDSYNC_DLNA_ALLOWED_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean),
])
fs.mkdirSync(MEDIA_DIR, { recursive: true })

function lanAddresses() {
  return Object.values(os.networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n.address)
}
function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' })
  res.end(type === 'application/json' ? JSON.stringify(body) : body)
}
function readBody(req, limit = 512 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) { reject(new Error('Arquivo excede o limite de 512 MB.')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}
function xmlText(xml, tag) {
  const match = xml.match(new RegExp('<(?:[\\w-]+:)?' + tag + '\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w-]+:)?' + tag + '>','i'))
  return match?.[1]?.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim() || ''
}
function absoluteUrl(base, value) {
  try { return new URL(value, base).toString() } catch { return null }
}
async function requestText(url, options = {}) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000), ...options })
  if (!response.ok) throw new Error('Receptor respondeu HTTP ' + response.status)
  return response.text()
}
async function parseDevice(location) {
  const xml = await requestText(location)
  const urlBase = xmlText(xml, 'URLBase') || location
  const rootName = xmlText(xml, 'friendlyName') || 'Receptor DLNA'
  const model = xmlText(xml, 'modelName') || xmlText(xml, 'manufacturer') || 'Compatível com UPnP'
  const udn = xmlText(xml, 'UDN') || location
  const serviceMatches = [...xml.matchAll(/<service>[\s\S]*?<\/service>/gi)].map((m) => m[0])
  const av = serviceMatches.find((s) => /AVTransport/i.test(xmlText(s, 'serviceType')))
  const content = serviceMatches.find((s) => /ContentDirectory/i.test(xmlText(s, 'serviceType')))
  const controlURL = av ? absoluteUrl(urlBase, xmlText(av, 'controlURL')) : null
  if (!controlURL) return null
  return {
    id: crypto.createHash('sha1').update(udn).digest('hex'),
    name: rootName, model, location, controlURL,
    serviceType: xmlText(av, 'serviceType'),
    contentDirectory: content ? absoluteUrl(urlBase, xmlText(content, 'controlURL')) : null,
  }
}
function discover(timeoutMs = 1800) {
  return new Promise((resolve) => {
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true })
    const found = new Set()
    const finish = () => { try { socket.close() } catch { /* fechamento do socket é idempotente */ } resolve([...found]) }
    socket.on('message', (message) => {
      const location = message.toString().match(/^LOCATION:\s*(.+)$/im)?.[1]?.trim()
      if (location) found.add(location)
    })
    socket.on('error', finish)
    socket.bind(() => {
      try { socket.setBroadcast(true) } catch { /* rede pode negar broadcast; descoberta deve continuar */ }
      const search = Buffer.from('M-SEARCH * HTTP/1.1\\r\\nHOST: 239.255.255.250:1900\\r\\nMAN: "ssdp:discover"\\r\\nMX: 2\\r\\nST: urn:schemas-upnp-org:device:MediaRenderer:1\\r\\n\\r\\n')
      socket.send(search, 1900, '239.255.255.250', () => {})
      setTimeout(finish, timeoutMs).unref()
    })
  })
}
async function refreshDevices() {
  const locations = await discover()
  const results = await Promise.allSettled(locations.map(parseDevice))
  for (const result of results) if (result.status === 'fulfilled' && result.value) DEVICES.set(result.value.id, result.value)
  return [...DEVICES.values()].map(({ id, name, model }) => ({ id, name, model }))
}
async function soap(device, action, args) {
  const fields = Object.entries(args).map(([key, value]) => '<' + key + '>' + String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</' + key + '>').join('')
  const body = '<?xml version="1.0" encoding="utf-8"?>' +
    '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">' +
    '<s:Body><u:' + action + ' xmlns:u="' + device.serviceType + '">' + fields + '</u:' + action + '></s:Body></s:Envelope>'
  const response = await fetch(device.controlURL, {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { 'content-type': 'text/xml; charset="utf-8"', SOAPAction: '"' + device.serviceType + '#' + action + '"' },
    body,
  })
  const text = await response.text()
  if (!response.ok) throw new Error('Falha UPnP em ' + action + ': ' + (xmlText(text, 'errorDescription') || response.status))
  return text
}
function escapeXml(value) { return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;') }
function mimeFromName(name, fallback) {
  const ext = path.extname(name).toLowerCase()
  return ({ '.mp4':'video/mp4', '.m4v':'video/mp4', '.mkv':'video/x-matroska', '.webm':'video/webm', '.mov':'video/quicktime', '.mp3':'audio/mpeg', '.m4a':'audio/mp4', '.aac':'audio/aac', '.wav':'audio/wav', '.flac':'audio/flac', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.gif':'image/gif', '.webp':'image/webp' })[ext] || fallback || 'application/octet-stream'
}
const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin
  if (origin && (APP_ORIGINS.has(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
    res.setHeader('access-control-allow-origin', origin)
    res.setHeader('vary', 'Origin')
    res.setHeader('access-control-allow-headers', 'content-type,x-medsync-token,x-file-name')
    res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS')
    res.setHeader('access-control-max-age', '600')
    res.setHeader('access-control-allow-private-network', 'true')
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return }
  const url = new URL(req.url, 'http://127.0.0.1:' + PORT)
  if (req.method === 'GET' && url.pathname === '/health') { send(res, 200, { ok: true, service: 'medsync-dlna-bridge', version: 1 }); return }
  // Receptores DLNA acessam a mídia diretamente e não enviam a chave HTTP.
  // O ID do arquivo é aleatório e os comandos de controle continuam protegidos pelo token.
  const isMediaRead = req.method === 'GET' && url.pathname.startsWith('/media/')
  if (!isMediaRead && req.headers['x-medsync-token'] !== TOKEN) { send(res, 401, { error: 'Chave local inválida. Use a chave exibida ao iniciar o componente.' }); return }
  try {
    if (req.method === 'GET' && url.pathname === '/devices') {
      send(res, 200, { devices: await refreshDevices() }); return
    }
    if (req.method === 'POST' && url.pathname === '/media') {
      const bytes = await readBody(req)
      if (!bytes.length) { send(res, 400, { error: 'O arquivo enviado está vazio.' }); return }
      const original = decodeURIComponent(req.headers['x-file-name'] || 'midia')
      const ext = path.extname(original).slice(0, 12)
      const id = crypto.randomUUID()
      fs.writeFileSync(path.join(MEDIA_DIR, id + ext), bytes, { mode: 0o600 })
      const type = mimeFromName(original, req.headers['content-type'])
      const addresses = lanAddresses()
      if (!addresses.length) { fs.unlinkSync(path.join(MEDIA_DIR, id + ext)); send(res, 503, { error: 'Nenhum endereço IPv4 local foi encontrado.' }); return }
      send(res, 201, { id: id + ext, contentType: type, size: bytes.length, mediaUrl: 'http://' + addresses[0] + ':' + PORT + '/media/' + encodeURIComponent(id + ext) }); return
    }
    if (['GET', 'HEAD'].includes(req.method) && url.pathname.startsWith('/media/')) {
      const name = path.basename(decodeURIComponent(url.pathname.slice('/media/'.length)))
      const filePath = path.join(MEDIA_DIR, name)
      if (!fs.existsSync(filePath)) { send(res, 404, { error: 'Mídia não encontrada ou removida.' }); return }
      const _ext = path.extname(name)
      const type = mimeFromName(name)
      res.writeHead(200, { 'content-type': type, 'content-length': fs.statSync(filePath).size, 'cache-control': 'no-store', 'access-control-allow-origin': '*' })
      if (req.method === 'HEAD') { res.end(); return }
      fs.createReadStream(filePath).pipe(res); return
    }
    if (req.method === 'POST' && url.pathname === '/cast') {
      const input = JSON.parse((await readBody(req, 64 * 1024)).toString('utf8'))
      const device = DEVICES.get(input.deviceId)
      if (!device) { send(res, 404, { error: 'Receptor não encontrado. Faça uma nova busca de dispositivos.' }); return }
      const mediaName = path.basename(String(input.mediaId || ''))
      if (!mediaName || !fs.existsSync(path.join(MEDIA_DIR, mediaName))) { send(res, 404, { error: 'Arquivo de mídia não encontrado. Selecione-o e envie novamente.' }); return }
      const addresses = lanAddresses()
      if (!addresses.length) { send(res, 503, { error: 'Nenhum endereço IPv4 local disponível.' }); return }
      const mediaUrl = 'http://' + addresses[0] + ':' + PORT + '/media/' + encodeURIComponent(mediaName)
      const contentType = mimeFromName(mediaName, input.contentType)
      const mediaClass = contentType.startsWith('video/') ? 'object.item.videoItem' : contentType.startsWith('audio/') ? 'object.item.audioItem.musicTrack' : 'object.item.imageItem.photo'
      const metadata = '<DIDL-Lite xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/"><item id="0" parentID="-1" restricted="1"><dc:title>' + escapeXml(input.title || mediaName) + '</dc:title><upnp:class>' + mediaClass + '</upnp:class><res protocolInfo="http-get:*:' + escapeXml(contentType) + ':*">' + escapeXml(mediaUrl) + '</res></item></DIDL-Lite>'
      await soap(device, 'SetAVTransportURI', { InstanceID: 0, CurrentURI: mediaUrl, CurrentURIMetaData: metadata })
      await soap(device, 'Play', { InstanceID: 0, Speed: 1 })
      send(res, 200, { ok: true, deviceName: device.name, message: 'Comando enviado para ' + device.name + '. A compatibilidade do formato depende do receptor.' }); return
    }
    send(res, 404, { error: 'Endpoint não encontrado.' })
  } catch (error) {
    send(res, 500, { error: error.message || 'Erro interno no componente DLNA.' })
  }
})
server.listen(PORT, '0.0.0.0', () => {
  console.log('MedSync DLNA Bridge iniciado na porta ' + PORT)
  console.log('Endereços locais: ' + (lanAddresses().join(', ') || 'nenhum IPv4 detectado'))
  console.log('Chave de pareamento (copie para o MedSync): ' + TOKEN)
  console.log('A chave é necessária para enviar comandos; mantenha o computador em uma rede confiável.')
})
server.on('error', (error) => { console.error(error); process.exitCode = 1 })
