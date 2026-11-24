import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Clock3, RefreshCw } from 'lucide-react'
import { AutomacaoTissIcon as Bot, GuiaAutorizadaIcon as ShieldCheck, AutomacaoTissIcon } from '../../components/layout/MedSyncTissIcons'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { resumirAutomacoesTiss } from '../../lib/operacao/automacaoTiss'

const ROTULOS = {
  nao_configurado: 'Não configurado',
  inativo: 'Integração inativa',
  manual: 'Somente manual',
  erro: 'Erro na última sincronização',
  aguardando_configuracao: 'Aguardando configuração',
  devido: 'Sincronização devida',
  em_dia: 'Em dia',
}

const formatarData = (value) => value ? new Date(value).toLocaleString('pt-BR') : '—'

export default function AutomacaoTiss() {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [configs, setConfigs] = useState([])

  const carregar = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    const { data, error } = await supabase
      .from('convenios_integracao')
      .select('id,convenio_id,ativo,sincronizacao_automatica,intervalo_sincronizacao_minutos,tipos_demonstrativos,tipo_demonstrativo_pagamento_auto,ultima_sincronizacao_em,ultima_sincronizacao_status,ultima_sincronizacao_detalhes,convenios!inner(id,nome,tenant_id)')
      .eq('convenios.tenant_id', tenantAtual.id)
      .order('updated_at', { ascending: false })

    if (error) console.error('Erro ao carregar automação TISS:', error)
    setConfigs(data || [])
    setLoading(false)
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])
  const resumo = useMemo(() => resumirAutomacoesTiss(configs), [configs])

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><Bot className="h-6 w-6 text-indigo-600" /><h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><AutomacaoTissIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>Automação TISS</h1></div>
          <p className="mt-1 text-sm text-gray-500">Painel somente leitura da sincronização automática já configurada. Não dispara consultas nem altera dados financeiros.</p>
        </div>
        <button data-manual-id="automacao-atualizar" type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>
      </div>

      <div data-manual-id="automacao-resumo" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Integrações</p><p className="mt-1 text-3xl font-bold text-gray-900">{resumo.total}</p></div>
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-indigo-600">Automáticas</p><p className="mt-1 text-3xl font-bold text-indigo-700">{resumo.automaticas}</p></div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-amber-600">Devidas</p><p className="mt-1 text-3xl font-bold text-amber-700">{resumo.devidas}</p></div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-rose-600">Com erro</p><p className="mt-1 text-3xl font-bold text-rose-700">{resumo.erros}</p></div>
      </div>

      <div data-manual-id="automacao-integracoes" className="space-y-3">
        {resumo.itens.map((item) => {
          const diagnostico = item.diagnostico
          const erro = diagnostico.estado === 'erro'
          const alerta = diagnostico.devido || diagnostico.estado === 'aguardando_configuracao'
          return <div key={item.id} className="rounded-2xl border bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-gray-900">{item.convenios?.nome || 'Convênio'}</p>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${erro ? 'bg-rose-100 text-rose-700' : alerta ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{ROTULOS[diagnostico.estado] || diagnostico.estado}</span>
                  {erro || alerta ? <AlertTriangle className="h-4 w-4 text-amber-500" /> : <ShieldCheck className="h-4 w-4 text-emerald-500" />}
                </div>
                <p className="mt-2 text-sm text-gray-500">Tipos: {(item.tipos_demonstrativos || []).join(', ') || '—'} · intervalo mínimo {Math.max(15, Number(item.intervalo_sincronizacao_minutos || 60))} min</p>
              </div>
              <div className="grid gap-2 text-sm sm:grid-cols-2 lg:min-w-[470px]">
                <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-400">Última sincronização</p><p className="mt-1 font-medium text-gray-800">{formatarData(item.ultima_sincronizacao_em)}</p></div>
                <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-400">Próxima referência</p><p className="mt-1 font-medium text-gray-800">{formatarData(diagnostico.proxima_execucao_em)}</p></div>
              </div>
            </div>
            {item.ultima_sincronizacao_detalhes?.erro && <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs text-rose-700">{String(item.ultima_sincronizacao_detalhes.erro)}</div>}
          </div>
        })}
        {!loading && !resumo.itens.length && <div className="rounded-2xl border bg-white p-10 text-center text-sm text-gray-500"><Clock3 className="mx-auto mb-3 h-8 w-8 text-gray-300" />Nenhuma integração TISS encontrada.</div>}
      </div>

      <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4 text-sm text-sky-800">A sequência automática permanece a do worker existente: análise de conta → pagamento → recurso de glosa. Este painel apenas diagnostica configuração e periodicidade; não executa o worker.</div>
    </div>
  </div>
}
