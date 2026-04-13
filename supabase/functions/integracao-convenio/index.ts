import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

interface RequestPayload {
  acao: 'enviar_lote' | 'consultar_status_protocolo' | 'consultar_status_autorizacao' | 
         'verificar_elegibilidade' | 'enviar_recurso_glosa' | 'consultar_status_recurso';
  conciliacao_id?: string;
  convenio_id?: string;
  xml_content?: string;
  numero_protocolo?: string;
  numero_guia_prestador?: string;
  numero_carteira?: string;
  registro_ans?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const payload: RequestPayload = await req.json();
    const { acao, conciliacao_id, convenio_id, xml_content, numero_protocolo, 
            numero_guia_prestador, numero_carteira, registro_ans } = payload;

    let result;

    switch (acao) {
      case 'enviar_lote':
        result = await enviarLoteGuias(supabaseClient, conciliacao_id!, convenio_id!, xml_content!);
        break;
      case 'consultar_status_protocolo':
        result = await consultarStatusProtocolo(supabaseClient, convenio_id!, numero_protocolo!);
        break;
      case 'consultar_status_autorizacao':
        result = await consultarStatusAutorizacao(supabaseClient, convenio_id!, numero_guia_prestador!, registro_ans!);
        break;
      case 'verificar_elegibilidade':
        result = await verificarElegibilidade(supabaseClient, convenio_id!, numero_carteira!);
        break;
      case 'enviar_recurso_glosa':
        result = await enviarRecursoGlosa(supabaseClient, conciliacao_id!, convenio_id!, xml_content!);
        break;
      case 'consultar_status_recurso':
        result = await consultarStatusRecurso(supabaseClient, convenio_id!, numero_protocolo!);
        break;
      default:
        throw new Error(`Ação desconhecida: ${acao}`);
    }

