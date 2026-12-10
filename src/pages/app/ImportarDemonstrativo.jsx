// src/pages/app/ImportarDemonstrativo.jsx
import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase/client';
import { processarMensagemTiss } from '../../services/tissMensagensService';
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
  
  let tipoTransacao = '';
  const tipoTransacaoEl = getElementByTagNameLocal(xmlDoc, 'tipoTransacao');
  if (tipoTransacaoEl) {
    tipoTransacao = tipoTransacaoEl.textContent || '';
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
  
  if (tipoTransacao === 'DEMONSTRATIVO_PAGAMENTO') {
    const demonstrativos = getElementsByTagNameLocal(xmlDoc, 'demonstrativoPagamento');
    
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
        addLog(`\\n📄 Processando arquivo ${i + 1}/${arquivos.length}: ${arquivo.name}`);

        try {
          const xmlText = await arquivo.text();
          if (!xmlText.trim()) throw new Error('O arquivo XML está vazio.');
          updateArquivoProgress(arquivo.name, 15);

          addLog('   Registrando XML na Caixa de Retornos TISS...');
          const { data: queueResponse, error: queueError } = await supabase.functions.invoke('integracao-tiss', {
            body: {
              acao: 'registrar_retorno_tiss_manual',
              xml: xmlText,
              file_name: arquivo.name,
            },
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
          if (!['DEMONSTRATIVO_PAGAMENTO', 'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO'].includes(tipo)) {
            throw new Error(`Tipo de retorno ${tipo || 'desconhecido'} não é um demonstrativo de pagamento suportado por esta tela.`);
          }

          updateArquivoProgress(arquivo.name, 85);
          totalDemonstrativos += 1;
          totalLotes += Number(resumo.quantidade_movimentos || aplicacao.aplicacoes?.length || 0);
          totalGuias += Number(resumo.quantidade_guias || 0);
          totalInformado += Number(totais.valor_informado || 0);
          totalGlosa += Number(totais.valor_glosa_aplicavel ?? totais.valor_glosa ?? 0);
          totalGlosasCount += Number(resumo.quantidade_glosas || 0);
          totalTributos += Number(totais.valor_tributos ?? calcularTributosOperadora(resumo.debitos_creditos || []).total ?? 0);
          totalLiquido += Number(totais.valor_liquido ?? totais.valor_recebido ?? 0);
          arquivosProcessados++;

          if (resumo.validacao_xsd_ans?.validado) {
            addLog(`   XSD ANS ${resumo.validacao_xsd_ans.versao} validado.`);
          }
          if (Number(aplicacao.movimentos_ignorados_fora_escopo || 0) > 0) {
            addLog(`   ${aplicacao.movimentos_ignorados_fora_escopo} movimento(s) ficaram fora do escopo das conciliações vinculadas.`, 'warning');
            alertasOperacao.push({ message: `${aplicacao.movimentos_ignorados_fora_escopo} movimento(s) sem vínculo compatível.`, type: 'warning' });
          }
          if (Number(totais.valor_liquido || 0) <= 0 && Number(totais.valor_liberado || 0) > 0) {
            addLog('   O demonstrativo não informou valor líquido consolidado; o sistema não estimou nem rateou tributos entre lotes.', 'warning');
            alertasOperacao.push({ message: 'Valor líquido consolidado não informado no XML; sem estimativa de tributos.', type: 'warning' });
          }

          setArquivoStatus(prev => ({ ...prev, [arquivo.name]: 'sucesso' }));
          updateArquivoProgress(arquivo.name, 100);
          addLog(`   Processado: ${resumo.quantidade_guias || 0} guia(s), ${resumo.quantidade_movimentos || 0} movimento(s), glosa aplicada R$ ${Number(totais.valor_glosa_aplicavel ?? totais.valor_glosa ?? 0).toFixed(2)}.`);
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
                Importar Demonstrativos de Pagamento
              </h1>
              <p className="mt-1 text-xs text-gray-500 sm:text-sm">
                Processamento automático de múltiplos XML TISS - DEMONSTRATIVO_PAGAMENTO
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
                    <p className="text-xl font-bold text-blue-700">R$ {(processStats.valorTotalInformado - processStats.valorTotalGlosa).toFixed(2)}</p>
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
