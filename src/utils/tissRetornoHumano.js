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

  return {
    summary: 'O retorno foi recebido, porém ocorreu uma inconsistência durante a aplicação automática.',
    nextAction: 'Abra os detalhes para revisar a informação recebida e o motivo técnico registrado.',
  }
}

const processedReading = (mensagem, application) => {
  const type = String(application.tipo || '')

  if (type === 'analise_conta') {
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
    const totalPaid = applications.reduce((sum, item) => sum + asNumber(item?.valor_pago_adicionado), 0)
    const totalGlosa = applications.reduce((sum, item) => sum + asNumber(item?.valor_glosa_retorno), 0)
    const movements = applications.reduce((sum, item) => sum + asNumber(item?.movimentos_novos), 0)
    return {
      title: type === 'pagamento_odontologico' ? 'Pagamento odontológico aplicado' : 'Pagamento aplicado à conciliação',
      summary: `O demonstrativo foi processado em ${applications.length || 1} conciliação(ões). ${movements} movimento(s) novo(s) adicionaram ${formatCurrencyTiss(totalPaid)} ao recebido${totalGlosa > 0 ? `, com ${formatCurrencyTiss(totalGlosa)} de glosa informada` : ''}.`,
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
    title: 'Retorno processado com sucesso',
    summary: 'A mensagem TISS foi validada e aplicada pelo motor de conciliação.',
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
