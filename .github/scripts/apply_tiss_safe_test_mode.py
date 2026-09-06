from pathlib import Path

path = Path('supabase/functions/integracao-tiss/index.ts')
source = path.read_text()
old = """      const queued = await persistIncomingXml({ admin, userId: user.id, tenantId: profile.tenant_id, convenioId, conciliacaoId, requestProtocol: request.requestProtocol, expectedType: request.expectedType, endpoint, httpStatus: response.status, requestedVersion, xml: text })
      await logIntegration(admin, profile.tenant_id, convenioId, 'SOLIC_DEMONSTRATIVO_RETORNO', endpoint, response.status, response.ok, request.xml.length)
      return jsonResponse({ success: true, data: { http_status: response.status, mensagem_recebida: queued } }, 200, req)
"""
new = """      const testMode = body?.modo_teste === true
      const queued = await persistIncomingXml({
        admin,
        userId: user.id,
        tenantId: profile.tenant_id,
        convenioId,
        conciliacaoId,
        requestProtocol: request.requestProtocol,
        expectedType: request.expectedType,
        endpoint,
        httpStatus: response.status,
        requestedVersion,
        xml: text,
        metadataExtra: testMode ? {
          registro_teste: true,
          modo_teste: true,
          origem_teste: 'consulta_manual_segura',
        } : {},
      })
      await logIntegration(admin, profile.tenant_id, convenioId, 'SOLIC_DEMONSTRATIVO_RETORNO', endpoint, response.status, response.ok, request.xml.length)
      return jsonResponse({ success: true, data: { http_status: response.status, mensagem_recebida: queued, modo_teste: testMode } }, 200, req)
"""
if new in source:
    raise SystemExit('patch already applied')
if old not in source:
    raise SystemExit('anchor not found')
source = source.replace(old, new, 1)
path.write_text(source)
