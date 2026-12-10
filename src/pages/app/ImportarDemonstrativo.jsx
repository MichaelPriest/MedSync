// src/pages/app/ImportarDemonstrativo.jsx
import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase/client';
import { processarMensagemTiss } from '../../services/tissMensagensService';
import { normalizeTissReturnXml } from '../../utils/tissRetornoNormalizer.js';
import { calcularStatusDemonstrativo, extrairNumeroDemonstrativo, somarDemonstrativosUnicos, upsertDemonstrativo } from '../../utils/demonstrativoFinanceiro';
import { calcularEstadoGuiaAposPagamentoRecurso, classificarTipoPagamentoTiss, criarIndicesPagamentoTiss, localizarConciliacaoPagamentoTiss } from '../../utils/tissPagamento';
import { calcularTributosOperadora, obterBaseRateioPagamento, ratearValorEmCentavos } from '../../utils/tissTributos';
import { consolidarDemonstrativosPagamento } from '../../utils/pagamentoPorData';
import { recalcularFinanceiroConciliacao } from '../../services/conciliacaoFinanceiroService';
import { toast } from 'react-hot-toast';
import { swalError, swalWarning } from '../../lib/swal';
import { FileCode, X, CheckCircle, ArrowLeft, Loader, AlertCircle, Eye, Hash, Save, List, Check, Sparkles, Layers, FolderSync, Trash2, File, FileCheck, ChevronDown, ChevronRight, Eye as EyeIcon, EyeOff, DollarSign, TrendingUp, TrendingDown, Activity, Clock, Zap, Database, Server, Users, Coins, ArrowRight, Circle, XCircle, Gauge, PieChart, Timer, RefreshCw } from 'lucide-react'
import { ImportarDemonstrativoIcon as Upload, DocumentoClinicoIcon as FileText, RelatorioClinicoIcon as BarChart3, ImportarDemonstrativoIcon as FolderOpen, UnidadeClinicaIcon as Building2, NotaFiscalIcon as Receipt, AgendaClinicaIcon as Calendar, FinanceiroClinicoIcon as Banknote } from '../../components/layout/MedSyncCoreIcons'
import { GlosaGuiaIcon as FileWarning, ConvenioCardIcon as CreditCard } from '../../components/layout/MedSyncTissIcons';

// =============================================
// COMPONENTE: StatusCard - Animado
// =============================================
const StatusCard = ({ icon: Icon, label, value, subValue, color, loading, pulse }) => {
  return (
    <div className={`bg-white rounded-xl p-4 border ${color} shadow-sm transition-all duration-300 hover:shadow-md ${pulse ? 'animate-pulse' : ''}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${color.replace('border', 'bg').replace('-200', '-50')}`}>
            <Icon className={`w-5 h-5 ${color.replace('border', 'text').replace('-200', '-600')}`} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">{label}</p>
            <div className="flex items-center gap-2">
              {loading ? (
                <div className="w-20 h-6 bg-gray-200 rounded animate-pulse"></div>
              ) : (
                <p className="text-xl font-bold text-gray-900">{value}</p>
              )}
              {subValue && !loading && (
                <span className="text-xs text-gray-400">{subValue}</span>
              )}
            </div>
          </div>
        </div>
        {loading && (
          <div className="animate-spin">
            <Loader className="w-4 h-4 text-sky-500" />
          </div>
        )}
      </div>
    </div>
  );
};