    return new Response(
      JSON.stringify({ success: true, data: result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Erro:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

// 1. Envio de Lote de Guias
async function enviarLoteGuias(supabaseClient: any, conciliacaoId: string, convenioId: string, xmlContent: string) {
  const config = await buscarConfiguracaoConvenio(supabaseClient, convenioId);
  
  // Construir SOAP Envelope para envio de lote
  const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
               xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas">
  <soap:Header/>
  <soap:Body>
    <tiss:loteGuiasWS>
      ${xmlContent}
    </tiss:loteGuiasWS>
  </soap:Body>
</soap:Envelope>`;

  const response = await fetch(config.api_url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': '',
      ...buildAuthHeaders(config)
    },
    body: soapEnvelope
  });

  const responseText = await response.text();
  
  // Extrair protocolo da resposta
  const protocoloMatch = responseText.match(/<numeroProtocolo>(.*?)<\/numeroProtocolo>/);
  const protocolo = protocoloMatch ? protocoloMatch[1] : '';
  
  // Atualizar conciliação com protocolo
  await supabaseClient
    .from('conciliacoes')
    .update({ 
      protocolo: protocolo,
      status: 'aguardando_processamento',
      updated_at: new Date()
    })
    .eq('id', conciliacaoId);

  // Registrar log
  await registrarLog(supabaseClient, convenioId, 'ENVIO_LOTE_GUIAS', config.api_url, soapEnvelope, responseText, response.status, true);

  return { protocolo, resposta: responseText };
}

// 2. Consultar Status do Protocolo
async function consultarStatusProtocolo(supabaseClient: any, convenioId: string, numeroProtocolo: string) {
  const config = await buscarConfiguracaoConvenio(supabaseClient, convenioId);
  
  const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
               xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas">
  <soap:Header/>
  <soap:Body>
    <tiss:solicitacaoStatusProtocoloWS>
      <tiss:cabecalho>
        <tiss:identificacaoTransacao>
          <tiss:tipoTransacao>SOLIC_STATUS_PROTOCOLO</tiss:tipoTransacao>
          <tiss:sequencialTransacao>${Date.now()}</tiss:sequencialTransacao>
          <tiss:dataRegistroTransacao>${new Date().toISOString().split('T')[0]}</tiss:dataRegistroTransacao>
          <tiss:horaRegistroTransacao>${new Date().toTimeString().slice(0,8)}</tiss:horaRegistroTransacao>
        </tiss:identificacaoTransacao>
        <tiss:origem>
          <tiss:identificacaoPrestador>
            <tiss:CNPJ>${config.cnpj_prestador}</tiss:CNPJ>
          </tiss:identificacaoPrestador>
        </tiss:origem>
        <tiss:destino>
          <tiss:registroANS>${config.registro_ans}</tiss:registroANS>
        </tiss:destino>
        <tiss:Padrao>4.02.00</tiss:Padrao>
      </tiss:cabecalho>
      <tiss:solicitacaoStatusProtocolo>
        <tiss:numeroProtocolo>${numeroProtocolo}</tiss:numeroProtocolo>
      </tiss:solicitacaoStatusProtocolo>
    </tiss:solicitacaoStatusProtocoloWS>
  </soap:Body>
</soap:Envelope>`;

  const response = await fetch(config.api_url.replace('tissLoteGuias', 'tissSolicitacaoStatusProtocolo'), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': '',
      ...buildAuthHeaders(config)
    },
    body: soapEnvelope
  });

  const responseText = await response.text();
  
  // Extrair situação
  const situacaoMatch = responseText.match(/<situacaoProtocolo>(.*?)<\/situacaoProtocolo>/s);
  const situacao = situacaoMatch ? situacaoMatch[1] : '';
  
  return { protocolo: numeroProtocolo, situacao, resposta: responseText };
}

// 3. Consultar Status de Autorização
async function consultarStatusAutorizacao(supabaseClient: any, convenioId: string, numeroGuia: string, registroANS: string) {
  const config = await buscarConfiguracaoConvenio(supabaseClient, convenioId);
  
  const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
               xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas">
  <soap:Header/>
  <soap:Body>
    <tiss:solicitacaoStatusAutorizacaoWS>
      <tiss:cabecalho>
        <tiss:identificacaoTransacao>
          <tiss:tipoTransacao>SOLICITA_STATUS_AUTORIZACAO</tiss:tipoTransacao>
          <tiss:sequencialTransacao>${Date.now()}</tiss:sequencialTransacao>
          <tiss:dataRegistroTransacao>${new Date().toISOString().split('T')[0]}</tiss:dataRegistroTransacao>
          <tiss:horaRegistroTransacao>${new Date().toTimeString().slice(0,8)}</tiss:horaRegistroTransacao>
        </tiss:identificacaoTransacao>
        <tiss:origem>
          <tiss:identificacaoPrestador>
            <tiss:CNPJ>${config.cnpj_prestador}</tiss:CNPJ>
          </tiss:identificacaoPrestador>
        </tiss:origem>
        <tiss:destino>
          <tiss:registroANS>${registroANS}</tiss:registroANS>
        </tiss:destino>
        <tiss:Padrao>4.02.00</tiss:Padrao>
      </tiss:cabecalho>
      <tiss:solicitacaoStatusAutorizacao>
        <tiss:identificacaoSolicitacao>
          <tiss:registroANS>${registroANS}</tiss:registroANS>
          <tiss:numeroGuiaPrestador>${numeroGuia}</tiss:numeroGuiaPrestador>
        </tiss:identificacaoSolicitacao>
      </tiss:solicitacaoStatusAutorizacao>
    </tiss:solicitacaoStatusAutorizacaoWS>
  </soap:Body>
</soap:Envelope>`;

  const response = await fetch(config.api_url.replace('tissLoteGuias', 'tissSolicitacaoStatusAutorizacao'), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': '',
      ...buildAuthHeaders(config)
    },
    body: soapEnvelope
  });

  const responseText = await response.text();
  
  // Extrair status da autorização
  const statusMatch = responseText.match(/<situacaoAutorizacao>(.*?)<\/situacaoAutorizacao>/s);
  const status = statusMatch ? statusMatch[1] : '';
  
  return { numeroGuia, status, resposta: responseText };
}

// 4. Verificar Elegibilidade do Beneficiário
async function verificarElegibilidade(supabaseClient: any, convenioId: string, numeroCarteira: string) {
  const config = await buscarConfiguracaoConvenio(supabaseClient, convenioId);
  
  const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
               xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas">
  <soap:Header/>
  <soap:Body>
    <tiss:pedidoElegibilidadeWS>
      <tiss:cabecalho>
        <tiss:identificacaoTransacao>
          <tiss:tipoTransacao>VERIFICA_ELEGIBILIDADE</tiss:tipoTransacao>
          <tiss:sequencialTransacao>${Date.now()}</tiss:sequencialTransacao>
          <tiss:dataRegistroTransacao>${new Date().toISOString().split('T')[0]}</tiss:dataRegistroTransacao>
          <tiss:horaRegistroTransacao>${new Date().toTimeString().slice(0,8)}</tiss:horaRegistroTransacao>
        </tiss:identificacaoTransacao>
        <tiss:origem>
          <tiss:identificacaoPrestador>
            <tiss:CNPJ>${config.cnpj_prestador}</tiss:CNPJ>
          </tiss:identificacaoPrestador>
        </tiss:origem>
        <tiss:destino>
          <tiss:registroANS>${config.registro_ans}</tiss:registroANS>
        </tiss:destino>
        <tiss:Padrao>4.02.00</tiss:Padrao>
      </tiss:cabecalho>
      <tiss:pedidoElegibilidade>
        <tiss:numeroCarteira>${numeroCarteira}</tiss:numeroCarteira>
      </tiss:pedidoElegibilidade>
    </tiss:pedidoElegibilidadeWS>
  </soap:Body>
</soap:Envelope>`;

  const response = await fetch(config.api_url.replace('tissLoteGuias', 'tissVerificaElegibilidade'), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': '',
      ...buildAuthHeaders(config)
    },
    body: soapEnvelope
  });

  const responseText = await response.text();
  
