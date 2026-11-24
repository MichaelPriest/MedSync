import { CalendarDays, Clock3, Copy, Plus, Stethoscope, Trash2 } from 'lucide-react'
import {
  ClinicCombobox,
  ClinicFormField,
  ClinicFormGrid,
  ClinicFormHint,
  ClinicFormSection,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicSecondaryButtonClass,
} from './ClinicUI'
import { especialidadesProfissional, cboSelecionado } from '../../lib/clinica/profissionalEspecialidades'
import { durationForType } from '../../lib/clinica/agendaSlots'
import { TISS_TIPO_ATENDIMENTO, TISS_TIPO_CONSULTA } from '../../constants/clinicaTissAtendimento'

const tipos = [
  ['terapia', 'Terapia'],
  ['consulta', 'Consulta'],
  ['retorno', 'Retorno'],
  ['exame', 'Exame'],
  ['procedimento', 'Procedimento'],
]

const novaSessao = (base = {}) => ({
  id: 'sessao-' + Date.now() + '-' + Math.random().toString(36).slice(2),
  data: '',
  horario: '',
  profissionalId: base.profissionalId || '',
  tipo: base.tipo || 'terapia',
  regraCboId: base.regraCboId || '',
  cboAtendimento: base.cboAtendimento || '',
  tissTipoAtendimento: base.tissTipoAtendimento || '',
  tissTipoConsulta: base.tissTipoConsulta || '',
  salaId: base.salaId || '',
  observacao: '',
})

