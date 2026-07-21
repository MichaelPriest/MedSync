// src/pages/app/ImportarDemonstrativo.jsx
import { useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase/client';
import { toast } from 'react-hot-toast';
import {
  Upload, FileCode, X, CheckCircle, ArrowLeft,
  Loader, FileUp, AlertCircle, Building2, CreditCard,
  Eye, FileText, Hash, Calendar, Clock,
  Database, Save, List, Receipt, DollarSign,
  BarChart3, Activity, Check, RefreshCw, Info,
  Sparkles, Shield, Zap, Layers, TrendingUp, TrendingDown,
  Scale, Wallet, Plus
} from 'lucide-react';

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

const extractDebitosCreditos = (parent) => 
  getElementsByLocalName(parent, 'debitosCreditos').map((item) => ({
    indicador: getElementText(item, 'indicador'),
    tipo_debito_credito: getElementText(item, 'tipoDebitoCredito'),
    descricao: getElementText(item, 'descricaoDbCr'),
    valor: parseMoney(getElementText(item, 'valorDbCr'))
  }));

const calcularTributos = ({ valorLiberadoBruto, valorLiberadoLiquido, totalDebitos, debitosCreditos }) => {
  const debitosCreditosTotal = debitosCreditos.reduce((sum, item) => sum + (item.valor || 0), 0);
  const valorTributos = Math.max(0, parseMoney(totalDebitos) - debitosCreditosTotal);
  const valorRetido = valorTributos || Math.max(0, parseMoney(valorLiberadoBruto) - parseMoney(valorLiberadoLiquido) - debitosCreditosTotal);

  return {
    valor_total_tributos: Number(valorRetido.toFixed(2)),
    total_debitos: parseMoney(totalDebitos),
    total_debitos_creditos: Number(debitosCreditosTotal.toFixed(2)),
    observacao: valorRetido > 0
      ? 'Tributos/retencoes calculados pela diferenca entre total de debitos e debitos/creditos discriminados no demonstrativo.'
      : ''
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
// FUNÇÕES DE BANCO DE DADOS
// =============================================

const salvarGuia = async (guiaData) => {
  try {
    const { data: existingGuia, error: findError } = await supabase
      .from('guias_tiss')
      .select('id')
      .eq('numero_guia_prestador', guiaData.numero_guia_prestador)
      .eq('conciliacao_id', guiaData.conciliacao_id)
      .maybeSingle();
    
    if (findError) {
      console.error(`Erro ao buscar guia:`, findError);
      return null;
    }
    
    let result;
    if (existingGuia) {
      const { data, error } = await supabase
        .from('guias_tiss')
        .update({
          ...guiaData,
          updated_at: new Date().toISOString()
        })
        .eq('id', existingGuia.id)
        .select();
      
      if (error) {
        console.error(`Erro ao atualizar guia:`, error);
        return null;
      }
      result = data?.[0];
      console.log(`   ✅ Guia atualizada: ${guiaData.numero_guia_prestador}`);
    } else {
      const { data, error } = await supabase
        .from('guias_tiss')
        .insert([{
          ...guiaData,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }])
        .select();
      
      if (error) {
        console.error(`Erro ao inserir guia:`, error);
        return null;
      }
      result = data?.[0];
      console.log(`   ✅ Guia inserida: ${guiaData.numero_guia_prestador}`);
    }
    
    return result;
  } catch (error) {
    console.error(`❌ Erro ao salvar guia:`, error);
    return null;
  }
};

// =============================================
// FUNÇÃO PARA PARSEAR XML (PREVIEW)
// =============================================
const parseXML = (xmlText) => {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(normalizeXmlText(xmlText), 'text/xml');
  
  const parseError = xmlDoc.querySelector('parsererror');
  if (parseError) {
    throw new Error('Erro ao parsear XML: ' + parseError.textContent);
  }
  
  let tipoTransacao = '';
  const allElements = xmlDoc.getElementsByTagName('*');
  for (let i = 0; i < allElements.length; i++) {
    if (allElements[i].localName === 'tipoTransacao' || allElements[i].tagName === 'tipoTransacao') {
      tipoTransacao = allElements[i].textContent;
      break;
    }
  }
  
  let dados = {
    tipo: tipoTransacao,
    numeroLote: '',
    numeroProtocolo: '',
    dataEnvio: '',
    valorTotal: 0,
    valorTotalGlosa: 0,
    valorTotalTributos: 0,
    guias: [],
    demonstrativos: [],
    lotes: []
  };
  
  if (tipoTransacao === 'DEMONSTRATIVO_PAGAMENTO') {
    const demonstrativos = getElementsByLocalName(xmlDoc, 'demonstrativoPagamento');
    let totalInformado = 0;
    let totalGlosa = 0;
    let totalTributos = 0;

    for (const demo of demonstrativos) {
      const cabecalho = demo.querySelector('*|cabecalhoDemonstrativo, ans\\:cabecalhoDemonstrativo');
      const totaisBrutos = demo.querySelector('*|totaisBrutosDemonstrativo, ans\\:totaisBrutosDemonstrativo');
      const totaisLiquidos = demo.querySelector('*|totaisLiquidosDemonstrativo, ans\\:totaisLiquidosDemonstrativo');
      const debitosDemo = extractDebitosCreditos(demo.querySelector('*|totaisDemonstrativo, ans\\:totaisDemonstrativo') || demo);
      const tributos = calcularTributos({
        valorLiberadoBruto: parseMoney(getElementText(totaisBrutos, 'valorLiberadoBruto')),
        valorLiberadoLiquido: parseMoney(getElementText(totaisLiquidos, 'valorLiberadoDemonstrativo')),
        totalDebitos: parseMoney(getElementText(totaisLiquidos, 'totalDebitosDemonstrativo')),
        debitosCreditos: debitosDemo
      });
      totalTributos += tributos.valor_total_tributos;
      totalInformado += parseMoney(getElementText(totaisBrutos, 'valorInformadoBruto'));
      totalGlosa += parseMoney(getElementText(totaisBrutos, 'valorGlosaBruto'));

      // Extrair lotes do demonstrativo
      const pagamentosPorData = getElementsByLocalName(demo, 'pagamentosPorData');
      for (const pagamentoPorData of pagamentosPorData) {
        const dadosPagamento = pagamentoPorData.querySelector('*|dadosPagamento, ans\\:dadosPagamento, dadosPagamento');
        const dataPagamento = getElementText(dadosPagamento, 'dataPagamento');
        
        const protocolos = getElementsByLocalName(pagamentoPorData, 'relacaoProtocolos');
        for (const protocolo of protocolos) {
          const numeroProtocolo = getElementText(protocolo, 'numeroProtocolo');
          const numeroLote = getElementText(protocolo, 'numeroLote');
          const valorLiberado = parseMoney(getElementText(protocolo, 'valorLiberado'));
          const valorGlosa = parseMoney(getElementText(protocolo, 'valorGlosa'));
          
          const guiasDoLote = getElementsByLocalName(protocolo, 'guiasDoLote');
          
          dados.lotes.push({
            numeroProtocolo,
            numeroLote,
            dataPagamento,
            valorLiberado,
            valorGlosa,
            totalGuias: guiasDoLote.length,
            guias: guiasDoLote.map((guiaEl) => ({
              numeroGuiaPrestador: getElementText(guiaEl, 'numeroGuiaPrestador').trim(),
              numeroGuiaOperadora: getElementText(guiaEl, 'numeroGuiaOperadora').trim(),
              senha: getElementText(guiaEl, 'senha'),
              valorProcessado: parseMoney(getElementText(guiaEl, 'valorProcessadoGuia')),
              valorLiberado: parseMoney(getElementText(guiaEl, 'valorLiberadoGuia')),
              valorGlosa: parseMoney(getElementText(guiaEl, 'valorGlosaGuia'))
            }))
          });
          
          // Adicionar guias ao array principal
          for (const guiaEl of guiasDoLote) {
            dados.guias.push({
              numeroGuia: getElementText(guiaEl, 'numeroGuiaPrestador').trim(),
              valorTotal: parseMoney(getElementText(guiaEl, 'valorProcessadoGuia')),
              valorGlosa: parseMoney(getElementText(guiaEl, 'valorGlosaGuia')),
              senha: getElementText(guiaEl, 'senha'),
              numeroLote,
              numeroProtocolo
            });
          }
        }
      }

      dados.demonstrativos.push({
        registroANS: getElementText(cabecalho, 'registroANS'),
        nomeOperadora: getElementText(cabecalho, 'nomeOperadora'),
        numeroDemonstrativo: getElementText(cabecalho, 'numeroDemonstrativo'),
        dataEmissao: getElementText(cabecalho, 'dataEmissao'),
        valorInformado: parseMoney(getElementText(totaisBrutos, 'valorInformadoBruto')),
        valorGlosa: parseMoney(getElementText(totaisBrutos, 'valorGlosaBruto')),
        valorTributos: tributos.valor_total_tributos,
        totalGuias: dados.guias.length,
        totalLotes: dados.lotes.length
      });
    }

    const primeiroProtocolo = getElementsByLocalName(xmlDoc, 'relacaoProtocolos')[0];
    dados.numeroProtocolo = getElementText(primeiroProtocolo, 'numeroProtocolo');
    dados.numeroLote = getElementText(primeiroProtocolo, 'numeroLote');
    dados.valorTotal = totalInformado;
    dados.valorTotalGlosa = totalGlosa;
    dados.valorTotalTributos = Number(totalTributos.toFixed(2));
  }
  
  return dados;
};

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function ImportarDemonstrativo() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [arquivo, setArquivo] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploaded, setUploaded] = useState(false);
  const [xmlPreview, setXmlPreview] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [guiasSalvas, setGuiasSalvas] = useState([]);
  const [processStats, setProcessStats] = useState({
    totalDemonstrativos: 0,
    totalGuias: 0,
    totalGlosas: 0,
    valorTotalInformado: 0,
    valorTotalGlosa: 0,
    valorTotalTributos: 0,
    totalLotes: 0,
    protocolo: '',
    lote: ''
  });
  const [processingError, setProcessingError] = useState(null);
  const [processLogs, setProcessLogs] = useState([]);

  // =============================================
  // PROCESSAR DEMONSTRATIVO_PAGAMENTO COMPLETO
  // =============================================
  const processarDemonstrativoPagamento = async (xmlDoc, tenantId) => {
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

    // Buscar todas as conciliações do tenant para identificar lotes
    const { data: todasConciliacoes, error: concError } = await supabase
      .from('conciliacoes')
      .select('id, tenant_id, unidade_id, convenio_id, numero_lote, protocolo, valor_cobrado, valor_glosa, valor_tributos, status, metadata')
      .eq('tenant_id', tenantId);

    if (concError) throw new Error('Erro ao buscar conciliações: ' + concError.message);

    const conciliacoesPorProtocolo = {};
    for (const conc of todasConciliacoes || []) {
      if (conc.protocolo) {
        conciliacoesPorProtocolo[conc.protocolo] = conc;
      }
    }

    console.log(`📊 Processando ${demonstrativos.length} demonstrativo(s) de pagamento`);

    for (const demonstrativo of demonstrativos) {
      // 1. CABEÇALHO DO DEMONSTRATIVO
      const cabecalho = demonstrativo.querySelector('*|cabecalhoDemonstrativo, ans\\:cabecalhoDemonstrativo');
      const registroANS = getElementText(cabecalho, 'registroANS');
      const numeroDemonstrativo = getElementText(cabecalho, 'numeroDemonstrativo');
      const nomeOperadora = getElementText(cabecalho, 'nomeOperadora');
      const cnpjOperadora = getElementText(cabecalho, 'numeroCNPJ');
      const dataEmissao = getElementText(cabecalho, 'dataEmissao');

      console.log(`\n📋 Demonstrativo: ${numeroDemonstrativo} - ${nomeOperadora}`);

      // 2. TOTAIS DO DEMONSTRATIVO
      const totaisBrutos = demonstrativo.querySelector('*|totaisBrutosDemonstrativo, ans\\:totaisBrutosDemonstrativo');
      const totaisLiquidos = demonstrativo.querySelector('*|totaisLiquidosDemonstrativo, ans\\:totaisLiquidosDemonstrativo');
      
      const valorLiberadoBruto = parseMoney(getElementText(totaisBrutos, 'valorLiberadoBruto'));
      const valorGlosaBruto = parseMoney(getElementText(totaisBrutos, 'valorGlosaBruto'));
      const valorInformadoBruto = parseMoney(getElementText(totaisBrutos, 'valorInformadoBruto'));
      const valorLiberadoLiquido = parseMoney(getElementText(totaisLiquidos, 'valorLiberadoDemonstrativo'));
      const totalDebitosDemonstrativo = parseMoney(getElementText(totaisLiquidos, 'totalDebitosDemonstrativo'));
      
      const debitosDemo = extractDebitosCreditos(demonstrativo.querySelector('*|totaisDemonstrativo, ans\\:totaisDemonstrativo') || demonstrativo);
      debitosCreditos.push(...debitosDemo);
      
      const tributosDemo = calcularTributos({
        valorLiberadoBruto,
        valorLiberadoLiquido,
        totalDebitos: totalDebitosDemonstrativo,
        debitosCreditos: debitosDemo
      });

      totalInformado += valorInformadoBruto;
      totalGlosa += valorGlosaBruto;
      totalTributos += tributosDemo.valor_total_tributos;

      // 3. PROCESSAR PAGAMENTOS POR DATA
      const pagamentosPorData = getElementsByLocalName(demonstrativo, 'pagamentosPorData');

      for (const pagamentoPorData of pagamentosPorData) {
        // 3.1 Dados do pagamento
        const dadosPagamento = pagamentoPorData.querySelector('*|dadosPagamento, ans\\:dadosPagamento');
        const dataPagamento = getElementText(dadosPagamento, 'dataPagamento');
        const dadosBancarios = {
          forma_pagamento: getElementText(dadosPagamento, 'formaPagamento'),
          banco: getElementText(dadosPagamento, 'banco'),
          agencia: getElementText(dadosPagamento, 'agencia'),
          conta: getElementText(dadosPagamento, 'nrContaCheque')
        };

        // 3.2 Totaiss por data
        const totaisLiquidosPorData = pagamentoPorData.querySelector('*|totaisLiquidosPorData, ans\\:totaisLiquidosPorData');
        const totaisBrutosPorData = pagamentoPorData.querySelector('*|totaisBrutosPorData, ans\\:totaisBrutosPorData');
        const debitosPorData = extractDebitosCreditos(pagamentoPorData.querySelector('*|debitosCreditosPorData, ans\\:debitosCreditosPorData') || pagamentoPorData);
        
        const tributosPorData = calcularTributos({
          valorLiberadoBruto: parseMoney(getElementText(totaisBrutosPorData, 'totaLiberadoPorData') || getElementText(totaisBrutosPorData, 'totalLiberadoPorData')),
          valorLiberadoLiquido: parseMoney(getElementText(totaisLiquidosPorData, 'liquidoPorData')),
          totalDebitos: parseMoney(getElementText(totaisLiquidosPorData, 'totalDebitosPorData')),
          debitosCreditos: debitosPorData
        });

        // 3.3 Protocolos (lotes)
        const protocolos = getElementsByLocalName(pagamentoPorData, 'relacaoProtocolos');
        const protocolosComValores = protocolos.map((protocolo) => {
          const numeroProtocolo = getElementText(protocolo, 'numeroProtocolo');
          const valorBaseRateio = parseMoney(getElementText(protocolo, 'valorLiberado')) || parseMoney(getElementText(protocolo, 'valorProcessado'));
          return { protocolo, numeroProtocolo, valorBaseRateio };
        });
        const totalBaseRateio = protocolosComValores.reduce((sum, item) => sum + item.valorBaseRateio, 0);

        for (const protocoloInfo of protocolosComValores) {
          const { protocolo, numeroProtocolo, valorBaseRateio } = protocoloInfo;
          
          // Buscar conciliação pelo protocolo
          const conciliacao = conciliacoesPorProtocolo[numeroProtocolo];
          const numeroLoteXml = getElementText(protocolo, 'numeroLote');
          const numeroLote = conciliacao?.numero_lote || numeroLoteXml;
          
          if (!conciliacao) {
            console.warn(`⚠️ Lote ${numeroLote} (Protocolo: ${numeroProtocolo}) não encontrado`);
            continue;
          }

          if (!primeiroProtocolo) primeiroProtocolo = numeroProtocolo;
          if (!primeiroLote) primeiroLote = numeroLote;

          const fatorRateioProtocolo = totalBaseRateio > 0 ? valorBaseRateio / totalBaseRateio : 1 / protocolosComValores.length;
          const tributosProtocolo = Number((tributosPorData.valor_total_tributos * fatorRateioProtocolo).toFixed(2));

          // 3.4 Guias do lote
          const guias = getElementsByLocalName(protocolo, 'guiasDoLote');
          totalLotesProcessados++;

          console.log(`   📦 Lote: ${numeroLote} | Protocolo: ${numeroProtocolo} | ${guias.length} guias`);

          for (const guia of guias) {
            const valorProcessadoGuia = parseMoney(getElementText(guia, 'valorProcessadoGuia'));
            const valorLiberadoGuia = parseMoney(getElementText(guia, 'valorLiberadoGuia'));
            const valorGlosaGuia = parseMoney(getElementText(guia, 'valorGlosaGuia'));
            const numeroGuiaPrestador = getElementText(guia, 'numeroGuiaPrestador').trim();
            const numeroGuiaOperadora = getElementText(guia, 'numeroGuiaOperadora').trim();
            
            if (!numeroGuiaPrestador) continue;

            // Calcular tributos da guia (rateio proporcional)
            const totalGuiasProtocolo = guias.reduce((sum, g) => sum + (parseMoney(getElementText(g, 'valorLiberadoGuia')) || parseMoney(getElementText(g, 'valorProcessadoGuia'))), 0);
            const fatorRateioGuia = totalGuiasProtocolo > 0 ? (valorLiberadoGuia || valorProcessadoGuia) / totalGuiasProtocolo : 1 / guias.length;
            const tributosGuia = Number((tributosProtocolo * fatorRateioGuia).toFixed(2));

            // Dados da guia para salvar
            const guiaData = {
              tenant_id: tenantId,
              conciliacao_id: conciliacao.id,
              unidade_id: conciliacao.unidade_id,
              convenio_id: conciliacao.convenio_id,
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
              senha: getElementText(guia, 'senha'),
              situacao_guia: getElementText(guia, 'tipoPagamento'),
              valor_informado_guia: valorProcessadoGuia,
              valor_processado_guia: valorProcessadoGuia,
              valor_liberado_guia: valorLiberadoGuia,
              valor_glosa_guia: valorGlosaGuia,
              valor_pago_guia: valorLiberadoGuia,
              data_pagamento: dataPagamento,
              valor_tributos: tributosGuia,
              total_debitos_pagamento: tributosPorData.total_debitos,
              total_creditos_pagamento: parseMoney(getElementText(totaisLiquidosPorData, 'totalCreditosPorData')),
              valor_liquido_pagamento: parseMoney(getElementText(totaisLiquidosPorData, 'liquidoPorData')),
              valor_informado_protocolo: parseMoney(getElementText(protocolo, 'valorInformado')),
              valor_processado_protocolo: parseMoney(getElementText(protocolo, 'valorProcessado')),
              valor_liberado_protocolo: parseMoney(getElementText(protocolo, 'valorLiberado')),
              valor_glosa_protocolo: parseMoney(getElementText(protocolo, 'valorGlosa')),
              valor_informado_geral: valorInformadoBruto,
              valor_processado_geral: parseMoney(getElementText(totaisBrutos, 'valorProcessadoBruto')),
              valor_liberado_geral: valorLiberadoBruto,
              valor_glosa_geral: valorGlosaBruto,
              status_conciliacao: valorGlosaGuia > 0 ? 'com_glosa' : 'conciliada',
              status_utilizacao: 'utilizado',
              data_utilizacao: dataPagamento,
              status_recurso: 'pendente',
              demonstrativo_pagamento: {
                dados_bancarios: dadosBancarios,
                debitos_creditos: debitosPorData,
                tributos: {
                  ...tributosPorData,
                  valor_total_tributos: tributosGuia,
                  valor_tributos_protocolo: tributosProtocolo,
                  criterio_rateio: 'proporcional_valor_liberado'
                }
              },
              procedimentos: {
                dados_bancarios: dadosBancarios,
                debitos_creditos: debitosPorData,
                tributos: {
                  ...tributosPorData,
                  valor_total_tributos: tributosGuia
                }
              },
              itens: JSON.stringify({
                demonstrativo_pagamento: {
                  dados_bancarios: dadosBancarios,
                  debitos_creditos: debitosPorData,
                  tributos: {
                    ...tributosPorData,
                    valor_total_tributos: tributosGuia
                  }
                }
              })
            };

            const guiaSalva = await salvarGuia(guiaData);
            if (guiaSalva) {
              guiasSalvas.push(guiaSalva);
              totalGuiasProcessadas++;
            }
          }

          // 3.5 Atualizar conciliação com valores do demonstrativo
          const resumo = conciliacoesProcessadas[conciliacao.id] || {
            conciliacao,
            numeroProtocolo,
            numeroLote,
            totalGuias: 0,
            valorTotalInformado: 0,
            valorTotalGlosa: 0,
            valorTotalTributos: 0,
            debitosCreditos: debitosPorData
          };
          resumo.totalGuias += guias.length;
          resumo.valorTotalInformado += parseMoney(getElementText(protocolo, 'valorInformado'));
          resumo.valorTotalGlosa += parseMoney(getElementText(protocolo, 'valorGlosa'));
          resumo.valorTotalTributos = Number((resumo.valorTotalTributos + tributosProtocolo).toFixed(2));
          conciliacoesProcessadas[conciliacao.id] = resumo;
        }
      }
    }

    // 4. ATUALIZAR CONCILIAÇÕES
    console.log(`\n📝 Atualizando ${Object.keys(conciliacoesProcessadas).length} conciliação(ões)...`);
    
    for (const [conciliacaoId, resumo] of Object.entries(conciliacoesProcessadas)) {
      const { conciliacao, totalGuias, valorTotalInformado, valorTotalGlosa, valorTotalTributos, debitosCreditos } = resumo;
      
      const metadata = conciliacao.metadata || {};
      metadata.demonstrativo_pagamento = {
        numero: xmlPreview?.numeroDemonstrativo || '',
        data_emissao: xmlPreview?.dataEmissao || '',
        data_pagamento: xmlPreview?.dataPagamento || '',
        operadora: xmlPreview?.nomeOperadora || '',
        total_guias: totalGuias,
        valor_informado: valorTotalInformado,
        valor_glosa: valorTotalGlosa,
        valor_tributos: valorTotalTributos,
        debitos_creditos: debitosCreditos,
        processado_em: new Date().toISOString()
      };

      await supabase
        .from('conciliacoes')
        .update({
          valor_cobrado: valorTotalInformado || conciliacao.valor_cobrado,
          valor_glosa: valorTotalGlosa || conciliacao.valor_glosa,
          valor_tributos: valorTotalTributos || conciliacao.valor_tributos || 0,
          status: totalGuias > 0 ? 'processada' : conciliacao.status,
          metadata,
          updated_at: new Date().toISOString()
        })
        .eq('id', conciliacaoId);

      console.log(`   ✅ Conciliação ${conciliacao.numero_lote} atualizada: ${totalGuias} guias, R$ ${valorTotalInformado}`);
    }

    console.log(`\n📊 RESUMO FINAL:`);
    console.log(`   Demonstrativos: ${demonstrativos.length}`);
    console.log(`   Lotes processados: ${totalLotesProcessados}`);
    console.log(`   Guias salvas: ${guiasSalvas.length}`);
    console.log(`   Total Informado: R$ ${totalInformado.toFixed(2)}`);
    console.log(`   Total Glosa: R$ ${totalGlosa.toFixed(2)}`);
    console.log(`   Total Tributos: R$ ${totalTributos.toFixed(2)}`);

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
  // HANDLE SUBMIT
  // =============================================
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!arquivo) {
      toast.error('Selecione um arquivo XML');
      return;
    }

    setSaving(true);
    setUploadProgress(0);
    setProcessingError(null);
    setProcessLogs([]);
    
    const addLog = (message, type = 'info') => {
      console.log(message);
      setProcessLogs(prev => [...prev, { message, type, timestamp: new Date().toLocaleTimeString() }]);
    };
    
    try {
      addLog('📄 Lendo arquivo XML...');
      const xmlText = await arquivo.text();
      
      addLog('🔍 Parseando XML...');
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(normalizeXmlText(xmlText), 'text/xml');
      
      const parseError = xmlDoc.querySelector('parsererror');
      if (parseError) {
        throw new Error('Erro ao parsear XML: ' + parseError.textContent);
      }
      
      let tipoTransacao = '';
      const allElements = xmlDoc.getElementsByTagName('*');
      for (let i = 0; i < allElements.length; i++) {
        if (allElements[i].localName === 'tipoTransacao' || allElements[i].tagName === 'tipoTransacao') {
          tipoTransacao = allElements[i].textContent;
          break;
        }
      }
      
      addLog(`📋 Tipo de transação: ${tipoTransacao}`);

      if (tipoTransacao !== 'DEMONSTRATIVO_PAGAMENTO') {
        throw new Error('Este arquivo não é um DEMONSTRATIVO_PAGAMENTO. Por favor, selecione o arquivo correto.');
      }
      
      // Buscar tenant_id do usuário
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('tenant_id')
        .single();
      
      if (profileError) throw new Error('Erro ao buscar perfil do usuário');
      const tenantId = profile.tenant_id;
      
      addLog('🔄 Processando demonstrativo de pagamento...');
      const resultado = await processarDemonstrativoPagamento(xmlDoc, tenantId);
      
      setUploadProgress(100);
      setGuiasSalvas(resultado.guias || []);
      setProcessStats({
        totalDemonstrativos: resultado.totalDemonstrativos || 0,
        totalGuias: resultado.totalGuias,
        totalGlosas: 0,
        valorTotalInformado: resultado.valorTotalInformado || 0,
        valorTotalGlosa: resultado.valorTotalGlosa || 0,
        valorTotalTributos: resultado.valorTotalTributos || 0,
        totalLotes: resultado.totalLotes || 0,
        protocolo: resultado.numeroProtocolo || '',
        lote: resultado.numeroLote || ''
      });
      
      addLog(`✅ Processamento concluído! ${resultado.totalGuias} guias salvas em ${resultado.totalLotes} lotes.`);
      
      // Salvar arquivo no storage
      addLog('💾 Salvando arquivo no storage...');
      const fileName = `${tenantId}/xmls/${Date.now()}_${arquivo.name}`;
      
      const { error: uploadError } = await supabase.storage
        .from('anexos')
        .upload(fileName, arquivo, { cacheControl: '3600', upsert: false });
      
      if (!uploadError) {
        const { data: { publicUrl } } = supabase.storage
          .from('anexos')
          .getPublicUrl(fileName);
        
        // Salvar anexo
        await supabase.from('anexos').insert({
          tenant_id: tenantId,
          categoria: 'xml',
          nome: arquivo.name,
          descricao: `DEMONSTRATIVO_PAGAMENTO - ${resultado.totalGuias} guias, ${resultado.totalLotes} lotes`,
          url: publicUrl,
          tipo: arquivo.type,
          tamanho: arquivo.size
        });
      }
      
      setUploaded(true);
      
      const mensagem = `✅ Demonstrativo processado com sucesso!\n\n` +
        `📋 Demonstrativos: ${resultado.totalDemonstrativos}\n` +
        `📦 Lotes: ${resultado.totalLotes}\n` +
        `📄 Guias: ${resultado.totalGuias}\n` +
        `💰 Valor Total: R$ ${(resultado.valorTotalInformado || 0).toFixed(2)}\n` +
        `🔴 Glosa: R$ ${(resultado.valorTotalGlosa || 0).toFixed(2)}\n` +
        `🧾 Tributos: R$ ${(resultado.valorTotalTributos || 0).toFixed(2)}`;
      
      toast.success(mensagem);
      
      setTimeout(() => {
        navigate('/conciliacao');
      }, 3000);
      
    } catch (error) {
      console.error('❌ Erro ao processar:', error);
      setProcessingError(error.message);
      addLog(`❌ ERRO: ${error.message}`, 'error');
      toast.error('Erro ao processar arquivo XML: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  // =============================================
  // HANDLE FILE CHANGE
  // =============================================
  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!file.name.toLowerCase().endsWith('.xml')) {
      toast.error('Por favor, selecione um arquivo XML válido');
      return;
    }
    
    setArquivo(file);
    setProcessingError(null);
    
    try {
      const text = await file.text();
      const dados = parseXML(text);
      
      if (dados.tipo !== 'DEMONSTRATIVO_PAGAMENTO') {
        toast.warning('Este XML não é um DEMONSTRATIVO_PAGAMENTO. O processamento pode falhar.');
      }
      
      setXmlPreview(dados);
      setShowPreview(true);
      toast.success(`Arquivo carregado: ${file.name} - ${dados.lotes?.length || 0} lotes encontrados`);
    } catch (error) {
      console.error('Erro ao ler XML:', error);
      setProcessingError('Erro ao ler arquivo XML: ' + error.message);
      toast.error('Erro ao ler arquivo XML');
    }
  };

  const handleDragOver = (e) => e.preventDefault();

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.xml')) {
      setArquivo(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const dados = parseXML(event.target.result);
          setXmlPreview(dados);
          setShowPreview(true);
          toast.success(`Arquivo carregado: ${file.name}`);
        } catch (error) {
          toast.error('Erro ao ler arquivo XML');
        }
      };
      reader.readAsText(file);
    } else {
      toast.error('Por favor, selecione um arquivo XML válido');
    }
  };

  // =============================================
  // RENDER
  // =============================================
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg transition">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
                <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md">
                  <FileUp className="w-5 h-5 text-white" />
                </div>
                Importar Demonstrativo de Pagamento
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Processamento automático de XML TISS - DEMONSTRATIVO_PAGAMENTO (múltiplos lotes)
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="max-w-4xl mx-auto">
          {/* Área de Upload */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                <Upload className="w-5 h-5 text-sky-600" />
                Envio de Arquivo XML
              </h2>
              <p className="text-sm text-gray-500 mt-1">Selecione um arquivo XML TISS - DEMONSTRATIVO_PAGAMENTO</p>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              <div>
                <div 
                  className={`border-2 border-dashed rounded-xl p-10 text-center transition-all ${
                    arquivo ? 'border-emerald-300 bg-emerald-50/30' : 'border-gray-200 hover:border-sky-300 bg-gray-50/30 hover:bg-gray-50'
                  }`}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                >
                  {uploaded ? (
                    <div className="text-emerald-600">
                      <CheckCircle className="w-16 h-16 mx-auto mb-3 text-emerald-500" />
                      <p className="font-semibold text-lg">Arquivo processado com sucesso!</p>
                      <p className="text-sm mt-1">
                        {processStats.totalDemonstrativos} demonstrativos, 
                        {processStats.totalLotes} lotes e 
                        {processStats.totalGuias} guias processadas
                      </p>
                      <p className="text-sm text-gray-500 mt-2">Redirecionando para lista de conciliações...</p>
                    </div>
                  ) : (
                    <>
                      <FileCode className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600 mb-2 font-medium">
                        {arquivo ? arquivo.name : 'Clique para selecionar ou arraste um arquivo XML'}
                      </p>
                      <p className="text-xs text-gray-400 mb-4">
                        Formatos aceitos: DEMONSTRATIVO_PAGAMENTO (TISS)
                      </p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xml,text/xml,application/xml"
                        onChange={handleFileChange}
                        className="hidden"
                        id="xml-upload"
                      />
                      <label 
                        htmlFor="xml-upload" 
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl cursor-pointer hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium"
                      >
                        <FileCode className="w-4 h-4" />
                        Selecionar Arquivo
                      </label>
                      {arquivo && (
                        <>
                          <button
                            type="button"
                            onClick={() => { setArquivo(null); setXmlPreview(null); setShowPreview(false); setProcessingError(null); }}
                            className="ml-3 px-5 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition font-medium"
                          >
                            Remover
                          </button>
                          {xmlPreview && (
                            <button
                              type="button"
                              onClick={() => setShowPreview(true)}
                              className="ml-3 px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition shadow-md font-medium"
                            >
                              <Eye className="w-4 h-4 inline mr-1" /> Preview
                            </button>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Processando arquivo...</span>
                    <span className="font-medium text-sky-600">{Math.round(uploadProgress)}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-sky-500 to-indigo-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Logs de Processamento */}
              {processLogs.length > 0 && (
                <div className="bg-gray-900 rounded-xl p-4 font-mono text-xs overflow-auto max-h-64">
                  {processLogs.map((log, idx) => (
                    <div key={idx} className={`${log.type === 'error' ? 'text-red-400' : 'text-green-400'} mb-1`}>
                      <span className="text-gray-500">[{log.timestamp}]</span> {log.message}
                    </div>
                  ))}
                </div>
              )}

              {processingError && (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                  <span>{processingError}</span>
                </div>
              )}

              {/* Informação sobre processamento */}
              <div className="p-5 bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl border border-sky-100">
                <div className="flex items-start gap-4">
                  <div className="p-2 bg-white rounded-xl shadow-sm">
                    <Sparkles className="w-5 h-5 text-sky-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">Processamento Automático Completo</p>
                    <p className="text-sm text-gray-600 mt-1">
                      O sistema irá processar o XML e extrair automaticamente:
                    </p>
                    <ul className="text-sm text-gray-600 mt-3 space-y-1.5">
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Múltiplos lotes (protocolos) do demonstrativo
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
                        Rateio proporcional de tributos por guia
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <Link 
                  to="/conciliacao" 
                  className="px-5 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 transition font-medium"
                >
                  Cancelar
                </Link>
                <button
                  type="submit"
                  disabled={saving || !arquivo || uploaded}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition shadow-md font-medium"
                >
                  {saving ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Processar e Salvar
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Estatísticas após processamento */}
          {guiasSalvas.length > 0 && (
            <div className="mt-6 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-emerald-600" />
                  Resumo do Processamento
                </h3>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-sky-50 rounded-xl p-4 text-center border border-sky-100">
                    <Layers className="w-6 h-6 text-sky-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-sky-700">{processStats.totalDemonstrativos}</p>
                    <p className="text-xs text-gray-600">Demonstrativos</p>
                  </div>
                  <div className="bg-indigo-50 rounded-xl p-4 text-center border border-indigo-100">
                    <Hash className="w-6 h-6 text-indigo-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-indigo-700">{processStats.totalLotes}</p>
                    <p className="text-xs text-gray-600">Lotes Processados</p>
                  </div>
                  <div className="bg-emerald-50 rounded-xl p-4 text-center border border-emerald-100">
                    <FileText className="w-6 h-6 text-emerald-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-emerald-700">{processStats.totalGuias}</p>
                    <p className="text-xs text-gray-600">Guias Processadas</p>
                  </div>
                  <div className="bg-rose-50 rounded-xl p-4 text-center border border-rose-100">
                    <DollarSign className="w-6 h-6 text-rose-600 mx-auto mb-2" />
                    <p className="text-xl font-bold text-rose-700">R$ {processStats.valorTotalGlosa.toFixed(2)}</p>
                    <p className="text-xs text-gray-600">Valor Total Glosa</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                  <div className="bg-emerald-50 rounded-xl p-3 text-center border border-emerald-100">
                    <p className="text-xs text-gray-500">Valor Informado</p>
                    <p className="text-lg font-bold text-emerald-700">R$ {processStats.valorTotalInformado.toFixed(2)}</p>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-3 text-center border border-amber-100">
                    <p className="text-xs text-gray-500">Tributos/Retenções</p>
                    <p className="text-lg font-bold text-amber-700">R$ {processStats.valorTotalTributos.toFixed(2)}</p>
                  </div>
                  <div className="bg-teal-50 rounded-xl p-3 text-center border border-teal-100">
                    <p className="text-xs text-gray-500">Protocolo/Lote</p>
                    <p className="text-sm font-mono font-medium text-gray-700">{processStats.protocolo || processStats.lote || 'N/A'}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Preview do XML */}
      {showPreview && xmlPreview && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden mx-4 animate-scaleIn">
            <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
              <div>
                <h3 className="font-bold text-xl text-white flex items-center gap-2">
                  <FileCode className="w-5 h-5" />
                  Preview do XML
                </h3>
                <p className="text-white/80 text-sm mt-1">Tipo: {xmlPreview.tipo || 'Não identificado'}</p>
              </div>
              <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-white/20 rounded-xl transition">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            
            <div className="overflow-y-auto max-h-[calc(85vh-100px)]">
              <div className="p-5 bg-gradient-to-r from-gray-50 to-white border-b">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {xmlPreview.numeroLote && (
                    <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                      <p className="text-xs text-gray-500">Número do Lote</p>
                      <p className="font-mono font-medium text-gray-900 text-sm">{xmlPreview.numeroLote}</p>
                    </div>
                  )}
                  {xmlPreview.numeroProtocolo && (
                    <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                      <p className="text-xs text-gray-500">Protocolo</p>
                      <p className="font-mono font-medium text-emerald-600 text-sm">{xmlPreview.numeroProtocolo}</p>
                    </div>
                  )}
                </div>
                
                {xmlPreview.nomeOperadora && (
                  <div className="mt-4 p-3 bg-sky-50 rounded-xl border border-sky-100">
                    <p className="text-xs text-gray-500">Operadora</p>
                    <p className="font-medium text-gray-900">{xmlPreview.nomeOperadora}</p>
                  </div>
                )}
                
                {xmlPreview.valorTotal > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="bg-emerald-50 rounded-xl p-3 text-center">
                      <p className="text-xs text-gray-500">Valor Total Informado</p>
                      <p className="text-xl font-bold text-emerald-700">R$ {xmlPreview.valorTotal.toFixed(2)}</p>
                    </div>
                    {xmlPreview.valorTotalGlosa > 0 && (
                      <div className="bg-rose-50 rounded-xl p-3 text-center">
                        <p className="text-xs text-gray-500">Valor Total Glosa</p>
                        <p className="text-xl font-bold text-rose-700">R$ {xmlPreview.valorTotalGlosa.toFixed(2)}</p>
                      </div>
                    )}
                    {xmlPreview.valorTotalTributos > 0 && (
                      <div className="bg-amber-50 rounded-xl p-3 text-center">
                        <p className="text-xs text-gray-500">Tributos/Retenções</p>
                        <p className="text-xl font-bold text-amber-700">R$ {xmlPreview.valorTotalTributos.toFixed(2)}</p>
                      </div>
                    )}
                  </div>
                )}
                
                {/* Lotes */}
                {xmlPreview.lotes && xmlPreview.lotes.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold text-gray-700 mb-2">📦 Lotes ({xmlPreview.lotes.length})</p>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {xmlPreview.lotes.map((lote, idx) => (
                        <div key={idx} className="bg-gray-50 rounded-lg p-3 text-sm border border-gray-100">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-gray-800">Lote: {lote.numeroLote}</p>
                              <p className="text-xs text-gray-500">Protocolo: {lote.numeroProtocolo}</p>
                              <p className="text-xs text-gray-400 mt-1">{lote.totalGuias} guias</p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-semibold text-emerald-600">R$ {lote.valorLiberado?.toFixed(2)}</p>
                              {lote.valorGlosa > 0 && (
                                <p className="text-xs text-rose-600">Glosa: R$ {lote.valorGlosa.toFixed(2)}</p>
                              )}
                              <p className="text-xs text-gray-400">{formatarData(lote.dataPagamento)}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              
              {/* Lista de Guias */}
              {xmlPreview.guias && xmlPreview.guias.length > 0 && (
                <div className="p-5">
                  <h4 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
                    <List className="w-5 h-5 text-sky-600" />
                    Guias ({xmlPreview.guias.length})
                  </h4>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {xmlPreview.guias.slice(0, 10).map((guia, idx) => (
                      <div key={idx} className="border border-gray-100 rounded-xl p-4 hover:bg-gray-50 transition">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-gray-900">{guia.numeroGuia}</p>
                            {guia.numeroLote && (
                              <p className="text-xs text-gray-500">Lote: {guia.numeroLote}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-emerald-600">R$ {guia.valorTotal.toFixed(2)}</p>
                            {guia.valorGlosa > 0 && (
                              <p className="text-xs text-rose-600">Glosa: R$ {guia.valorGlosa.toFixed(2)}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    {xmlPreview.guias.length > 10 && (
                      <p className="text-center text-sm text-gray-400 py-2">+ {xmlPreview.guias.length - 10} guias adicionais</p>
                    )}
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
              <button onClick={() => setShowPreview(false)} className="px-5 py-2.5 border border-gray-200 rounded-xl hover:bg-white text-gray-700 transition font-medium">
                Fechar
              </button>
              <button 
                onClick={() => {
                  setShowPreview(false);
                  if (arquivo && !uploaded) {
                    const form = document.querySelector('form');
                    if (form) {
                      const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
                      form.dispatchEvent(submitEvent);
                    }
                  }
                }}
                className="px-6 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium"
              >
                <CheckCircle className="w-4 h-4 inline mr-2" />
                Processar Agora
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes scaleIn {
          from { 
            opacity: 0;
            transform: scale(0.95);
          }
          to { 
            opacity: 1;
            transform: scale(1);
          }
        }
        
        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out;
        }
        
        .animate-scaleIn {
          animation: scaleIn 0.2s ease-out;
        }
      `}</style>
    </div>
  );
}
