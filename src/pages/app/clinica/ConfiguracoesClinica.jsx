import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Save, Settings, ShieldCheck } from 'lucide-react'
import {
  ClinicLoading,
  ClinicPage,
  ClinicPageHeader,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import {
  obterConfiguracaoClinica,
  salvarConfiguracaoClinica,
} from '../../../services/clinicaCadastrosService'
import {
  TISS_VERSAO_PREFERENCIAL_ATUAL,
  TISS_VERSOES_SUPORTADAS,
  obterDefinicaoVersaoTiss,
} from '../../../utils/tissVersionRegistry'

const defaults = {
  versaoTissPadrao: TISS_VERSAO_PREFERENCIAL_ATUAL,
  validarXsdAntesEnvio: true,
  permitirVersoesHistoricas: true,
  exigirAutorizacaoQuandoAplicavel: true,
  gerarGuiaAoEncerrar: false,
  bloquearEnvioComPendencias: true,
  timezone: 'America/Sao_Paulo',
}

export default function ConfiguracoesClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [form, setForm] = useState(defaults)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const data = await obterConfiguracaoClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
      })
      if (data) {
        setForm({
          versaoTissPadrao: data.versao_tiss_padrao || TISS_VERSAO_PREFERENCIAL_ATUAL,
          validarXsdAntesEnvio: data.validar_xsd_antes_envio !== false,
          permitirVersoesHistoricas: data.permitir_versoes_historicas !== false,
          exigirAutorizacaoQuandoAplicavel: data.exigir_autorizacao_quando_aplicavel !== false,
          gerarGuiaAoEncerrar: data.gerar_guia_ao_encerrar === true,
          bloquearEnvioComPendencias: data.bloquear_envio_com_pendencias !== false,
          timezone: data.timezone || 'America/Sao_Paulo',
        })
      } else {
        setForm(defaults)
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar configurações da Clínica.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const salvar = async () => {
    setSalvando(true)
    try {
      await salvarConfiguracaoClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        configuracao: form,
      })
      await clinicSuccess('Configurações salvas!', 'As regras da Clínica foram atualizadas para esta unidade.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar configurações.')
    } finally {
      setSalvando(false)
    }
  }

  const definition = obterDefinicaoVersaoTiss(form.versaoTissPadrao)

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Configurações da Clínica"
        description="Preferências assistenciais, faturamento e validação TISS próprias do produto Clínica."
        icon={Settings}
        eyebrow="Clínica › Configurações"
        actions={<button type="button" onClick={salvar} disabled={salvando} className={clinicPrimaryButtonClass}>{salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar alterações</button>}
      />

      {loading ? <ClinicLoading label="Carregando configurações..." /> : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
            <div className="mb-5">
              <h2 className="text-base font-extrabold text-slate-950">Padrão TISS</h2>
              <p className="mt-1 text-xs text-slate-500">A versão da operadora/unidade continua prevalecendo quando houver configuração específica.</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Versão padrão</span>
                <select className={clinicFieldClass} value={form.versaoTissPadrao} onChange={(e) => setForm({ ...form, versaoTissPadrao: e.target.value })}>
                  {TISS_VERSOES_SUPORTADAS.map((version) => <option key={version} value={version}>{version}</option>)}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Fuso horário</span>
                <input className={clinicFieldClass} value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} />
              </label>
            </div>

            <div className="mt-5 space-y-3">
              {[
                ['validarXsdAntesEnvio','Validar XML pelo XSD oficial antes do envio','Bloqueia transmissão quando a mensagem não respeitar o schema aplicável.'],
                ['permitirVersoesHistoricas','Permitir versões históricas suportadas','Mantém compatibilidade de 3.05.00 até a versão atual suportada.'],
                ['exigirAutorizacaoQuandoAplicavel','Exigir autorização quando aplicável','Impede faturamento quando a regra da operadora exigir autorização.'],
                ['gerarGuiaAoEncerrar','Gerar guia automaticamente ao encerrar atendimento','Cria o rascunho da guia ao finalizar o atendimento clínico.'],
                ['bloquearEnvioComPendencias','Bloquear envio com pendências','Evita lote com carteirinha, CBO, TUSS ou dados obrigatórios faltando.'],
              ].map(([key,title,description]) => (
                <label key={key} className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200 p-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{title}</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
                  </div>
                  <input type="checkbox" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} className="mt-1 h-5 w-5 rounded border-slate-300 text-blue-600" />
                </label>
              ))}
            </div>
          </section>

          <aside className="space-y-4">
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#0757f2]">Comunicação selecionada</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-950">{definition?.version}</p>
                </div>
                <ClinicStatusBadge tone="emerald">Suportada</ClinicStatusBadge>
              </div>
              <div className="mt-4 space-y-2 text-xs text-slate-600">
                <p><strong>Pacote ANS:</strong> {definition?.ansCommunicationCode}</p>
                <p><strong>Schema efetivo:</strong> {definition?.schemaVersion}</p>
                <p><strong>Token XSD:</strong> {definition?.schemaToken}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-600" /><h3 className="text-sm font-bold text-slate-900">Validação obrigatória</h3></div>
              <p className="mt-2 text-xs leading-5 text-slate-500">A Clínica deve validar a estrutura XML contra os artefatos oficiais da versão antes de transmissão.</p>
              <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" />Configuração isolada da Conciliação</div>
            </div>
          </aside>
        </div>
      )}
    </ClinicPage>
  )
}
