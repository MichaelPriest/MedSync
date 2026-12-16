import { explainTissWebserviceError } from '../lib/tissWebserviceErrors.js'

const asObject = (value) => value && typeof value === 'object' && !Array.isArray(value) ? value : {}
const asArray = (value) => Array.isArray(value) ? value : []
const asNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : 0

export const TISS_STATUS_HUMAN_LABELS = Object.freeze({
  pendente: 'Aguardando análise',
  processando: 'Processando agora',
  processado: 'Aplicado com sucesso',
  ignorado: 'Arquivado',
  erro: 'Precisa de atenção',
})

export const formatCurrencyTiss = (value) => asNumber(value).toLocaleString('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const nextActionForWebserviceError = (code) => ({
  CERTIFICADO_NAO_CONFIGURADO: 'Abra Configurações > Integração, cadastre o certificado cliente e confirme a habilitação dele com a operadora antes de reativar a sincronização.',
  CERTIFICADO_INVALIDO: 'Revise arquivo, senha, validade e cadeia do certificado. Se a operadora usa mTLS, confirme também que o certificado está habilitado no WebService.',
  CONEXAO_RESETADA: 'Confira certificado/TLS e disponibilidade do serviço da operadora. Não altere dados financeiros nem códigos de prestador apenas por causa deste erro de transporte.',
  FALHA_TLS: 'Revise certificado cliente, senha, validade e cadeia TLS. Depois repita um teste somente de leitura.',
  FALHA_DNS: 'Revise o domínio/endpoint configurado e a disponibilidade do WebService antes de alterar credenciais.',
  AMBIENTE_INCONSISTENTE: 'Confira se a integração está em homologação ou produção e mantenha todos os endpoints no mesmo ambiente.',
  REMETENTE_INVALIDO: 'Confira o código/CNPJ do prestador usado no cabeçalho TISS e o vínculo correto do protocolo. Em caso de múltiplos códigos, não escolha por aproximação.',
  DESTINATARIO_INVALIDO: 'Confira o registro ANS e o endpoint da operadora antes de repetir o teste.',
  LOGIN_INVALIDO: 'Revise login, chave de transmissão ou outra credencial cadastrada e confirme que ela está habilitada para o ambiente selecionado.',
  PROTOCOLO_NAO_LOCALIZADO: 'Confira número do protocolo, código do prestador e ambiente. Um protocolo de produção não deve ser consultado em homologação.',
  IDENTIDADE_AMBIGUA: 'Selecione ou corrija a identidade do prestador vinculada à guia/lote. O MedSync não fará escolha automática quando houver mais de uma possibilidade.',
  VERSAO_TISS_INVALIDA: 'Confira a versão TISS homologada para a operadora e o endpoint correspondente antes de repetir o teste.',
  SCHEMA_TISS_INVALIDO: 'Revise o layout XML, versão TISS e campos obrigatórios do serviço antes de reenviar.',
  ENDPOINT_NAO_ENCONTRADO: 'Revise o endpoint, a versão TISS e o ambiente configurado. Não altere o financeiro por causa desta falha técnica.',
  TIMEOUT_WEBSERVICE: 'Tente novamente mais tarde. Se persistir, valide a disponibilidade do WebService com a operadora.',
  LIMITE_REQUISICOES: 'Aguarde antes de repetir a chamada; não aumente a frequência de sincronização para contornar o limite.',
  TRANSPORTE_TISS: 'Confira endpoint, TLS/certificado e disponibilidade da operadora e repita um teste somente de leitura.',
  REQUISICAO_TISS_RECUSADA: 'Abra os detalhes técnicos e revise os parâmetros TISS enviados. Nenhum valor financeiro deve ser corrigido por suposição.',
  ERRO_INTERNO_MEDSYNC: 'Revise o detalhe técnico/log da integração antes de alterar a configuração da operadora.',
  EDGE_FUNCTION_HTTP_ERROR: 'Repita o teste após conferir configuração e logs. Se o backend devolver um detalhe mais específico, ele será exibido aqui automaticamente.',
}[code] || 'Abra os detalhes técnicos, revise a configuração do WebService e repita um teste somente de leitura.')