export default function ClinicCustomSessionsEditor({
  sessoes,
  onChange,
  profissionais = [],
  salas = [],
  codigosCobranca = [],
  convenioId = null,
  unidadeId = null,
  config,
}) {
  const mesReferencia = sessoes.find((s) => s.data)?.data.slice(0, 7) || ''
  const nomeProfissional = new Map(profissionais.map((item) => [item.id, item]))
  const atualizar = (id, patch) => onChange(sessoes.map((item) => item.id === id ? { ...item, ...patch } : item))
  const adicionar = (base = {}) => onChange([...sessoes, novaSessao(base)])
  const remover = (id) => onChange(sessoes.filter((item) => item.id !== id))
  const especialistas = profissionais.map((item) => ({
    value: item.id,
    label: item.nome,
    description: [item.especialidade, item.cbo ? 'CBO ' + item.cbo : null].filter(Boolean).join(' · '),
  }))

  return (
    <ClinicFormSection
      title="Monte as sessões do paciente"
      description="Defina separadamente data, horário e especialista para cada sessão. Todas serão salvas juntas na mesma série do mês."
      tone="blue"
    >
      <ClinicFormHint>
        É possível agendar psicologia, fonoaudiologia, terapia ocupacional e outras especialidades no mesmo dia ou em datas distintas.
        Os horários não podem se sobrepor para o mesmo paciente. A tabela de cobrança vem do convênio e CBO de cada especialista.
      </ClinicFormHint>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <CalendarDays className="h-4 w-4 text-indigo-600"/>
          {mesReferencia ? 'Mês ' + mesReferencia.slice(5) + '/' + mesReferencia.slice(0,4) : 'Escolha a primeira data para definir o mês'}
        </div>
        <ClinicStatusBadge tone={sessoes.length >= 2 ? 'emerald' : 'amber'}>
          {sessoes.length} sessão(ões) · mínimo 2
        </ClinicStatusBadge>
      </div>

      <div className="space-y-3">
        {sessoes.map((sessao, index) => {
          const profissional = nomeProfissional.get(sessao.profissionalId)
          const especialidades = especialidadesProfissional(profissional)
          const cbo = cboSelecionado(profissional, sessao.cboAtendimento)
          const regras = codigosCobranca.filter((item) => (
            item.convenio_id === convenioId
            && item.cbo === cbo
            && item.tipo_agendamento === sessao.tipo
            && (!item.unidade_id || item.unidade_id === unidadeId)
          ))
          const regra = regras.find((item) => item.id === sessao.regraCboId)
            || (regras.length === 1 ? regras[0] : null)
          return (
            <div key={sessao.id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                  <Stethoscope className="h-4 w-4 text-indigo-600"/>
                  Sessão {index + 1}
                </p>
                <div className="flex gap-2">
                  <button type="button" className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700" onClick={() => adicionar(sessao)} title="Adicionar outra sessão com o mesmo especialista">
                    <Copy className="inline h-3.5 w-3.5"/> Repetir especialista
                  </button>
                  <button type="button" onClick={() => remover(sessao.id)} aria-label={'Excluir sessão ' + (index + 1)}
                    className="rounded-lg border border-rose-200 px-2 py-1.5 text-rose-600">
                    <Trash2 className="h-4 w-4"/>
                  </button>
                </div>
              </div>
              <ClinicFormGrid columns={2}>
                <ClinicFormField label="Data da sessão" required>
                  <input type="date" required className={clinicFieldClass}
                    value={sessao.data || ''}
                    onChange={(event) => atualizar(sessao.id, { data: event.target.value })}/>
                </ClinicFormField>
                <ClinicFormField label="Horário da sessão" required>
                  <input type="time" required className={clinicFieldClass}
                    value={sessao.horario || ''}
                    onChange={(event) => atualizar(sessao.id, { horario: event.target.value })}/>
                </ClinicFormField>
                <ClinicFormField label="Especialista responsável" required className="md:col-span-2">
                  <ClinicCombobox
                    required
                    value={sessao.profissionalId || ''}
                    onChange={(value) => atualizar(sessao.id, { profissionalId: value, cboAtendimento: '', regraCboId: '' })}
                    placeholder="Escolher especialista desta sessão"
                    searchPlaceholder="Pesquisar por nome, especialidade ou CBO"
                    options={especialistas}
                  />
                </ClinicFormField>
                {especialidades.length > 0 && <ClinicFormField label="Especialidade da sessão" required={especialidades.length > 1}>
                  <select className={clinicFieldClass} required={especialidades.length > 1} value={cbo || ''} onChange={(event) => atualizar(sessao.id, { cboAtendimento: event.target.value, regraCboId: '' })}>
                    <option value="">Selecione a especialidade</option>
                    {especialidades.map((item) => <option key={item.cbo} value={item.cbo}>{item.especialidade || item.cbo} · CBO {item.cbo}</option>)}
                  </select>
                </ClinicFormField>}
                <ClinicFormField label="Tipo da sessão">
                  <select className={clinicFieldClass} value={sessao.tipo} onChange={(event) => atualizar(sessao.id, { tipo: event.target.value, regraCboId: '', tissTipoAtendimento: '', tissTipoConsulta: '' })}>
                    {tipos.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </ClinicFormField>
                {convenioId && (
                  ['consulta','retorno'].includes(sessao.tipo) ? (
                    <ClinicFormField label="Tipo de consulta TISS" required>
                      <select required className={clinicFieldClass}
                        value={sessao.tissTipoConsulta || ''}
                        onChange={(event) => atualizar(sessao.id, { tissTipoConsulta: event.target.value })}>
                        <option value="">Selecione</option>
                        {TISS_TIPO_CONSULTA.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                      </select>
                    </ClinicFormField>
                  ) : (
                    <ClinicFormField label="Tipo de atendimento TISS" required>
                      <select required className={clinicFieldClass}
                        value={sessao.tissTipoAtendimento || (sessao.tipo === 'terapia' ? '03' : sessao.tipo === 'exame' ? '23' : '')}
                        onChange={(event) => atualizar(sessao.id, { tissTipoAtendimento: event.target.value })}>
                        <option value="">Selecione</option>
                        {TISS_TIPO_ATENDIMENTO.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                      </select>
                    </ClinicFormField>
                  )
                )}
                {regras.length > 1 && (
                  <ClinicFormField label="Procedimento contratado para este CBO" required className="md:col-span-2">
                    <select required className={clinicFieldClass} value={sessao.regraCboId || ''}
                      onChange={(event) => atualizar(sessao.id, { regraCboId: event.target.value })}>
                      <option value="">Selecione o procedimento desta sessão</option>
                      {regras.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.codigo_tabela} · {item.codigo_tuss} — {item.descricao}
                        </option>
                      ))}
                    </select>
                  </ClinicFormField>
                )}
                <ClinicFormField label="Sala / consultório (opcional)">
                  <ClinicCombobox
                    value={sessao.salaId || ''}
                    onChange={(value) => atualizar(sessao.id, { salaId: value })}
                    placeholder="Sem sala específica"
                    searchPlaceholder="Pesquisar sala"
                    options={salas.map((item) => ({ value: item.id, label: item.codigo + ' · ' + item.nome }))}
                  />
                </ClinicFormField>
                <ClinicFormField label="Observações (opcional)" className="md:col-span-2">
                  <input className={clinicFieldClass} value={sessao.observacao || ''}
                    onChange={(event) => atualizar(sessao.id, { observacao: event.target.value })}
                    placeholder="Orientação para esta sessão"/>
                </ClinicFormField>
              </ClinicFormGrid>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1.5 text-sky-800">
                  <Clock3 className="h-3.5 w-3.5"/> Duração: {durationForType(config, sessao.tipo)} min
                </span>
                {regra ? (
                  <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-800">
                    Cobrança: Tabela {regra.codigo_tabela} · {regra.codigo_tuss} · {regra.descricao}
                  </span>
                ) : (
                  <span className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-900">
                    {regras.length > 1 ? 'Selecione o procedimento contratado' : 'Cobrança pendente: configurar convênio + CBO'}
                  </span>
                )}
              </div>
            </div>
          )
        })}
        <button type="button" onClick={() => adicionar(sessoes[sessoes.length - 1] || {})}
          disabled={sessoes.length >= 120}
          className={clinicSecondaryButtonClass + ' w-full justify-center border-dashed'}>
          <Plus className="h-4 w-4"/> Adicionar outra sessão
        </button>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        Até 120 sessões do mesmo mês, inclusive especialistas diferentes. Se houver conflito de paciente, profissional ou sala, nenhuma das sessões do lote será criada.
      </p>
    </ClinicFormSection>
  )
}