// =============================================
// COMPONENTE: ProgressoProcessamento - Animado
// =============================================
const ProgressoProcessamento = ({ progress, logs, arquivos, arquivoStatus }) => {
  const logsEndRef = useRef(null);
  
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  const totalArquivos = arquivos.length;
  const processados = Object.values(arquivoStatus).filter(s => s === 'sucesso' || s === 'erro').length;
  const emProcesso = Object.values(arquivoStatus).filter(s => s === 'processando').length;
  const comErro = Object.values(arquivoStatus).filter(s => s === 'erro').length;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden animate-fadeIn">
      <div className="px-4 py-4 border-b border-gray-100 bg-gradient-to-r from-sky-50 to-indigo-50 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-sky-400 rounded-full blur-md opacity-50 animate-pulse"></div>
              <div className="relative p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md">
                <Zap className="w-5 h-5 text-white" />
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Processamento em Andamento</h3>
              <p className="text-sm text-gray-500">Aguarde enquanto os arquivos são processados</p>
            </div>
          </div>
          <div className="flex w-full items-center gap-3 sm:w-auto">
            <span className="text-sm font-medium text-sky-600">{Math.round(progress)}%</span>
            <div className="h-2 flex-1 bg-gray-200 rounded-full overflow-hidden sm:w-32 sm:flex-none">
              <div 
                className="h-full bg-gradient-to-r from-sky-500 to-indigo-500 rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 border-b border-gray-100 p-4 sm:grid-cols-4">
        <div className="text-center">
          <p className="text-2xl font-bold text-gray-900">{totalArquivos}</p>
          <p className="text-xs text-gray-500">Total</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-emerald-600">{processados}</p>
          <p className="text-xs text-gray-500">Processados</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-sky-600">{emProcesso}</p>
          <p className="text-xs text-gray-500">Em andamento</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-rose-600">{comErro}</p>
          <p className="text-xs text-gray-500">Erros</p>
        </div>
      </div>

      <div className="p-4 border-b border-gray-100 max-h-32 overflow-y-auto">
        <div className="flex flex-wrap gap-2">
          {arquivos.map((arquivo, index) => {
            const status = arquivoStatus[arquivo.name];
            let icon = <Circle className="w-4 h-4 text-gray-300" />;
            let bgColor = 'bg-gray-50';
            let textColor = 'text-gray-500';
            
            if (status === 'processando') {
              icon = <Loader className="w-4 h-4 text-sky-500 animate-spin" />;
              bgColor = 'bg-sky-50';
              textColor = 'text-sky-700';
            } else if (status === 'sucesso') {
              icon = <CheckCircle className="w-4 h-4 text-emerald-500" />;
              bgColor = 'bg-emerald-50';
              textColor = 'text-emerald-700';
            } else if (status === 'erro') {
              icon = <XCircle className="w-4 h-4 text-rose-500" />;
              bgColor = 'bg-rose-50';
              textColor = 'text-rose-700';
            }
            
            return (
              <div 
                key={index}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full ${bgColor} ${textColor} text-sm transition-all duration-300 ${status === 'processando' ? 'animate-pulse' : ''}`}
              >
                {icon}
                <span className="max-w-[100px] truncate">{arquivo.name}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-4 bg-gray-900 rounded-b-2xl max-h-60 overflow-y-auto font-mono text-xs">
        {logs.length === 0 ? (
          <div className="text-gray-500 flex items-center gap-2">
            <Activity className="w-4 h-4 animate-pulse" />
            Aguardando início do processamento...
          </div>
        ) : (
          logs.map((log, idx) => (
            <div 
              key={idx} 
              className={`py-0.5 flex items-start gap-2 animate-fadeIn ${
                log.type === 'error' ? 'text-rose-400' : 
                log.type === 'warning' ? 'text-amber-400' : 
                'text-emerald-400'
              }`}
            >
              <span className="text-gray-600 whitespace-nowrap">[{log.timestamp}]</span>
              <span className="break-all">{log.message}</span>
            </div>
          ))
        )}
        <div ref={logsEndRef} />
      </div>
    </div>
  );
};

// =============================================
// COMPONENTE: ProcessandoArquivo - Animado
// =============================================
const ProcessandoArquivo = ({ arquivo, progresso, status }) => {
  const cores = {
    processando: 'border-sky-200 bg-sky-50',
    sucesso: 'border-emerald-200 bg-emerald-50',
    erro: 'border-rose-200 bg-rose-50',
    pendente: 'border-gray-200 bg-gray-50'
  };

  const icones = {
    processando: <Loader className="w-5 h-5 text-sky-500 animate-spin" />,
    sucesso: <CheckCircle className="w-5 h-5 text-emerald-500" />,
    erro: <XCircle className="w-5 h-5 text-rose-500" />,
    pendente: <Circle className="w-5 h-5 text-gray-300" />
  };

  const progressos = {
    processando: 'animate-pulse',
    sucesso: '',
    erro: '',
    pendente: ''
  };

  return (
    <div className={`border rounded-xl p-4 transition-all duration-500 ${cores[status] || cores.pendente} ${progressos[status]}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {icones[status] || icones.pendente}
          <div className="flex-1 min-w-0">
            <p className="font-medium text-gray-900 truncate">{arquivo.name}</p>
            <div className="flex items-center gap-4 mt-1">
              <span className="text-xs text-gray-500">{(arquivo.size / 1024).toFixed(1)} KB</span>
              {status === 'processando' && (
                <span className="text-xs text-sky-600 font-medium flex items-center gap-1">
                  <Activity className="w-3 h-3 animate-pulse" />
                  Processando...
                </span>
              )}
              {status === 'sucesso' && (
                <span className="text-xs text-emerald-600 font-medium">✅ Concluído</span>
              )}
              {status === 'erro' && (
                <span className="text-xs text-rose-600 font-medium">❌ Erro</span>
              )}
            </div>
          </div>
        </div>
        {status === 'processando' && (
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-sky-600">{progresso}%</span>
            <div className="w-20 h-1.5 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-sky-500 to-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${progresso}%` }}
              />
            </div>
          </div>
        )}
        {status === 'sucesso' && (
          <div className="text-emerald-500">
            <CheckCircle className="w-6 h-6" />
          </div>
        )}
        {status === 'erro' && (
          <div className="text-rose-500">
            <XCircle className="w-6 h-6" />
          </div>
        )}
      </div>
    </div>
  );
};

// =============================================
// FUNÇÕES AUXILIARES
// =============================================

const getElementText = (element, selector) => {
  if (!element) return '';
  let el = element.querySelector(selector);
  if (el) return el.textContent || '';
  el = element.querySelector(`ans\\:${selector}`);
  if (el) return el.textContent || '';
  el = element.querySelector(`*|${selector}`);
  if (el) return el.textContent || '';
  return '';
};

const getElementsByLocalName = (element, name) => {
  const result = [];
  if (!element) return result;
  const search = (node) => {
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      const localName = child.localName || child.tagName;
      if (localName === name || localName === `ans:${name}`) {
        result.push(child);
      }
      if (child.children && child.children.length > 0) {
        search(child);
      }
    }
  };
  search(element);
  return result;
};

const parseMoney = (value) => parseFloat(String(value || '0').replace(',', '.')) || 0;

const normalizeXmlText = (xmlText) => {
  const text = String(xmlText || '').trim();
  const firstRoot = text.search(/<mensagemTISS\b/);
  if (firstRoot === -1) return text;
  const closeTag = '</mensagemTISS>';
  const firstClose = text.indexOf(closeTag, firstRoot);
  if (firstClose === -1) return text;
  return text.slice(0, firstClose + closeTag.length);
};

// =============================================
// FUNÇÃO extractDebitosCreditos - VERSÃO ÚNICA
// =============================================
const extractDebitosCreditos = (parent) => {
  if (!parent) return [];
  
  const items = [];
  let elements = parent.getElementsByTagName('ans:debitosCreditos');
  for (let i = 0; i < elements.length; i++) {
    items.push(elements[i]);
  }
  elements = parent.getElementsByTagName('debitosCreditos');
  for (let i = 0; i < elements.length; i++) {
    if (!items.includes(elements[i])) {
      items.push(elements[i]);
    }
  }
  
  return items.map((item) => {
    const getField = (tag) => {
      let el = item.querySelector(`ans\\:${tag}`);
      if (!el) el = item.querySelector(tag);
      return el ? (el.textContent || '').trim() : '';
    };
    
    const indicador = getField('indicador');
    const tipoDebitoCredito = getField('tipoDebitoCredito');
    const descricao = getField('descricaoDbCr');
    const valor = parseMoney(getField('valorDbCr'));
    
    let indicadorConvertido = '';
    if (indicador === '1') indicadorConvertido = 'D';
    else if (indicador === '2') indicadorConvertido = 'C';
    else indicadorConvertido = indicador;
    
    return {
      indicador: indicadorConvertido,
      tipo_debito_credito: tipoDebitoCredito,
      descricao: descricao,
      valor: valor
    };
  });
};

// =============================================
// FUNÇÃO CORRIGIDA: calcularTributos
// =============================================
const calcularTributos = ({ totalDebitos, debitosCreditos }) => {
  const resultado = calcularTributosOperadora(debitosCreditos);
  const tributosDetalhados = (Array.isArray(debitosCreditos) ? debitosCreditos : []).filter(item => {
    const indicador = String(item?.indicador || '').trim().toUpperCase();
    const tipo = String(item?.tipo_debito_credito || '').trim();
    return ['D', '1', 'DEBITO', 'DÉBITO'].includes(indicador) && ['01', '02', '03', '04', '05', '06'].includes(tipo);
  });

  return {
    valor_total_tributos: resultado.total,
    total_debitos: parseMoney(totalDebitos),
    total_debitos_creditos: Number((Array.isArray(debitosCreditos) ? debitosCreditos : []).reduce((sum, item) => sum + (Number(item?.valor) || 0), 0).toFixed(2)),
    fonte: resultado.fonte,
    observacao: resultado.total > 0
      ? `Tributos/retencoes TISS: R$ ${resultado.total.toFixed(2)}`
      : 'Nenhum tributo TISS identificado no XML.',
    tributos_detalhados: tributosDetalhados.map(t => ({
      tipo: t.tipo_debito_credito,
      descricao: t.descricao || '',
      valor: Number(t.valor) || 0
    }))
  };
};

const formatarData = (dataString) => {
  if (!dataString) return 'N/A';
  if (typeof dataString === 'string') {
    const dataLimpa = dataString.split('T')[0];
    const partes = dataLimpa.split('-');
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
  }
  try {
    const data = new Date(dataString);
    if (isNaN(data.getTime())) return 'N/A';
    return data.toLocaleDateString('pt-BR');
  } catch {
    return 'N/A';
  }
};

// =============================================
// FUNÇÃO PARA PARSEAR XML (PREVIEW COMPLETO)
// =============================================
const parseXMLCompleto = (xmlText) => {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(normalizeXmlText(xmlText), 'text/xml');
  
  const parseError = xmlDoc.querySelector('parsererror');
  if (parseError) {
    throw new Error('XML inválido: ' + parseError.textContent);
  }
  
  const getElementsByTagNameLocal = (parent, tagName) => {
    const result = [];
    if (!parent) return result;
    let elements = parent.getElementsByTagName(`ans:${tagName}`);
    for (let i = 0; i < elements.length; i++) {
      result.push(elements[i]);
    }
    elements = parent.getElementsByTagName(tagName);
    for (let i = 0; i < elements.length; i++) {
      if (!result.includes(elements[i])) {
        result.push(elements[i]);
      }
    }
    return result;
  };
  
  const getElementByTagNameLocal = (parent, tagName) => {
    if (!parent) return null;
    let el = parent.querySelector(`ans\\:${tagName}`);
    if (el) return el;
    el = parent.querySelector(`${tagName}`);
    return el;
  };
  
  const getTextContent = (element, tagName) => {
    if (!element) return '';
    const el = getElementByTagNameLocal(element, tagName);
    return el ? (el.textContent || '').trim() : '';
  };
  
  let normalized = null;
  try {
    normalized = normalizeTissReturnXml(xmlText);
  } catch {
    normalized = null;
  }
  let tipoTransacao = normalized?.tipo_mensagem || '';
  if (!tipoTransacao) {
    const tipoTransacaoEl = getElementByTagNameLocal(xmlDoc, 'tipoTransacao');
    if (tipoTransacaoEl) tipoTransacao = tipoTransacaoEl.textContent || '';
  }
  
  let dados = {
    tipo: tipoTransacao,
    numeroLote: '',
    numeroProtocolo: '',
    dataEnvio: '',
    valorTotal: 0,
    valorTotalGlosa: 0,
    valorTotalTributos: 0,
    valorTotalLiquido: 0,
    valorLiquidoInformado: false,
    totalLotes: 0,
    totalGuias: 0,
    demonstrativos: [],
    lotes: [],
    guias: [],
    debitosCreditos: [],
    cabecalho: {},
    dadosBancarios: {},
    resumoGeral: {
      totalLotes: 0,
      totalGuias: 0,
      valorInformado: 0,
      valorLiberado: 0,
      valorGlosa: 0,
      valorTributos: 0,
      valorLiquido: 0
    }
  };
  
  if (['DEMONSTRATIVO_PAGAMENTO', 'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO'].includes(tipoTransacao)) {
    const demonstrativos = [
      ...getElementsByTagNameLocal(xmlDoc, 'demonstrativoPagamento'),
      ...getElementsByTagNameLocal(xmlDoc, 'demonstrativoPagamentoOdonto'),
    ];
    
    let totalInformadoLotes = 0;
    let totalLiberadoLotes = 0;
    let totalGlosaLotes = 0;
    let totalLotes = 0;
    let totalGuias = 0;
    let todosDebitosCreditos = [];
    let primeiroProtocolo = '';
    let primeiroLote = '';
    let dadosBancarios = {};
    let cabecalhoData = null;
    let totalTributos = 0;
    let totalLiquidoDemonstrativo = 0;
    let possuiValorLiquidoDemonstrativo = false;
    
    for (let idx = 0; idx < demonstrativos.length; idx++) {
      const demo = demonstrativos[idx];
      
      const cabecalho = getElementByTagNameLocal(demo, 'cabecalhoDemonstrativo');
      if (!cabecalho) continue;
      
      const registroANS = getTextContent(cabecalho, 'registroANS');
      const numeroDemonstrativo = getTextContent(cabecalho, 'numeroDemonstrativo');
      const nomeOperadora = getTextContent(cabecalho, 'nomeOperadora');
      const cnpjOperadora = getTextContent(cabecalho, 'numeroCNPJ');
      const dataEmissao = getTextContent(cabecalho, 'dataEmissao');
      const totaisLiquidosDemo = getElementByTagNameLocal(demo, 'totaisLiquidosDemonstrativo');
      const valorLiquidoRaw = getTextContent(totaisLiquidosDemo, 'valorLiberadoDemonstrativo') ||
        getTextContent(totaisLiquidosDemo, 'valorLiquidoDemonstrativo') ||
        getTextContent(totaisLiquidosDemo, 'valorRecebidoDemonstrativo');
      if (valorLiquidoRaw) {
        totalLiquidoDemonstrativo += parseMoney(valorLiquidoRaw);
        possuiValorLiquidoDemonstrativo = true;
      }
      
      if (!cabecalhoData) {
        cabecalhoData = { registroANS, numeroDemonstrativo, nomeOperadora, cnpjOperadora, dataEmissao };
      }
      
      const pagamentosPorData = getElementsByTagNameLocal(demo, 'pagamentosPorData');
      
      for (const pagamentoPorData of pagamentosPorData) {
        const dadosPagamento = getElementByTagNameLocal(pagamentoPorData, 'dadosPagamento');
        const dataPagamento = getTextContent(dadosPagamento, 'dataPagamento');
        const formaPagamento = getTextContent(dadosPagamento, 'formaPagamento');
        const banco = getTextContent(dadosPagamento, 'banco');
        const agencia = getTextContent(dadosPagamento, 'agencia');
        const conta = getTextContent(dadosPagamento, 'nrContaCheque');
        
        dadosBancarios = {
          dataPagamento,
          formaPagamento,
          banco,
          agencia,
          conta
        };
        
        const dadosResumo = getElementByTagNameLocal(pagamentoPorData, 'dadosResumo');
        if (!dadosResumo) continue;
        
        const protocolos = getElementsByTagNameLocal(dadosResumo, 'relacaoProtocolos');
        
        for (const protocolo of protocolos) {
          const numeroProtocolo = getTextContent(protocolo, 'numeroProtocolo');
          const numeroLote = getTextContent(protocolo, 'numeroLote');
          const dataProtocolo = getTextContent(protocolo, 'dataProtocolo');
          
          if (!primeiroProtocolo) primeiroProtocolo = numeroProtocolo;
          if (!primeiroLote) primeiroLote = numeroLote;
          
          const valorInformadoLote = parseMoney(getTextContent(protocolo, 'valorInformado'));
          const valorLiberadoLote = parseMoney(getTextContent(protocolo, 'valorLiberado'));
          const valorGlosaLote = parseMoney(getTextContent(protocolo, 'valorGlosa'));
          
          totalInformadoLotes += valorInformadoLote;
          totalLiberadoLotes += valorLiberadoLote;
          totalGlosaLotes += valorGlosaLote;
          
          const guiasDoLote = getElementsByTagNameLocal(protocolo, 'guiasDoLote');
          const guiasLote = [];
          
          for (const guiaEl of guiasDoLote) {
            const numeroGuiaPrestador = getTextContent(guiaEl, 'numeroGuiaPrestador').trim();
            if (!numeroGuiaPrestador) continue;
            
            const valorInformadoGuia = parseMoney(getTextContent(guiaEl, 'valorInformado'));
            const valorProcessadoGuia = parseMoney(getTextContent(guiaEl, 'valorProcessadoGuia'));
            const valorLiberadoGuia = parseMoney(getTextContent(guiaEl, 'valorLiberadoGuia'));
            const valorGlosaGuia = parseMoney(getTextContent(guiaEl, 'valorGlosaGuia'));
            
            const valorInformadoFinal = valorInformadoGuia || valorProcessadoGuia || valorLiberadoGuia || 0;
            
            const guia = {
              numeroGuiaPrestador: numeroGuiaPrestador,
              numeroGuiaOperadora: getTextContent(guiaEl, 'numeroGuiaOperadora').trim(),
              senha: getTextContent(guiaEl, 'senha'),
              tipoPagamento: getTextContent(guiaEl, 'tipoPagamento'),
              valorInformado: valorInformadoFinal,
              valorProcessado: valorProcessadoGuia,
              valorLiberado: valorLiberadoGuia,
              valorGlosa: valorGlosaGuia,
              dataRealizacao: getTextContent(guiaEl, 'dataRealizacao'),
              situacaoGuia: getTextContent(guiaEl, 'situacaoGuia'),
              numeroLote: numeroLote,
              numeroProtocolo: numeroProtocolo
            };
            
            guiasLote.push(guia);
            dados.guias.push(guia);
            totalGuias++;
          }
          
          const loteInfo = {
            numeroProtocolo,
            numeroLote,
            dataProtocolo,
            dataPagamento,
            formaPagamento,
            banco,
            agencia,
            conta,
            valorInformado: valorInformadoLote,
            valorLiberado: valorLiberadoLote,
            valorGlosa: valorGlosaLote,
            totalGuias: guiasLote.length,
            guias: guiasLote
          };
          
          dados.lotes.push(loteInfo);
          totalLotes++;
        }
        
        const debitosPorData = getElementByTagNameLocal(pagamentoPorData, 'debitosCreditosPorData');
        if (debitosPorData) {
          const debitos = extractDebitosCreditos(debitosPorData);
          todosDebitosCreditos.push(...debitos);
        }
      }
    }
    
    if (todosDebitosCreditos.length > 0) {
      // Tributos da operadora são exclusivamente os códigos tributários TISS 01-06.
      // Outros débitos/créditos (ex.: desconto financeiro tipo 07) não são impostos.
      totalTributos = calcularTributosOperadora(todosDebitosCreditos).total;
    }
    
    dados.totalLotes = totalLotes;
    dados.totalGuias = totalGuias;
    dados.valorTotal = totalInformadoLotes;
    dados.valorTotalGlosa = totalGlosaLotes;
    dados.valorTotalTributos = Number(totalTributos.toFixed(2));
    dados.valorTotalLiquido = possuiValorLiquidoDemonstrativo ? Number(totalLiquidoDemonstrativo.toFixed(2)) : 0;
    dados.valorLiquidoInformado = possuiValorLiquidoDemonstrativo;
    dados.debitosCreditos = todosDebitosCreditos;
    dados.numeroProtocolo = primeiroProtocolo;
    dados.numeroLote = primeiroLote;
    dados.dadosBancarios = dadosBancarios;
    
    if (cabecalhoData) {
      dados.cabecalho = cabecalhoData;
    }
    
    dados.resumoGeral = {
      totalLotes,
      totalGuias,
      valorInformado: totalInformadoLotes,
      valorLiberado: totalLiberadoLotes,
      valorGlosa: totalGlosaLotes,
      valorTributos: Number(totalTributos.toFixed(2)),
      valorLiquido: possuiValorLiquidoDemonstrativo ? Number(totalLiquidoDemonstrativo.toFixed(2)) : 0
    };
  }
  
  return dados;
};

// =============================================
// FUNÇÃO CORRIGIDA: salvarGuia
// =============================================
const salvarGuia = async (guiaData, etapa = 'DEMONSTRATIVO_PAGAMENTO', dataPagamentoReal = null, observacaoAdicional = null) => {
  try {
    const { data: existingGuia, error: findError } = await supabase
      .from('guias_tiss')
      .select('*')
      .eq('numero_guia_prestador', guiaData.numero_guia_prestador)
      .eq('conciliacao_id', guiaData.conciliacao_id)
      .maybeSingle();
    
    if (findError) {
      console.error(`Erro ao buscar guia:`, findError);
      return null;
    }
    
    let result;
    const now = new Date().toISOString();
    const valorTributos = Number(guiaData.valor_tributos) || 0;
    const tipoPagamentoTiss = String(guiaData.demonstrativo_pagamento?.tipo_pagamento_tiss || guiaData.situacao_guia || '').trim();
    let estadoPagamentoRecurso = null;
    
    if (existingGuia) {
      let updateData = { 
        updated_at: now,
        valor_liberado_guia: Number(guiaData.valor_liberado_guia) || 0,
        valor_pago_guia: Number(guiaData.valor_pago_guia) || 0,
        valor_glosa_guia: Number(guiaData.valor_glosa_guia) || 0,
        valor_tributos: valorTributos,
        valor_processado_guia: Number(guiaData.valor_processado_guia) || 0,
      };

      if (tipoPagamentoTiss === '2') {
        // Pagamento de recurso confirma recuperação financeira; não deve zerar
        // valor processado nem substituir tributos originalmente registrados na produção.
        updateData.valor_processado_guia = Number(existingGuia.valor_processado_guia) || 0;
        updateData.valor_tributos = Number(existingGuia.valor_tributos) || 0;
        estadoPagamentoRecurso = calcularEstadoGuiaAposPagamentoRecurso(existingGuia, {
          numero_demonstrativo: guiaData.numero_demonstrativo,
          numero_protocolo: guiaData.numero_protocolo,
          numero_lote: guiaData.numero_lote,
          numero_guia_prestador: guiaData.numero_guia_prestador,
          numero_guia_operadora: guiaData.numero_guia_operadora,
          data_pagamento: dataPagamentoReal,
          data_emissao: guiaData.data_emissao,
          arquivo: guiaData.demonstrativo_pagamento?.arquivo || null,
          tipo_pagamento_tiss: tipoPagamentoTiss,
          data_processamento: now,
          valor_pago: Number(guiaData.valor_pago_guia) || Number(guiaData.valor_liberado_guia) || 0,
          valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
          valor_tributos: valorTributos,
          valor_informado_guia: Number(guiaData.valor_informado_guia) || 0
        });
        updateData.valor_pago_guia = estadoPagamentoRecurso.valorPagoGuia;
        updateData.valor_liberado_guia = estadoPagamentoRecurso.valorLiberadoGuia;
        updateData.valor_glosa_guia = estadoPagamentoRecurso.valorGlosaGuia;
        updateData.valor_recurso_deferido = estadoPagamentoRecurso.valorRecursoDeferido;
      }

      if (dataPagamentoReal) {
        const dataFormatada = typeof dataPagamentoReal === 'string' 
          ? dataPagamentoReal.split('T')[0] 
          : dataPagamentoReal;
        updateData.data_pagamento_realizada = dataFormatada;
        updateData.data_utilizacao = dataFormatada;
      }

      const historicoExistente = Array.isArray(existingGuia.historico_pagamentos)
        ? [...existingGuia.historico_pagamentos]
        : [];
      const novoHistoricoPagamento = {
        data_pagamento: dataPagamentoReal,
        data_emissao: guiaData.data_emissao || null,
        numero_lote: guiaData.numero_lote || null,
        guias_movimento: [guiaData.numero_guia_prestador].filter(Boolean),
        valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
        valor_glosa: Number(guiaData.valor_glosa_guia) || 0,
        valor_pago: Number(guiaData.valor_pago_guia) || 0,
        valor_tributos: valorTributos,
        numero_demonstrativo: guiaData.numero_demonstrativo || null,
        numero_protocolo: guiaData.numero_protocolo || null,
        tipo_pagamento_tiss: tipoPagamentoTiss || null,
        arquivo: guiaData.demonstrativo_pagamento?.arquivo || null,
        data_processamento: now,
        observacao: observacaoAdicional || null
      };
      // Um movimento corrente por guia. Reimportações/reemissões são atualizadas
      // e versões anteriores ficam aninhadas em historico_versoes.
      updateData.historico_pagamentos = upsertDemonstrativo(
        historicoExistente,
        novoHistoricoPagamento
      );

      const observacoesExistentes = existingGuia.observacoes || '';
      let novaObservacao = `[${now}] DEMONSTRATIVO ${guiaData.numero_demonstrativo || 'N/A'}`;
      if (observacaoAdicional) novaObservacao += ` - ${observacaoAdicional}`;
      if (valorTributos > 0) novaObservacao += `\n   Tributo: R$ ${valorTributos.toFixed(2)}`;
      if (dataPagamentoReal) novaObservacao += `\n   Data pagamento: ${dataPagamentoReal}`;
      updateData.observacoes = observacoesExistentes ? `${observacoesExistentes}\n${novaObservacao}` : novaObservacao;

      const valorInformado = existingGuia.valor_informado_guia || guiaData.valor_informado_guia || 0;
      const valorLiberado = updateData.valor_liberado_guia || 0;
      const valorGlosa = updateData.valor_glosa_guia || 0;
      
      let statusNovo = 'pendente';
      if (valorGlosa > 0 && valorLiberado < valorInformado) statusNovo = 'com_glosa';
      else if (valorLiberado > 0 && valorLiberado < valorInformado) statusNovo = 'parcial';
      else if (valorLiberado >= valorInformado && valorInformado > 0) statusNovo = 'conciliada';
      updateData.status_conciliacao = statusNovo;

      const metadataAtualizada = { ...(existingGuia.metadata || {}) };
      if (estadoPagamentoRecurso) metadataAtualizada.pagamentos_recurso = estadoPagamentoRecurso.pagamentosRecurso;
      if (!metadataAtualizada.historico_demonstrativos) metadataAtualizada.historico_demonstrativos = [];
      
      const demonstrativoExistente = metadataAtualizada.historico_demonstrativos.find(
        d => d.numero_demonstrativo === guiaData.numero_demonstrativo
      );
      
      if (!demonstrativoExistente) {
        metadataAtualizada.historico_demonstrativos.push({
          data: now, etapa, data_pagamento: dataPagamentoReal,
          valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
          valor_glosa: Number(guiaData.valor_glosa_guia) || 0,
          valor_pago: Number(guiaData.valor_pago_guia) || 0,
          valor_tributos: valorTributos,
          numero_demonstrativo: guiaData.numero_demonstrativo || null,
          numero_protocolo: guiaData.numero_protocolo || null
        });
      } else {
        demonstrativoExistente.data = now;
        demonstrativoExistente.valor_liberado = Number(guiaData.valor_liberado_guia) || 0;
        demonstrativoExistente.valor_glosa = Number(guiaData.valor_glosa_guia) || 0;
        demonstrativoExistente.valor_pago = Number(guiaData.valor_pago_guia) || 0;
        demonstrativoExistente.valor_tributos = valorTributos;
        demonstrativoExistente.data_pagamento = dataPagamentoReal;
      }
      
      metadataAtualizada.ultimo_demonstrativo = {
        data: now, etapa, data_pagamento: dataPagamentoReal,
        valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
        valor_glosa: Number(guiaData.valor_glosa_guia) || 0,
        valor_pago: Number(guiaData.valor_pago_guia) || 0,
        valor_tributos: valorTributos
      };
      updateData.metadata = metadataAtualizada;

      const { data, error } = await supabase
        .from('guias_tiss')
        .update(updateData)
        .eq('id', existingGuia.id)
        .select();
      
      if (error) {
        console.error(`Erro ao atualizar guia:`, error);
        return null;
      }
      result = data?.[0];
      
    } else {
      if (tipoPagamentoTiss === '2') {
        console.warn('Pagamento de recurso ignorado porque a guia original não foi encontrada', {
          numeroGuiaPrestador: guiaData.numero_guia_prestador,
          numeroGuiaOperadora: guiaData.numero_guia_operadora,
          numeroDemonstrativo: guiaData.numero_demonstrativo,
          numeroProtocolo: guiaData.numero_protocolo,
          conciliacaoId: guiaData.conciliacao_id
        });
        return null;
      }

      const historicoInicial = [];
      let observacaoInicial = `[${now}] Guia criada a partir do demonstrativo ${guiaData.numero_demonstrativo || 'N/A'}`;
      
      if (dataPagamentoReal) {
        historicoInicial.push({
          data_pagamento: dataPagamentoReal,
          valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
          valor_glosa: Number(guiaData.valor_glosa_guia) || 0,
          valor_pago: Number(guiaData.valor_pago_guia) || 0,
          valor_tributos: valorTributos,
          numero_demonstrativo: guiaData.numero_demonstrativo || null,
          numero_protocolo: guiaData.numero_protocolo || null,
          tipo_pagamento_tiss: tipoPagamentoTiss || null,
          data_processamento: now,
          observacao: observacaoAdicional || null
        });
        observacaoInicial += `\n   Data pagamento: ${dataPagamentoReal}`;
        observacaoInicial += `\n   Valor liberado: R$ ${(Number(guiaData.valor_liberado_guia) || 0).toFixed(2)}`;
        observacaoInicial += `\n   Valor glosa: R$ ${(Number(guiaData.valor_glosa_guia) || 0).toFixed(2)}`;
        observacaoInicial += `\n   Valor tributos: R$ ${valorTributos.toFixed(2)}`;
      }

      const guiaParaInserir = {
        ...guiaData,
        valor_tributos: valorTributos,
        data_pagamento_realizada: dataPagamentoReal || null,
        data_utilizacao: dataPagamentoReal || null,
        historico_pagamentos: historicoInicial,
        created_at: now,
        updated_at: now,
        observacoes: observacaoInicial,
        metadata: {
          historico_demonstrativos: [{
            data: now, etapa, data_pagamento: dataPagamentoReal,
            valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
            valor_glosa: Number(guiaData.valor_glosa_guia) || 0,
            valor_pago: Number(guiaData.valor_pago_guia) || 0,
            valor_tributos: valorTributos,
            numero_demonstrativo: guiaData.numero_demonstrativo || null,
            numero_protocolo: guiaData.numero_protocolo || null
          }],
          ultimo_demonstrativo: {
            data: now, etapa, data_pagamento: dataPagamentoReal,
            valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
            valor_glosa: Number(guiaData.valor_glosa_guia) || 0,
            valor_pago: Number(guiaData.valor_pago_guia) || 0,
            valor_tributos: valorTributos
          }
        }
      };

      if (guiaData.data_pagamento) {
        guiaParaInserir.data_pagamento = guiaData.data_pagamento;
      }

      const { data, error } = await supabase
        .from('guias_tiss')
        .insert([guiaParaInserir])
        .select();
      
      if (error) {
        console.error(`Erro ao inserir guia:`, error);
        return null;
      }
      result = data?.[0];
    }
    
    return result;
  } catch (error) {
    console.error(`❌ Erro ao salvar guia:`, error);
    return null;
  }
};

// =============================================
// FUNÇÃO CORRIGIDA: processarDemonstrativoPagamento
// =============================================
const listarPaginasDemonstrativo = async (query) => {
  const rows = [];
  const ordered = query.order('id');
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await ordered.range(offset, offset + 499);
    if (error) throw error;
    rows.push(...(data || []));
    if ((data || []).length < 500) return rows;
  }
};

const _processarDemonstrativoPagamento = async (xmlDoc, tenantId, fileName, addLog, _setArquivoProgress) => {
  const demonstrativos = getElementsByLocalName(xmlDoc, 'demonstrativoPagamento');
  const guiasSalvas = [];
  const debitosCreditos = [];
  const conciliacoesProcessadas = {};
  let totalInformado = 0;
  let totalGlosa = 0;
  let totalTributos = 0;
  let totalGuiasProcessadas = 0;
  let totalLotesProcessados = 0;
  let primeiroProtocolo = '';
  let primeiroLote = '';

  addLog(`   🔍 Buscando conciliações...`);
  
  const todasConciliacoes = await listarPaginasDemonstrativo(supabase
    .from('conciliacoes')
    .select('id, tenant_id, unidade_id, convenio_id, numero_lote, protocolo, valor_cobrado, valor_glosa, valor_tributos, status, metadata, data_pagamento_realizada, historico_pagamentos, observacoes')
    .eq('tenant_id', tenantId));

  addLog(`   📊 ${todasConciliacoes?.length || 0} conciliações encontradas`);

  const conciliacoesPorProtocolo = {};
  for (const conc of todasConciliacoes || []) {
    if (conc.protocolo) conciliacoesPorProtocolo[conc.protocolo] = conc;
  }

  const numerosGuiaPrestadorXml = [...new Set(
    getElementsByLocalName(xmlDoc, 'numeroGuiaPrestador')
      .map(el => String(el?.textContent || '').trim())
      .filter(Boolean)
  )];
  const numerosGuiaOperadoraXml = [...new Set(
    getElementsByLocalName(xmlDoc, 'numeroGuiaOperadora')
      .map(el => String(el?.textContent || '').trim())
      .filter(Boolean)
  )];

  const guiasIndiceMap = new Map();
  const carregarGuiasIndice = async (campo, valores) => {
    const unicos = [...new Set(valores.filter(Boolean))];
    for (let inicio = 0; inicio < unicos.length; inicio += 100) {
      const loteValores = unicos.slice(inicio, inicio + 100);
      const data = await listarPaginasDemonstrativo(supabase
        .from('guias_tiss')
        .select('id, conciliacao_id, numero_guia_prestador, numero_guia_operadora, numero_carteira')
        .eq('tenant_id', tenantId)
        .in(campo, loteValores));
      (data || []).forEach(guia => guiasIndiceMap.set(String(guia.id), guia));
    }
  };

  await carregarGuiasIndice('numero_guia_prestador', numerosGuiaPrestadorXml);
  await carregarGuiasIndice('numero_guia_operadora', numerosGuiaOperadoraXml);
  const guiasIndice = [...guiasIndiceMap.values()];

  let associacoesPrestador = [];
  const { data: associacoesData, error: associacoesError } = await supabase
    .from('convenios_unidades')
    .select('convenio_id, unidade_id, codigo_prestador')
    .eq('tenant_id', tenantId);
  if (associacoesError) {
    addLog(`   ⚠️ Não foi possível carregar códigos de prestador por convênio/unidade: ${associacoesError.message}`, 'warning');
  } else {
    associacoesPrestador = associacoesData || [];
  }

  const indicesPagamentoTiss = criarIndicesPagamentoTiss(
    todasConciliacoes || [],
    guiasIndice,
    associacoesPrestador
  );

  addLog(`   📋 ${Object.keys(conciliacoesPorProtocolo).length} protocolos mapeados | ${guiasIndice.length} guias do XML indexadas | ${associacoesPrestador.length} associações prestador/convênio`);

  const { data: conveniosExistentes, error: convError } = await supabase
    .from('convenios')
    .select('id, nome, cnpj, codigo_ans, registro_ans')
    .eq('tenant_id', tenantId);

  if (convError) throw new Error('Erro ao buscar convênios: ' + convError.message);

  const normalizarCodigoAns = (valor) => String(valor || '').replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
  const conveniosPorCnpj = {};
  const conveniosPorAns = {};
  for (const conv of conveniosExistentes || []) {
    if (conv.cnpj) conveniosPorCnpj[conv.cnpj.replace(/[^0-9]/g, '')] = conv;
    [conv.registro_ans, conv.codigo_ans].filter(Boolean).forEach(codigo => {
      const normalizado = normalizarCodigoAns(codigo);
      if (normalizado) conveniosPorAns[normalizado] = conv;
    });
  }

  addLog(`   🏢 ${conveniosExistentes?.length || 0} convênios encontrados`);

  for (const demonstrativo of demonstrativos) {
    const cabecalho = demonstrativo.querySelector('*|cabecalhoDemonstrativo, ans\\:cabecalhoDemonstrativo');
    const registroANS = getElementText(cabecalho, 'registroANS');
    const numeroDemonstrativo = getElementText(cabecalho, 'numeroDemonstrativo');
    const nomeOperadora = getElementText(cabecalho, 'nomeOperadora');
    const cnpjOperadora = getElementText(cabecalho, 'numeroCNPJ');
    const dataEmissao = getElementText(cabecalho, 'dataEmissao');
    const dadosPrestadorDemonstrativo = getElementsByLocalName(demonstrativo, 'dadosPrestador')[0] || null;
    const codigoPrestadorDemonstrativo = getElementText(dadosPrestadorDemonstrativo, 'codigoPrestadorNaOperadora');

    addLog(`   📄 Demonstrativo ${numeroDemonstrativo} - ${nomeOperadora}`);
    if (codigoPrestadorDemonstrativo) addLog(`      🏥 Código do prestador no XML: ${codigoPrestadorDemonstrativo}`);

    const cnpjLimpo = cnpjOperadora.replace(/[^0-9]/g, '');
    const registroAnsNormalizado = normalizarCodigoAns(registroANS);
    const convenioExistente = conveniosPorCnpj[cnpjLimpo] || conveniosPorAns[registroAnsNormalizado] || null;
    if (convenioExistente) {
      addLog(`      🏢 Convênio cadastrado localizado: ${convenioExistente.nome}`);
    } else {
      addLog(`      ⚠️ Convênio não localizado por CNPJ ${cnpjOperadora || 'N/A'} nem ANS ${registroANS || 'N/A'}`, 'warning');
    }

    const pagamentosPorDataDemo = getElementsByLocalName(demonstrativo, 'pagamentosPorData');
    let dataPagamentoDemonstrativo = '';
    for (const pagamentoPorData of pagamentosPorDataDemo) {
      const dadosPagamento = pagamentoPorData.querySelector('*|dadosPagamento, ans\\:dadosPagamento, dadosPagamento');
      const dataPagamento = getElementText(dadosPagamento, 'dataPagamento');
      if (dataPagamento) {
        dataPagamentoDemonstrativo = dataPagamento.split(',')[0].trim();
        break;
      }
    }

    addLog(`      📅 Data Pagamento do Demonstrativo: ${dataPagamentoDemonstrativo || 'N/A'}`);

    const totaisBrutos = demonstrativo.querySelector('*|totaisBrutosDemonstrativo, ans\\:totaisBrutosDemonstrativo');
    const totaisLiquidosDemo = demonstrativo.querySelector('*|totaisLiquidosDemonstrativo, ans\\:totaisLiquidosDemonstrativo');
    
    const valorInformadoBruto = parseMoney(getElementText(totaisBrutos, 'valorInformadoBruto'));
    const valorLiberadoBruto = parseMoney(getElementText(totaisBrutos, 'valorLiberadoBruto'));
    const valorLiberadoLiquido = parseMoney(getElementText(totaisLiquidosDemo, 'valorLiberadoDemonstrativo'));
    const totalDebitosDemonstrativo = parseMoney(getElementText(totaisLiquidosDemo, 'totalDebitosDemonstrativo'));
    const valorGlosaBruto = parseMoney(getElementText(totaisBrutos, 'valorGlosaBruto'));
    
    const debitosPorDataDemonstrativo = pagamentosPorDataDemo.flatMap((pagamento) => {
      const bloco = pagamento.querySelector('*|debitosCreditosPorData, ans\\:debitosCreditosPorData');
      return bloco ? extractDebitosCreditos(bloco) : [];
    });
    const debitosDemo = debitosPorDataDemonstrativo.length > 0
      ? debitosPorDataDemonstrativo
      : extractDebitosCreditos(demonstrativo.querySelector('*|totaisDemonstrativo, ans\\:totaisDemonstrativo') || demonstrativo);
    debitosCreditos.push(...debitosDemo);
    
    // 🔥 CÁLCULO DE TRIBUTOS CORRIGIDO (passa valorInformado)
    const tributosDemo = calcularTributos({
      valorLiberadoBruto,
      valorLiberadoLiquido,
      totalDebitos: totalDebitosDemonstrativo,
      debitosCreditos: debitosDemo,
      valorInformado: valorInformadoBruto
    });

    const protocolosDemonstrativo = getElementsByLocalName(demonstrativo, 'relacaoProtocolos');
    const possuiTotaisProtocolos = protocolosDemonstrativo.length > 0;
    const valorInformadoProtocolos = protocolosDemonstrativo.reduce((soma, protocolo) => soma + (
      parseMoney(getElementText(protocolo, 'valorInformado')) ||
      parseMoney(getElementText(protocolo, 'valorProcessado')) ||
      parseMoney(getElementText(protocolo, 'valorLiberado')) || 0
    ), 0);
    const valorGlosaProtocolos = protocolosDemonstrativo.reduce(
      (soma, protocolo) => soma + parseMoney(getElementText(protocolo, 'valorGlosa')),
      0
    );
    const valorInformadoOperacional = possuiTotaisProtocolos ? valorInformadoProtocolos : valorInformadoBruto;
    const valorGlosaOperacional = possuiTotaisProtocolos ? valorGlosaProtocolos : valorGlosaBruto;

    if (possuiTotaisProtocolos && (
      Math.abs(valorInformadoBruto - valorInformadoProtocolos) > 0.01 ||
      Math.abs(valorGlosaBruto - valorGlosaProtocolos) > 0.01
    )) {
      addLog(
        '      ⚠️ Demonstrativo ' + numeroDemonstrativo + ': totais gerais divergentes dos protocolos; resumo operacional usa a soma dos protocolos (informado R$ ' + valorInformadoProtocolos.toFixed(2) + ', glosa R$ ' + valorGlosaProtocolos.toFixed(2) + ').',
        'warning'
      );
    }

    totalInformado += valorInformadoOperacional;
    totalTributos += tributosDemo.valor_total_tributos;
    totalGlosa += valorGlosaOperacional;

    for (const pagamentoPorData of pagamentosPorDataDemo) {
      const dadosPagamento = pagamentoPorData.querySelector('*|dadosPagamento, ans\\:dadosPagamento, dadosPagamento');
      const dadosBancarios = {
        forma_pagamento: getElementText(dadosPagamento, 'formaPagamento'),
        banco: getElementText(dadosPagamento, 'banco'),
        agencia: getElementText(dadosPagamento, 'agencia'),
        conta: getElementText(dadosPagamento, 'nrContaCheque')
      };

      const dadosResumo = pagamentoPorData.querySelector('*|dadosResumo, ans\\:dadosResumo');
      const totaisBrutosPorData = dadosResumo ? dadosResumo.querySelector('*|totaisBrutosPorData, ans\\:totaisBrutosPorData') : null;
      const totaisLiquidosPorData = pagamentoPorData.querySelector('*|totaisLiquidosPorData, ans\\:totaisLiquidosPorData');
      
      const debitosPorDataElement = pagamentoPorData.querySelector('*|debitosCreditosPorData, ans\\:debitosCreditosPorData');
      const debitosPorData = debitosPorDataElement ? extractDebitosCreditos(debitosPorDataElement) : [];
      
      // 🔥 CÁLCULO DE TRIBUTOS POR DATA CORRIGIDO
      const tributosPorData = calcularTributos({
        valorLiberadoBruto: parseMoney(getElementText(totaisBrutosPorData, 'totaLiberadoPorData') || getElementText(totaisBrutosPorData, 'totalLiberadoPorData')),
        valorLiberadoLiquido: parseMoney(getElementText(totaisLiquidosPorData, 'liquidoPorData')),
        totalDebitos: parseMoney(getElementText(totaisLiquidosPorData, 'totalDebitosPorData')),
        debitosCreditos: debitosPorData,
        valorInformado: parseMoney(getElementText(totaisBrutosPorData, 'totalInformadoPorData'))
      });

      const protocolos = dadosResumo ? getElementsByLocalName(dadosResumo, 'relacaoProtocolos') : [];
      
      addLog(`         📦 ${protocolos.length} protocolos encontrados`);

      const protocolosComValores = protocolos.map((protocolo) => {
        const numeroProtocolo = getElementText(protocolo, 'numeroProtocolo');
        const valorLiberadoProtocoloRaw = getElementText(protocolo, 'valorLiberado');
        const possuiValorLiberadoProtocolo = String(valorLiberadoProtocoloRaw || '').trim() !== '';
        const valorLiberadoProtocolo = parseMoney(valorLiberadoProtocoloRaw);
        const valorProcessadoProtocolo = parseMoney(getElementText(protocolo, 'valorProcessado'));
        const valorInformadoProtocolo = parseMoney(getElementText(protocolo, 'valorInformado'));
        const valorGlosaProtocolo = parseMoney(getElementText(protocolo, 'valorGlosa'));
        const valorBaseRateio = obterBaseRateioPagamento({
          valorLiberado: valorLiberadoProtocolo,
          valorProcessado: valorProcessadoProtocolo,
          valorInformado: valorInformadoProtocolo,
          possuiValorLiberado: possuiValorLiberadoProtocolo
        });
        return { 
          protocolo, 
          numeroProtocolo, 
          valorBaseRateio, 
          valorLiberadoProtocolo,
          valorProcessadoProtocolo,
          valorGlosaProtocolo 
        };
      });
      
      const tributosProtocolos = ratearValorEmCentavos(
        tributosPorData.valor_total_tributos,
        protocolosComValores.map(item => item.valorBaseRateio)
      );

      const detalhesLotes = [];

      for (let protocoloIndex = 0; protocoloIndex < protocolosComValores.length; protocoloIndex += 1) {
        const protocoloInfo = protocolosComValores[protocoloIndex];
        const { protocolo, numeroProtocolo, valorLiberadoProtocolo, valorProcessadoProtocolo: _valorProcessadoProtocolo, valorGlosaProtocolo } = protocoloInfo;
        
        const numeroLoteXml = getElementText(protocolo, 'numeroLote');
        const guiasXmlVinculo = getElementsByLocalName(protocolo, 'guiasDoLote');
        const tiposPagamento = [...new Set(guiasXmlVinculo.map(guia => getElementText(guia, 'tipoPagamento')).filter(Boolean))];
        const tipoPagamentoProtocolo = tiposPagamento.length === 1 ? tiposPagamento[0] : (tiposPagamento.includes('2') ? '2' : tiposPagamento[0] || '');
        const vinculoPagamento = localizarConciliacaoPagamentoTiss({
          tipoPagamento: tipoPagamentoProtocolo,
          numeroProtocolo,
          numeroLote: numeroLoteXml,
          convenioId: convenioExistente?.id || null,
          codigoPrestador: codigoPrestadorDemonstrativo || null,
          guias: guiasXmlVinculo.map(guia => ({
            numeroGuiaPrestador: getElementText(guia, 'numeroGuiaPrestador'),
            numeroGuiaOperadora: getElementText(guia, 'numeroGuiaOperadora')
          })),
          indices: indicesPagamentoTiss
        });
        const conciliacao = vinculoPagamento.conciliacao;
        const numeroLote = conciliacao?.numero_lote || numeroLoteXml;
        const classificacaoPagamento = classificarTipoPagamentoTiss(tipoPagamentoProtocolo);

        if (!conciliacao) {
          addLog(`         ⚠️ Lote ${numeroLote} | Protocolo demonstrativo ${numeroProtocolo} | ${classificacaoPagamento.label}: conciliação não encontrada (${vinculoPagamento.criterio})`, 'warning');
          continue;
        }
        addLog(`         🔗 Lote ${numeroLote}: ${classificacaoPagamento.label} vinculado por ${vinculoPagamento.criterio}`);
        if (vinculoPagamento.alerta === 'codigo_prestador_divergente') {
          addLog(`         ⚠️ Código do prestador ${codigoPrestadorDemonstrativo || 'N/A'} não consta entre os aliases cadastrados; vínculo mantido por evidência financeira forte.`, 'warning');
        }
        if ((vinculoPagamento.alertas || [vinculoPagamento.alerta]).includes('convenio_divergente')) {
          addLog(
            `         ⚠️ ANS/CNPJ do XML diverge do convênio da conciliação; vínculo mantido por protocolo + lote + prestador cadastrado (${codigoPrestadorDemonstrativo || 'N/A'}).`,
            'warning'
          );
        }

        if (!primeiroProtocolo) primeiroProtocolo = numeroProtocolo;
        if (!primeiroLote) primeiroLote = numeroLote;

        const tributosProtocolo = Number(tributosProtocolos[protocoloIndex] || 0);
        
        addLog(`         📋 Lote ${numeroLote} - Tributos: R$ ${tributosProtocolo.toFixed(2)}`);

        let guias = [];
        
        const guiasDoLote = getElementsByLocalName(protocolo, 'guiasDoLote');
        if (guiasDoLote.length > 0) {
          guias = guiasDoLote;
        } else {
          const relacaoGuias = getElementsByLocalName(protocolo, 'relacaoGuias');
          if (relacaoGuias.length > 0) {
            guias = relacaoGuias;
          }
        }

        totalLotesProcessados++;

        const guiasComValores = guias.map((guia) => {
          const valorInformadoGuia = parseMoney(getElementText(guia, 'valorInformado'));
          const valorProcessadoGuia = parseMoney(getElementText(guia, 'valorProcessadoGuia'));
          const valorLiberadoGuiaRaw = getElementText(guia, 'valorLiberadoGuia');
          const possuiValorLiberadoGuia = String(valorLiberadoGuiaRaw || '').trim() !== '';
          const valorLiberadoGuia = parseMoney(valorLiberadoGuiaRaw);
          const valorGlosaGuia = parseMoney(getElementText(guia, 'valorGlosaGuia'));
          const valorInformadoFinal = valorInformadoGuia || valorProcessadoGuia || valorLiberadoGuia || 0;
          return { 
            guia, 
            valorInformadoGuia: valorInformadoFinal,
            valorProcessadoGuia, 
            valorLiberadoGuia,
            possuiValorLiberadoGuia,
            valorGlosaGuia,
            valorBaseRateioGuia: obterBaseRateioPagamento({
              valorLiberado: valorLiberadoGuia,
              valorProcessado: valorProcessadoGuia,
              valorInformado: valorInformadoFinal,
              possuiValorLiberado: possuiValorLiberadoGuia
            })
          };
        });
        
        const tributosGuias = ratearValorEmCentavos(
          tributosProtocolo,
          guiasComValores.map(item => item.valorBaseRateioGuia)
        );

        for (let guiaIndex = 0; guiaIndex < guiasComValores.length; guiaIndex += 1) {
          const guiaInfo = guiasComValores[guiaIndex];
          const { guia, valorInformadoGuia, valorProcessadoGuia, valorLiberadoGuia, possuiValorLiberadoGuia, valorGlosaGuia } = guiaInfo;
          
          const numeroGuiaPrestador = getElementText(guia, 'numeroGuiaPrestador').trim();
          const numeroGuiaOperadora = getElementText(guia, 'numeroGuiaOperadora').trim();
          const senha = getElementText(guia, 'senha');
          const tipoPagamento = getElementText(guia, 'tipoPagamento');
          
          if (!numeroGuiaPrestador) continue;

          let valorInformadoFinal = valorInformadoGuia;
          let valorLiberadoFinal = valorLiberadoGuia;
          let valorProcessadoFinal = valorProcessadoGuia || valorLiberadoGuia || valorInformadoGuia;
          let valorGlosaFinal = valorGlosaGuia;

          if (valorInformadoFinal === 0) {
            valorInformadoFinal = valorLiberadoFinal || valorProcessadoFinal || 0;
          }

          if (!possuiValorLiberadoGuia && valorLiberadoFinal === 0) {
            valorLiberadoFinal = valorProcessadoFinal || valorInformadoFinal;
          }

          if (valorProcessadoFinal === 0) {
            valorProcessadoFinal = valorLiberadoFinal || valorInformadoFinal;
          }

          const tributosGuia = Number(tributosGuias[guiaIndex] || 0);

          let statusConciliacao = 'pendente';
          if (valorGlosaFinal > 0) {
            statusConciliacao = 'com_glosa';
          } else if (valorLiberadoFinal > 0 && valorLiberadoFinal < valorInformadoFinal) {
            statusConciliacao = 'parcial';
          } else if (valorLiberadoFinal >= valorInformadoFinal) {
            statusConciliacao = 'conciliada';
          }

          const valorPagoFinal = valorLiberadoFinal;

          const guiaData = {
            tenant_id: tenantId,
            conciliacao_id: conciliacao.id,
            unidade_id: conciliacao.unidade_id,
            convenio_id: conciliacao.convenio_id || convenioExistente?.id,
            numero_demonstrativo: numeroDemonstrativo,
            registro_ans: registroANS,
            nome_operadora: nomeOperadora,
            cnpj_operadora: cnpjOperadora,
            data_emissao: dataEmissao,
            numero_protocolo: numeroProtocolo,
            data_protocolo: getElementText(protocolo, 'dataProtocolo'),
            numero_lote: numeroLote,
            numero_guia_prestador: numeroGuiaPrestador,
            numero_guia_operadora: numeroGuiaOperadora,
            senha: senha,
            situacao_guia: getElementText(guia, 'situacaoGuia') || null,
            valor_informado_guia: valorInformadoFinal,
            valor_processado_guia: valorProcessadoFinal,
            valor_liberado_guia: valorLiberadoFinal,
            valor_glosa_guia: valorGlosaFinal,
            valor_pago_guia: valorPagoFinal,
            valor_tributos: tributosGuia,
            status_conciliacao: statusConciliacao,
            status_utilizacao: 'utilizado',
            data_utilizacao: dataPagamentoDemonstrativo,
            status_recurso: 'pendente',
            demonstrativo_pagamento: {
              tipo_pagamento_tiss: tipoPagamento,
              codigo_prestador_operadora: codigoPrestadorDemonstrativo || null,
              numero_lote: numeroLote,
              data_emissao: dataEmissao,
              arquivo: fileName,
              dados_bancarios: dadosBancarios,
              debitos_creditos: debitosPorData,
              tributos: {
                ...tributosPorData,
                valor_total_tributos: tributosGuia,
                valor_tributos_protocolo: tributosProtocolo,
                criterio_rateio: 'proporcional_valor_liberado'
              }
            }
          };

          const guiaSalva = await salvarGuia(
            guiaData, 
            'DEMONSTRATIVO_PAGAMENTO', 
            dataPagamentoDemonstrativo, 
            `Pagamento: R$ ${valorLiberadoFinal.toFixed(2)} (Glosa: R$ ${valorGlosaFinal.toFixed(2)}, Tributos: R$ ${tributosGuia.toFixed(2)})`
          );
          
          if (guiaSalva) {
            guiasSalvas.push(guiaSalva);
            totalGuiasProcessadas++; void totalGuiasProcessadas;
          }
        }

        const observacaoLote = `[${new Date().toISOString()}] Demonstrativo ${numeroDemonstrativo} - Pagamento: R$ ${valorLiberadoProtocolo.toFixed(2)} | Glosa: R$ ${valorGlosaProtocolo.toFixed(2)} | Tributos XML: R$ ${tributosProtocolo.toFixed(2)} | Guias: ${guias.length}`;

        detalhesLotes.push({
          numeroLote,
          numeroProtocolo,
          valorLiberado: valorLiberadoProtocolo,
          valorGlosa: valorGlosaProtocolo,
          tributos: tributosProtocolo,
          criterioRateio: 'xml_debitos_creditos_proporcional_valor_liberado',
          totalGuias: guias.length,
          observacao: observacaoLote
        });

        const resumo = conciliacoesProcessadas[conciliacao.id] || {
          conciliacao,
          numeroProtocolo,
          numeroLote,
          totalGuias: 0,
          valorTotalInformado: 0,
          valorTotalLiberado: 0,
          valorTotalGlosa: 0,
          valorTotalTributos: 0,
          dataPagamentoRealizada: dataPagamentoDemonstrativo,
          numeroDemonstrativo,
          debitosCreditos: debitosPorData,
          tiposPagamentoTiss: [],
          guiasMovimento: [],
          dataEmissaoDemonstrativo: dataEmissao,
          observacoes: []
        };
        
        const tiposPagamentoProtocolo = [...new Set(guias.map(g => getElementText(g, 'tipoPagamento')).filter(Boolean))];
        resumo.tiposPagamentoTiss = [...new Set([...(resumo.tiposPagamentoTiss || []), ...tiposPagamentoProtocolo])];
        resumo.guiasMovimento = [...new Set([
          ...(resumo.guiasMovimento || []),
          ...guias.map(g => getElementText(g, 'numeroGuiaPrestador').trim()).filter(Boolean)
        ])].sort();
        resumo.totalGuias += guias.length;
        resumo.valorTotalInformado += parseMoney(getElementText(protocolo, 'valorInformado'));
        resumo.valorTotalLiberado += valorLiberadoProtocolo;
        resumo.valorTotalGlosa += valorGlosaProtocolo;
        resumo.valorTotalTributos = Number((resumo.valorTotalTributos + tributosProtocolo).toFixed(2));
        resumo.observacoes.push(observacaoLote);
        
        if (dataPagamentoDemonstrativo) {
          resumo.dataPagamentoRealizada = dataPagamentoDemonstrativo;
        }
        
        conciliacoesProcessadas[conciliacao.id] = resumo;
      }
    }
  }

  addLog(`   🔄 Atualizando ${Object.keys(conciliacoesProcessadas).length} conciliações...`);
  
  for (const [conciliacaoId, resumo] of Object.entries(conciliacoesProcessadas)) {
    const { conciliacao, numeroProtocolo, numeroLote, totalGuias, valorTotalInformado, valorTotalLiberado, valorTotalGlosa, valorTotalTributos, dataPagamentoRealizada, numeroDemonstrativo, debitosCreditos, tiposPagamentoTiss, guiasMovimento, dataEmissaoDemonstrativo, observacoes } = resumo;
    
    const valorCobradoOriginal = conciliacao.valor_cobrado || 0;
    const qtdContasOriginal = conciliacao.metadata?.qtd_contas || 0;
    
    let valorPagoCalculado = Number(Math.max(0, Number(valorTotalLiberado || 0)).toFixed(2));

    const todasGuiasLote = await listarPaginasDemonstrativo(supabase
      .from('guias_tiss')
      .select('id, valor_pago_guia, valor_liberado_guia, valor_glosa_guia, valor_informado_guia, status_conciliacao, valor_recurso_deferido, valor_recurso_indeferido')
      .eq('tenant_id', tenantId)
      .eq('conciliacao_id', conciliacaoId));

    let statusFinal = 'processada';
    let totalGlosaGuias = null;
    let _totalRecursoDeferidoGuias = null;
    let _totalRecursoIndeferidoGuias = null;

    if (todasGuiasLote.length > 0) {
      valorPagoCalculado = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_pago_guia) || Number(guia.valor_liberado_guia) || 0), 0).toFixed(2));
      const guiasNaoPagas = todasGuiasLote.filter(g => {
        const valorPago = Number(g.valor_pago_guia) || 0;
        const valorLiberado = Number(g.valor_liberado_guia) || 0;
        return valorPago <= 0 && valorLiberado <= 0;
      });

      totalGlosaGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_glosa_guia) || 0), 0).toFixed(2));
      _totalRecursoDeferidoGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_recurso_deferido) || 0), 0).toFixed(2));
      _totalRecursoIndeferidoGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_recurso_indeferido) || 0), 0).toFixed(2));

      const guiasComGlosa = todasGuiasLote.filter(g => {
        const valorGlosa = Number(g.valor_glosa_guia) || 0;
        return valorGlosa > 0;
      });

      const guiasParciais = todasGuiasLote.filter(g => {
        const valorPago = Number(g.valor_pago_guia) || 0;
        const valorInformado = Number(g.valor_informado_guia) || 0;
        return valorPago > 0 && valorPago < valorInformado;
      });

      if (guiasNaoPagas.length === 0) {
        if (guiasComGlosa.length === 0 && guiasParciais.length === 0) {
          statusFinal = 'conciliada';
        } else if (guiasComGlosa.length > 0 && guiasParciais.length === 0 && guiasNaoPagas.length === 0) {
          statusFinal = 'conciliada_com_glosa';
        } else {
          statusFinal = 'processada';
        }
      } else if (guiasNaoPagas.length > 0) {
        if (guiasComGlosa.length > 0 && guiasNaoPagas.every(g => (Number(g.valor_glosa_guia) || 0) > 0)) {
          statusFinal = 'conciliada_com_glosa';
        } else if (guiasComGlosa.length > 0) {
          statusFinal = 'com_glosa';
        } else if (guiasParciais.length > 0) {
          statusFinal = 'parcial';
        } else {
          statusFinal = 'pendente';
        }
      }

      addLog(`      📊 Lote ${conciliacao.numero_lote}: status ${statusFinal} (${todasGuiasLote.length} guias)`);
    }

    const metadata = { ...(conciliacao.metadata || {}) };
    const demonstrativoAtual = {
      arquivo: fileName,
      numero_demonstrativo: numeroDemonstrativo || extrairNumeroDemonstrativo({ arquivo: fileName }),
      numero_protocolo: numeroProtocolo,
      numero_lote: numeroLote,
      data_pagamento: dataPagamentoRealizada,
      data_emissao: dataEmissaoDemonstrativo || null,
      guias_movimento: Array.isArray(guiasMovimento) ? guiasMovimento : [],
      data_processamento: new Date().toISOString(),
      total_guias: totalGuias,
      qtd_contas_original: qtdContasOriginal,
      valor_informado: valorTotalInformado,
      valor_glosa: valorTotalGlosa,
      valor_tributos: valorTotalTributos,
      valor_liberado: Number(valorTotalLiberado || 0),
      tipo_pagamento_tiss: Array.isArray(tiposPagamentoTiss) && tiposPagamentoTiss.length === 1 ? tiposPagamentoTiss[0] : null,
      tipos_pagamento_tiss: Array.isArray(tiposPagamentoTiss) ? tiposPagamentoTiss : [],
      debitos_creditos: debitosCreditos,
      status_calculado: calcularStatusDemonstrativo({ valorInformado: valorTotalInformado, valorLiberado: valorTotalLiberado, valorGlosa: valorTotalGlosa })
    };
    const demonstrativosAtualizados = upsertDemonstrativo(metadata.demonstrativos_pagamento || [], demonstrativoAtual);
    metadata.demonstrativos_pagamento = consolidarDemonstrativosPagamento({
      ...metadata,
      numero_lote: conciliacao.numero_lote,
      demonstrativos_pagamento: demonstrativosAtualizados
    });
    metadata.totais_demonstrativos = somarDemonstrativosUnicos(metadata.demonstrativos_pagamento);

    const dataPagamentoRealizadaFinal = dataPagamentoRealizada;

    let observacoesExistentes = conciliacao.observacoes || '';
    const now = new Date().toISOString();
    
    const alteracoesConciliacao = [
      `valor_cobrado: R$ ${valorCobradoOriginal.toFixed(2)} (🔒 NÃO ALTERADO)`,
      `qtd_contas: ${qtdContasOriginal} (🔒 NÃO ALTERADO)`,
      `valor_pago: R$ ${valorPagoCalculado.toFixed(2)}`,
      `valor_glosa: R$ ${valorTotalGlosa.toFixed(2)}`,
      `valor_tributos: R$ ${valorTotalTributos.toFixed(2)}`,
      `data_pagamento_realizada: ${dataPagamentoRealizadaFinal || 'N/A'}`,
      `total_guias_processadas: ${totalGuias}`,
      `status: ${conciliacao.status} → ${statusFinal}`
    ];

    const observacoesConciliacao = `[${now}] DEMONSTRATIVO ${fileName}\n` +
      `   Alterações:\n` +
      `   ${alteracoesConciliacao.join('\n   ')}\n` +
      `   Detalhes dos lotes:\n${observacoes.map(o => `   ${o}`).join('\n')}`;

    const observacoesFinal = observacoesExistentes 
      ? `${observacoesExistentes}\n\n${observacoesConciliacao}` 
      : observacoesConciliacao;

    const historicoExistente = Array.isArray(conciliacao.historico_pagamentos)
      ? [...conciliacao.historico_pagamentos]
      : [];
    const historicoAtual = {
      data_processamento: now,
      data_pagamento: dataPagamentoRealizadaFinal,
      data_emissao: dataEmissaoDemonstrativo || null,
      guias_movimento: Array.isArray(guiasMovimento) ? guiasMovimento : [],
      valor_pago: Number(valorTotalLiberado || 0),
      valor_pago_total_conciliacao: valorPagoCalculado,
      valor_glosa: valorTotalGlosa,
      valor_tributos: valorTotalTributos,
      total_guias_pagas: totalGuias,
      qtd_contas_original: qtdContasOriginal,
      arquivo: fileName,
      numero_demonstrativo: numeroDemonstrativo || extrairNumeroDemonstrativo({ arquivo: fileName }),
      numero_protocolo: numeroProtocolo,
      numero_lote: numeroLote,
      tipo_pagamento_tiss: Array.isArray(tiposPagamentoTiss) && tiposPagamentoTiss.length === 1 ? tiposPagamentoTiss[0] : null,
      tipos_pagamento_tiss: Array.isArray(tiposPagamentoTiss) ? tiposPagamentoTiss : [],
      status: statusFinal
    };
    const historicoAtualizado = upsertDemonstrativo(historicoExistente, historicoAtual);
    const historicoConsolidado = consolidarDemonstrativosPagamento({
      ...(conciliacao.metadata || {}),
      numero_lote: conciliacao.numero_lote,
      demonstrativos_pagamento: historicoAtualizado
    });

    // 🔥 ATUALIZAR (SUBSTITUIR) em vez de ACUMULAR
    await supabase
      .from('conciliacoes')
      .update({
        valor_pago: valorPagoCalculado,
        valor_glosa: totalGlosaGuias !== null ? totalGlosaGuias : valorTotalGlosa,
        valor_tributos: Number(metadata.totais_demonstrativos?.tributosOperadora || valorTotalTributos || 0),
        data_pagamento_realizada: dataPagamentoRealizadaFinal || null,
        historico_pagamentos: historicoConsolidado,
        observacoes: observacoesFinal,
        status: statusFinal,
        metadata,
        updated_at: now
      })
      .eq('id', conciliacaoId);

    // Recursos e glosa original são consolidados por uma única regra canônica.
    await recalcularFinanceiroConciliacao(supabase, conciliacaoId);
  }

  addLog(`   ✅ Processamento concluído: ${guiasSalvas.length} guias salvas`);

  return {
    guias: guiasSalvas,
    totalDemonstrativos: demonstrativos.length,
    totalLotes: totalLotesProcessados,
    totalGuias: guiasSalvas.length,
    valorTotalInformado: totalInformado,
    valorTotalGlosa: totalGlosa,
    valorTotalTributos: totalTributos,
    debitosCreditos,
    conciliacoesProcessadas: Object.values(conciliacoesProcessadas),
    numeroProtocolo: primeiroProtocolo,
    numeroLote: primeiroLote
  };
};