const friendlyFailure = (message = '') => {
  const text = String(message || '').trim()
  if (!text) {
    return {
      summary: 'O retorno foi recebido, mas não pôde ser aplicado automaticamente.',
      nextAction: 'Abra a mensagem para conferir os dados recebidos e tentar novamente.',
    }
  }

  if (/não foi possível localizar uma conciliação única/i.test(text)) {
    return {
      summary: 'A operadora respondeu, mas o sistema não encontrou uma única conciliação segura para receber esses dados.',
      nextAction: 'Confira lote, protocolo, operadora e unidade. O sistema não fará vínculo por aproximação.',
    }
  }
  if (/ambígu|mais de uma concilia/i.test(text)) {
    return {
      summary: 'Foram encontradas duas ou mais conciliações possíveis para o mesmo retorno.',
      nextAction: 'Revise lote, protocolo e unidade antes de reprocessar. Nenhum valor foi alterado automaticamente.',
    }
  }
  if (/sem número de protocolo/i.test(text)) {
    return {
      summary: 'A resposta da operadora não trouxe o protocolo necessário para identificar o recurso com segurança.',
      nextAction: 'Confira o XML original e o protocolo cadastrado no recurso antes de reprocessar.',
    }
  }
  if (/Tipo de retorno TISS não reconhecido/i.test(text)) {
    return {
      summary: 'A resposta chegou em um envelope TISS genérico e ainda não foi classificada para processamento automático.',
      nextAction: 'A mensagem permanece preservada. Reprocesse após a classificação específica do demonstrativo.',
    }
  }
  if (/unidade/i.test(text) && /não foi possível|mais de uma|associad/i.test(text)) {
    return {
      summary: 'O sistema não conseguiu determinar uma única unidade para este retorno.',
      nextAction: 'Revise o código do prestador e o vínculo do convênio com as unidades antes de reprocessar.',
    }
  }
  if (/data segura|competência/i.test(text)) {
    return {
      summary: 'O retorno não trouxe uma data suficiente para definir a competência com segurança.',
      nextAction: 'Revise a competência antes de permitir a criação automática da conciliação.',
    }
  }

  const webservice = explainTissWebserviceError(text)
  if (webservice.translated) {
    return {
      summary: webservice.message,
      nextAction: nextActionForWebserviceError(webservice.code),
      webserviceCode: webservice.code,
    }
  }

  return {
    summary: 'O retorno foi recebido, porém ocorreu uma inconsistência durante a aplicação automática.',
    nextAction: 'Abra os detalhes para revisar a informação recebida e o motivo técnico registrado.',
  }
}

