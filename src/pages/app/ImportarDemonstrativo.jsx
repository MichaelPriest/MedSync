// src/pages/app/ImportarDemonstrativo.jsx
import { useState } from 'react';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../../contexts/AuthContext';
import { useTenant } from '../../contexts/TenantContext';
import { toast } from 'react-hot-toast';

export default function ImportarDemonstrativo() {
  const { user } = useAuth();
  const { tenantAtual } = useTenant();
  const [xmlContent, setXmlContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const [demonstrativo, setDemonstrativo] = useState(null);
  const [resultados, setResultados] = useState(null);

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      setXmlContent(text);
      
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(text, 'text/xml');
      
      const errorNode = xmlDoc.querySelector('parsererror');
      if (errorNode) {
        throw new Error('XML inválido. Verifique o formato do arquivo.');
      }
      
      const parsed = parseDemonstrativo(xmlDoc);
      setDemonstrativo(parsed);
      
      setStatus('idle');
      toast.success(`✅ Arquivo carregado: ${file.name} - ${parsed.lotes.length} lotes encontrados`);
    } catch (error) {
      console.error('Erro ao ler arquivo:', error);
      setStatus('error');
      toast.error(`❌ Erro ao ler o arquivo: ${error.message}`);
    }
  };

  const parseDemonstrativo = (xmlDoc) => {
    const getTextContent = (parent, tagName) => {
      const element = parent.getElementsByTagName(tagName)[0];
      return element?.textContent?.trim() || '';
    };

    const cabecalho = xmlDoc.getElementsByTagName('ans:cabecalhoDemonstrativo')[0];
    const dadosPagamento = xmlDoc.getElementsByTagName('ans:dadosPagamento')[0];
    const protocolos = xmlDoc.getElementsByTagName('ans:relacaoProtocolos');
    
    const debitosElements = xmlDoc.getElementsByTagName('ans:debitosCreditos');
    const debitos = [];
    
    for (let i = 0; i < debitosElements.length; i++) {
      const debito = debitosElements[i];
      const indicador = getTextContent(debito, 'ans:indicador');
      if (indicador === '1') {
        debitos.push({
          tipo: getTextContent(debito, 'ans:tipoDebitoCredito'),
          descricao: getTextContent(debito, 'ans:descricaoDbCr'),
          valor: parseFloat(getTextContent(debito, 'ans:valorDbCr') || '0')
        });
      }
    }
    
    const totaisBrutos = xmlDoc.getElementsByTagName('ans:totaisBrutosDemonstrativo')[0];
    const totaisLiquidos = xmlDoc.getElementsByTagName('ans:totaisLiquidosDemonstrativo')[0];
    
    const lotes = [];
    
    for (let i = 0; i < protocolos.length; i++) {
      const protocolo = protocolos[i];
      const guiasElements = protocolo.getElementsByTagName('ans:guiasDoLote');
      const guias = [];
      
      for (let j = 0; j < guiasElements.length; j++) {
        const guia = guiasElements[j];
        guias.push({
          numeroGuiaPrestador: getTextContent(guia, 'ans:numeroGuiaPrestador'),
          numeroGuiaOperadora: getTextContent(guia, 'ans:numeroGuiaOperadora'),
          senha: getTextContent(guia, 'ans:senha'),
          tipoPagamento: getTextContent(guia, 'ans:tipoPagamento'),
          valorProcessadoGuia: parseFloat(getTextContent(guia, 'ans:valorProcessadoGuia') || '0'),
          valorLiberadoGuia: parseFloat(getTextContent(guia, 'ans:valorLiberadoGuia') || '0'),
          valorGlosaGuia: parseFloat(getTextContent(guia, 'ans:valorGlosaGuia') || '0')
        });
      }
      
      lotes.push({
        dataProtocolo: getTextContent(protocolo, 'ans:dataProtocolo'),
        numeroProtocolo: getTextContent(protocolo, 'ans:numeroProtocolo'),
        numeroLote: getTextContent(protocolo, 'ans:numeroLote'),
        valorInformado: parseFloat(getTextContent(protocolo, 'ans:valorInformado') || '0'),
        valorProcessado: parseFloat(getTextContent(protocolo, 'ans:valorProcessado') || '0'),
        valorLiberado: parseFloat(getTextContent(protocolo, 'ans:valorLiberado') || '0'),
        valorGlosa: parseFloat(getTextContent(protocolo, 'ans:valorGlosa') || '0'),
        guias
      });
    }
    
    return {
      registroANS: getTextContent(cabecalho, 'ans:registroANS'),
      numeroDemonstrativo: getTextContent(cabecalho, 'ans:numeroDemonstrativo'),
      nomeOperadora: getTextContent(cabecalho, 'ans:nomeOperadora'),
      numeroCNPJ: getTextContent(cabecalho, 'ans:numeroCNPJ'),
      dataEmissao: getTextContent(cabecalho, 'ans:dataEmissao'),
      codigoPrestadorNaOperadora: getTextContent(xmlDoc, 'ans:codigoPrestadorNaOperadora'),
      dataPagamento: getTextContent(dadosPagamento, 'ans:dataPagamento'),
      formaPagamento: getTextContent(dadosPagamento, 'ans:formaPagamento'),
      banco: getTextContent(dadosPagamento, 'ans:banco'),
      nrContaCheque: getTextContent(dadosPagamento, 'ans:nrContaCheque'),
      lotes,
      debitos,
      totalInformado: parseFloat(getTextContent(totaisBrutos, 'ans:valorInformadoBruto') || '0'),
      totalProcessado: parseFloat(getTextContent(totaisBrutos, 'ans:valorProcessadoBruto') || '0'),
      totalLiberado: parseFloat(getTextContent(totaisBrutos, 'ans:valorLiberadoBruto') || '0'),
      totalGlosa: parseFloat(getTextContent(totaisBrutos, 'ans:valorGlosaBruto') || '0'),
      totalDebitos: parseFloat(getTextContent(totaisLiquidos, 'ans:totalDebitosDemonstrativo') || '0'),
      totalCreditos: parseFloat(getTextContent(totaisLiquidos, 'ans:totalCreditosdemonstrativo') || '0'),
      valorLiquido: parseFloat(getTextContent(totaisLiquidos, 'ans:valorLiberadoDemonstrativo') || '0')
    };
  };

  const getTenantId = async () => {
    if (!tenantAtual?.id) {
      throw new Error('Tenant não encontrado');
    }
    return tenantAtual.id;
  };

  const buscarOuCriarConvenio = async (tenantId, nome, cnpj, registroANS) => {
    const { data: convenio, error } = await supabase
      .from('convenios')
      .select('id')
      .eq('cnpj', cnpj)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (convenio) return convenio.id;

    const { data: newConvenio, error: insertError } = await supabase
      .from('convenios')
      .insert({
        tenant_id: tenantId,
        nome: nome,
        cnpj: cnpj,
        codigo_ans: registroANS,
        registro_ans: registroANS,
        tipo: 'operadora',
        status: 'ativo'
      })
      .select()
      .single();

    if (insertError) throw new Error(`Erro ao criar convenio: ${insertError.message}`);
    return newConvenio.id;
  };

  const buscarUnidade = async (tenantId) => {
    const { data: unidade, error } = await supabase
      .from('unidades')
      .select('id')
      .eq('tenant_id', tenantId)
      .limit(1)
      .maybeSingle();

    if (unidade) return unidade.id;

    const { data: newUnidade, error: insertError } = await supabase
      .from('unidades')
      .insert({
        tenant_id: tenantId,
        nome: 'Unidade Principal',
        status: 'ativo'
      })
      .select()
      .single();

    if (insertError) throw new Error(`Erro ao criar unidade: ${insertError.message}`);
    return newUnidade.id;
  };

  const buscarConciliacao = async (tenantId, numeroLote) => {
    const { data, error } = await supabase
      .from('conciliacoes')
      .select('id, numero_lote, status, valor_pago, valor_glosa')
      .eq('tenant_id', tenantId)
      .eq('numero_lote', `AMB/${numeroLote}`)
      .maybeSingle();

    if (error) throw new Error(`Erro ao buscar conciliação: ${error.message}`);
    return data;
  };

  const getConciliacaoMetadata = async (conciliacaoId) => {
    const { data, error } = await supabase
      .from('conciliacoes')
      .select('metadata')
      .eq('id', conciliacaoId)
      .single();

    if (error) return {};
    return data?.metadata || {};
  };

  const atualizarConciliacao = async (
    conciliacaoId,
    lote,
    demonstrativo,
    unidadeId,
    convenioId,
    userId
  ) => {
    const metadataExistente = await getConciliacaoMetadata(conciliacaoId);
    
    const updateData = {
      data_pagamento: demonstrativo.dataPagamento,
      data_processamento: new Date().toISOString().split('T')[0],
      valor_cobrado: lote.valorInformado,
      valor_pago: lote.valorLiberado,
      valor_glosa: lote.valorGlosa,
      status: 'conciliada',
      protocolo: lote.numeroProtocolo,
      observacoes: `Demonstrativo ${demonstrativo.numeroDemonstrativo} - ${demonstrativo.nomeOperadora} - Lote ${lote.numeroLote}`,
      metadata: {
        ...metadataExistente,
        demonstrativo_importado: {
          numero: demonstrativo.numeroDemonstrativo,
          data_emissao: demonstrativo.dataEmissao,
          data_pagamento: demonstrativo.dataPagamento,
          operadora: demonstrativo.nomeOperadora,
          cnpj_operadora: demonstrativo.numeroCNPJ,
          registro_ans: demonstrativo.registroANS,
          codigo_prestador: demonstrativo.codigoPrestadorNaOperadora,
          total_guias_lote: lote.guias.length,
          valor_total_liberado: lote.guias.reduce((sum, g) => sum + g.valorLiberadoGuia, 0),
          valor_total_glosa: lote.guias.reduce((sum, g) => sum + g.valorGlosaGuia, 0),
          debitos: demonstrativo.debitos,
          total_debitos: demonstrativo.totalDebitos,
          valor_liquido: demonstrativo.valorLiquido,
          forma_pagamento: demonstrativo.formaPagamento,
          banco: demonstrativo.banco,
          conta: demonstrativo.nrContaCheque,
          data_importacao: new Date().toISOString(),
          importado_por: userId
        }
      },
      updated_at: new Date().toISOString()
    };

    const { error } = await supabase
      .from('conciliacoes')
      .update(updateData)
      .eq('id', conciliacaoId);

    if (error) throw new Error(`Erro ao atualizar conciliação: ${error.message}`);
  };

  const processarGuia = async (
    tenantId,
    unidadeId,
    convenioId,
    conciliacaoId,
    numeroLote,
    guia,
    demonstrativo
  ) => {
    const { data: guiaExistente } = await supabase
      .from('guias_tiss')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('numero_guia_prestador', guia.numeroGuiaPrestador)
      .maybeSingle();

    const guiaData = {
      tenant_id: tenantId,
      unidade_id: unidadeId,
      convenio_id: convenioId,
      conciliacao_id: conciliacaoId,
      numero_lote: numeroLote,
      numero_guia_prestador: guia.numeroGuiaPrestador,
      numero_guia_operadora: guia.numeroGuiaOperadora,
      senha: guia.senha,
      valor_processado_guia: guia.valorProcessadoGuia,
      valor_liberado_guia: guia.valorLiberadoGuia,
      valor_glosa_guia: guia.valorGlosaGuia,
      status_conciliacao: 'conciliada',
      status_utilizacao: 'utilizado',
      data_utilizacao: demonstrativo.dataPagamento,
      data_pagamento: demonstrativo.dataPagamento,
      demonstrativo_pagamento: {
        numero: demonstrativo.numeroDemonstrativo,
        data: demonstrativo.dataEmissao,
        operadora: demonstrativo.nomeOperadora
      },
      updated_at: new Date().toISOString()
    };

    if (guiaExistente) {
      const { error } = await supabase
        .from('guias_tiss')
        .update(guiaData)
        .eq('id', guiaExistente.id);

      if (error) throw new Error(`Erro ao atualizar guia: ${error.message}`);
    } else {
      const { error } = await supabase
        .from('guias_tiss')
        .insert({
          ...guiaData,
          created_at: new Date().toISOString()
        });

      if (error) throw new Error(`Erro ao criar guia: ${error.message}`);
    }
  };

  const atualizarLoteFaturamento = async (
    tenantId,
    numeroLote,
    lote,
    demonstrativo,
    unidadeId,
    convenioId
  ) => {
    const { data: loteExistente } = await supabase
      .from('tiss_lotes_faturamento')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('numero_lote', numeroLote)
      .maybeSingle();

    const loteData = {
      tenant_id: tenantId,
      unidade_id: unidadeId,
      convenio_id: convenioId,
      numero_lote: numeroLote,
      competencia: lote.dataProtocolo,
      status: 'processado',
      quantidade_guias: lote.guias.length,
      valor_total: lote.valorLiberado,
      protocolo: lote.numeroProtocolo,
      data_envio: lote.dataProtocolo,
      metadata: {
        demonstrativo: {
          numero: demonstrativo.numeroDemonstrativo,
          data_pagamento: demonstrativo.dataPagamento,
          data_emissao: demonstrativo.dataEmissao,
          valor_informado: lote.valorInformado,
          valor_processado: lote.valorProcessado,
          valor_liberado: lote.valorLiberado,
          valor_glosa: lote.valorGlosa,
          operadora: demonstrativo.nomeOperadora
        }
      },
      updated_at: new Date().toISOString()
    };

    if (loteExistente) {
      const { error } = await supabase
        .from('tiss_lotes_faturamento')
        .update(loteData)
        .eq('id', loteExistente.id);

      if (error) throw new Error(`Erro ao atualizar lote de faturamento: ${error.message}`);
    } else {
      const { error } = await supabase
        .from('tiss_lotes_faturamento')
        .insert({
          ...loteData,
          created_at: new Date().toISOString()
        });

      if (error) throw new Error(`Erro ao criar lote de faturamento: ${error.message}`);
    }
  };

  const registrarDemonstrativo = async (
    tenantId,
    demonstrativo,
    unidadeId,
    convenioId,
    userId,
    xmlOriginal
  ) => {
    const totalLotes = demonstrativo.lotes.length;
    const totalGuias = demonstrativo.lotes.reduce((sum, lote) => sum + lote.guias.length, 0);

    const { error } = await supabase
      .from('demonstrativos_importados')
      .insert({
        tenant_id: tenantId,
        conciliacao_id: null,
        numero_demonstrativo: demonstrativo.numeroDemonstrativo,
        operadora: demonstrativo.nomeOperadora,
        cnpj_operadora: demonstrativo.numeroCNPJ,
        data_emissao: demonstrativo.dataEmissao,
        data_pagamento: demonstrativo.dataPagamento,
        total_lotes: totalLotes,
        total_guias: totalGuias,
        valor_total: demonstrativo.valorLiquido,
        xml_original: xmlOriginal,
        metadata: {
          registro_ans: demonstrativo.registroANS,
          codigo_prestador: demonstrativo.codigoPrestadorNaOperadora,
          forma_pagamento: demonstrativo.formaPagamento,
          banco: demonstrativo.banco,
          conta: demonstrativo.nrContaCheque,
          total_processado: demonstrativo.totalProcessado,
          total_liberado: demonstrativo.totalLiberado,
          total_glosa: demonstrativo.totalGlosa,
          total_debitos: demonstrativo.totalDebitos,
          debitos: demonstrativo.debitos,
          lotes: demonstrativo.lotes.map((l) => ({
            numero: l.numeroLote,
            protocolo: l.numeroProtocolo,
            data_protocolo: l.dataProtocolo,
            valor_informado: l.valorInformado,
            valor_processado: l.valorProcessado,
            valor_liberado: l.valorLiberado,
            valor_glosa: l.valorGlosa,
            quantidade_guias: l.guias.length
          }))
        },
        created_by: userId,
        created_at: new Date().toISOString()
      });

    if (error) throw new Error(`Erro ao registrar demonstrativo: ${error.message}`);
  };

  const salvarDemonstrativo = async () => {
    if (!demonstrativo || !user) return;

    setLoading(true);
    setStatus('processing');
    setProgress(0);
    setResultados(null);

    const resultadosProcessamento = {
      totalLotes: demonstrativo.lotes.length,
      lotesAtualizados: 0,
      guiasProcessadas: 0,
      lotesFaturamentoAtualizados: 0,
      dataPagamentoAtualizada: false,
      erros: []
    };

    try {
      const tenantId = await getTenantId();
      
      setProgress(5);
      const convenioId = await buscarOuCriarConvenio(
        tenantId,
        demonstrativo.nomeOperadora,
        demonstrativo.numeroCNPJ,
        demonstrativo.registroANS
      );

      setProgress(10);
      const unidadeId = await buscarUnidade(tenantId);

      for (let i = 0; i < demonstrativo.lotes.length; i++) {
        const lote = demonstrativo.lotes[i];
        const progressBase = 10 + (i / demonstrativo.lotes.length) * 80;
        
        try {
          const conciliacao = await buscarConciliacao(tenantId, lote.numeroLote);
          
          if (!conciliacao) {
            resultadosProcessamento.erros.push(
              `Lote ${lote.numeroLote}: Conciliação não encontrada`
            );
            continue;
          }
          
          await atualizarConciliacao(
            conciliacao.id,
            lote,
            demonstrativo,
            unidadeId,
            convenioId,
            user.id
          );
          
          resultadosProcessamento.lotesAtualizados++;
          
          await atualizarLoteFaturamento(
            tenantId,
            lote.numeroLote,
            lote,
            demonstrativo,
            unidadeId,
            convenioId
          );
          
          resultadosProcessamento.lotesFaturamentoAtualizados++;
          
          for (let j = 0; j < lote.guias.length; j++) {
            const guia = lote.guias[j];
            
            await processarGuia(
              tenantId,
              unidadeId,
              convenioId,
              conciliacao.id,
              lote.numeroLote,
              guia,
              demonstrativo
            );
            
            resultadosProcessamento.guiasProcessadas++;
          }
          
          resultadosProcessamento.dataPagamentoAtualizada = true;
          setProgress(progressBase);
          
        } catch (error) {
          resultadosProcessamento.erros.push(
            `Lote ${lote.numeroLote}: ${error.message}`
          );
        }
      }

      setProgress(95);
      await registrarDemonstrativo(
        tenantId,
        demonstrativo,
        unidadeId,
        convenioId,
        user.id,
        xmlContent
      );

      setProgress(100);
      setStatus('success');
      setResultados(resultadosProcessamento);
      
      toast.success(
        `✅ Demonstrativo importado com sucesso!\n` +
        `📅 Data de Pagamento: ${demonstrativo.dataPagamento}\n` +
        `📦 ${resultadosProcessamento.lotesAtualizados} lotes atualizados\n` +
        `📄 ${resultadosProcessamento.guiasProcessadas} guias processadas`
      );

    } catch (error) {
      console.error('Erro ao salvar demonstrativo:', error);
      setStatus('error');
      toast.error(`❌ Erro ao importar: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Importar Demonstrativo de Pagamento</h1>
        <p className="text-gray-600 mt-1">Importe arquivos XML TISS para atualizar conciliações e guias</p>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4">1. Selecionar Arquivo XML</h2>
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
          <input
            type="file"
            accept=".xml"
            onChange={handleFileUpload}
            className="hidden"
            id="xmlUpload"
          />
          <label
            htmlFor="xmlUpload"
            className="cursor-pointer inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Selecionar XML
          </label>
          <p className="mt-2 text-sm text-gray-500">Arquivo XML do Demonstrativo de Pagamento TISS (v4.02.00)</p>
        </div>
      </div>

      {demonstrativo && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">2. Preview do Demonstrativo</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-sm text-gray-500">Operadora</p>
              <p className="font-semibold">{demonstrativo.nomeOperadora}</p>
              <p className="text-sm text-gray-600">CNPJ: {demonstrativo.numeroCNPJ}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-sm text-gray-500">Demonstrativo</p>
              <p className="font-semibold">Nº {demonstrativo.numeroDemonstrativo}</p>
              <p className="text-sm text-gray-600">Emissão: {demonstrativo.dataEmissao}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-sm text-gray-500">Pagamento</p>
              <p className="font-semibold text-green-700">R$ {demonstrativo.valorLiquido.toFixed(2)}</p>
              <p className="text-sm text-gray-600">Data: {demonstrativo.dataPagamento}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-4">
            <div className="bg-green-50 p-2 rounded text-center">
              <p className="text-xs text-gray-500">Total Processado</p>
              <p className="font-bold text-green-700">R$ {demonstrativo.totalProcessado.toFixed(2)}</p>
            </div>
            <div className="bg-blue-50 p-2 rounded text-center">
              <p className="text-xs text-gray-500">Total Liberado</p>
              <p className="font-bold text-blue-700">R$ {demonstrativo.totalLiberado.toFixed(2)}</p>
            </div>
            <div className="bg-red-50 p-2 rounded text-center">
              <p className="text-xs text-gray-500">Total Glosa</p>
              <p className="font-bold text-red-700">R$ {demonstrativo.totalGlosa.toFixed(2)}</p>
            </div>
            <div className="bg-yellow-50 p-2 rounded text-center">
              <p className="text-xs text-gray-500">Total Débitos</p>
              <p className="font-bold text-yellow-700">R$ {demonstrativo.totalDebitos.toFixed(2)}</p>
            </div>
          </div>

          <div className="mt-4">
            <h3 className="font-semibold mb-2">Lotes ({demonstrativo.lotes.length})</h3>
            <div className="max-h-60 overflow-y-auto border rounded-lg">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Lote</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Protocolo</th>
                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Guias</th>
                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Valor Liberado</th>
                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {demonstrativo.lotes.map((lote, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-3 py-2 text-sm font-mono">{lote.numeroLote}</td>
                      <td className="px-3 py-2 text-sm">{lote.numeroProtocolo}</td>
                      <td className="px-3 py-2 text-sm text-right">{lote.guias.length}</td>
                      <td className="px-3 py-2 text-sm text-right font-medium">R$ {lote.valorLiberado.toFixed(2)}</td>
                      <td className="px-3 py-2 text-center">
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          lote.valorGlosa === 0 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {lote.valorGlosa === 0 ? 'Sem Glosa' : `Glosa: R$ ${lote.valorGlosa.toFixed(2)}`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {resultados && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <h3 className="font-semibold mb-2">📊 Resultado do Processamento</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-xs text-gray-500">Lotes Atualizados</p>
                  <p className="font-bold text-green-700">{resultados.lotesAtualizados}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Guias Processadas</p>
                  <p className="font-bold text-blue-700">{resultados.guiasProcessadas}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Lotes Faturamento</p>
                  <p className="font-bold text-purple-700">{resultados.lotesFaturamentoAtualizados}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Data Pagamento</p>
                  <p className="font-bold text-green-700">
                    {resultados.dataPagamentoAtualizada ? '✅ Atualizada' : '⚠️ Pendente'}
                  </p>
                </div>
              </div>
              {resultados.erros.length > 0 && (
                <div className="mt-2 max-h-32 overflow-y-auto bg-red-50 p-2 rounded">
                  {resultados.erros.map((erro, i) => (
                    <p key={i} className="text-sm text-red-600">• {erro}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="mt-6">
            <button
              onClick={salvarDemonstrativo}
              disabled={loading}
              className={`w-full py-3 px-4 rounded-lg text-white font-semibold transition-colors ${
                loading
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-green-600 hover:bg-green-700'
              }`}
            >
              {loading ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Importando... {Math.round(progress)}%
                </span>
              ) : (
                '📥 Importar Demonstrativo'
              )}
            </button>

            {loading && (
              <div className="mt-4">
                <div className="w-full bg-gray-200 rounded-full h-2.5">
                  <div
                    className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <p className="text-sm text-gray-500 mt-1 text-center">{progress}% concluído</p>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="bg-blue-50 rounded-lg p-4 text-sm text-blue-800 border border-blue-200">
        <h3 className="font-semibold mb-2">📌 Como funciona</h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>O arquivo XML deve estar no formato TISS versão 4.02.00</li>
          <li>O sistema busca a conciliação pelo número do lote (sem o prefixo "AMB/")</li>
          <li>Atualiza a conciliação com os valores do demonstrativo</li>
          <li>Atualiza a <strong>data de pagamento</strong> com a data do demonstrativo</li>
          <li>Cria ou atualiza as guias TISS associadas</li>
          <li>Atualiza os lotes de faturamento</li>
          <li>Operadoras são criadas automaticamente se não existirem</li>
        </ul>
      </div>
    </div>
  );
}
