import { useState } from 'react'
import ClinicTissMatrizLaboratorio from './ClinicTissMatrizLaboratorio'
import { FileCheck2 } from 'lucide-react'
import { ClinicPanel, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import { integracaoTissService } from '../../services/integracaoTissService'
import { obterCapacidadesVersaoTiss } from '../../utils/tissVersionCapabilities'

const versions = ['4.01.00', '4.02.00', '4.03.00']
const labels = {
  recurso_glosa: 'Recurso de glosa', solicitacao_demonstrativo_retorno: 'Demonstrativos',
  status_recurso_glosa: 'Status do recurso', lote_guias: 'Lote de guias',
  status_protocolo: 'Status de protocolo', elegibilidade: 'Elegibilidade',
  status_autorizacao: 'Status da autorização', solicitacao_procedimento: 'Solicitação SP/SADT',
  cancelamento_guia: 'Cancelamento de guia/lote', lote_anexo: 'Lote de anexos clínicos',
  envio_documentos: 'Envio de documentos', comunicacao_beneficiario: 'Comunicação do beneficiário',
}

export default function ClinicTissWebservicePanel() {
  const [version, setVersion] = useState('4.01.00')
  const [service, setService] = useState('envio_documentos')
  const [direction, setDirection] = useState('envio')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [batchBusy, setBatchBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const metadata = obterCapacidadesVersaoTiss(version)?.servicos?.[service]
  const run = async (simulate) => {
    setBusy(true); setResult(null); setError('')
    try {
      if (simulate) {
        setResult(await integracaoTissService.simularWebserviceClinica({ versao: version, servico: service }))
      } else {
        if (!file || file.size > 25 * 1024 * 1024) throw new Error('Selecione um XML de até 25 MB.')
        const raw = await file.text()
        setResult(await integracaoTissService.validarXmlWebserviceClinica(null, { versao: version, servico: service, xml: raw, direcao: direction }))
      }
    } catch (err) { setError(err.message || 'Não foi possível validar o XML.') }
    finally { setBusy(false) }
  }
  const reset = () => { setResult(null); setError('') }
  return (
    <ClinicPanel title="Laboratório de Web Services TISS" description="Validação XSD e simulação com dados fictícios. Nenhum XML será enviado à operadora ou registrado no faturamento." icon={FileCheck2}>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="block text-xs font-semibold text-slate-600">Versão TISS
          <select disabled={busy || batchBusy} value={version} onChange={e => { setVersion(e.target.value); reset() }} className={clinicFieldClass + ' mt-1 w-full'}>{versions.map(v => <option key={v}>{v}</option>)}</select>
        </label>
        <label className="block text-xs font-semibold text-slate-600">Serviço
          <select disabled={busy || batchBusy} value={service} onChange={e => { setService(e.target.value); reset() }} className={clinicFieldClass + ' mt-1 w-full'}>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        </label>
        <label className="block text-xs font-semibold text-slate-600">Direção do XML
          <select disabled={busy || batchBusy} value={direction} onChange={e => { setDirection(e.target.value); reset() }} className={clinicFieldClass + ' mt-1 w-full'}><option value="envio">Solicitação</option><option value="retorno">Retorno</option></select>
        </label>
      </div>
      <p className="mt-3 break-all text-xs text-slate-600">WSDL de referência: {metadata?.wsdl || '—'} ({metadata?.wsdlPackaged ? 'WSDL oficial empacotado; operadora não homologada' : 'arquivo ainda não empacotado'}). Raiz esperada: {direction === 'retorno' ? metadata?.responseRoot : metadata?.requestRoot}.</p>
      {!metadata?.xsdPackaged && <p className="mt-2 text-sm text-amber-700">Validação bloqueada: o XSD oficial desta versão não está empacotado.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input type="file" accept=".xml,text/xml,application/xml" disabled={busy || batchBusy} onChange={e => { setFile(e.target.files?.[0] || null); reset() }} className="text-sm" />
        <button type="button" disabled={busy || batchBusy || !file || !metadata?.xsdPackaged} onClick={() => void run(false)} className={clinicSecondaryButtonClass}>Validar XML</button>
        <button type="button" disabled={busy || batchBusy || !metadata?.xsdPackaged || !metadata?.localGeneration || direction !== 'envio'} onClick={() => void run(true)} className={clinicSecondaryButtonClass}>Simular com dados fictícios</button>
      </div>
      {busy && <p role="status" className="mt-3 text-sm">Validando localmente no servidor...</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {result?.validated && <div role="status" className="mt-3 rounded-lg border border-emerald-300 p-3 text-sm text-emerald-700">XML válido no XSD {result.schema}. Não transmitido.
        {result.xml && <details className="mt-2"><summary className="cursor-pointer">XML gerado (somente teste)</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all text-xs">{result.xml}</pre></details>}
      </div>}
      <ClinicTissMatrizLaboratorio labels={labels} bloqueado={busy} onBusyChange={setBatchBusy}/>
    </ClinicPanel>
  )
}
