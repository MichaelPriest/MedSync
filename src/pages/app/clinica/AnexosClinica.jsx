import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, FileText, Filter, Paperclip, RefreshCw, Search } from 'lucide-react'
import {
  ClinicEmptyState, ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader,
  ClinicPanel, ClinicStatusBadge, clinicFieldClass, clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { useTenant } from '../../../contexts/TenantContext'
import { useAuth } from '../../../contexts/AuthContext'
import ClinicTissPreparation from '../../../components/clinica/ClinicTissPreparation'
import ClinicTissWebservicePanel from '../../../components/clinica/ClinicTissWebservicePanel'
import { notify } from '../../../lib/notify'
import {
  criarUrlAssinadaAnexoClinica, listarAnexosClinica, listarAtendimentosClinica, listarPacientesClinica,
} from '../../../services/clinicaTissRuntimeService'

const categorias = [
  ['todos', 'Todas as categorias'], ['atendimento', 'Atendimento'], ['prontuario', 'Prontuário'],
  ['documento', 'Documento'], ['imagem', 'Imagem'], ['laudo', 'Laudo'], ['exame', 'Exame'],
  ['termo', 'Termo / Consentimento'], ['outro', 'Outros'],
]
const dataHora = (value) => value ? new Date(value).toLocaleString('pt-BR') : '—'
const tamanho = (bytes) => {
  const n = Number(bytes || 0)
  if (n < 1024) return n + ' B'
  if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace('.', ',') + ' KB'
  return (n / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB'
}

export default function AnexosClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const { profile } = useAuth()
  const [preparandoAnexo,setPreparandoAnexo] = useState(null)
  const [searchParams] = useSearchParams()
  const pacienteInicial = searchParams.get('paciente') || 'todos'
  const [pacientes, setPacientes] = useState([])
  const [atendimentos, setAtendimentos] = useState([])
  const [anexos, setAnexos] = useState([])
  const [pacienteId, setPacienteId] = useState(pacienteInicial)
  const [categoria, setCategoria] = useState('todos')
  const [busca, setBusca] = useState('')
  const [loading, setLoading] = useState(true)
  const [abrindoId, setAbrindoId] = useState(null)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [listaPacientes, listaAtendimentos, listaAnexos] = await Promise.all([
        listarPacientesClinica({ tenantId: tenantAtual.id }),
        listarAtendimentosClinica({ tenantId: tenantAtual.id }),
        listarAnexosClinica({ tenantId: tenantAtual.id }),
      ])
      setPacientes(listaPacientes)
      setAtendimentos(listaAtendimentos)
      setAnexos(listaAnexos)
    } catch (error) {
      notify.error(error.message || 'Não foi possível carregar a Central de Anexos.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const atendimentosPorId = useMemo(() => new Map(atendimentos.map((item) => [item.id, item])), [atendimentos])
  const pacientesPorId = useMemo(() => new Map(pacientes.map((item) => [item.id, item])), [pacientes])
  const filtrados = useMemo(() => anexos.filter((item) => {
    if (pacienteId !== 'todos' && item.paciente_id !== pacienteId) return false
    if (categoria !== 'todos' && item.categoria !== categoria) return false
    const paciente = pacientesPorId.get(item.paciente_id)
    const atendimento = atendimentosPorId.get(item.atendimento_id)
    const termo = busca.trim().toLocaleLowerCase('pt-BR')
    if (!termo) return true
    return [item.nome_arquivo, item.descricao, item.categoria, paciente?.nome, atendimento?.codigo_atendimento]
      .some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(termo))
  }), [anexos, pacienteId, categoria, busca, pacientesPorId, atendimentosPorId])

  const abrirAnexo = async (anexo) => {
    // Abre a janela durante o clique para evitar bloqueio do popup após a assinatura assíncrona.
    const janela = window.open('about:blank', '_blank')
    setAbrindoId(anexo.id)
    try {
      const url = await criarUrlAssinadaAnexoClinica({ storagePath: anexo.storage_path, expiresIn: 300 })
      if (janela) janela.location.href = url
      else window.location.href = url
    } catch (error) {
      if (janela) janela.close()
      notify.error(error.message || 'Não foi possível abrir o arquivo.')
    } finally {
      setAbrindoId(null)
    }
  }

  const pacienteSelecionado = pacientesPorId.get(pacienteId)
  const totalBytes = filtrados.reduce((sum, item) => sum + Number(item.tamanho_bytes || 0), 0)

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Central de Anexos"
        description="Documentos do paciente reunidos por prontuário e por episódio, sem duplicar arquivos."
        icon={Paperclip}
        eyebrow="Clínica › Documentos"
        actions={<button type="button" onClick={() => void carregar()} disabled={loading} className={clinicSecondaryButtonClass}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>}
      />
      <section className="grid gap-3 sm:grid-cols-3">
        <ClinicMetricCard label="Arquivos encontrados" value={filtrados.length} hint="conforme os filtros atuais" icon={Paperclip} tone="sky" />
        <ClinicMetricCard label="Pacientes com anexos" value={new Set(filtrados.map((item) => item.paciente_id)).size} hint="nesta consulta" icon={FileText} tone="violet" />
        <ClinicMetricCard label="Espaço representado" value={tamanho(totalBytes)} hint="soma dos arquivos listados" icon={Download} tone="emerald" />
      </section>
      <ClinicTissWebservicePanel key={tenantAtual?.id || 'sem-tenant'} />
      <ClinicPanel title="Localizar documentos" description="Filtre por paciente, categoria, nome do arquivo ou código do atendimento." icon={Filter}>
        <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_220px_minmax(220px,1.2fr)]">
          <label className="block text-xs font-semibold text-slate-600">Paciente
            <select value={pacienteId} onChange={(event) => setPacienteId(event.target.value)} className={clinicFieldClass + ' mt-1 w-full'}>
              <option value="todos">Todos os pacientes</option>
              {pacientes.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">Categoria
            <select value={categoria} onChange={(event) => setCategoria(event.target.value)} className={clinicFieldClass + ' mt-1 w-full'}>
              {categorias.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">Buscar
            <span className="relative mt-1 block"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Nome do arquivo, atendimento ou descrição..." className={clinicFieldClass + ' w-full pl-9'} /></span>
          </label>
        </div>
        {pacienteSelecionado && <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600"><ClinicStatusBadge tone="sky">{pacienteSelecionado.nome}</ClinicStatusBadge><span>Exibindo documentos deste paciente em todos os episódios.</span></div>}
      </ClinicPanel>
      <ClinicPanel title="Arquivos" description="Acesso temporário e seguro aos arquivos privados armazenados." icon={FileText}>
        {loading ? <ClinicLoading label="Carregando anexos..." /> : filtrados.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] border-collapse text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><th className="px-3 py-3">Arquivo</th><th className="px-3 py-3">Paciente</th><th className="px-3 py-3">Origem</th><th className="px-3 py-3">Categoria</th><th className="px-3 py-3">Data</th><th className="px-3 py-3">Tamanho</th><th className="px-3 py-3 text-right">Ação</th></tr></thead>
              <tbody>{filtrados.map((item) => {
                const paciente = pacientesPorId.get(item.paciente_id)
                const atendimento = atendimentosPorId.get(item.atendimento_id)
                return <tr key={item.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="max-w-[260px] px-3 py-3"><p className="truncate font-semibold text-slate-800">{item.nome_arquivo}</p>{item.descricao && <p className="mt-1 truncate text-xs text-slate-500">{item.descricao}</p>}</td>
                  <td className="px-3 py-3 text-slate-700">{paciente?.nome || 'Paciente não localizado'}</td>
                  <td className="px-3 py-3 text-slate-600">{atendimento ? <><span className="font-semibold">{atendimento.codigo_atendimento || 'Atendimento'}</span><p className="text-xs">{dataHora(atendimento.data_entrada)}</p></> : 'Prontuário do paciente'}</td>
                  <td className="px-3 py-3"><ClinicStatusBadge tone="slate">{categorias.find(([value]) => value === item.categoria)?.[1] || item.categoria}</ClinicStatusBadge></td>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-600">{dataHora(item.created_at)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-600">{tamanho(item.tamanho_bytes)}</td>
                  <td className="px-3 py-3 text-right"><button type="button" disabled={abrindoId === item.id} onClick={() => void abrirAnexo(item)} className={clinicSecondaryButtonClass}><Download className="h-4 w-4" />{abrindoId === item.id ? 'Abrindo...' : 'Abrir'}</button>{profile?.role === 'admin_grupo' && <button type="button" className={clinicSecondaryButtonClass+' ml-2'} onClick={()=>setPreparandoAnexo(item)}>Preparar TISS</button>}</td>
                </tr>
              })}</tbody>
            </table>
          </div>
        ) : <ClinicEmptyState title="Nenhum anexo encontrado" description="Ajuste os filtros ou envie documentos pelo atendimento e pelo prontuário do paciente." icon={Paperclip} />}
      </ClinicPanel>
      {preparandoAnexo && <ClinicTissPreparation key={preparandoAnexo.id} tenantId={tenantAtual?.id} unidadeId={unidadeAtual?.id} attachment={preparandoAnexo} onClose={()=>setPreparandoAnexo(null)} />}
    </ClinicPage>
  )
}
