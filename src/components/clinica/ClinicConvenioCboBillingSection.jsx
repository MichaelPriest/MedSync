import { useEffect, useMemo, useState } from 'react'
import { CreditCard, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  ClinicCombobox,
  ClinicEmptyState,
  ClinicFormField,
  ClinicFormGrid,
  ClinicFormHint,
  ClinicFormSection,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from './ClinicUI'
import ClinicTussProcedureAutocomplete from './ClinicTussProcedureAutocomplete'
import { useAuth } from '../../contexts/AuthContext'
import { notify } from '../../lib/notify'
import { clinicSuccess } from '../../lib/clinicFeedback'
import {
  desativarCodigoCboConvenioClinica,
  listarDominioTussClinica,
  salvarCodigoCboConvenioClinica,
} from '../../services/clinicaCadastrosService'

const TIPOS = [
  ['consulta','Consulta'], ['retorno','Retorno'], ['terapia','Terapia'],
  ['exame','Exame'], ['procedimento','Procedimento'],
]

const vazio = {
  id: '', cbo: '', tipoAgendamento: 'terapia', codigoTuss: '',
  descricao: '', codigoOperadora: '',
}

export default function ClinicConvenioCboBillingSection({
  tenantId, convenioId, codigos = [], onChanged,
}) {
  const { profile } = useAuth()
  const podeEditar = profile?.role === 'admin_grupo'
  const [dominios, setDominios] = useState([])
  const [form, setForm] = useState(vazio)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    let ativo = true
    listarDominioTussClinica(24)
      .then((rows) => { if (ativo) setDominios(rows) })
      .catch((error) => { if (ativo) notify.error(error.message || 'Falha ao carregar a tabela CBO.') })
    return () => { ativo = false }
  }, [])

  const cbosPorCodigo = useMemo(
    () => new Map(dominios.map((item) => [item.codigo, item.display])),
    [dominios],
  )

  const editar = (codigo) => {
    setForm({
      id: codigo.id,
      cbo: codigo.cbo,
      tipoAgendamento: codigo.tipo_agendamento,
      codigoTuss: codigo.codigo_tuss,
      descricao: codigo.descricao,
      codigoOperadora: codigo.codigo_cobranca_operadora || '',
    })
  }

  const salvar = async (event) => {
    event.preventDefault()
    if (!podeEditar || !tenantId || !convenioId) return
    setSalvando(true)
    try {
      await salvarCodigoCboConvenioClinica({ tenantId, convenioId, codigo: form })
      setForm(vazio)
      await onChanged?.()
      await clinicSuccess('Regra por CBO salva!', 'Todos os profissionais deste convênio com o CBO selecionado usarão o procedimento configurado para o tipo de sessão.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar regra por CBO.')
    } finally {
      setSalvando(false)
    }
  }

  const desativar = async (codigo) => {
    if (!podeEditar || !window.confirm('Desativar esta regra de cobrança por CBO?')) return
    setSalvando(true)
    try {
      await desativarCodigoCboConvenioClinica({ tenantId, convenioId, codigoId: codigo.id })
      if (form.id === codigo.id) setForm(vazio)
      await onChanged?.()
      notify.success('Regra CBO desativada.')
    } catch (error) {
      notify.error(error.message || 'Falha ao desativar a regra CBO.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-indigo-200 bg-indigo-50/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <CreditCard className="h-4 w-4 text-indigo-700" />
            Procedimentos de cobrança por convênio e CBO
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Configure uma única vez para o convênio e para o CBO TUSS 24.
            Todos os profissionais com esse CBO utilizam o mesmo procedimento no tipo de sessão correspondente.
            A cobrança só é registrada ao concluir o atendimento, após check-in.
          </p>
        </div>
        <ClinicStatusBadge tone={codigos.length ? 'emerald' : 'amber'}>{codigos.length} regras ativas</ClinicStatusBadge>
      </div>

      {podeEditar ? (
        <form onSubmit={salvar} className="space-y-3 rounded-xl border border-indigo-100 bg-white p-3">
          <ClinicFormSection
            title={form.id ? 'Alterar regra de CBO' : 'Nova regra CBO × procedimento'}
            description="O CBO deve corresponder à especialidade cadastrada do profissional. O TUSS deve ser confirmado na tabela contratual do convênio."
          >
            <ClinicFormGrid columns={2}>
              <ClinicFormField label="CBO da especialidade" required>
                <ClinicCombobox
                  required
                  value={form.cbo}
                  onChange={(value) => setForm((item) => ({ ...item, cbo: value }))}
                  placeholder="Selecione o CBO"
                  searchPlaceholder="Buscar CBO ou ocupação..."
                  options={dominios.map((item) => ({
                    value: item.codigo,
                    label: item.codigo + ' · ' + item.display,
                  }))}
                />
              </ClinicFormField>
              <ClinicFormField label="Tipo da sessão" required>
                <select className={clinicFieldClass} value={form.tipoAgendamento} onChange={(event) => setForm((item) => ({ ...item, tipoAgendamento: event.target.value }))}>
                  {TIPOS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </ClinicFormField>
              <ClinicFormField label="Código próprio da operadora (opcional)" className="md:col-span-2">
                <input className={clinicFieldClass} value={form.codigoOperadora} placeholder="Código de cobrança, quando diferente do TUSS" onChange={(event) => setForm((item) => ({ ...item, codigoOperadora: event.target.value }))}/>
              </ClinicFormField>
            </ClinicFormGrid>
            <div className="mt-3">
              <ClinicTussProcedureAutocomplete
                codigo={form.codigoTuss}
                descricao={form.descricao}
                label="Procedimento TUSS 22 para este CBO e convênio"
                onSelect={(item) => setForm((current) => ({ ...current, codigoTuss: item.codigo, descricao: item.descricao }))}
              />
            </div>
          </ClinicFormSection>
          <div className="flex flex-wrap justify-end gap-2">
            {form.id && <button type="button" className={clinicSecondaryButtonClass} onClick={() => setForm(vazio)}>Cancelar edição</button>}
            <button type="submit" disabled={salvando || !form.cbo || !/^\d{8}$/.test(form.codigoTuss) || !form.descricao} className={clinicPrimaryButtonClass}>
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {form.id ? 'Salvar alteração' : 'Associar código ao CBO'}
            </button>
          </div>
        </form>
      ) : (
        <ClinicFormHint>
          Consulta disponível para a equipe. Apenas administradores do grupo podem alterar regras que afetam o faturamento.
        </ClinicFormHint>
      )}

      <div className="space-y-2">
        {codigos.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-white px-3 py-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900">
                {item.cbo} · {cbosPorCodigo.get(item.cbo) || 'CBO TUSS 24'}
              </p>
              <p className="mt-1 text-xs text-slate-700">
                {TIPOS.find(([tipo]) => tipo === item.tipo_agendamento)?.[1] || item.tipo_agendamento}
                {' · '}TUSS {item.codigo_tuss} — {item.descricao}
              </p>
              {item.codigo_cobranca_operadora && (
                <p className="mt-1 text-[11px] text-slate-500">Código operadora: {item.codigo_cobranca_operadora}</p>
              )}
            </div>
            {podeEditar && (
              <div className="flex gap-1">
                <button type="button" title="Editar regra CBO" disabled={salvando} onClick={() => editar(item)}
                  className="rounded-lg border border-indigo-200 p-2 text-indigo-700"><Pencil className="h-4 w-4" /></button>
                <button type="button" title="Desativar regra CBO" disabled={salvando} onClick={() => void desativar(item)}
                  className="rounded-lg border border-rose-200 p-2 text-rose-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            )}
          </div>
        ))}
        {!codigos.length && <ClinicEmptyState title="Nenhuma regra por CBO" description="Associe o CBO e o procedimento TUSS contratado antes de iniciar o lançamento automático das sessões." icon={CreditCard} />}
      </div>
    </section>
  )
}
