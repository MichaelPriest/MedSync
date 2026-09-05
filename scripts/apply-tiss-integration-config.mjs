import fs from 'node:fs'

const file = 'src/pages/app/ConfiguracoesIntegracao.jsx'
let source = fs.readFileSync(file, 'utf8')

const replaceExact = (from, to, label) => {
  if (!source.includes(from)) throw new Error(`Âncora não encontrada: ${label}`)
  source = source.replace(from, to)
}

replaceExact(
  "import { AlertCircle, Building2, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, RefreshCw, Save, Server, ShieldCheck, Wifi } from 'lucide-react'",
  "import { AlertCircle, Building2, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, RefreshCw, Save, Server, ShieldCheck, Wifi } from 'lucide-react'\nimport { TISS_VERSOES_SUPORTADAS, TISS_VERSAO_PREFERENCIAL_ATUAL } from '../../utils/tissVersionRegistry'",
  'import do catálogo TISS',
)

replaceExact(
  "  url_base: '', url_lote_guias: '', url_status_protocolo: '', url_status_autorizacao: '',\n  url_verifica_elegibilidade: '', url_recurso_glosa: '', auth_type: 'BASIC', login: '', senha: '', api_key: '',\n  senha_configurada: false, api_key_configurada: false, cnpj_prestador: '', registro_ans_prestador: '',\n  codigo_prestador_operadora: '', versao_padrao: '4.02.00', timeout_segundos: 60, ativo: true",
  "  url_base: '', url_lote_guias: '', url_status_protocolo: '', url_status_autorizacao: '',\n  url_verifica_elegibilidade: '', url_recurso_glosa: '', url_solicitacao_demonstrativo: '', url_status_recurso_glosa: '',\n  auth_type: 'BASIC', login: '', senha: '', api_key: '', senha_configurada: false, api_key_configurada: false,\n  cnpj_prestador: '', nome_prestador: '', registro_ans_prestador: '', codigo_prestador_operadora: '',\n  versao_padrao: TISS_VERSAO_PREFERENCIAL_ATUAL, versoes_aceitas: TISS_VERSOES_SUPORTADAS, timeout_segundos: 60, ativo: true,\n  sincronizacao_automatica: false, intervalo_sincronizacao_minutos: 60, tipos_demonstrativos: ['ANALISE_CONTA', 'PAGAMENTO', 'RETORNO_RECURSO_GLOSA']",
  'configuração padrão',
)

replaceExact(
  "              <div className=\"md:col-span-2\"><Campo label=\"Recurso de glosa\"><input className={inputClass} value={config.url_recurso_glosa} onChange={(e) => setField('url_recurso_glosa', e.target.value)} /></Campo></div>",
  "              <Campo label=\"Recurso de glosa\"><input className={inputClass} value={config.url_recurso_glosa} onChange={(e) => setField('url_recurso_glosa', e.target.value)} placeholder=\"Endpoint tissRecursoGlosa\" /></Campo>\n              <Campo label=\"Status do recurso de glosa\"><input className={inputClass} value={config.url_status_recurso_glosa} onChange={(e) => setField('url_status_recurso_glosa', e.target.value)} placeholder=\"Endpoint tissSolicitacaoStatusRecursoGlosa\" /></Campo>\n              <div className=\"md:col-span-2\"><Campo label=\"Solicitação de demonstrativos de retorno\" hint=\"Usado para receber demonstrativos de análise de conta/glosas e de pagamento.\"><input className={inputClass} value={config.url_solicitacao_demonstrativo} onChange={(e) => setField('url_solicitacao_demonstrativo', e.target.value)} placeholder=\"Endpoint tissSolicitacaoDemonstrativoRetorno\" /></Campo></div>",
  'novos endpoints TISS',
)

