const normalize = (value = '') => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim()

const firstHttpStatus = (value = '') => {
  const match = String(value || '').match(/\bHTTP\s*(\d{3})\b/i)
  return match ? Number(match[1]) : null
}

const rule = (code, title, message, test) => ({ code, title, message, test })

const RULES = [
  rule(
    'ORIZON_REMETENTE_INVALIDO',
    'Prestador não habilitado no Orizon/Fature',
    'A Orizon recebeu a chamada, mas não conseguiu validar a elegibilidade do prestador/remetente para este serviço ou protocolo no Fature. Confirme se o protocolo pertence ao mesmo código do prestador e se o Login Web Services está habilitado no Fature. Não altere login ou Chave de Transmissão apenas por este fault.',
    (text) => /orizon/.test(text) && /remetenteinvalido|remetente invalido/.test(text),
  ),
  rule(
    'REMETENTE_INVALIDO',
    'Prestador não reconhecido',
    'O WebService foi alcançado, mas não reconheceu o prestador/remetente. Confira CNPJ, código do prestador na operadora e a identidade usada no cabeçalho TISS.',
    (text) => /remetenteinvalido|remetente invalido/.test(text),
  ),
  rule(
    'DESTINATARIO_INVALIDO',
    'Operadora não reconhecida',
    'O WebService recebeu a chamada, mas não reconheceu o destinatário. Confira o registro ANS da operadora e o endpoint configurado para este convênio.',
    (text) => /destinatarioinvalido|destinatario invalido/.test(text),
  ),
  rule(
    'LOGIN_INVALIDO',
    'Credencial recusada',
    'O WebService recusou a autenticação. Confira login, senha/chave de transmissão, API Key ou credencial cadastrada para esta operadora.',
    (text, status) => [401, 403].includes(status) || /logininvalido|login invalido|unauthorized|forbidden|nao autorizado|credencial.*inval|autenticacao.*inval/.test(text),
  ),
  rule(
    'CERTIFICADO_NAO_CONFIGURADO',
    'Certificado cliente ainda não configurado',
    'A integração exige certificado digital cliente, mas ele ainda não está configurado para esta operadora. Cadastre o certificado e confirme a habilitação dele junto à operadora antes de reativar a sincronização.',
    (text) => /certificado.*nao configur|certificado.*ausente|aguardando_configuracao|mtls.*nao configur/.test(text),
  ),
  rule(
    'CONEXAO_RESETADA',
    'Operadora encerrou a conexão',
    'A conexão HTTPS foi iniciada, mas a ponta remota a encerrou antes de devolver uma resposta TISS. Isso costuma indicar TLS/certificado cliente não aceito, serviço indisponível ou bloqueio de rede na operadora.',
    (text) => /connection reset by peer|econnreset|os error 104|conexao.*reset|conexao.*redefin/.test(text),
  ),
  rule(
    'FALHA_DNS',
    'Endereço da operadora não pôde ser resolvido',
    'O servidor não conseguiu resolver o endereço do WebService. Confira o domínio configurado e a disponibilidade de DNS antes de alterar credenciais ou dados TISS.',
    (text) => /getaddrinfo|enotfound|name or service not known|could not resolve host|falha.*dns|dns.*falh/.test(text),
  ),
  rule(
    'FALHA_TLS',
    'Falha na conexão segura TLS',
    'A negociação HTTPS/TLS não foi concluída. Confira certificado cliente, cadeia do certificado, validade, senha e exigências de mTLS da operadora.',
    (text) => /tls|ssl|handshake|unknown ca|certificate verify|bad certificate/.test(text),
  ),
  rule(
    'CERTIFICADO_INVALIDO',
    'Certificado não aceito',
    'O certificado digital não pôde ser utilizado ou foi recusado. Confira arquivo, senha, validade e se a operadora exige mTLS para este endpoint.',
    (text) => /certificad|pkcs|pfx|p12|private key|chave privada|mtls/.test(text),
  ),
  rule(
    'AMBIENTE_INCONSISTENTE',
    'Ambiente do WebService inconsistente',
    'A configuração mistura homologação e produção. Revise o ambiente selecionado e os endpoints; o MedSync não deve consultar um protocolo de produção em endereço de homologação nem o inverso.',
    (text) => /ambiente.*inconsist|homolog.*production|production.*homolog|producao.*homolog|homolog.*producao|endpoint.*ambiente/.test(text),
  ),
  rule(
    'VERSAO_TISS_INVALIDA',
    'Versão TISS incompatível',
    'A versão TISS enviada não foi aceita. Confira a versão homologada para esta operadora e o endpoint correspondente.',
    (text) => /versaoinvalida|versao invalida|versao tiss.*nao suport|tiss .*incompativ/.test(text),
  ),
  rule(
    'SCHEMA_TISS_INVALIDO',
    'Layout TISS recusado',
    'A operadora recusou a estrutura XML/TISS enviada. Confira versão, tipo da transação, campos obrigatórios e regras específicas do WebService.',
    (text) => /schemainvalido|schema invalido|xml.*inval|layout.*inval/.test(text),
  ),
  rule(
    'PROTOCOLO_NAO_LOCALIZADO',
    'Protocolo não localizado',
    'A conexão funcionou, mas a operadora não encontrou o protocolo informado. Confira o número, o prestador e o ambiente de homologação/produção.',
    (text) => /protocolo.*nao localiz|nao localizado.*protocolo/.test(text),
  ),
  rule(
    'IDENTIDADE_AMBIGUA',
    'Identidade do prestador precisa ser definida',
    'Há mais de uma identidade/código de prestador possível. Selecione o código correto; o MedSync não escolhe automaticamente em caso de ambiguidade.',
    (text) => /ambig|mais de um.*prestador|multipl.*codigo.*prestador|codigo.*prestador.*obrig/.test(text),
  ),
  rule(
    'TIMEOUT_WEBSERVICE',
    'Operadora demorou para responder',
    'O WebService não respondeu dentro do tempo limite. A configuração pode estar correta, mas o serviço da operadora está lento ou indisponível nesta tentativa.',
    (text, status) => status === 504 || /tempo limite|timeout|timed out|aborterror/.test(text),
  ),
  rule(
    'ENDPOINT_NAO_ENCONTRADO',
    'Endpoint não encontrado',
    'O endereço configurado não encontrou o serviço esperado. Confira a URL do WebService, versão TISS e ambiente de homologação/produção.',
    (text, status) => status === 404 || /endpoint.*nao encontr|url.*nao encontr/.test(text),
  ),
  rule(
    'LIMITE_REQUISICOES',
    'Muitas solicitações ao WebService',
    'A operadora limitou temporariamente as chamadas. O teste deve ser repetido depois sem alterar a configuração financeira.',
    (_text, status) => status === 429,
  ),
  rule(
    'TRANSPORTE_TISS',
    'Falha de comunicação com a operadora',
    'Não foi possível completar a comunicação HTTPS/SOAP com o WebService. Confira endpoint, DNS, TLS/certificado e disponibilidade da operadora.',
    (text, status) => [502, 503].includes(status) || /falha de transporte tiss|connection|fetch failed|service unavailable|bad gateway/.test(text),
  ),
  rule(
    'REQUISICAO_TISS_RECUSADA',
    'Solicitação TISS recusada',
    'O WebService recebeu a chamada, mas recusou os dados enviados. Confira os detalhes técnicos e os parâmetros TISS configurados para esta operadora.',
    (_text, status) => status === 422,
  ),
  rule(
    'ERRO_INTERNO_MEDSYNC',
    'Erro interno ao executar a integração',
    'A chamada não foi concluída pelo backend do MedSync. A configuração da operadora não deve ser alterada sem verificar o detalhe técnico do erro.',
    (text, status) => status === 500 || /erro interno|internal server error/.test(text),
  ),
  rule(
    'EDGE_FUNCTION_HTTP_ERROR',
    'A integração respondeu com erro',
    'O backend do WebService recusou a solicitação, mas o detalhe original não pôde ser lido nesta tentativa. Confira endpoint, credenciais, identidade do prestador e versão TISS; o detalhe técnico foi preservado abaixo.',
    (text) => /edge function returned a non-2xx status code|functionshttperror/.test(text),
  ),
]

export const explainTissWebserviceError = (input, explicitStatus = null) => {
  const technical = String(input?.message || input || '').trim() || 'Falha desconhecida no WebService.'
  const normalized = normalize(technical)
  const status = Number(explicitStatus || input?.status || firstHttpStatus(technical) || 0) || null
  const matched = RULES.find((item) => item.test(normalized, status))

  if (!matched) {
    return {
      code: status ? `HTTP_${status}` : 'ERRO_WEBSERVICE',
      title: 'Falha no WebService',
      message: technical,
      technical,
      status,
      translated: false,
    }
  }

  return {
    code: matched.code,
    title: matched.title,
    message: matched.message,
    technical,
    status,
    translated: normalize(matched.message) !== normalized,
  }
}

export const formatTissTechnicalDetail = (details) => {
  const parts = [details?.code]
  if (details?.status) parts.push(`HTTP ${details.status}`)
  const technical = String(details?.technical || '').trim()
  if (technical && normalize(technical) !== normalize(details?.message)) parts.push(technical)
  return parts.filter(Boolean).join(' · ')
}
