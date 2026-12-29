import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase/client'

const labels = {
  INICIADO: 'Aguardando criação', AGUARDANDO: 'Aguardando evento', CHECKOUT_CREATED: 'Checkout criado',
  CHECKOUT_PAID: 'Pagamento de teste confirmado', CHECKOUT_EXPIRED: 'Expirado', CHECKOUT_CANCELED: 'Cancelado',
  RECUSADO: 'Criação recusada', PRAZO_ENCERRADO: 'Prazo encerrado'
}

export default function AsaasSandbox() {
  const [state,setState] = useState(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const run = useCallback(async action => {
    setBusy(true)
    setError('')
    try {
      const {data,error} = await supabase.functions.invoke('asaas-teste',{body:{action}})
      if (error || !data?.trials) throw error || new Error('Resposta indisponível')
      setState(data)
    } catch (err) {
      setError(err.message || 'Falha na homologação')
    } finally { setBusy(false) }
  },[])
  useEffect(()=>{ void run('status') },[run])
  const ready = state?.keyReady && state?.hookReady
  const inProgress = state?.trials.some(t => ['INICIADO','AGUARDANDO','CHECKOUT_CREATED'].includes(t.estado) && Date.now()-Date.parse(t.criado_em)<65*60000)
  return <section className="space-y-4 rounded-2xl border border-indigo-200 bg-indigo-50 p-5 text-slate-900">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-bold">Asaas · Homologação</h2>
      <button className="rounded-lg border bg-white px-4 py-2 text-sm" disabled={busy} onClick={()=>run('status')}>Atualizar testes</button>
    </div>
    <p className="text-sm">Assinatura mensal fictícia de R$ 10,00. Use somente dados de teste. Nenhum produto será liberado.</p>
    {state && <>
      <p className="text-sm font-semibold">Chave Sandbox {state.keyReady ? 'presente' : 'ausente ou incompatível'} · Token do webhook {state.hookReady ? 'presente' : 'pendente'}</p>
      <details className="rounded-lg bg-white p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Como configurar o teste</summary>
        <p className="my-2">No Supabase, cadastre ASAAS_SANDBOX_API_KEY e ASAAS_SANDBOX_WEBHOOK_TOKEN como segredos das funções. Use um token exclusivo de pelo menos 32 caracteres.</p>
        <p>Configure o mesmo token no webhook do Asaas Sandbox para CHECKOUT_CREATED, CHECKOUT_PAID, CHECKOUT_CANCELED e CHECKOUT_EXPIRED.</p>
        <code className="mt-2 block break-all">{state.webhook}</code>
      </details>
      <button disabled={busy || !ready || inProgress} className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={()=>run('create')}>Criar checkout de teste</button>
      {state.trials.map(t=>{
        const open = ['AGUARDANDO','CHECKOUT_CREATED'].includes(t.estado) && t.checkout_id && Date.now()-Date.parse(t.criado_em)<3600000
        return <div key={t.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-white p-3 text-sm">
          <span>{new Date(t.criado_em).toLocaleString('pt-BR')}</span>
          <strong>{labels[t.estado] || t.estado}</strong>
          {open && <a target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-700 underline" href={'https://sandbox.asaas.com/checkoutSession/show?id='+encodeURIComponent(t.checkout_id)}>Abrir no Sandbox</a>}
        </div>
      })}
    </>}
    {busy && <p role="status">Consultando homologação…</p>}
    {error && <p role="alert" className="text-red-800">{error}</p>}
  </section>
}