const processedReading = (mensagem, application) => {
  const type = String(application.tipo || '')

  if (type === 'analise_conta') {
    if (application.valor_glosa == null || !Number.isFinite(Number(application.valor_glosa))) return {
      title: 'Análise de contas processada',
      summary: 'O retorno foi processado, mas o resumo não informa um valor consolidado de glosa.',
      nextAction: 'Confira os detalhes da análise antes de concluir que não houve glosas.',
      effect: 'Valor de glosa não informado',
    }
    const glosa = asNumber(application.valor_glosa)
    const inserted = asNumber(application.glosas_inseridas)
    return {
      title: glosa > 0 ? 'Análise recebida com glosa' : 'Análise de contas conferida',
      summary: glosa > 0
        ? `A análise da operadora foi vinculada à conciliação e registrou ${formatCurrencyTiss(glosa)} de glosa${inserted ? ` em ${inserted} item(ns)` : ''}.`
        : 'A análise da operadora foi vinculada à conciliação e não apresentou glosa financeira neste retorno.',
      nextAction: glosa > 0 ? 'Acompanhe as glosas e, quando aplicável, prepare o recurso.' : 'Nenhuma ação financeira é necessária para este retorno.',
      effect: glosa > 0 ? `Glosa atualizada: ${formatCurrencyTiss(glosa)}` : 'Sem glosa informada',
    }
  }

  if (type === 'pagamento' || type === 'pagamento_odontologico') {
    const applications = asArray(application.aplicacoes)
    if (!applications.length || !applications.some(item => item?.valor_pago_adicionado != null && Number.isFinite(Number(item.valor_pago_adicionado)))) {
      return {
        title: 'Demonstrativo processado — valor não informado',
        summary: 'O processamento foi registrado, mas não há valor de pagamento adicionado confirmado nos detalhes disponíveis.',
        nextAction: 'Confira o demonstrativo e a conciliação antes de confirmar o recebimento.',
        effect: 'Valor financeiro não informado',
      }
    }
    const totalPaid = applications.reduce((sum, item) => sum + asNumber(item?.valor_pago_adicionado), 0)
    const totalGlosa = applications.reduce((sum, item) => sum + asNumber(item?.valor_glosa_retorno), 0)
    const movements = applications.reduce((sum, item) => sum + asNumber(item?.movimentos_novos), 0)
    return {
      title: type === 'pagamento_odontologico' ? 'Pagamento odontológico aplicado' : 'Pagamento aplicado à conciliação',
      summary: `O demonstrativo foi processado em ${applications.length} conciliação(ões). ${movements} movimento(s) novo(s) adicionaram ${formatCurrencyTiss(totalPaid)} ao recebido${totalGlosa > 0 ? `, com ${formatCurrencyTiss(totalGlosa)} de glosa informada` : ''}.`,
      nextAction: totalGlosa > 0 ? 'Confira as glosas remanescentes e os recursos relacionados.' : 'Confira o recebimento e a baixa financeira da conciliação.',
      effect: `Pagamento adicionado: ${formatCurrencyTiss(totalPaid)}`,
    }
  }

  if (type === 'recurso_glosa') {
    const deferred = asNumber(application.valor_deferido)
    const denied = asNumber(application.valor_indeferido)
    const status = String(application.status || '').trim()
    return {
      title: 'Retorno do recurso atualizado',
      summary: `A resposta da operadora foi aplicada ao recurso${status ? ` com status ${status}` : ''}. Deferido: ${formatCurrencyTiss(deferred)} · Indeferido: ${formatCurrencyTiss(denied)}.`,
      nextAction: status === 'protocolado' ? 'Aguarde a análise final da operadora.' : 'Confira o resultado do recurso e os valores finais da conciliação.',
      effect: `Deferido ${formatCurrencyTiss(deferred)} · Indeferido ${formatCurrencyTiss(denied)}`,
    }
  }

  if (type === 'situacao_demonstrativo') {
    const label = String(application.status_label || application.status || 'Atualizado')
    return {
      title: 'Situação do demonstrativo atualizada',
      summary: `A operadora informou a situação “${label}” para o demonstrativo consultado.`,
      nextAction: application.vinculado === false ? 'Revise o vínculo com a conciliação se esse retorno precisar impactar o financeiro.' : 'Nenhuma ação é necessária enquanto a situação permanecer válida.',
      effect: label,
    }
  }

  return {
    title: 'Retorno processado',
    summary: 'O processamento foi registrado. Isso não confirma uma alteração financeira.',
    nextAction: 'Abra a conciliação vinculada para conferir o resultado.',
    effect: 'Processamento concluído',
  }
}