  // Extrair resposta de elegibilidade
  const elegivelMatch = responseText.match(/<elegivel>(.*?)<\/elegivel>/);
  const elegivel = elegivelMatch ? elegivelMatch[1] === 'true' : false;
  
  return { numeroCarteira, elegivel, resposta: responseText };
}

// 5. Enviar Recurso de Glosa
async function enviarRecursoGlosa(supabaseClient: any, conciliacaoId: string, convenioId: string, xmlContent: string) {
  const config = await buscarConfiguracaoConvenio(supabaseClient, convenioId);
  
  const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
               xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas">
  <soap:Header/>
  <soap:Body>
    <tiss:loteRecursoGlosaWS>
      ${xmlContent}
    </tiss:loteRecursoGlosaWS>
  </soap:Body>
</soap:Envelope>`;

  const response = await fetch(config.api_url.replace('tissLoteGuias', 'tissRecursoGlosa'), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': '',
      ...buildAuthHeaders(config)
    },
    body: soapEnvelope
  });

  const responseText = await response.text();
  
  // Extrair protocolo do recurso
  const protocoloMatch = responseText.match(/<numeroProtocoloRecurso>(.*?)<\/numeroProtocoloRecurso>/);
  const protocolo = protocoloMatch ? protocoloMatch[1] : '';
  
  // Atualizar recurso com protocolo
  await supabaseClient
    .from('recursos')
    .update({ 
      protocolo: protocolo,
      status: 'enviado',
      updated_at: new Date()
    })
    .eq('conciliacao_id', conciliacaoId);

  return { protocolo, resposta: responseText };
}

// 6. Consultar Status do Recurso
async function consultarStatusRecurso(supabaseClient: any, convenioId: string, numeroProtocolo: string) {
  const config = await buscarConfiguracaoConvenio(supabaseClient, convenioId);
  
  const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
               xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas">
  <soap:Header/>
  <soap:Body>
    <tiss:solicitacaoStatusRecursoGlosaWS>
      <tiss:cabecalho>
        <tiss:identificacaoTransacao>
          <tiss:tipoTransacao>SOLIC_STATUS_RECURSO_GLOSA</tiss:tipoTransacao>
          <tiss:sequencialTransacao>${Date.now()}</tiss:sequencialTransacao>
          <tiss:dataRegistroTransacao>${new Date().toISOString().split('T')[0]}</tiss:dataRegistroTransacao>
          <tiss:horaRegistroTransacao>${new Date().toTimeString().slice(0,8)}</tiss:horaRegistroTransacao>
        </tiss:identificacaoTransacao>
        <tiss:origem>
          <tiss:identificacaoPrestador>
            <tiss:CNPJ>${config.cnpj_prestador}</tiss:CNPJ>
          </tiss:identificacaoPrestador>
        </tiss:origem>
        <tiss:destino>
          <tiss:registroANS>${config.registro_ans}</tiss:registroANS>
        </tiss:destino>
        <tiss:Padrao>4.02.00</tiss:Padrao>
      </tiss:cabecalho>
      <tiss:solicitacaoStatusProtocolo>
        <tiss:numeroProtocolo>${numeroProtocolo}</tiss:numeroProtocolo>
      </tiss:solicitacaoStatusProtocolo>
    </tiss:solicitacaoStatusRecursoGlosaWS>
  </soap:Body>
</soap:Envelope>`;

  const response = await fetch(config.api_url.replace('tissLoteGuias', 'tissRecursoGlosa'), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': '',
      ...buildAuthHeaders(config)
    },
    body: soapEnvelope
  });

  const responseText = await response.text();
  
  const statusMatch = responseText.match(/<situacaoRecurso>(.*?)<\/situacaoRecurso>/);
  const status = statusMatch ? statusMatch[1] : '';
  
  return { protocolo: numeroProtocolo, status, resposta: responseText };
}

// Funções auxiliares
async function buscarConfiguracaoConvenio(supabaseClient: any, convenioId: string) {
  const { data, error } = await supabaseClient
    .from('convenios_config')
    .select('*')
    .eq('convenio_id', convenioId)
    .single();
  
  if (error || !data) {
    throw new Error(`Configuração do convênio não encontrada: ${error?.message}`);
  }
  
  return data;
}

function buildAuthHeaders(config: any): Record<string, string> {
  const headers: Record<string, string> = {};
  
  if (config.auth_type === 'BASIC') {
    const credentials = btoa(`${config.login}:${config.senha}`);
    headers['Authorization'] = `Basic ${credentials}`;
  } else if (config.auth_type === 'API_KEY') {
    headers['X-API-Key'] = config.api_key;
  }
  
  return headers;
}

async function registrarLog(supabaseClient: any, convenioId: string, tipo: string, endpoint: string, 
                            request: string, response: string, statusCode: number, success: boolean) {
  await supabaseClient
    .from('integracao_logs')
    .insert({
      convenio_id: convenioId,
      tipo: tipo,
      endpoint: endpoint,
      request_body: request,
      response_body: response,
      status_code: statusCode,
      success: success,
      created_at: new Date()
    });
}