// =============================================
// COMPONENTE: PreviewArquivo
// =============================================
const PreviewArquivo = ({ arquivo, dados, expanded, onToggle }) => {
  if (!dados) return null;

  const hasGuias = dados.guias && dados.guias.length > 0;
  const hasLotes = dados.lotes && dados.lotes.length > 0;
  const hasDebitos = dados.debitosCreditos && dados.debitosCreditos.length > 0;

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
      <button
        onClick={onToggle}
        className="w-full flex flex-col gap-3 p-4 text-left hover:bg-gray-50 transition sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto">
          {expanded ? <ChevronDown className="w-5 h-5 text-gray-400" /> : <ChevronRight className="w-5 h-5 text-gray-400" />}
          <FileCode className="w-5 h-5 text-sky-600" />
          <div className="text-left">
            <p className="font-medium text-gray-900">{arquivo.name}</p>
            <p className="text-xs text-gray-500">
              {dados.totalLotes || 0} lotes • {dados.totalGuias || 0} guias • {(arquivo.size / 1024).toFixed(1)} KB
            </p>
          </div>
        </div>
        <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
          {dados.tipo === 'DEMONSTRATIVO_PAGAMENTO' ? (
            <span className="px-2 py-1 bg-emerald-100 text-emerald-700 text-xs rounded-full">Válido</span>
          ) : (
            <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">Inválido</span>
          )}
          <span className="text-sm font-medium text-gray-700">
            R$ {dados.valorTotal?.toFixed(2) || '0,00'}
          </span>
        </div>
      </button>

      {expanded && (
        <div className="p-4 border-t border-gray-100 bg-gray-50">
          <div className="bg-white rounded-lg p-4 mb-4 border border-gray-200">
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-sky-600" />
              Dados do Demonstrativo
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-gray-500">Operadora</p>
                <p className="font-medium text-sm text-gray-900 truncate">{dados.cabecalho?.nomeOperadora || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Registro ANS</p>
                <p className="font-medium text-sm text-gray-900">{dados.cabecalho?.registroANS || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">CNPJ</p>
                <p className="font-medium text-sm text-gray-900">{dados.cabecalho?.cnpjOperadora || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Data Emissão</p>
                <p className="font-medium text-sm text-gray-900">{formatarData(dados.cabecalho?.dataEmissao)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Nº Demonstrativo</p>
                <p className="font-medium text-sm text-gray-900">{dados.cabecalho?.numeroDemonstrativo || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Protocolo</p>
                <p className="font-medium text-sm text-gray-900 font-mono">{dados.numeroProtocolo || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Lote</p>
                <p className="font-medium text-sm text-gray-900 font-mono">{dados.numeroLote || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Total de Guias</p>
                <p className="font-medium text-sm text-gray-900">{dados.totalGuias || 0}</p>
              </div>
            </div>
          </div>

          {dados.dadosBancarios && dados.dadosBancarios.banco && (
            <div className="bg-white rounded-lg p-4 mb-4 border border-gray-200">
              <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-600" />
                Dados Bancários
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <p className="text-xs text-gray-500">Data Pagamento</p>
                  <p className="font-medium text-sm text-gray-900">{formatarData(dados.dadosBancarios.dataPagamento)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Forma Pagamento</p>
                  <p className="font-medium text-sm text-gray-900">{dados.dadosBancarios.formaPagamento || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Banco</p>
                  <p className="font-medium text-sm text-gray-900">{dados.dadosBancarios.banco || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Agência</p>
                  <p className="font-medium text-sm text-gray-900">{dados.dadosBancarios.agencia || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Conta</p>
                  <p className="font-medium text-sm text-gray-900">{dados.dadosBancarios.conta || 'N/A'}</p>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-lg p-4 mb-4 border border-gray-200">
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-amber-600" />
              Resumo Financeiro
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-200">
                <p className="text-xs text-emerald-600">Valor Informado pela operadora</p>
                <p className="font-bold text-emerald-700">R$ {dados.valorTotal?.toFixed(2) || '0,00'}</p>
              </div>
              <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                <p className="text-xs text-blue-600">Valor Liberado informado</p>
                <p className="font-bold text-blue-700">R$ {((dados.valorTotal || 0) - (dados.valorTotalGlosa || 0)).toFixed(2)}</p>
              </div>
              <div className="bg-red-50 p-3 rounded-lg border border-red-200">
                <p className="text-xs text-red-600">Glosa financeira aplicada</p>
                <p className="font-bold text-red-700">R$ {dados.valorTotalGlosa?.toFixed(2) || '0,00'}</p>
              </div>
              <div className="bg-amber-50 p-3 rounded-lg border border-amber-200">
                <p className="text-xs text-amber-600">Tributos/Retenções</p>
                <p className="font-bold text-amber-700">R$ {dados.valorTotalTributos?.toFixed(2) || '0,00'}</p>
              </div>
              <div className="bg-purple-50 p-3 rounded-lg border border-purple-200">
                <p className="text-xs text-purple-600">Valor Líquido informado pela operadora</p>
                <p className="font-bold text-purple-700">R$ {dados.valorTotalLiquido?.toFixed(2) || '0,00'}</p>
              </div>
            </div>
          </div>

          {hasLotes && (
            <div className="bg-white rounded-lg p-4 mb-4 border border-gray-200">
              <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                Lotes ({dados.lotes.length})
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left py-2 px-3 font-semibold text-gray-600">Nº Lote</th>
                      <th className="text-left py-2 px-3 font-semibold text-gray-600">Protocolo</th>
                      <th className="text-right py-2 px-3 font-semibold text-gray-600">Valor Informado</th>
                      <th className="text-right py-2 px-3 font-semibold text-gray-600">Valor Liberado</th>
                      <th className="text-right py-2 px-3 font-semibold text-gray-600">Glosa</th>
                      <th className="text-center py-2 px-3 font-semibold text-gray-600">Guias</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {dados.lotes.map((lote, idx) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="py-2 px-3 font-mono text-blue-600">{lote.numeroLote}</td>
                        <td className="py-2 px-3 font-mono text-xs text-gray-500">{lote.numeroProtocolo}</td>
                        <td className="py-2 px-3 text-right font-medium text-emerald-600">R$ {lote.valorInformado?.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-medium text-blue-600">R$ {lote.valorLiberado?.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-medium text-red-600">R$ {lote.valorGlosa?.toFixed(2)}</td>
                        <td className="py-2 px-3 text-center">{lote.totalGuias}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50 font-semibold">
                    <tr>
                      <td className="py-2 px-3" colSpan="2">TOTAIS</td>
                      <td className="py-2 px-3 text-right text-emerald-700">R$ {dados.lotes.reduce((s, l) => s + l.valorInformado, 0).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-blue-700">R$ {dados.lotes.reduce((s, l) => s + l.valorLiberado, 0).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-red-700">R$ {dados.lotes.reduce((s, l) => s + l.valorGlosa, 0).toFixed(2)}</td>
                      <td className="py-2 px-3 text-center">{dados.lotes.reduce((s, l) => s + l.totalGuias, 0)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {hasGuias && (
            <div className="bg-white rounded-lg p-4 mb-4 border border-gray-200">
              <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-600" />
                Guias ({dados.guias.length})
              </h4>
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="text-left py-2 px-3 font-semibold text-gray-600">Guia</th>
                      <th className="text-left py-2 px-3 font-semibold text-gray-600">Lote</th>
                      <th className="text-right py-2 px-3 font-semibold text-gray-600">Informado</th>
                      <th className="text-right py-2 px-3 font-semibold text-gray-600">Liberado</th>
                      <th className="text-right py-2 px-3 font-semibold text-gray-600">Glosa</th>
                      <th className="text-right py-2 px-3 font-semibold text-gray-600">% Glosa</th>
                      <th className="text-center py-2 px-3 font-semibold text-gray-600">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {dados.guias.map((guia, idx) => {
                      const percentualGlosa = guia.valorInformado > 0 
                        ? ((guia.valorGlosa || 0) / guia.valorInformado * 100) 
                        : 0;
                      return (
                        <tr key={idx} className="hover:bg-gray-50">
                          <td className="py-2 px-3 font-mono text-blue-600">{guia.numeroGuiaPrestador}</td>
                          <td className="py-2 px-3 font-mono text-xs text-gray-500">{guia.numeroLote}</td>
                          <td className="py-2 px-3 text-right font-medium">R$ {guia.valorInformado?.toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-medium text-blue-600">R$ {guia.valorLiberado?.toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-medium text-red-600">R$ {guia.valorGlosa?.toFixed(2)}</td>
                          <td className="py-2 px-3 text-right">
                            <span className={percentualGlosa > 10 ? 'text-red-600 font-bold' : 'text-gray-500'}>
                              {percentualGlosa.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span className={`px-2 py-1 rounded-full text-xs ${
                              guia.valorGlosa > 0 ? 'bg-red-100 text-red-700' :
                              guia.valorLiberado >= guia.valorInformado ? 'bg-emerald-100 text-emerald-700' :
                              'bg-yellow-100 text-yellow-700'
                            }`}>
                              {guia.valorGlosa > 0 ? 'Com Glosa' :
                               guia.valorLiberado >= guia.valorInformado ? 'Conciliada' :
                               'Parcial'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-gray-50 font-semibold">
                    <tr>
                      <td className="py-2 px-3" colSpan="2">TOTAIS</td>
                      <td className="py-2 px-3 text-right text-emerald-700">R$ {dados.guias.reduce((s, g) => s + g.valorInformado, 0).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-blue-700">R$ {dados.guias.reduce((s, g) => s + g.valorLiberado, 0).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-red-700">R$ {dados.guias.reduce((s, g) => s + g.valorGlosa, 0).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right" colSpan="2"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {hasDebitos && (
            <div className="bg-white rounded-lg p-4 border border-gray-200">
              <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-amber-600" />
                Débitos e Créditos
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left py-2 px-3 font-semibold text-gray-600">Indicador</th>
                      <th className="text-left py-2 px-3 font-semibold text-gray-600">Tipo</th>
                      <th className="text-left py-2 px-3 font-semibold text-gray-600">Descrição</th>
                      <th className="text-right py-2 px-3 font-semibold text-gray-600">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {dados.debitosCreditos.map((item, idx) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="py-2 px-3">
                          <span className={`px-2 py-1 rounded-full text-xs ${
                            item.indicador === 'D' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                          }`}>
                            {item.indicador === 'D' ? 'Débito' : 'Crédito'}
                          </span>
                        </td>
                        <td className="py-2 px-3">{item.tipo_debito_credito || 'N/A'}</td>
                        <td className="py-2 px-3 max-w-xs truncate">{item.descricao || 'N/A'}</td>
                        <td className={`py-2 px-3 text-right font-medium ${
                          item.indicador === 'D' ? 'text-red-600' : 'text-emerald-600'
                        }`}>
                          R$ {item.valor?.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50 font-semibold">
                    <tr>
                      <td className="py-2 px-3" colSpan="3">TOTAL</td>
                      <td className="py-2 px-3 text-right text-amber-700">
                        R$ {dados.debitosCreditos.reduce((s, item) => {
                          return item.indicador === 'D' 
                            ? s - item.valor 
                            : s + item.valor;
                        }, 0).toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// =============================================
// COMPONENTE: PreviewGeral
// =============================================
const PreviewGeral = ({ arquivos, arquivosPreview, onToggleArquivo, expandedArquivos }) => {
  if (arquivos.length === 0) return null;

  const totalLotes = Object.values(arquivosPreview).reduce((sum, d) => sum + (d?.totalLotes || 0), 0);
  const totalGuias = Object.values(arquivosPreview).reduce((sum, d) => sum + (d?.totalGuias || 0), 0);
  const totalValor = Object.values(arquivosPreview).reduce((sum, d) => sum + (d?.valorTotal || 0), 0);
  const totalGlosa = Object.values(arquivosPreview).reduce((sum, d) => sum + (d?.valorTotalGlosa || 0), 0);
  const totalTributos = Object.values(arquivosPreview).reduce((sum, d) => sum + (d?.valorTotalTributos || 0), 0);
  const totalLiquido = Object.values(arquivosPreview).reduce((sum, d) => sum + (d?.valorTotalLiquido || 0), 0);

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl p-4 border border-sky-200">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2 mb-3">
          <EyeIcon className="w-5 h-5 text-sky-600" />
          Pré-visualização Geral
          <span className="text-sm font-normal text-gray-500 ml-2">
            ({arquivos.length} arquivo(s))
          </span>
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <div className="bg-white rounded-lg p-3 text-center shadow-sm">
            <p className="text-2xl font-bold text-sky-700">{arquivos.length}</p>
            <p className="text-xs text-gray-500">Arquivos</p>
          </div>
          <div className="bg-white rounded-lg p-3 text-center shadow-sm">
            <p className="text-2xl font-bold text-indigo-700">{totalLotes}</p>
            <p className="text-xs text-gray-500">Lotes</p>
          </div>
          <div className="bg-white rounded-lg p-3 text-center shadow-sm">
            <p className="text-2xl font-bold text-emerald-700">{totalGuias}</p>
            <p className="text-xs text-gray-500">Guias</p>
          </div>
          <div className="bg-white rounded-lg p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-emerald-700">R$ {totalValor.toFixed(2)}</p>
            <p className="text-xs text-gray-500">Valor Total</p>
          </div>
          <div className="bg-white rounded-lg p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-red-700">R$ {totalGlosa.toFixed(2)}</p>
            <p className="text-xs text-gray-500">Glosa Total</p>
          </div>
          <div className="bg-white rounded-lg p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-purple-700">R$ {totalLiquido.toFixed(2)}</p>
            <p className="text-xs text-gray-500">Valor Líquido</p>
          </div>
        </div>
        {totalTributos > 0 && (
          <div className="mt-2 text-center text-sm text-amber-600">
            Tributos totais: R$ {totalTributos.toFixed(2)}
          </div>
        )}
      </div>

      <div className="space-y-3">
        {arquivos.map((arquivo, index) => (
          <PreviewArquivo
            key={index}
            arquivo={arquivo}
            dados={arquivosPreview[arquivo.name]}
            expanded={expandedArquivos[arquivo.name] || false}
            onToggle={() => onToggleArquivo(arquivo.name)}
          />
        ))}
      </div>
    </div>
  );
};

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function ImportarDemonstrativo() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  
  const [arquivos, setArquivos] = useState([]);
  const [arquivosPreview, setArquivosPreview] = useState({});
  const [expandedArquivos, setExpandedArquivos] = useState({});
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploaded, setUploaded] = useState(false);
  const [processStats, setProcessStats] = useState({
    totalDemonstrativos: 0,
    totalGuias: 0,
    totalGlosas: 0,
    valorTotalInformado: 0,
    valorTotalLiberado: 0,
    valorTotalGlosa: 0,
    valorTotalTributos: 0,
    valorTotalLiquido: 0,
    totalLotes: 0,
    arquivosProcessados: 0,
    arquivosComErro: 0
  });
  const [processingError, setProcessingError] = useState(null);
  const [processLogs, setProcessLogs] = useState([]);
  const [arquivoStatus, setArquivoStatus] = useState({});
  const [arquivoProgress, setArquivoProgress] = useState({});

  useEffect(() => {
    const carregarPreviews = async () => {
      const previews = {};
      for (const arquivo of arquivos) {
        try {
          const text = await arquivo.text();
          const dados = parseXMLCompleto(text);
          previews[arquivo.name] = dados;
        } catch (error) {
          console.error(`Erro ao ler preview de ${arquivo.name}:`, error);
          previews[arquivo.name] = { tipo: 'ERRO', error: error.message };
        }
      }
      setArquivosPreview(previews);
    };
    
    if (arquivos.length > 0) {
      carregarPreviews();
    } else {
      setArquivosPreview({});
    }
  }, [arquivos]);

  const toggleArquivoPreview = (nome) => {
    setExpandedArquivos(prev => ({
      ...prev,
      [nome]: !prev[nome]
    }));
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    
    const xmlFiles = files.filter(f => f.name.toLowerCase().endsWith('.xml'));
    if (xmlFiles.length === 0) {
      void swalWarning('Arquivo inválido', 'Selecione apenas arquivos XML.');
      return;
    }
    
    setArquivos(prev => [...prev, ...xmlFiles]);
    toast.success(`${xmlFiles.length} arquivo(s) XML adicionado(s)`);
    setShowPreview(true);
    
    setUploaded(false);
    setProcessLogs([]);
    setProcessingError(null);
  };

  const removerArquivo = (index) => {
    const nome = arquivos[index].name;
    setArquivos(prev => prev.filter((_, i) => i !== index));
    setArquivosPreview(prev => {
      const newPreview = { ...prev };
      delete newPreview[nome];
      return newPreview;
    });
    setExpandedArquivos(prev => {
      const newExpanded = { ...prev };
      delete newExpanded[nome];
      return newExpanded;
    });
  };

  const limparArquivos = () => {
    setArquivos([]);
    setArquivosPreview({});
    setExpandedArquivos({});
    setShowPreview(false);
    setProcessLogs([]);
    setProcessingError(null);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const files = Array.from(e.dataTransfer.files);
    const xmlFiles = files.filter(f => f.name.toLowerCase().endsWith('.xml'));
    
    if (xmlFiles.length === 0) {
      void swalWarning('Arquivo inválido', 'Arraste apenas arquivos XML.');
      return;
    }
    
    setArquivos(prev => [...prev, ...xmlFiles]);
    setShowPreview(true);
    toast.success(`${xmlFiles.length} arquivo(s) XML adicionado(s)`);
    
    setUploaded(false);
    setProcessLogs([]);
    setProcessingError(null);
  };

  const processarMultiplosArquivos = async () => {
    if (arquivos.length === 0) {
      await swalWarning('Nenhum arquivo selecionado', 'Selecione pelo menos um arquivo XML para continuar.');
      return;
    }

    setSaving(true);
    setUploadProgress(0);
    setProcessingError(null);
    setProcessLogs([]);
    setArquivoStatus({});
    setArquivoProgress({});
    
    const alertasOperacao = [];

    const addLog = (message, type = 'info') => {
      console.log(message);
      const registro = { message, type, timestamp: new Date().toLocaleTimeString() };
      if (type === 'warning' || type === 'error') alertasOperacao.push(registro);
      setProcessLogs(prev => [...prev, registro]);
    };
    
    const updateArquivoProgress = (nome, progresso) => {
      setArquivoProgress(prev => ({ ...prev, [nome]: Math.min(100, progresso) }));
    };
    
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError) {
        throw new Error('Usuário não autenticado: ' + userError.message);
      }
      
      if (!user) {
        throw new Error('Usuário não encontrado. Faça login novamente.');
      }
      
      addLog(`👤 Usuário: ${user.email}`);
      
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();
      
      if (profileError) {
        console.error('Erro ao buscar perfil:', profileError);
        throw new Error('Erro ao buscar perfil do usuário: ' + profileError.message);
      }
      
      if (!profile?.tenant_id) {
        throw new Error('Usuário não possui tenant associado. Entre em contato com o administrador.');
      }
      
      const tenantId = profile.tenant_id;
      addLog(`🏢 Tenant ID: ${tenantId}`);
      
      let totalDemonstrativos = 0;
      let totalLotes = 0;
      let totalGuias = 0;
      let totalInformado = 0;
      let totalLiberado = 0;
      let totalGlosa = 0;
      let totalGlosasCount = 0;
      let totalTributos = 0;
      let totalLiquido = 0;
      let arquivosProcessados = 0;
      let arquivosComErro = 0;

      for (let i = 0; i < arquivos.length; i++) {
        const arquivo = arquivos[i];
        const progressoBase = (i / arquivos.length) * 100;
        setArquivoStatus(prev => ({ ...prev, [arquivo.name]: 'processando' }));
        updateArquivoProgress(arquivo.name, 0);
        addLog(`\n📄 Processando arquivo ${i + 1}/${arquivos.length}: ${arquivo.name}`);

        try {
          const xmlText = await arquivo.text();
          if (!xmlText.trim()) throw new Error('O arquivo XML está vazio.');
          updateArquivoProgress(arquivo.name, 15);

          addLog('   Registrando XML na Caixa de Retornos TISS...');
          const { data: queueResponse, error: queueError } = await supabase.functions.invoke('integracao-tiss', {
            body: { acao: 'registrar_retorno_tiss_manual', xml: xmlText, file_name: arquivo.name },
          });
          if (queueError) throw queueError;
          if (!queueResponse?.success || !queueResponse?.data?.id) {
            throw new Error(queueResponse?.error || 'Não foi possível registrar o XML na Caixa de Retornos TISS.');
          }

          const queuedMessage = queueResponse.data;
          let processedMessage = queuedMessage;
          const alreadyProcessed = Boolean(queueResponse.duplicate) && queuedMessage.status_processamento === 'processado';
          if (!alreadyProcessed) {
            if (queuedMessage.status_processamento === 'ignorado') {
              throw new Error('Este XML já está marcado como ignorado. Reative-o na Caixa de Retornos TISS antes de processar.');
            }
            if (queuedMessage.status_processamento === 'processando') {
              throw new Error('Este XML já está em processamento. Atualize a Caixa de Retornos TISS para consultar o resultado.');
            }
            updateArquivoProgress(arquivo.name, 45);
            addLog('   Validando XSD oficial e aplicando o processador central...');
            processedMessage = await processarMensagemTiss({ mensagemId: queuedMessage.id });
          } else {
            addLog('   XML já processado anteriormente; resultado existente reutilizado sem duplicar lançamentos.', 'warning');
          }

          const resumo = processedMessage?.metadata?.resumo_normalizado || {};
          const aplicacao = processedMessage?.metadata?.aplicacao || {};
          const totais = resumo.totais || {};
          const tipo = processedMessage?.tipo_mensagem || resumo.tipo_mensagem || '';
          updateArquivoProgress(arquivo.name, 85);

          if (tipo.startsWith('DEMONSTRATIVO_') && resumo.numero_demonstrativo) totalDemonstrativos += 1;
          totalLotes += Number(resumo.quantidade_movimentos || resumo.quantidade_analises || resumo.quantidade_grupos_recurso || aplicacao.aplicacoes?.length || 0);
          totalGuias += Number(resumo.quantidade_guias || 0);
          totalInformado += Number(totais.valor_informado || 0);
          totalLiberado += Number(totais.valor_liberado || 0);
          totalGlosa += Number(totais.valor_glosa_aplicavel ?? totais.valor_glosa ?? 0);
          totalGlosasCount += Number(resumo.quantidade_glosas || 0);
          totalTributos += Number(totais.valor_tributos || 0);
          totalLiquido += Number(totais.valor_liquido ?? totais.valor_recebido ?? 0);
          arquivosProcessados++;

          if (resumo.validacao_xsd_ans?.validado) {
            addLog(`   XSD ANS ${resumo.validacao_xsd_ans.versao} validado.`);
          } else if (resumo.validacao_xsd_ans?.motivo) {
            addLog(`   ${resumo.validacao_xsd_ans.motivo}`, 'warning');
          }
          if (aplicacao.analise_pendente) {
            const informado = Number(totais.valor_glosa_informado_operadora ?? resumo.totais_informados_operadora?.valor_glosa ?? 0);
            addLog(`   Análise pendente. Glosa informada pela operadora: R$ ${informado.toFixed(2)}; glosa financeira aplicada: R$ 0,00.`, 'warning');
          }
          if (aplicacao.glosa_divergente) {
            addLog('   Totais de glosa divergentes entre protocolo, guias e itens. Aplicação financeira bloqueada para revisão.', 'warning');
          }
          if (aplicacao.tipo === 'erro_operadora' || aplicacao.retorno_financeiro_bloqueado_por_transporte) {
            addLog(`   Erro/falha de transporte da operadora (HTTP ${aplicacao.http_status || 'erro'}). XML preservado; nenhuma alteração financeira aplicada.`, 'warning');
          } else if (aplicacao.alteracao_financeira === false || aplicacao.somente_informativo) {
            addLog('   Retorno técnico/informativo registrado sem alteração financeira.');
          }
          if (Number(aplicacao.movimentos_ignorados_fora_escopo || 0) > 0) {
            addLog(`   ${aplicacao.movimentos_ignorados_fora_escopo} movimento(s) ficaram fora do escopo das conciliações vinculadas.`, 'warning');
            alertasOperacao.push({ message: `${aplicacao.movimentos_ignorados_fora_escopo} movimento(s) sem vínculo compatível.`, type: 'warning' });
          }

          setArquivoStatus(prev => ({ ...prev, [arquivo.name]: 'sucesso' }));
          updateArquivoProgress(arquivo.name, 100);
          addLog(`   Processado: ${tipo || 'retorno TISS'}, ${Number(resumo.quantidade_guias || 0)} guia(s), glosa aplicada R$ ${Number(totais.valor_glosa_aplicavel ?? totais.valor_glosa ?? 0).toFixed(2)}.`);
        } catch (error) {
          console.error(`Erro ao processar ${arquivo.name} pelo fluxo central:`, error);
          setArquivoStatus(prev => ({ ...prev, [arquivo.name]: 'erro' }));
          updateArquivoProgress(arquivo.name, 100);
          arquivosComErro++;
          addLog(`   ERRO: ${error.message || 'Falha inesperada'}. Consulte a Caixa de Retornos TISS antes de reimportar; o processamento central mantém a idempotência por hash.`, 'error');
        }

        setUploadProgress(progressoBase + ((i + 1) / arquivos.length) * 100);
      }

      setProcessStats({
        totalDemonstrativos,
        totalGuias,
        totalGlosas: totalGlosasCount,
        valorTotalInformado: totalInformado,
        valorTotalLiberado: totalLiberado,
        valorTotalGlosa: totalGlosa,
        valorTotalTributos: totalTributos,
        valorTotalLiquido: totalLiquido,
        totalLotes,
        arquivosProcessados,
        arquivosComErro
      });
      
      setUploaded(true);
      
      const mensagem = `✅ Processamento concluído!\n\n` +
        `📁 Arquivos processados: ${arquivosProcessados} de ${arquivos.length}\n` +
        `📋 Demonstrativos: ${totalDemonstrativos}\n` +
        `📦 Lotes: ${totalLotes}\n` +
        `📄 Guias: ${totalGuias}\n` +
        `💰 Valor Informado: R$ ${totalInformado.toFixed(2)}\n` +
        `🔴 Valor Glosa: R$ ${totalGlosa.toFixed(2)}\n` +
        `🧾 Débitos/Retenções: R$ ${totalTributos.toFixed(2)}\n` +
        `💵 Valor Líquido informado pela operadora: R$ ${totalLiquido.toFixed(2)}`;
      
      const alertasUnicos = [...new Map(
        alertasOperacao.map((alerta) => [
          `${alerta.type}|${alerta.message}`,
          alerta
        ])
      ).values()];
      const possuiAlertas = alertasUnicos.length > 0 || arquivosComErro > 0;

      if (possuiAlertas) {
        const limiteAlertas = 12;
        const alertasVisiveis = alertasUnicos.slice(0, limiteAlertas);
        const restantes = Math.max(0, alertasUnicos.length - alertasVisiveis.length);
        const detalhesAlertas = alertasVisiveis.length
          ? alertasVisiveis.map((alerta, index) => `${index + 1}. ${alerta.message}`).join('\n')
          : `${arquivosComErro} arquivo(s) apresentou(aram) erro. Consulte os logs abaixo.`;
        const complemento = restantes > 0
          ? `\n... e mais ${restantes} alerta(s). Consulte os logs na própria página.`
          : '';

        await swalWarning(
          'Processamento concluído com alertas',
          `${mensagem}\n\n⚠️ Alertas encontrados:\n${detalhesAlertas}${complemento}\n\nVocê permanecerá nesta página para revisar os alertas e os logs.`
        );
      } else {
        toast.success(mensagem);
        setTimeout(() => {
          navigate('/conciliacao');
        }, 5000);
      }
      
    } catch (error) {
      console.error('❌ Erro ao processar:', error);
      setProcessingError(error.message);
      addLog(`❌ ERRO GERAL: ${error.message}`, 'error');
      await swalError('Erro ao processar arquivos', error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="sticky top-0 z-10 border-b border-gray-100 bg-white px-4 py-3 shadow-sm sm:px-6 sm:py-4">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-2 sm:items-center sm:gap-3">
            <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg transition">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-xl font-bold leading-tight text-transparent sm:text-2xl">
                <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md">
                  <FolderOpen className="w-5 h-5 text-white" />
                </div>
                Importar Retornos TISS
              </h1>
              <p className="mt-1 text-xs text-gray-500 sm:text-sm">
                Processamento centralizado de XML TISS, com classificação por tipo de retorno e validação XSD oficial
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {arquivos.length > 0 && (
              <span className="px-3 py-1 bg-sky-100 text-sky-700 rounded-full text-sm font-medium">
                {arquivos.length} arquivo(s)
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="p-3 sm:p-6">
        <div className="mx-auto w-full max-w-7xl">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <Upload className="w-5 h-5 text-sky-600" />
                  Envio de Arquivos XML
                </h2>
                <p className="text-sm text-gray-500 mt-1">Selecione um ou mais arquivos XML TISS - DEMONSTRATIVO_PAGAMENTO</p>
              </div>
              {arquivos.length > 0 && (
                <button
                  onClick={limparArquivos}
                  className="px-3 py-1.5 text-rose-600 hover:bg-rose-50 rounded-lg text-sm font-medium transition flex items-center gap-1"
                >
                  <Trash2 className="w-4 h-4" /> Limpar todos
                </button>
              )}
            </div>
            
            <div className="space-y-5 p-4 sm:space-y-6 sm:p-6">
              <div 
                className={`border-2 border-dashed rounded-xl p-6 text-center transition-all sm:p-12 ${
                  arquivos.length > 0 ? 'border-emerald-300 bg-emerald-50/30' : 'border-gray-200 hover:border-sky-300 bg-gray-50/30 hover:bg-gray-50'
                }`}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
              >
                {uploaded ? (
                  <div className="text-emerald-600 animate-fadeIn">
                    <CheckCircle className="mx-auto mb-4 h-14 w-14 text-emerald-500 sm:h-20 sm:w-20" />
                    <p className="font-semibold text-xl">Processamento concluído!</p>
                    <p className="text-sm mt-1">
                      {processStats.arquivosProcessados} de {arquivos.length} arquivos processados
                    </p>
                    <p className="text-sm text-gray-500 mt-2">
                      {processStats.totalDemonstrativos} demonstrativos, {processStats.totalLotes} lotes e {processStats.totalGuias} guias
                    </p>
                  </div>
                ) : (
                  <>
                    <FolderSync className="mx-auto mb-4 h-14 w-14 text-gray-400 sm:h-20 sm:w-20" />
                    <p className="text-gray-600 mb-2 text-lg font-medium">
                      {arquivos.length > 0 ? `${arquivos.length} arquivo(s) selecionado(s)` : 'Clique para selecionar ou arraste arquivos XML'}
                    </p>
                    <p className="text-sm text-gray-400 mb-4">
                      Formatos aceitos: DEMONSTRATIVO_PAGAMENTO (TISS)
                    </p>
                    <input
                      data-manual-id="demonstrativo-arquivos"
                      ref={fileInputRef}
                      type="file"
                      accept=".xml,text/xml,application/xml"
                      onChange={handleFileChange}
                      className="hidden"
                      id="xml-upload"
                      multiple
                    />
                    <label 
                      data-manual-id="demonstrativo-selecionar"
                      htmlFor="xml-upload" 
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-6 py-3 text-base font-medium text-white shadow-md transition hover:from-sky-600 hover:to-indigo-600 sm:w-auto"
                    >
                      <FileCode className="w-5 h-5" />
                      Selecionar Arquivos
                    </label>
                  </>
                )}
              </div>

              {arquivos.length > 0 && !uploaded && (
                <div>
                  <h3 className="font-medium text-gray-700 mb-3 flex items-center gap-2 text-lg">
                    <List className="w-5 h-5 text-gray-500" />
                    Arquivos selecionados ({arquivos.length})
                  </h3>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {arquivos.map((arquivo, index) => {
                      const status = arquivoStatus[arquivo.name];
                      const progresso = arquivoProgress[arquivo.name] || 0;
                      return (
                        <div 
                          key={index} 
                          className={`flex flex-col gap-3 rounded-lg border p-4 transition-all duration-500 sm:flex-row sm:items-center sm:justify-between ${
                            status === 'processando' ? 'border-sky-200 bg-sky-50/50 animate-pulse' :
                            status === 'sucesso' ? 'border-emerald-200 bg-emerald-50/50' :
                            status === 'erro' ? 'border-rose-200 bg-rose-50/50' :
                            'bg-gray-50 border-gray-100 hover:bg-gray-100'
                          }`}
                        >
                          <div className="flex w-full min-w-0 flex-1 items-center gap-3 sm:gap-4">
                            {status === 'processando' ? (
                              <Loader className="w-5 h-5 text-sky-500 animate-spin flex-shrink-0" />
                            ) : status === 'sucesso' ? (
                              <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0 animate-fadeIn" />
                            ) : status === 'erro' ? (
                              <XCircle className="w-5 h-5 text-rose-500 flex-shrink-0 animate-fadeIn" />
                            ) : (
                              <File className="w-5 h-5 text-gray-400 flex-shrink-0" />
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-700 truncate">{arquivo.name}</p>
                              <div className="flex items-center gap-4 mt-1">
                                <span className="text-xs text-gray-400">
                                  {(arquivo.size / 1024).toFixed(1)} KB
                                </span>
                                {status === 'processando' && (
                                  <span className="text-xs text-sky-600 font-medium flex items-center gap-1">
                                    <Activity className="w-3 h-3 animate-pulse" />
                                    Processando {progresso}%
                                  </span>
                                )}
                                {status === 'sucesso' && (
                                  <span className="text-xs text-emerald-600 font-medium">✅ Concluído</span>
                                )}
                                {status === 'erro' && (
                                  <span className="text-xs text-rose-600 font-medium">❌ Erro</span>
                                )}
                              </div>
                            </div>
                          </div>
                          {status === 'processando' && (
                            <div className="flex items-center gap-2">
                              <div className="w-24 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-gradient-to-r from-sky-500 to-indigo-500 rounded-full transition-all duration-500 ease-out"
                                  style={{ width: `${progresso}%` }}
                                />
                              </div>
                            </div>
                          )}
                          {status === 'sucesso' && (
                            <div className="text-emerald-500 animate-fadeIn">
                              <CheckCircle className="w-6 h-6" />
                            </div>
                          )}
                          {status === 'erro' && (
                            <div className="text-rose-500 animate-fadeIn">
                              <XCircle className="w-6 h-6" />
                            </div>
                          )}
                          {!status && (
                            <button
                              onClick={() => removerArquivo(index)}
                              className="p-1.5 hover:bg-gray-200 rounded-lg text-gray-400 hover:text-rose-500 transition flex-shrink-0"
                            >
                              <X className="w-5 h-5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {saving && !uploaded && (
                <ProgressoProcessamento 
                  progress={uploadProgress}
                  logs={processLogs}
                  arquivos={arquivos}
                  arquivoStatus={arquivoStatus}
                />
              )}

              {showPreview && arquivos.length > 0 && !uploaded && !saving && (
                <div>
                  <button
                    onClick={() => setShowPreview(!showPreview)}
                    className="flex items-center gap-2 text-sm font-medium text-sky-600 hover:text-sky-700 transition"
                  >
                    {showPreview ? <EyeOff className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                    {showPreview ? 'Ocultar pré-visualização' : 'Mostrar pré-visualização'}
                  </button>
                  
                  {showPreview && (
                    <div className="mt-3 animate-fadeIn">
                      <PreviewGeral
                        arquivos={arquivos}
                        arquivosPreview={arquivosPreview}
                        onToggleArquivo={toggleArquivoPreview}
                        expandedArquivos={expandedArquivos}
                      />
                    </div>
                  )}
                </div>
              )}

              {uploadProgress > 0 && uploadProgress < 100 && !saving && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-sky-500 animate-pulse" />
                      Processando arquivos...
                    </span>
                    <span className="font-medium text-sky-600">{Math.round(uploadProgress)}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-sky-500 to-indigo-500 h-3 rounded-full transition-all duration-500 ease-out"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {processLogs.length > 0 && !saving && (
                <div className="bg-gray-900 rounded-xl p-4 font-mono text-xs overflow-auto max-h-80">
                  {processLogs.map((log, idx) => (
                    <div 
                      key={idx} 
                      className={`${log.type === 'error' ? 'text-rose-400' : log.type === 'warning' ? 'text-amber-400' : 'text-emerald-400'} mb-1 animate-fadeIn`}
                    >
                      <span className="text-gray-500">[{log.timestamp}]</span> {log.message}
                    </div>
                  ))}
                </div>
              )}

              {processingError && (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm flex items-start gap-3 animate-fadeIn">
                  <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                  <span>{processingError}</span>
                </div>
              )}

              <div className="rounded-xl border border-sky-100 bg-gradient-to-r from-sky-50 to-indigo-50 p-4 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <div className="p-3 bg-white rounded-xl shadow-sm">
                    <Sparkles className="w-6 h-6 text-sky-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-lg">Processamento Automático Completo</p>
                    <p className="text-sm text-gray-600 mt-1">
                      O sistema irá processar os XMLs e extrair automaticamente:
                    </p>
                    <ul className="text-sm text-gray-600 mt-3 space-y-2">
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Múltiplos lotes (protocolos) por demonstrativo
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Todas as guias TISS com seus valores
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Valores totais (Informado, Liberado, Glosa, Tributos)
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Atualização automática das conciliações
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Processamento em lote de múltiplos arquivos
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        <span className="font-semibold text-amber-600">Preservação garantida:</span> valor_cobrado, qtd_contas e data_pagamento não são alterados
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        <span className="font-semibold text-sky-600">NOVO:</span> Cada demonstrativo mantém sua própria data de pagamento (sem concatenação)
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
                <Link 
                  to="/conciliacao" 
                  className="w-full rounded-xl border border-gray-200 px-6 py-3 text-center font-medium text-gray-700 transition hover:bg-gray-50 sm:w-auto"
                >
                  Cancelar
                </Link>
                <button
                  data-manual-id="demonstrativo-processar"
                  onClick={processarMultiplosArquivos}
                  disabled={saving || arquivos.length === 0 || uploaded}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-8 py-3 text-base font-medium text-white shadow-md transition hover:from-emerald-600 hover:to-teal-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {saving ? (
                    <>
                      <Loader className="w-5 h-5 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5" />
                      Processar e Salvar
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {uploaded && processStats.totalGuias > 0 && (
            <div data-manual-id="demonstrativo-resumo" className="mt-6 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden animate-fadeIn">
              <div className="border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white px-4 py-4 sm:px-6">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2 text-lg">
                  <BarChart3 className="w-6 h-6 text-emerald-600" />
                  Resumo do Processamento
                </h3>
              </div>
              <div className="p-4 sm:p-6">
                <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-5">
                  <div className="bg-sky-50 rounded-xl p-5 text-center border border-sky-100 hover:shadow-md transition-all duration-300 hover:scale-105">
                    <FolderSync className="w-8 h-8 text-sky-600 mx-auto mb-2" />
                    <p className="text-3xl font-bold text-sky-700">{processStats.arquivosProcessados}</p>
                    <p className="text-sm text-gray-600">Arquivos Processados</p>
                  </div>
                  <div className="bg-indigo-50 rounded-xl p-5 text-center border border-indigo-100 hover:shadow-md transition-all duration-300 hover:scale-105">
                    <Layers className="w-8 h-8 text-indigo-600 mx-auto mb-2" />
                    <p className="text-3xl font-bold text-indigo-700">{processStats.totalDemonstrativos}</p>
                    <p className="text-sm text-gray-600">Demonstrativos</p>
                  </div>
                  <div className="bg-purple-50 rounded-xl p-5 text-center border border-purple-100 hover:shadow-md transition-all duration-300 hover:scale-105">
                    <Hash className="w-8 h-8 text-purple-600 mx-auto mb-2" />
                    <p className="text-3xl font-bold text-purple-700">{processStats.totalLotes}</p>
                    <p className="text-sm text-gray-600">Lotes Processados</p>
                  </div>
                  <div className="bg-emerald-50 rounded-xl p-5 text-center border border-emerald-100 hover:shadow-md transition-all duration-300 hover:scale-105">
                    <FileText className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                    <p className="text-3xl font-bold text-emerald-700">{processStats.totalGuias}</p>
                    <p className="text-sm text-gray-600">Guias Processadas</p>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-5 text-center border border-amber-100 hover:shadow-md transition-all duration-300 hover:scale-105">
                    <DollarSign className="w-8 h-8 text-amber-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-amber-700">R$ {processStats.valorTotalLiquido.toFixed(2)}</p>
                    <p className="text-sm text-gray-600">Valor Líquido</p>
                  </div>
                </div>
                
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-5">
                  <div className="bg-emerald-50 rounded-xl p-4 text-center border border-emerald-100">
                    <p className="text-sm text-gray-500">Valor Informado</p>
                    <p className="text-xl font-bold text-emerald-700">R$ {processStats.valorTotalInformado.toFixed(2)}</p>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-4 text-center border border-blue-100">
                    <p className="text-sm text-gray-500">Valor Liberado</p>
                    <p className="text-xl font-bold text-blue-700">R$ {processStats.valorTotalLiberado.toFixed(2)}</p>
                  </div>
                  <div className="bg-red-50 rounded-xl p-4 text-center border border-red-100">
                    <p className="text-sm text-gray-500">Valor Glosa</p>
                    <p className="text-xl font-bold text-red-700">R$ {processStats.valorTotalGlosa.toFixed(2)}</p>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-4 text-center border border-amber-100">
                    <p className="text-sm text-gray-500">Tributos/Retenções</p>
                    <p className="text-xl font-bold text-amber-700">R$ {processStats.valorTotalTributos.toFixed(2)}</p>
                  </div>
                  <div className="bg-purple-50 rounded-xl p-4 text-center border border-purple-100">
                    <p className="text-sm text-gray-500">Valor Líquido</p>
                    <p className="text-xl font-bold text-purple-700">R$ {processStats.valorTotalLiquido.toFixed(2)}</p>
                  </div>
                </div>
                
                {processStats.arquivosComErro > 0 && (
                  <div className="mt-4 p-4 bg-red-50 rounded-lg border border-red-200 text-center animate-fadeIn">
                    <p className="text-sm text-red-700">
                      ⚠️ {processStats.arquivosComErro} arquivo(s) com erro. Verifique os logs.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn { animation: fadeIn 0.3s ease-out; }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
        .animate-pulse { animation: pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
      `}</style>
    </div>
  );
}