replaceExact(
  "              <Campo label=\"CNPJ do prestador\"><input className={inputClass} value={config.cnpj_prestador} onChange={(e) => setField('cnpj_prestador', e.target.value)} /></Campo>\n              <Campo label=\"Registro ANS\"><input className={inputClass} value={config.registro_ans_prestador} onChange={(e) => setField('registro_ans_prestador', e.target.value)} /></Campo>\n              <div className=\"md:col-span-2\"><Campo label=\"Código do prestador na operadora\"><input className={inputClass} value={config.codigo_prestador_operadora} onChange={(e) => setField('codigo_prestador_operadora', e.target.value)} /></Campo></div>",
  "              <Campo label=\"CNPJ do prestador\"><input className={inputClass} value={config.cnpj_prestador} onChange={(e) => setField('cnpj_prestador', e.target.value)} /></Campo>\n              <Campo label=\"Nome / razão social do prestador\"><input className={inputClass} value={config.nome_prestador} onChange={(e) => setField('nome_prestador', e.target.value)} /></Campo>\n              <div className=\"md:col-span-2\"><Campo label=\"Código do prestador na operadora\"><input className={inputClass} value={config.codigo_prestador_operadora} onChange={(e) => setField('codigo_prestador_operadora', e.target.value)} /></Campo></div>\n              <div className=\"md:col-span-2\"><p className=\"text-xs text-gray-500\">O registro ANS da operadora é obtido do cadastro do convênio; não precisa ser duplicado nesta integração.</p></div>",
  'identificação do prestador',
)

replaceExact(
  "              <Campo label=\"Versão TISS\"><select className={inputClass} value={config.versao_padrao} onChange={(e) => setField('versao_padrao', e.target.value)}><option value=\"4.00.00\">4.00.00</option><option value=\"4.01.00\">4.01.00</option><option value=\"4.02.00\">4.02.00</option></select></Campo>\n              <Campo label=\"Timeout (segundos)\"><input type=\"number\" min=\"5\" max=\"180\" className={inputClass} value={config.timeout_segundos} onChange={(e) => setField('timeout_segundos', e.target.value)} /></Campo>\n              <label className=\"flex items-center gap-3 rounded-xl border border-gray-200 p-3 text-sm text-gray-700\"><input type=\"checkbox\" checked={config.ativo} onChange={(e) => setField('ativo', e.target.checked)} className=\"h-4 w-4 rounded border-gray-300 text-blue-600\" />Integração ativa</label>",
  "              <Campo label=\"Versão TISS preferencial\" hint={`Compatibilidade histórica: ${TISS_VERSOES_SUPORTADAS.join(' · ')}`}><select className={inputClass} value={config.versao_padrao} onChange={(e) => setField('versao_padrao', e.target.value)}>{TISS_VERSOES_SUPORTADAS.map((versao) => <option key={versao} value={versao}>{versao}</option>)}</select></Campo>\n              <Campo label=\"Timeout (segundos)\"><input type=\"number\" min=\"5\" max=\"180\" className={inputClass} value={config.timeout_segundos} onChange={(e) => setField('timeout_segundos', e.target.value)} /></Campo>\n              <label className=\"flex items-center gap-3 rounded-xl border border-gray-200 p-3 text-sm text-gray-700\"><input type=\"checkbox\" checked={config.ativo} onChange={(e) => setField('ativo', e.target.checked)} className=\"h-4 w-4 rounded border-gray-300 text-blue-600\" />Integração ativa</label>\n              <label className=\"flex items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm text-gray-700\"><input type=\"checkbox\" checked={Boolean(config.sincronizacao_automatica)} onChange={(e) => setField('sincronizacao_automatica', e.target.checked)} className=\"mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600\" /><span><span className=\"block font-medium\">Receber demonstrativos automaticamente</span><span className=\"mt-0.5 block text-xs text-gray-500\">Análise de conta/glosas, pagamento e retorno de recurso serão armazenados primeiro na fila TISS privada.</span></span></label>\n              {config.sincronizacao_automatica && <Campo label=\"Intervalo de sincronização (minutos)\" hint=\"Mínimo de 15 minutos.\"><input type=\"number\" min=\"15\" max=\"1440\" className={inputClass} value={config.intervalo_sincronizacao_minutos} onChange={(e) => setField('intervalo_sincronizacao_minutos', Number(e.target.value || 60))} /></Campo>}",
  'versões e sincronização',
)

source = source.replace(/[ \t]+$/gm, '')
fs.writeFileSync(file, source)
console.log('Configuração TISS multi-versão aplicada.')
// trigger workflow after registration