export function obterLeituraHumanaTiss(mensagem = {}) {
  const metadata = asObject(mensagem.metadata)
  const application = asObject(metadata.aplicacao)
  const auto = asObject(metadata.auto_conciliacao)
  const review = asArray(auto.revisao)
  const status = String(mensagem.status_processamento || 'pendente')
  const expectedType = String(metadata.tipo_esperado || mensagem.tipo_mensagem || '')
  const technicalDetail = String(mensagem.erro_processamento || review[0]?.motivo || '').trim()

  const diagnostic = asObject(metadata.diagnostico_retorno)
  const tags = asArray(diagnostic.tags)
  const headerOnly = diagnostic.raiz === 'demonstrativoRetornoWS' && tags.includes('cabecalho') && tags.includes('hash')
    && tags.every(tag => ['demonstrativoRetornoWS','cabecalho','identificacaoTransacao','tipoTransacao','sequencialTransacao','dataRegistroTransacao','horaRegistroTransacao','origem','registroANS','destino','identificacaoPrestador','codigoPrestadorNaOperadora','Padrao','hash'].includes(tag))
    && ['DEMONSTRATIVO_PAGAMENTO','DEMONSTRATIVO_ANALISE_CONTA'].includes(diagnostic.tipo_transacao)
    && Number(metadata.http_status) === 200
  if (status === 'erro' && (metadata.classificacao_retorno === 'retorno_sem_demonstrativo' || (headerOnly && /XSD/i.test(technicalDetail) && /hash/i.test(technicalDetail) && /demonstrativoRetorno/i.test(technicalDetail)))) {
    return {
      title: 'Operadora respondeu sem demonstrativo',
      summary: 'A operadora respondeu à consulta, mas não enviou o documento solicitado. Isso não confirma ausência de pagamentos ou glosas.',
      nextAction: 'Faça uma nova consulta mais tarde. Se persistir, confirme a disponibilidade do demonstrativo com a operadora.',
      tone: 'warning', nextActionTone: 'amber', technicalDetail, expectedType,
      effect: 'Nenhuma atualização financeira realizada neste retorno',
    }
  }

  if (status === 'processado') {
    return {
      ...processedReading(mensagem, application),
      tone: 'success',
      nextActionTone: 'emerald',
      technicalDetail,
      expectedType,
    }
  }

  if (status === 'erro') {
    const friendly = friendlyFailure(technicalDetail)
    return {
      title: 'Retorno recebido — precisa de revisão',
      ...friendly,
      tone: 'danger',
      nextActionTone: 'red',
      technicalDetail,
      expectedType,
      effect: 'Nenhuma alteração automática confirmada',
    }
  }

  if (status === 'processando') {
    return {
      title: 'Retorno em processamento',
      summary: 'O sistema está validando o XML e procurando o vínculo seguro com a conciliação.',
      nextAction: 'Aguarde a conclusão. Não é necessário processar novamente enquanto esta etapa estiver ativa.',
      tone: 'info',
      nextActionTone: 'blue',
      technicalDetail,
      expectedType,
      effect: 'Processamento em andamento',
    }
  }

  if (status === 'ignorado') {
    return {
      title: 'Mensagem arquivada sem aplicação financeira',
      summary: 'O XML permanece preservado para auditoria, mas não está participando do fluxo automático.',
      nextAction: 'Reative e processe somente se este retorno realmente precisar ser aplicado.',
      tone: 'neutral',
      nextActionTone: 'gray',
      technicalDetail,
      expectedType,
      effect: 'Sem alteração financeira',
    }
  }

  if (review.length) {
    const friendly = friendlyFailure(technicalDetail)
    return {
      title: 'Retorno recebido — aguardando vínculo seguro',
      ...friendly,
      tone: 'warning',
      nextActionTone: 'amber',
      technicalDetail,
      expectedType,
      effect: 'Ainda não aplicado',
    }
  }

  return {
    title: 'Retorno recebido e aguardando processamento',
    summary: 'A mensagem foi registrada com segurança e ainda não foi aplicada à conciliação.',
    nextAction: 'O processamento automático seguirá quando houver dados suficientes para um vínculo único.',
    tone: 'warning',
    nextActionTone: 'amber',
    technicalDetail,
    expectedType,
    effect: 'Ainda não aplicado',
  }
}
