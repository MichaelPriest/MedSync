from pathlib import Path


def patch(path, old, new, expected=1):
    p = Path(path)
    text = p.read_text(encoding='utf-8')
    found = text.count(old)
    if found != expected:
        raise SystemExit(f'{path}: esperado {expected} ocorrência(s), encontrado {found}: {old[:160]!r}')
    p.write_text(text.replace(old, new), encoding='utf-8')


path = 'supabase/functions/tiss-sync-worker/index.ts'
patch(
    path,
    """    const scopedForce = body?.force === true && requestedConvenios.length > 0\n\n    let configQuery = admin.from('convenios_integracao').select('*').eq('ativo', true).eq('sincronizacao_automatica', true)\n    if (requestedConvenios.length) configQuery = configQuery.in('convenio_id', requestedConvenios)\n    const { data: configs, error } = await configQuery.limit(100)\n    if (error) throw error\n    const due = scopedForce ? (configs || []) : (configs || []).filter(shouldRun)\n    const results: any[] = []\n    for (const config of due) {\n      try {\n        results.push(await runConfig(admin, config, runtime))\n""",
    """    const scopedForce = body?.force === true && requestedConvenios.length > 0\n    const allowedScopedTypes = new Set(['ANALISE_CONTA', 'PAGAMENTO', 'PAGAMENTO_ODONTOLOGICO', 'RETORNO_RECURSO_GLOSA'])\n    const requestedTypes = [...new Set(asArray(body?.tipos_demonstrativos)\n      .map((value) => trim(value).toUpperCase())\n      .filter((value) => allowedScopedTypes.has(value)))]\n    const requestedPaymentType = trim(body?.tipo_demonstrativo_pagamento_auto)\n    if (scopedForce && requestedPaymentType && !['1', '3'].includes(requestedPaymentType)) {\n      throw new HttpError(400, 'Tipo de demonstrativo de pagamento do teste escopado deve ser 1 ou 3.')\n    }\n\n    let configQuery = admin.from('convenios_integracao').select('*')\n    if (scopedForce) {\n      // Execução de homologação é explicitamente escopada por convênio e protegida pela sync key.\n      // Não exige ativar o agendamento global nem muda os flags persistidos da integração.\n      configQuery = configQuery.in('convenio_id', requestedConvenios)\n    } else {\n      configQuery = configQuery.eq('ativo', true).eq('sincronizacao_automatica', true)\n      if (requestedConvenios.length) configQuery = configQuery.in('convenio_id', requestedConvenios)\n    }\n    const { data: configs, error } = await configQuery.limit(100)\n    if (error) throw error\n    const due = scopedForce ? (configs || []) : (configs || []).filter(shouldRun)\n    const results: any[] = []\n    for (const rawConfig of due) {\n      const config = scopedForce ? {\n        ...rawConfig,\n        ...(requestedTypes.length ? { tipos_demonstrativos: requestedTypes } : {}),\n        ...(requestedPaymentType ? { tipo_demonstrativo_pagamento_auto: requestedPaymentType } : {}),\n      } : rawConfig\n      try {\n        results.push(await runConfig(admin, config, runtime))\n""",
)
patch(
    path,
    """        }).eq('id', config.id)\n        results.push({ convenio_id: config.convenio_id, status: 'erro', erro: message })\n      }\n    }\n    return json({ success: true, data: { modo: requestedConvenios.length ? 'escopado' : 'agendado', forcar: scopedForce, elegiveis: due.length, processados: results.length, resultados: results } })\n""",
    """        }).eq('id', rawConfig.id)\n        results.push({ convenio_id: rawConfig.convenio_id, status: 'erro', erro: message })\n      }\n    }\n    return json({ success: true, data: {\n      modo: requestedConvenios.length ? 'escopado' : 'agendado',\n      forcar: scopedForce,\n      tipos_solicitados: scopedForce ? requestedTypes : [],\n      tipo_pagamento_solicitado: scopedForce ? (requestedPaymentType || null) : null,\n      elegiveis: due.length,\n      processados: results.length,\n      resultados: results,\n    } })\n""",
)

path = 'tests/tissEdgeScopeGuards.test.mjs'
p = Path(path)
text = p.read_text(encoding='utf-8')
old = """test('worker aceita execução interna escopada sem ampliar automação', () => {\n  const worker = read('supabase/functions/tiss-sync-worker/index.ts')\n  assert.match(worker, /requestedConvenios/)\n  assert.match(worker, /scopedForce/)\n  assert.match(worker, /\\.in\\('convenio_id', requestedConvenios\\)/)\n  assert.match(worker, /resolveSharedIntegrationCredentials/)\n})\n"""
new = """test('worker aceita homologação interna escopada sem ativar o agendamento global', () => {\n  const worker = read('supabase/functions/tiss-sync-worker/index.ts')\n  assert.match(worker, /requestedConvenios/)\n  assert.match(worker, /scopedForce/)\n  assert.match(worker, /if \(scopedForce\)[\\s\\S]*configQuery = configQuery\\.in\\('convenio_id', requestedConvenios\\)/)\n  assert.match(worker, /else \{[\\s\\S]*\\.eq\\('ativo', true\\)\\.eq\\('sincronizacao_automatica', true\\)/)\n  assert.match(worker, /requestedTypes/)\n  assert.match(worker, /requestedPaymentType/)\n  assert.match(worker, /resolveSharedIntegrationCredentials/)\n})\n\ntest('teste escopado pode limitar demonstrativos sem persistir flags de automação', () => {\n  const worker = read('supabase/functions/tiss-sync-worker/index.ts')\n  assert.match(worker, /allowedScopedTypes/)\n  assert.match(worker, /tipos_demonstrativos: requestedTypes/)\n  assert.match(worker, /tipo_demonstrativo_pagamento_auto: requestedPaymentType/)\n  assert.doesNotMatch(worker, /sincronizacao_automatica:\\s*true/)\n})\n"""
if old not in text:
    raise SystemExit('teste escopado original não encontrado')
p.write_text(text.replace(old, new), encoding='utf-8')
