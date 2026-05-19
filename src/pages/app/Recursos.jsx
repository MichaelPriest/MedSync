import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  Save, FileText, DollarSign, Calendar, Upload, FileUp, 
  ArrowLeft, Check, Loader, AlertCircle, X, Eye, ChevronDown,
  ChevronRight, Building2, CreditCard, Hash, FileCode, User,
  Clock, Package, Receipt, Plus, RefreshCw, Trash2, Link as LinkIcon,
  Smartphone, Shield, Target, TrendingUp, HelpCircle, List, Database,
  CheckSquare, Square, Unlock, Lock, Copy, FileCheck, FileWarning,
  Search, Info, AlertTriangle, Edit3, ClipboardList, ChevronUp, Menu
} from 'lucide-react'
import BatchRecursoModule from '../../components/recursos/BatchRecursoModule'

// =============================================
// MAPEAMENTO DE CÓDIGOS DE GLOSA ANS (TABELA 38)
// =============================================
const CODIGOS_GLOSA_ANS = {
  '1001': 'Número da carteira inválido.',
  '1002': 'Número do cartão nacional de saúde inválido.',
  '1003': 'A admissão do beneficiário no prestador ocorreu antes da inclusão do beneficiário na operadora.',
  '1004': 'Solicitação anterior à inclusão do beneficiário.',
  '1005': 'Atendimento anterior à inclusão do beneficiário.',
  '1006': 'Atendimento após o desligamento do beneficiário.',
  '1007': 'Atendimento dentro da carência do beneficiário.',
  '1008': 'Assinatura divergente.',
  '1009': 'Beneficiário com pagamento em aberto.',
  '1010': 'Assinatura do titular / responsável inexistente.',
  '1011': 'Identificação do beneficiário não consistente.',
  '1012': 'Serviço profissional hospitalar não é coberto pelo plano do beneficiário.',
  '1013': 'Cadastro do beneficiário com problemas.',
  '1014': 'Beneficiário com data de exclusão.',
  '1015': 'Idade do beneficiário acima idade limite.',
  '1016': 'Beneficiário com atendimento suspenso.',
  '1017': 'Data validade da carteira vencida.',
  '1018': 'Empresa do beneficiário suspensa / excluída.',
  '1019': 'Família do beneficiário com atendimento suspenso.',
  '1020': 'Via de cartão do beneficiário cancelada.',
  '1021': 'Via de cartão do beneficiário não liberada.',
  '1022': 'Via de cartão do beneficiário não compatível.',
  '1023': 'Nome do titular inválido.',
  '1024': 'Plano não existente.',
  '1025': 'Beneficiário não possui cobertura para assistência odontológica.',
  '1414': 'DATA DE VALIDADE DA SENHA EXPIRADA',
  '1705': 'Valor apresentado a maior.',
  '1814': 'COBRANÇA DE PROCEDIMENTO COM DATA DE AUTORIZAÇÃO POSTERIOR À DO ATENDIMENTO',
  '2513': 'COBRANÇA DE TRATAMENTO SERIADO SEM JUSTIFICATIVA CLÍNICA/TÉCNICA',
  '2902': 'Glosa mantida.',
  '3292': 'Glosa na guia - motivo não especificado',
}

// =============================================
// UTILITÁRIOS PARA XML COM NAMESPACES
// =============================================

const getElementByTagNameIgnoreNS = (element, tagName) => {
  if (!element) return null
  let result = element.querySelector(`ans\\:${tagName}`)
  if (result) return result
  result = element.querySelector(tagName)
  if (result) return result
  const allElements = element.querySelectorAll('*')
  for (const el of allElements) {
    if (el.localName === tagName || el.tagName.endsWith(`:${tagName}`)) return el
  }
  return null
}

const getElementsByTagNameIgnoreNS = (element, tagName) => {
  if (!element) return []
  let elements = element.querySelectorAll(`ans\\:${tagName}`)
  if (elements.length > 0) return Array.from(elements)
  elements = element.querySelectorAll(tagName)
  if (elements.length > 0) return Array.from(elements)
  const allElements = element.querySelectorAll('*')
  return Array.from(allElements).filter(el => el.localName === tagName || el.tagName.endsWith(`:${tagName}`))
}

const extractText = (element, tagName) => {
  if (!element) return ''
  const target = getElementByTagNameIgnoreNS(element, tagName)
  return target?.textContent?.trim() || ''
}

// Função CORRIGIDA para extrair números sem multiplicar por 100
const extractNumberCorrigido = (element, tagName) => {
  let text = extractText(element, tagName)
  if (!text) return 0
  
  // Remove espaços e caracteres especiais
  text = text.trim()
  
  // Verifica se o valor tem vírgula (formato brasileiro)
  if (text.includes(',')) {
    // Remove pontos de milhar (se existirem)
    text = text.replace(/\./g, '')
    // Troca vírgula por ponto
    text = text.replace(',', '.')
  }
  
  const parsed = parseFloat(text)
  return isNaN(parsed) ? 0 : parsed
}

// =============================================
// COMPONENTE: DetalhesGuiaAssociada
// =============================================
const DetalhesGuiaAssociada = ({ glosa, onGuiaUtilizada }) => {
  const [expanded, setExpanded] = useState(false)
  const [guia, setGuia] = useState(null)
  const [loading, setLoading] = useState(false)

  const carregarGuia = async () => {
    if (guia) { setExpanded(!expanded); return }
    setLoading(true)
    try {
      const { data } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('codigo_glosa', glosa.codigo_glosa)
        .eq('conciliacao_id', glosa.conciliacao_id)
        .maybeSingle()
      setGuia(data)
      setExpanded(true)
    } catch (error) {
      console.error('Erro ao carregar guia:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-2">
      <button onClick={carregarGuia} className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1">
        {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        {loading ? 'Carregando...' : 'Ver dados da guia'}
      </button>
      {expanded && guia && (
        <div className="mt-2 p-3 bg-blue-50/50 rounded-lg border border-blue-100 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div><span className="text-gray-500">Guia Prestador:</span> {guia.numero_guia_prestador || '-'}</div>
            <div><span className="text-gray-500">Guia Operadora:</span> {guia.numero_guia_operadora || '-'}</div>
            <div><span className="text-gray-500">Senha:</span> {guia.senha || '-'}</div>
            <div><span className="text-gray-500">Carteira:</span> {guia.numero_carteira || '-'}</div>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Formulário Manual de Recurso (com auto-preenchimento completo)
// =============================================
const RecursoManualForm = ({ onSubmit, saving, onCancel, conciliacao, glosaParaPreencher }) => {
  const [formData, setFormData] = useState({
    protocolo: '',
    registroANS: '',
    codigoPrestador: '',
    nomeOperadora: '',
    numeroDemonstrativo: '',
    numeroGuia: '',
    numeroGuiaOperadora: '',
    senha: '',
    sequencialItem: '1',
    codigoProcedimento: '',
    descricaoProcedimento: '',
    dataRealizacao: new Date().toISOString().split('T')[0],
    codigoTabela: '00',
    grauParticipacao: '00',
    codigoGlosa: '',
    valorGlosa: '',
    valorRecursado: '',
    justificativa: ''
  })

  const [descricaoGlosaEncontrada, setDescricaoGlosaEncontrada] = useState('')
  const [buscandoDescricao, setBuscandoDescricao] = useState(false)
  const [carregandoGuia, setCarregandoGuia] = useState(false)
  const [dadosItemSelecionado, setDadosItemSelecionado] = useState(null)
  const [carregandoDadosIniciais, setCarregandoDadosIniciais] = useState(true)

  // Buscar dados do convênio e da conciliação ao montar o componente
  useEffect(() => {
    const carregarDadosIniciais = async () => {
      setCarregandoDadosIniciais(true)
      
      try {
        // Buscar dados do convênio
        let registroANS = ''
        let nomeOperadora = ''
        let codigoPrestador = ''
        
        if (conciliacao?.convenio_id) {
          const { data: convenio, error: convenioError } = await supabase
            .from('convenios')
            .select('registro_ans, nome, codigo_prestador')
            .eq('id', conciliacao.convenio_id)
            .single()
          
          if (!convenioError && convenio) {
            registroANS = convenio.registro_ans || ''
            nomeOperadora = convenio.nome || ''
            codigoPrestador = convenio.codigo_prestador || ''
            console.log('Convênio carregado:', { registroANS, nomeOperadora, codigoPrestador })
          }
        }
        
        // Buscar dados da unidade se disponível
        if (conciliacao?.unidade_id && !codigoPrestador) {
          const { data: unidade, error: unidadeError } = await supabase
            .from('unidades')
            .select('codigo_prestador')
            .eq('id', conciliacao.unidade_id)
            .single()
          
          if (!unidadeError && unidade && unidade.codigo_prestador) {
            codigoPrestador = unidade.codigo_prestador
          }
        }
        
        // Atualizar formData com os dados iniciais
        setFormData(prev => ({
          ...prev,
          protocolo: conciliacao?.protocolo || '',
          numeroDemonstrativo: conciliacao?.numero_lote || '',
          registroANS: registroANS,
          nomeOperadora: nomeOperadora,
          codigoPrestador: codigoPrestador,
          dataRealizacao: new Date().toISOString().split('T')[0]
        }))
        
      } catch (error) {
        console.error('Erro ao carregar dados iniciais:', error)
      } finally {
        setCarregandoDadosIniciais(false)
      }
    }
    
    carregarDadosIniciais()
  }, [conciliacao])

  // Buscar descrição da glosa ANS
  const buscarDescricaoGlosa = async (codigo) => {
    if (!codigo || codigo.length < 2) {
      setDescricaoGlosaEncontrada('')
      return
    }
    
    setBuscandoDescricao(true)
    try {
      const { data, error } = await supabase
        .from('glosas_ans')
        .select('descricao')
        .eq('codigo', codigo)
        .maybeSingle()
      
      if (error) throw error
      
      if (data) {
        setDescricaoGlosaEncontrada(data.descricao)
      } else {
        setDescricaoGlosaEncontrada('')
      }
    } catch (error) {
      console.error('Erro ao buscar descrição:', error)
      setDescricaoGlosaEncontrada('')
    } finally {
      setBuscandoDescricao(false)
    }
  }

  // Buscar dados da guia e do item específico
  const buscarDadosGuiaEItem = async (glosa) => {
    if (!glosa) return
    
    setCarregandoGuia(true)
    
    try {
      // Dados básicos da glosa
      const valorGlosa = glosa.valor || 0
      
      setFormData(prev => ({
        ...prev,
        codigoGlosa: glosa.codigo_glosa || '',
        valorGlosa: valorGlosa.toString(),
        valorRecursado: valorGlosa.toString(),
        justificativa: glosa.motivo || '',
      }))
      
      // Buscar descrição da glosa
      if (glosa.codigo_glosa) {
        await buscarDescricaoGlosa(glosa.codigo_glosa)
      }
      
      // Buscar dados da guia associada
      if (glosa.guia_tiss_id) {
        const { data: guia, error: guiaError } = await supabase
          .from('guias_tiss')
          .select('*')
          .eq('id', glosa.guia_tiss_id)
          .single()
        
        if (!guiaError && guia) {
          // Processar itens da guia
          let itensArray = []
          if (guia.itens) {
            if (typeof guia.itens === 'string') {
              try {
                itensArray = JSON.parse(guia.itens)
              } catch (e) {
                itensArray = []
              }
            } else if (Array.isArray(guia.itens)) {
              itensArray = guia.itens
            }
          }
          
          // Encontrar o item específico
          let itemEncontrado = null
          
          if (glosa.sequencial_item) {
            itemEncontrado = itensArray.find(item => 
              String(item.sequencial_item) === String(glosa.sequencial_item)
            )
          }
          
          if (!itemEncontrado && glosa.codigo_glosa) {
            itemEncontrado = itensArray.find(item => 
              item.codigo_glosa === glosa.codigo_glosa
            )
          }
          
          if (!itemEncontrado && itensArray.length > 0) {
            itemEncontrado = itensArray.find(item => item.valor_glosa > 0) || itensArray[0]
          }
          
          setDadosItemSelecionado(itemEncontrado)
          
          // Preencher dados da guia e item
          setFormData(prev => ({
            ...prev,
            numeroGuia: guia.numero_guia_prestador || '',
            numeroGuiaOperadora: guia.numero_guia_operadora || '',
            senha: guia.senha || '',
            dataRealizacao: itemEncontrado?.data_realizacao || guia.data_inicio_fat || prev.dataRealizacao,
            sequencialItem: itemEncontrado?.sequencial_item || glosa.sequencial_item || '1',
            codigoProcedimento: itemEncontrado?.codigo_procedimento || glosa.codigo_procedimento || '',
            descricaoProcedimento: itemEncontrado?.descricao_procedimento || glosa.descricao || '',
            codigoTabela: itemEncontrado?.codigo_tabela || '00',
            grauParticipacao: itemEncontrado?.grau_participacao || '00',
            valorGlosa: (itemEncontrado?.valor_glosa || valorGlosa).toString(),
            valorRecursado: (itemEncontrado?.valor_glosa || valorGlosa).toString(),
          }))
        }
      } else if (glosa.metadata) {
        // Dados do metadata
        setFormData(prev => ({
          ...prev,
          numeroGuia: glosa.metadata?.numero_guia || prev.numeroGuia,
          senha: glosa.metadata?.senha || prev.senha,
          numeroGuiaOperadora: glosa.metadata?.numero_guia_operadora || prev.numeroGuiaOperadora,
          sequencialItem: glosa.metadata?.sequencial_item || glosa.sequencial_item || '1',
          codigoProcedimento: glosa.metadata?.codigo_procedimento || glosa.codigo_procedimento || '',
          descricaoProcedimento: glosa.metadata?.descricao_procedimento || glosa.descricao || '',
          dataRealizacao: glosa.metadata?.data_realizacao || glosa.data_identificacao || prev.dataRealizacao,
          codigoTabela: glosa.metadata?.codigo_tabela || '00',
          grauParticipacao: glosa.metadata?.grau_participacao || '00',
        }))
      }
      
    } catch (error) {
      console.error('Erro ao buscar dados da guia:', error)
    } finally {
      setCarregandoGuia(false)
    }
  }

  // Quando a glosa para preencher mudar, carregar os dados
  useEffect(() => {
    if (glosaParaPreencher) {
      buscarDadosGuiaEItem(glosaParaPreencher)
    }
  }, [glosaParaPreencher])

  const handleCodigoGlosaChange = async (e) => {
    const codigo = e.target.value
    setFormData({ ...formData, codigoGlosa: codigo })
    if (codigo && codigo.trim()) {
      await buscarDescricaoGlosa(codigo.trim())
    } else {
      setDescricaoGlosaEncontrada('')
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    
    const valorRecursado = parseFloat(String(formData.valorRecursado).replace(',', '.') || 0)
    if (isNaN(valorRecursado) || valorRecursado <= 0) {
      notify.error('Informe um valor válido para o recurso')
      return
    }
    
    if (!formData.protocolo) {
      notify.error('Informe o número do protocolo')
      return
    }
    
    if (!formData.codigoGlosa) {
      notify.error('Informe o código da glosa')
      return
    }
    
    if (!formData.justificativa) {
      notify.error('Informe a justificativa do recurso')
      return
    }
    
    onSubmit({
      ...formData,
      valorRecursado,
      descricaoGlosa: descricaoGlosaEncontrada
    })
  }

  if (carregandoDadosIniciais || carregandoGuia) {
    return (
      <div className="p-8 text-center">
        <Loader className="w-8 h-8 animate-spin text-purple-600 mx-auto mb-2" />
        <p className="text-sm text-gray-500">Carregando dados...</p>
      </div>
    )
  }

  // Debug para verificar os dados carregados
  console.log('Dados do formulário:', {
    protocolo: formData.protocolo,
    registroANS: formData.registroANS,
    codigoPrestador: formData.codigoPrestador,
    nomeOperadora: formData.nomeOperadora,
    conciliacao: conciliacao
  })

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Dados do Demonstrativo */}
      <div className="border rounded-lg p-4 bg-gray-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-gray-700">
          <FileText className="w-4 h-4" /> Dados do Demonstrativo
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Número do Protocolo *</label>
            <div className="relative">
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.protocolo || ''}
                onChange={(e) => setFormData({...formData, protocolo: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                placeholder="Protocolo do demonstrativo"
                required
              />
            </div>
            {conciliacao?.protocolo && (
              <p className="text-xs text-green-600 mt-1">✓ Preenchido da conciliação: {conciliacao.protocolo}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Registro ANS</label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.registroANS || ''}
                onChange={(e) => setFormData({...formData, registroANS: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                placeholder="Registro ANS da operadora"
              />
            </div>
            {formData.registroANS && (
              <p className="text-xs text-green-600 mt-1">✓ Preenchido do convênio</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Código Prestador</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.codigoPrestador || ''}
                onChange={(e) => setFormData({...formData, codigoPrestador: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                placeholder="Código do prestador"
              />
            </div>
            {formData.codigoPrestador && (
              <p className="text-xs text-green-600 mt-1">✓ Preenchido do convênio/unidade</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Nome da Operadora</label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.nomeOperadora || ''}
                onChange={(e) => setFormData({...formData, nomeOperadora: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                placeholder="Nome da operadora"
              />
            </div>
            {formData.nomeOperadora && (
              <p className="text-xs text-green-600 mt-1">✓ Preenchido do convênio</p>
            )}
          </div>
        </div>
      </div>

      {/* Dados da Guia */}
      <div className="border rounded-lg p-4 bg-blue-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-blue-700">
          <FileCode className="w-4 h-4" /> Dados da Guia
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Número da Guia *</label>
            <div className="relative">
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.numeroGuia}
                onChange={(e) => setFormData({...formData, numeroGuia: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                placeholder="Número da guia prestador"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Nº Guia Operadora</label>
            <div className="relative">
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.numeroGuiaOperadora}
                onChange={(e) => setFormData({...formData, numeroGuiaOperadora: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                placeholder="Número da guia operadora"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Senha</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.senha}
                onChange={(e) => setFormData({...formData, senha: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                placeholder="Senha da guia"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Dados do Item/Procedimento */}
      <div className="border rounded-lg p-4 bg-green-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-green-700">
          <ClipboardList className="w-4 h-4" /> Dados do Item/Procedimento
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Sequencial Item</label>
            <input
              type="text"
              value={formData.sequencialItem}
              onChange={(e) => setFormData({...formData, sequencialItem: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="1"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Código do Procedimento</label>
            <input
              type="text"
              value={formData.codigoProcedimento}
              onChange={(e) => setFormData({...formData, codigoProcedimento: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Código do procedimento"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Data Realização</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="date"
                value={formData.dataRealizacao}
                onChange={(e) => setFormData({...formData, dataRealizacao: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium mb-1">Descrição do Procedimento</label>
            <input
              type="text"
              value={formData.descricaoProcedimento}
              onChange={(e) => setFormData({...formData, descricaoProcedimento: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Descrição do procedimento"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Código Tabela</label>
              <input
                type="text"
                value={formData.codigoTabela}
                onChange={(e) => setFormData({...formData, codigoTabela: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Grau Participação</label>
              <input
                type="text"
                value={formData.grauParticipacao}
                onChange={(e) => setFormData({...formData, grauParticipacao: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="00"
              />
            </div>
          </div>
        </div>
        {dadosItemSelecionado && (
          <div className="mt-3 p-2 bg-blue-50 rounded text-xs">
            <p className="font-medium text-blue-700">✓ Item selecionado da guia:</p>
            <p className="text-gray-600 mt-1">
              Seq: {dadosItemSelecionado.sequencial_item} | 
              Cód: {dadosItemSelecionado.codigo_procedimento} | 
              Desc: {dadosItemSelecionado.descricao_procedimento?.substring(0, 50)}
              {dadosItemSelecionado.descricao_procedimento?.length > 50 ? '...' : ''}
            </p>
          </div>
        )}
      </div>

      {/* Dados da Glosa */}
      <div className="border rounded-lg p-4 bg-red-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-red-700">
          <AlertCircle className="w-4 h-4" /> Dados da Glosa
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Código da Glosa (ANS) *</label>
            <div className="relative">
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.codigoGlosa}
                onChange={handleCodigoGlosaChange}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                placeholder="Ex: 1705, 1814"
                required
              />
              {buscandoDescricao && <Loader className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-blue-500" />}
            </div>
            {descricaoGlosaEncontrada && (
              <div className="mt-1 p-2 bg-green-50 border border-green-200 rounded text-xs text-green-700">
                <Check className="w-3 h-3 inline mr-1" />
                {descricaoGlosaEncontrada}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Valor da Glosa</label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.valorGlosa}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-gray-100"
                readOnly
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Valor a Recursar *</label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.valorRecursado}
                onChange={(e) => setFormData({...formData, valorRecursado: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm font-medium"
                placeholder="0,00"
                required
              />
            </div>
          </div>
        </div>
      </div>

      {/* Justificativa */}
      <div className="border rounded-lg p-4 bg-yellow-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-yellow-700">
          <Edit3 className="w-4 h-4" /> Justificativa do Recurso
        </h4>
        <textarea
          rows={4}
          value={formData.justificativa}
          onChange={(e) => setFormData({...formData, justificativa: e.target.value})}
          className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
          placeholder="Informe os argumentos técnicos e legais para o recurso..."
          required
        />
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t">
        <button type="button" onClick={onCancel} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">
          Cancelar
        </button>
        <button type="submit" disabled={saving} className="px-5 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm flex items-center gap-2">
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Registrar Recurso'}
        </button>
      </div>
    </form>
  )
}

// =============================================
// COMPONENTE: UploadXMLRecurso (Parser Completo COM CORREÇÃO)
// =============================================
const UploadXMLRecurso = ({ conciliacaoId, tenantId, conciliacao, glosas, onProcessado }) => {
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [preview, setPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const fileInputRef = useRef(null)

  const parseXMLRecurso = (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) throw new Error('XML inválido ou mal formatado')

    const tipoTransacao = extractText(xmlDoc, 'tipoTransacao')
    if (tipoTransacao !== 'RECURSO_GLOSA') {
      throw new Error(`XML não é do tipo RECURSO_GLOSA. Tipo: ${tipoTransacao || 'NÃO IDENTIFICADO'}`)
    }

    const cabecalho = getElementByTagNameIgnoreNS(xmlDoc, 'cabecalho') || xmlDoc
    const identificacaoTransacao = getElementByTagNameIgnoreNS(cabecalho, 'identificacaoTransacao') || cabecalho
    const sequencialTransacao = extractText(identificacaoTransacao, 'sequencialTransacao')
    const dataRegistroTransacao = extractText(identificacaoTransacao, 'dataRegistroTransacao')
    const horaRegistroTransacao = extractText(identificacaoTransacao, 'horaRegistroTransacao')

    const origem = getElementByTagNameIgnoreNS(cabecalho, 'origem') || cabecalho
    const identificacaoPrestador = getElementByTagNameIgnoreNS(origem, 'identificacaoPrestador') || origem
    const codigoPrestadorNaOperadora = extractText(identificacaoPrestador, 'codigoPrestadorNaOperadora')

    const destino = getElementByTagNameIgnoreNS(cabecalho, 'destino') || cabecalho
    const registroANS = extractText(destino, 'registroANS')

    const prestadorParaOperadora = getElementByTagNameIgnoreNS(xmlDoc, 'prestadorParaOperadora') || xmlDoc
    let recursoGlosa = getElementByTagNameIgnoreNS(prestadorParaOperadora, 'recursoGlosa')
    if (!recursoGlosa) recursoGlosa = getElementByTagNameIgnoreNS(xmlDoc, 'recursoGlosa')
    
    const guiaRecursoGlosa = getElementByTagNameIgnoreNS(recursoGlosa, 'guiaRecursoGlosa') || recursoGlosa
    const numeroProtocolo = extractText(guiaRecursoGlosa, 'numeroProtocolo')
    const dataRecurso = extractText(guiaRecursoGlosa, 'dataRecurso')
    const valorTotalRecursado = extractNumberCorrigido(guiaRecursoGlosa, 'valorTotalRecursado')
    const numeroLote = extractText(guiaRecursoGlosa, 'numeroLote')

    const opcaoRecurso = getElementByTagNameIgnoreNS(guiaRecursoGlosa, 'opcaoRecurso') || guiaRecursoGlosa
    const recursoGuias = getElementsByTagNameIgnoreNS(opcaoRecurso, 'recursoGuia')
    
    const recursos = []
    
    for (const recursoGuia of recursoGuias) {
      const numeroGuiaOrigem = extractText(recursoGuia, 'numeroGuiaOrigem')
      const numeroGuiaOperadora = extractText(recursoGuia, 'numeroGuiaOperadora')
      const senha = extractText(recursoGuia, 'senha')
      
      const opcaoRecursoGuia = getElementByTagNameIgnoreNS(recursoGuia, 'opcaoRecursoGuia') || recursoGuia
      const itensGuia = getElementsByTagNameIgnoreNS(opcaoRecursoGuia, 'itensGuia')
      
      for (const item of itensGuia) {
        const sequencialItem = extractText(item, 'sequencialItem')
        const dataInicio = extractText(item, 'dataInicio')
        
        const procRecurso = getElementByTagNameIgnoreNS(item, 'procRecurso') || item
        const codigoTabela = extractText(procRecurso, 'codigoTabela')
        const codigoProcedimento = extractText(procRecurso, 'codigoProcedimento')
        const descricaoProcedimento = extractText(procRecurso, 'descricaoProcedimento')
        
        const codGlosaItem = extractText(item, 'codGlosaItem')
        const valorRecursado = extractNumberCorrigido(item, 'valorRecursado')
        const justificativaItem = extractText(item, 'justificativaItem')
        
        recursos.push({
          numeroGuiaOrigem,
          numeroGuiaOperadora,
          senha,
          sequencialItem,
          dataInicio,
          codigoTabela,
          codigoProcedimento,
          descricaoProcedimento,
          codGlosaItem,
          valorRecursado,
          justificativaItem
        })
      }
    }
    
    return {
      sequencialTransacao,
      dataRegistroTransacao,
      horaRegistroTransacao,
      codigoPrestadorNaOperadora,
      registroANS,
      numeroProtocolo,
      dataRecurso,
      valorTotalRecursado,
      numeroLote,
      recursos,
      totalRecursos: recursos.length
    }
  }

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.xml')) {
      notify.error('Selecione um arquivo XML válido')
      return
    }

    setUploading(true)
    try {
      const text = await file.text()
      const dados = parseXMLRecurso(text)
      setPreview(dados)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao processar XML:', error)
      notify.error(`Erro: ${error.message}`)
    } finally {
      setUploading(false)
    }
  }

  const handleConfirmarImportacao = async () => {
    if (!preview || preview.recursos.length === 0) {
      notify.error('Nenhum recurso para importar')
      return
    }

    setProcessing(true)
    try {
      let recursosInseridos = 0
      let valorTotal = 0
      const glosasAtualizadas = []

      for (const recurso of preview.recursos) {
        const glosaAssociada = glosas.find(g => g.codigo_glosa === recurso.codGlosaItem)
        
        let glosaId = null
        if (glosaAssociada) {
          glosaId = glosaAssociada.id
          glosasAtualizadas.push(glosaId)
        }

        const recursoData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          glosa_id: glosaId,
          unidade_id: conciliacao?.unidade_id,
          numero_protocolo: recurso.numeroProtocolo || preview.numeroProtocolo,
          data_abertura: recurso.dataInicio || preview.dataRecurso || new Date().toISOString().split('T')[0],
          valor_solicitado: recurso.valorRecursado,
          valor_deferido: 0,
          status: 'aberto',
          justificativa: recurso.justificativaItem,
          metadata: {
            origem: 'XML_RECURSO_GLOSA',
            sequencial_transacao: preview.sequencialTransacao,
            codigo_prestador: preview.codigoPrestadorNaOperadora,
            registro_ans: preview.registroANS,
            numero_guia_origem: recurso.numeroGuiaOrigem,
            senha: recurso.senha,
            sequencial_item: recurso.sequencialItem,
            cod_glosa: recurso.codGlosaItem,
            descricao_procedimento: recurso.descricaoProcedimento
          }
        }

        const { error } = await supabase.from('recursos').insert(recursoData)
        if (error) throw error

        recursosInseridos++
        valorTotal += recurso.valorRecursado
      }

      if (glosasAtualizadas.length > 0) {
        await supabase
          .from('glosas')
          .update({ possui_recurso: true, status: 'em_recurso' })
          .in('id', glosasAtualizadas)
      }

      await supabase
        .from('conciliacoes')
        .update({ valor_recurso: (conciliacao?.valor_recurso || 0) + valorTotal })
        .eq('id', conciliacaoId)

      notify.success(`${recursosInseridos} recurso(s) importado(s)! Total: R$ ${valorTotal.toFixed(2)}`)
      
      setShowPreview(false)
      setPreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      onProcessado()
    } catch (error) {
      console.error('Erro:', error)
      notify.error(`Erro ao importar: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="mb-4">
      <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-100 rounded-lg"><FileUp className="w-5 h-5 text-purple-600" /></div>
          <div className="flex-1">
            <h3 className="font-medium text-gray-900">Importar XML de Recurso</h3>
            <p className="text-xs text-gray-600">Upload do arquivo RECURSO_GLOSA (Padrão ANS TISS)</p>
          </div>
          <input ref={fileInputRef} type="file" accept=".xml" onChange={handleFileSelect} className="hidden" id="xml-recurso-upload" />
          <label htmlFor="xml-recurso-upload" className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 cursor-pointer text-sm flex items-center gap-2">
            <Upload className="w-4 h-4" />
            {uploading ? 'Processando...' : 'Selecionar XML'}
          </label>
        </div>
      </div>

      {showPreview && preview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b bg-purple-50 flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-gray-900">Confirmar Importação</h3>
                <p className="text-xs text-gray-600">Protocolo: {preview.numeroProtocolo} | Itens: {preview.totalRecursos} | Valor: R$ {preview.valorTotalRecursado.toFixed(2)}</p>
              </div>
              <button onClick={() => setShowPreview(false)} className="p-1 hover:bg-white/50 rounded"><X className="w-5 h-5" /></button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="bg-gray-50 rounded-lg p-3">
                <h4 className="font-medium text-sm mb-2">Dados da Transação</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-gray-500">Sequencial:</span> {preview.sequencialTransacao}</div>
                  <div><span className="text-gray-500">Data/Hora:</span> {preview.dataRegistroTransacao} {preview.horaRegistroTransacao}</div>
                  <div><span className="text-gray-500">Prestador:</span> {preview.codigoPrestadorNaOperadora}</div>
                  <div><span className="text-gray-500">Registro ANS:</span> {preview.registroANS}</div>
                </div>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {preview.recursos.map((recurso, idx) => (
                  <div key={idx} className="border rounded-lg p-3 bg-white">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-mono text-sm font-medium">Guia: {recurso.numeroGuiaOrigem}</p>
                        <p className="text-xs text-gray-600">Senha: {recurso.senha} | Seq: {recurso.sequencialItem}</p>
                        <p className="text-sm mt-1">{recurso.descricaoProcedimento}</p>
                        <p className="text-xs text-gray-500 mt-1">Cód. Glosa: {recurso.codGlosaItem}</p>
                        <p className="text-xs text-gray-600 mt-1 line-clamp-2">Justificativa: {recurso.justificativaItem}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-purple-600">R$ {recurso.valorRecursado.toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t bg-gray-50 flex justify-end gap-2 shrink-0">
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 border rounded-lg text-sm">Cancelar</button>
              <button onClick={handleConfirmarImportacao} disabled={processing} className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm flex items-center gap-2">
                {processing ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Confirmar Importação
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Sidebar de Glosas Disponíveis (com Accordion e Itens)
// =============================================
const GlosasDisponiveisSidebar = ({ glosas, onSelecionarGlosa, setShowManualForm, sidebarCollapsed, setSidebarCollapsed }) => {
  const [searchTerm, setSearchTerm] = useState('')
  const [isCollapsed, setIsCollapsed] = useState(sidebarCollapsed !== undefined ? sidebarCollapsed : false)
  const [guiasInfo, setGuiasInfo] = useState({})
  const [loadingGuias, setLoadingGuias] = useState(false)
  const [guiasExpandidas, setGuiasExpandidas] = useState({})
  const [glosasANS, setGlosasANS] = useState({})
  const [loadingGlosasANS, setLoadingGlosasANS] = useState(true)

  // Buscar descrições ANS
  useEffect(() => {
    const buscarGlosasANS = async () => {
      setLoadingGlosasANS(true)
      try {
        const { data, error } = await supabase
          .from('glosas_ans')
          .select('codigo, descricao')
        
        if (error) throw error
        
        const glosasMap = {}
        data.forEach(item => {
          const codigoStr = String(item.codigo).trim()
          glosasMap[codigoStr] = item.descricao
        })
        setGlosasANS(glosasMap)
      } catch (error) {
        console.error('Erro ao buscar glosas ANS:', error)
      } finally {
        setLoadingGlosasANS(false)
      }
    }
    buscarGlosasANS()
  }, [])

  // Buscar informações das guias
  useEffect(() => {
    const guiasIds = [...new Set(glosas.filter(g => g.guia_tiss_id).map(g => g.guia_tiss_id))]
    if (guiasIds.length === 0) return

    const buscarGuias = async () => {
      setLoadingGuias(true)
      try {
        const { data, error } = await supabase
          .from('guias_tiss')
          .select('id, numero_guia_prestador, numero_guia_operadora, senha, itens')
          .in('id', guiasIds)
        
        if (error) throw error
        
        const guiasMap = {}
        data.forEach(guia => {
          let itensArray = []
          if (guia.itens) {
            if (typeof guia.itens === 'string') {
              try {
                itensArray = JSON.parse(guia.itens)
              } catch (e) {
                itensArray = []
              }
            } else if (Array.isArray(guia.itens)) {
              itensArray = guia.itens
            }
          }
          
          guiasMap[guia.id] = {
            numero: guia.numero_guia_prestador,
            numeroOperadora: guia.numero_guia_operadora,
            senha: guia.senha,
            itens: itensArray
          }
        })
        setGuiasInfo(guiasMap)
      } catch (error) {
        console.error('Erro ao buscar guias:', error)
      } finally {
        setLoadingGuias(false)
      }
    }

    buscarGuias()
  }, [glosas])

  const getNumeroGuia = (glosa) => {
    if (glosa?.metadata?.numero_guia) return glosa.metadata.numero_guia
    if (glosa?.numero_guia_prestador) return glosa.numero_guia_prestador
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.numero) {
      return guiasInfo[glosa.guia_tiss_id].numero
    }
    return 'NÃO INFORMADA'
  }

  const getDescricaoGlosa = (codigo) => {
    if (!codigo) return ''
    return glosasANS[String(codigo).trim()] || `Código ${codigo}`
  }

  const toggleGuiaExpandida = (guiaId) => {
    setGuiasExpandidas(prev => ({
      ...prev,
      [guiaId]: !prev[guiaId]
    }))
  }

  const toggleSidebar = () => {
    const newState = !isCollapsed
    setIsCollapsed(newState)
    if (setSidebarCollapsed) setSidebarCollapsed(newState)
  }

  // Agrupar glosas por guia e processar itens (sem useMemo para evitar erro)
  const glosasPorGuia = []
  const grupos = new Map()
  
  for (const glosa of glosas) {
    const numeroGuia = getNumeroGuia(glosa)
    const guiaInfo = glosa?.guia_tiss_id ? guiasInfo[glosa.guia_tiss_id] : null
    
    if (!grupos.has(numeroGuia)) {
      grupos.set(numeroGuia, {
        id: numeroGuia,
        numeroGuia,
        numeroGuiaOperadora: guiaInfo?.numeroOperadora || '',
        senha: guiaInfo?.senha || '',
        itens: [],
        totalValor: 0
      })
    }
    
    const grupo = grupos.get(numeroGuia)
    
    if (guiaInfo && guiaInfo.itens && guiaInfo.itens.length > 0) {
      for (const item of guiaInfo.itens) {
        if (item.valor_glosa > 0 || item.codigo_glosa) {
          grupo.itens.push({
            id: `${glosa.id}_${item.sequencial_item}`,
            glosaId: glosa.id,
            glosaOriginal: glosa,
            sequencial_item: item.sequencial_item,
            codigo_procedimento: item.codigo_procedimento || '',
            descricao_procedimento: item.descricao_procedimento || '',
            data_realizacao: item.data_realizacao || glosa.data_identificacao,
            codigo_tabela: item.codigo_tabela || '00',
            grau_participacao: item.grau_participacao || '00',
            valor_informado: item.valor_informado || 0,
            valor_processado: item.valor_processado || 0,
            valor_glosa: item.valor_glosa,
            codigo_glosa: item.codigo_glosa || glosa.codigo_glosa,
            descricao_glosa: getDescricaoGlosa(item.codigo_glosa || glosa.codigo_glosa),
            valor: item.valor_glosa || glosa.valor || 0
          })
          grupo.totalValor += (item.valor_glosa || glosa.valor || 0)
        }
      }
    } else {
      const valorGlosa = glosa.valor || 0
      if (valorGlosa > 0 || glosa.codigo_glosa) {
        grupo.itens.push({
          id: glosa.id,
          glosaId: glosa.id,
          glosaOriginal: glosa,
          sequencial_item: glosa.sequencial_item || '1',
          codigo_procedimento: glosa.codigo_procedimento || '',
          descricao_procedimento: glosa.descricao || '',
          data_realizacao: glosa.data_identificacao,
          codigo_tabela: glosa.codigo_tabela || '00',
          grau_participacao: glosa.grau_participacao || '00',
          valor_informado: glosa.valor_informado || valorGlosa,
          valor_processado: glosa.valor_processado || valorGlosa,
          valor_glosa: valorGlosa,
          codigo_glosa: glosa.codigo_glosa,
          descricao_glosa: getDescricaoGlosa(glosa.codigo_glosa),
          valor: valorGlosa
        })
        grupo.totalValor += valorGlosa
      }
    }
  }
  
  for (const grupo of grupos.values()) {
    glosasPorGuia.push(grupo)
  }

  // Busca
  const itensFiltrados = []
  const term = searchTerm.toLowerCase()
  
  for (const guia of glosasPorGuia) {
    if (searchTerm === '' || 
        guia.numeroGuia.toLowerCase().includes(term) ||
        guia.itens.some(item => 
          item.descricao_procedimento?.toLowerCase().includes(term) ||
          item.codigo_glosa?.includes(term)
        )) {
      itensFiltrados.push(guia)
    }
  }

  const formatarData = (data) => {
    if (!data) return '-'
    return new Date(data).toLocaleDateString('pt-BR')
  }

  if (loadingGlosasANS || loadingGuias) {
    return (
      <div className="bg-white rounded-lg border overflow-hidden sticky top-20">
        <div className="p-8 text-center">
          <Loader className="w-8 h-8 animate-spin text-purple-600 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Carregando...</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`bg-white rounded-lg border overflow-hidden sticky top-20 transition-all duration-300 ${isCollapsed ? 'shadow-sm' : ''}`}>
      <button 
        onClick={toggleSidebar}
        className="w-full px-4 py-3 bg-gradient-to-r from-purple-50 to-indigo-50 border-b flex items-center justify-between hover:bg-purple-100 transition"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-purple-600" />
          <h3 className="font-medium text-sm">Glosas Disponíveis</h3>
          <span className="px-1.5 py-0.5 bg-purple-200 text-purple-800 text-xs rounded-full">{glosas.length}</span>
        </div>
        {isCollapsed ? <ChevronDown className="w-4 h-4 text-gray-500" /> : <ChevronUp className="w-4 h-4 text-gray-500" />}
      </button>

      {!isCollapsed && (
        <div className="p-3">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por guia, procedimento ou código..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border rounded-lg focus:ring-1 focus:ring-purple-500"
            />
          </div>
          
          <p className="text-xs text-gray-500 mb-3">Apenas glosas sem recurso vinculado aparecem aqui</p>
          
          <div className="space-y-3 max-h-[calc(100vh-450px)] overflow-y-auto pr-1">
            {itensFiltrados.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-xs text-gray-500">Nenhuma glosa disponível</p>
              </div>
            ) : (
              itensFiltrados.map((guia) => {
                const isExpanded = guiasExpandidas[guia.id] !== false
                const totalItensGlosados = guia.itens.length
                
                return (
                  <div key={guia.id} className="border rounded-lg overflow-hidden">
                    <div 
                      className={`p-3 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? 'bg-gray-50' : ''}`}
                      onClick={() => toggleGuiaExpandida(guia.id)}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-sm text-gray-900">Guia: {guia.numeroGuia}</p>
                            {guia.numeroGuiaOperadora && (
                              <span className="text-xs text-gray-500">Op: {guia.numeroGuiaOperadora}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-xs text-gray-500">{totalItensGlosados} itens glosados</span>
                            <span className="text-xs font-bold text-red-600">R$ {guia.totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                        </div>
                        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform flex-shrink-0 ${isExpanded ? 'rotate-180' : ''}`} />
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t divide-y">
                        {guia.itens.map((item) => (
                          <div key={item.id} className="p-3 hover:bg-gray-50">
                            <div className="flex justify-between items-start">
                              <div className="flex-1 mr-2">
                                <div className="flex items-center gap-2 flex-wrap mb-1">
                                  <span className="text-xs font-mono text-gray-500">Seq: {item.sequencial_item}</span>
                                  <span className="text-xs font-mono bg-gray-100 px-1.5 py-0.5 rounded">{item.codigo_procedimento || '-'}</span>
                                </div>
                                <p className="text-sm font-medium text-gray-800">{item.descricao_procedimento || '-'}</p>
                                <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                                  <span>Data: {formatarData(item.data_realizacao)}</span>
                                  <span>Tabela: {item.codigo_tabela}</span>
                                  <span>Grau: {item.grau_participacao}</span>
                                </div>
                                <div className="flex items-center gap-3 mt-2">
                                  <span className="text-xs text-blue-600">Inf: R$ {item.valor_informado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                  <span className="text-xs text-cyan-600">Proc: R$ {item.valor_processado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                  <span className="text-xs font-bold text-red-600">Glosa: R$ {item.valor_glosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                </div>
                                <div className="mt-2">
                                  <div className="group relative inline-block">
                                    <span className="text-xs px-2 py-0.5 bg-gray-200 rounded-full cursor-help">
                                      Cód. Glosa: {item.codigo_glosa || '-'}
                                    </span>
                                    {item.codigo_glosa && item.descricao_glosa && (
                                      <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block z-50 w-64 bg-gray-900 text-white text-xs rounded-lg py-2 px-3 shadow-xl">
                                        <div className="font-mono text-[10px] text-gray-400 mb-1">Código: {item.codigo_glosa}</div>
                                        <div className="font-medium">{item.descricao_glosa}</div>
                                        <div className="absolute -bottom-1 left-4 w-2 h-2 bg-gray-900 rotate-45"></div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <button 
                                onClick={() => {
                                  onSelecionarGlosa(item.glosaOriginal)
                                  setShowManualForm(true)
                                }} 
                                className="px-3 py-1.5 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 text-xs font-medium whitespace-nowrap"
                              >
                                Selecionar
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Recursos() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [recursosExistentes, setRecursosExistentes] = useState([])
  const [guiasUtilizadas, setGuiasUtilizadas] = useState([])
  const [showManualForm, setShowManualForm] = useState(false)
  const [glosaSelecionada, setGlosaSelecionada] = useState(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [recursoParaExcluir, setRecursoParaExcluir] = useState(null)

  useEffect(() => { carregarDados() }, [id])

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data: conc } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      setConciliacao(conc)
      
      const { data: glos } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
        .eq('possui_recurso', false)
      setGlosas(glos || [])
      
      const { data: rec } = await supabase
        .from('recursos')
        .select('*, glosas(descricao, valor)')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setRecursosExistentes(rec || [])
      
      const { data: guias } = await supabase
        .from('guias_tiss')
        .select('id, numero_guia_prestador, status_utilizacao')
        .eq('conciliacao_id', id)
        .eq('status_utilizacao', 'utilizada')
      setGuiasUtilizadas(guias || [])
    } catch (error) { 
      console.error('Erro:', error)
    } finally { 
      setLoading(false) 
    }
  }

  const handleSubmitManual = async (formData) => {
    setSaving(true)
    try {
      const valor = formData.valorRecursado
      
      let glosaId = null
      
      if (glosaSelecionada) {
        glosaId = glosaSelecionada.id
        await supabase.from('glosas').update({ possui_recurso: true, status: 'em_recurso' }).eq('id', glosaId)
      } else {
        const glosaExistente = glosas.find(g => g.codigo_glosa === formData.codigoGlosa)
        
        if (glosaExistente) {
          glosaId = glosaExistente.id
          await supabase.from('glosas').update({ possui_recurso: true, status: 'em_recurso' }).eq('id', glosaId)
        } else {
          const { data: novaGlosa, error: glosaError } = await supabase
            .from('glosas')
            .insert({
              tenant_id: conciliacao.tenant_id,
              conciliacao_id: id,
              unidade_id: conciliacao.unidade_id,
              convenio_id: conciliacao.convenio_id,
              codigo_glosa: formData.codigoGlosa,
              descricao: formData.descricaoGlosa || formData.descricaoProcedimento || `Glosa código ${formData.codigoGlosa}`,
              motivo: formData.justificativa?.substring(0, 500),
              valor: valor,
              status: 'em_recurso',
              data_identificacao: formData.dataRealizacao,
              possui_recurso: true
            })
            .select()
            .single()
          
          if (glosaError) throw glosaError
          glosaId = novaGlosa.id
        }
      }
      
      const recursoData = {
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        glosa_id: glosaId,
        unidade_id: conciliacao.unidade_id,
        numero_protocolo: formData.protocolo,
        data_abertura: formData.dataRealizacao,
        valor_solicitado: valor,
        valor_deferido: 0,
        status: 'aberto',
        justificativa: formData.justificativa,
        metadata: {
          origem: 'MANUAL',
          registro_ans: formData.registroANS,
          codigo_prestador: formData.codigoPrestador,
          nome_operadora: formData.nomeOperadora,
          numero_demonstrativo: formData.numeroDemonstrativo,
          numero_guia_origem: formData.numeroGuia,
          numero_guia_operadora: formData.numeroGuiaOperadora,
          senha: formData.senha,
          sequencial_item: formData.sequencialItem,
          codigo_procedimento: formData.codigoProcedimento,
          descricao_procedimento: formData.descricaoProcedimento,
          data_realizacao: formData.dataRealizacao,
          codigo_tabela: formData.codigoTabela,
          grau_participacao: formData.grauParticipacao,
          cod_glosa: formData.codigoGlosa,
          descricao_glosa: formData.descricaoGlosa
        }
      }
      
      const { error } = await supabase.from('recursos').insert(recursoData)
      if (error) throw error
      
      await supabase
        .from('conciliacoes')
        .update({ valor_recurso: (conciliacao.valor_recurso || 0) + valor })
        .eq('id', id)
      
      notify.success('Recurso registrado com sucesso!')
      setShowManualForm(false)
      setGlosaSelecionada(null)
      carregarDados()
    } catch (error) {
      console.error('Erro:', error)
      notify.error('Erro ao registrar recurso: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteRecurso = async (recurso) => {
    if (!confirm('Excluir este recurso?')) return
    try {
      const { error } = await supabase.from('recursos').delete().eq('id', recurso.id)
      if (error) throw error

      const novoValor = (conciliacao.valor_recurso || 0) - (recurso.valor_solicitado || 0)
      await supabase.from('conciliacoes').update({ valor_recurso: Math.max(0, novoValor) }).eq('id', id)

      if (recurso.glosa_id) {
        const { data: outros } = await supabase.from('recursos').select('id').eq('glosa_id', recurso.glosa_id).neq('id', recurso.id)
        if (!outros || outros.length === 0) {
          await supabase.from('glosas').update({ possui_recurso: false, status: 'pendente' }).eq('id', recurso.glosa_id)
        }
      }

      notify.success('Recurso excluído!')
      carregarDados()
    } catch (error) {
      notify.error('Erro ao excluir: ' + error.message)
    }
  }

  const handleSalvarRecursosLote = async (selecionadas, xmlLote = null) => {
    if (!conciliacao?.tenant_id) {
      notify.error('Não foi possível identificar o tenant da conciliação')
      return
    }

    setSaving(true)
    try {
      const numeroProtocoloLote = `LOTE-${Date.now()}`
      const hoje = new Date().toISOString().split('T')[0]
      let valorTotalLote = 0
      let recursosInseridos = 0
      const glosasIdsParaAtualizar = []

      for (const item of selecionadas) {
        const valorSolicitado = parseFloat(item.valor || 0)
        if (!valorSolicitado || valorSolicitado <= 0) continue

        const recursoData = {
          tenant_id: conciliacao.tenant_id,
          conciliacao_id: id,
          glosa_id: item.glosa.id,
          unidade_id: conciliacao.unidade_id,
          numero_protocolo: numeroProtocoloLote,
          data_abertura: hoje,
          valor_solicitado: valorSolicitado,
          valor_deferido: 0,
          status: 'aberto',
          justificativa: item.justificativa || item.glosa.motivo || 'Recurso em lote',
          metadata: {
            origem: 'LOTE_GLOSA',
            cod_glosa: item.glosa.codigo_glosa,
            descricao_procedimento: item.glosa.descricao,
            xml_recurso_lote: xmlLote
          }
        }

        const { error } = await supabase.from('recursos').insert(recursoData)
        if (error) throw error

        glosasIdsParaAtualizar.push(item.glosa.id)
        valorTotalLote += valorSolicitado
        recursosInseridos += 1
      }

      if (recursosInseridos === 0) {
        throw new Error('Nenhum recurso válido para registrar')
      }

      if (glosasIdsParaAtualizar.length > 0) {
        await supabase
          .from('glosas')
          .update({ possui_recurso: true, status: 'em_recurso' })
          .in('id', glosasIdsParaAtualizar)
      }

      if (valorTotalLote > 0) {
        await supabase
          .from('conciliacoes')
          .update({ valor_recurso: (conciliacao.valor_recurso || 0) + valorTotalLote })
          .eq('id', id)
      }

      notify.success(`Recursos em lote registrados! Total: R$ ${valorTotalLote.toLocaleString('pt-BR')}`)
      carregarDados()
    } catch (error) {
      console.error('Erro ao salvar recursos em lote:', error)
      notify.error('Erro ao registrar recursos em lote: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  const glosasDisponiveis = glosas
  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3 sticky top-0 z-10">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg"><ArrowLeft className="w-5 h-5 text-gray-600" /></Link>
        <div>
          <h1 className="text-lg font-bold flex items-center gap-2"><FileText className="w-5 h-5 text-purple-600" />Recursos de Glosa</h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
        <div className={`${sidebarCollapsed ? 'lg:col-span-3' : 'lg:col-span-2'} border-r transition-all duration-300`}>
          <div className="p-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-red-500 shadow-sm">
                <p className="text-xs text-gray-500">Total Glosas</p>
                <p className="font-bold text-red-600 text-lg">R$ {totalGlosas.toLocaleString('pt-BR')}</p>
                <p className="text-xs text-gray-400">{glosas.length} glosa(s)</p>
              </div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-purple-500 shadow-sm">
                <p className="text-xs text-gray-500">Total Recursos</p>
                <p className="font-bold text-purple-600 text-lg">R$ {conciliacao?.valor_recurso?.toLocaleString('pt-BR') || '0,00'}</p>
                <p className="text-xs text-gray-400">{recursosExistentes.length} recurso(s)</p>
              </div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-blue-500 shadow-sm">
                <p className="text-xs text-gray-500">Disponível</p>
                <p className="font-bold text-blue-600 text-lg">R$ {(totalGlosas - (conciliacao?.valor_recurso || 0)).toLocaleString('pt-BR')}</p>
                <p className="text-xs text-gray-400">Pendente</p>
              </div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-green-500 shadow-sm">
                <p className="text-xs text-gray-500">Guias Utilizadas</p>
                <p className="font-bold text-green-600 text-lg">{guiasUtilizadas.length}</p>
                <p className="text-xs text-gray-400">Recursos enviados</p>
              </div>
            </div>

            <UploadXMLRecurso 
              conciliacaoId={id} 
              tenantId={conciliacao?.tenant_id} 
              conciliacao={conciliacao} 
              glosas={glosasDisponiveis} 
              onProcessado={carregarDados} 
            />

            {!showManualForm && (
              <button 
                onClick={() => {
                  setGlosaSelecionada(null)
                  setShowManualForm(true)
                }} 
                className="w-full mb-4 px-4 py-2 border-2 border-dashed border-purple-300 rounded-lg text-purple-600 hover:bg-purple-50 text-sm flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> Adicionar Recurso Manual
              </button>
            )}

            {showManualForm && (
              <div className="bg-white rounded-lg border mb-4">
                <div className="bg-gradient-to-r from-purple-600 to-indigo-700 px-4 py-2.5 rounded-t-lg flex justify-between items-center">
                  <h3 className="font-medium text-white flex items-center gap-2">
                    <FileText className="w-4 h-4" /> {glosaSelecionada ? 'Recurso a partir da Glosa Selecionada' : 'Novo Recurso Manual'}
                  </h3>
                  <button 
                    onClick={() => {
                      setShowManualForm(false)
                      setGlosaSelecionada(null)
                    }} 
                    className="p-1 text-white hover:bg-white/20 rounded"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-4">
                  <RecursoManualForm 
                    onSubmit={handleSubmitManual}
                    saving={saving}
                    onCancel={() => {
                      setShowManualForm(false)
                      setGlosaSelecionada(null)
                    }}
                    conciliacao={conciliacao}
                    glosaParaPreencher={glosaSelecionada}
                  />
                </div>
              </div>
            )}

            <BatchRecursoModule
              glosas={glosasDisponiveis}
              conciliacao={conciliacao}
              onSubmit={handleSalvarRecursosLote}
              submitting={saving}
            />

            <div className="bg-white rounded-lg border">
              <div className="px-4 py-2.5 border-b bg-gray-50 flex justify-between items-center">
                <h3 className="font-medium text-sm">Recursos Registrados ({recursosExistentes.length})</h3>
                {guiasUtilizadas.length > 0 && (
                  <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full">
                    {guiasUtilizadas.length} guia(s) utilizadas
                  </span>
                )}
              </div>
              <div className="divide-y max-h-80 overflow-y-auto">
                {recursosExistentes.length === 0 ? (
                  <p className="p-6 text-center text-gray-500 text-sm">Nenhum recurso registrado</p>
                ) : (
                  recursosExistentes.map((recurso) => (
                    <div key={recurso.id} className="p-3 hover:bg-gray-50">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-sm">{recurso.glosas?.descricao || 'Recurso'}</p>
                          <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                          {recurso.metadata?.numero_guia_origem && (
                            <p className="text-xs text-gray-500">Guia: {recurso.metadata.numero_guia_origem}</p>
                          )}
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full text-xs ${recurso.status === 'aberto' ? 'bg-yellow-100 text-yellow-700' : recurso.status === 'deferido' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                              {recurso.status}
                            </span>
                            {recurso.metadata?.origem === 'XML_RECURSO_GLOSA' && (
                              <span className="text-xs text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">
                                <FileCode className="w-3 h-3 inline mr-1" />Importado por XML
                              </span>
                            )}
                            {recurso.metadata?.origem === 'MANUAL' && (
                              <span className="text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                                <FileText className="w-3 h-3 inline mr-1" />Manual
                              </span>
                            )}
                            {recurso.metadata?.origem === 'LOTE_GLOSA' && (
                              <span className="text-xs text-green-600 bg-green-50 px-1.5 py-0.5 rounded">
                                <CheckSquare className="w-3 h-3 inline mr-1" />Lote
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toLocaleString('pt-BR')}</p>
                          {recurso.valor_deferido > 0 && (
                            <p className="text-xs text-green-600">Deferido: R$ {recurso.valor_deferido?.toLocaleString('pt-BR')}</p>
                          )}
                          {recurso.status === 'aberto' && (
                            <button onClick={() => handleDeleteRecurso(recurso)} className="mt-2 text-xs text-red-600 hover:text-red-700 flex items-center gap-1 ml-auto">
                              <Trash2 className="w-3.5 h-3.5" />Excluir
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {recursosExistentes.length > 0 && (
                <div className="px-4 py-2.5 border-t bg-gray-50 flex justify-between">
                  <span className="font-medium text-sm">Total em Recursos</span>
                  <span className="font-bold text-purple-600">R$ {recursosExistentes.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0).toLocaleString('pt-BR')}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 bg-gray-50 p-4">
          <GlosasDisponiveisSidebar 
            glosas={glosasDisponiveis}
            onSelecionarGlosa={setGlosaSelecionada}
            setShowManualForm={setShowManualForm}
            sidebarCollapsed={sidebarCollapsed}
            setSidebarCollapsed={setSidebarCollapsed}
          />
          <div className="mt-4 flex justify-end">
            <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">Voltar para Conciliações</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
