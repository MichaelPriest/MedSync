import { supabase } from '../lib/supabase/client'

const clean = (value) => {
  const text = String(value ?? '').trim()
  return text || null
}

const clinicError = (error) => {
  if (!error) return error
  const code = String(error.code || '')
  const message = String(error.message || '').toLowerCase()
  if (
    ['42P01', '42703', 'PGRST202', 'PGRST204', 'PGRST205'].includes(code)
    || message.includes('schema cache')
    || (message.includes('does not exist') && message.includes('clinica_'))
  ) {
    return new Error('A estrutura do prontuário ambulatorial ainda não está disponível nesta conexão. Atualize a página após a migration da Clínica ser aplicada.')
  }
  return error
}

export async function carregarProntuarioAmbulatorial({ tenantId, atendimentoId, pacienteId }) {
  if (!tenantId || !atendimentoId) {
    return {
      evolucoes: [],
      sinaisVitais: [],
      prescricoes: [],
      exames: [],
      anexos: [],
      alertas: [],
      diagnosticos: [],
      encerramento: null,
    }
  }

  const [
    evolucoes,
    sinaisVitais,
    prescricoes,
    exames,
    anexos,
    alertas,
    diagnosticos,
    encerramento,
  ] = await Promise.all([
    supabase
      .from('clinica_prontuario_evolucoes')
      .select('*,clinica_profissionais(nome,conselho,numero_conselho,uf_conselho,cbo)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('created_at', { ascending: false }),
    supabase
      .from('clinica_sinais_vitais')
      .select('*,clinica_profissionais(nome,cbo)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('aferido_em', { ascending: false }),
    supabase
      .from('clinica_prescricoes')
      .select('*,clinica_profissionais(nome,cbo),clinica_prescricao_itens(*)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('prescrita_em', { ascending: false }),
    supabase
      .from('clinica_exames')
      .select('*,clinica_profissionais:clinica_profissionais!clinica_exames_profissional_id_fkey(nome,cbo),laudador:clinica_profissionais!clinica_exames_laudado_por_profissional_id_fkey(nome,cbo,conselho,numero_conselho,uf_conselho)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('solicitado_em', { ascending: false }),
    supabase
      .from('clinica_anexos')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('created_at', { ascending: false }),
    pacienteId
      ? supabase
        .from('clinica_paciente_alertas')
        .select('*,clinica_profissionais(nome,cbo)')
        .eq('tenant_id', tenantId)
        .eq('paciente_id', pacienteId)
        .eq('ativo', true)
        .order('created_at', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from('clinica_diagnosticos')
      .select('*,clinica_profissionais(nome,cbo)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('observado_em', { ascending: false }),
    supabase
      .from('clinica_atendimento_encerramentos')
      .select('*,clinica_profissionais(nome,cbo)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .maybeSingle(),
  ])

  const results = [
    evolucoes,
    sinaisVitais,
    prescricoes,
    exames,
    anexos,
    alertas,
    diagnosticos,
    encerramento,
  ]
  const firstError = results.find((result) => result?.error)?.error
  if (firstError) throw clinicError(firstError)

  return {
    evolucoes: evolucoes.data || [],
    sinaisVitais: sinaisVitais.data || [],
    prescricoes: prescricoes.data || [],
    exames: exames.data || [],
    anexos: anexos.data || [],
    alertas: alertas.data || [],
    diagnosticos: diagnosticos.data || [],
    encerramento: encerramento.data || null,
  }
}

export async function registrarEvolucaoEstruturadaClinica({
  tenantId,
  atendimentoId,
  profissionalId = null,
  tipo = 'evolucao',
  titulo = null,
  conteudo = null,
  subjetivo = null,
  objetivo = null,
  avaliacao = null,
  plano = null,
}) {
  const campos = [conteudo, subjetivo, objetivo, avaliacao, plano].map((value) => clean(value))
  if (!campos.some(Boolean)) throw new Error('Preencha ao menos um campo do registro clínico.')

  const textoComposto = clean(conteudo) || [
    clean(subjetivo) && `S: ${clean(subjetivo)}`,
    clean(objetivo) && `O: ${clean(objetivo)}`,
    clean(avaliacao) && `A: ${clean(avaliacao)}`,
    clean(plano) && `P: ${clean(plano)}`,
  ].filter(Boolean).join('\n\n')

  const { data, error } = await supabase
    .from('clinica_prontuario_evolucoes')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      profissional_id: profissionalId || null,
      tipo,
      titulo: clean(titulo),
      conteudo: textoComposto,
      subjetivo: clean(subjetivo),
      objetivo: clean(objetivo),
      avaliacao: clean(avaliacao),
      plano: clean(plano),
      conteudo_estruturado: {
        formato: campos.slice(1).some(Boolean) ? 'SOAP' : 'texto_livre',
        versao: 1,
      },
    })
    .select('*')
    .single()

  if (error) throw clinicError(error)
  return data
}

export async function assinarEvolucaoClinica({ tenantId, evolucaoId }) {
  const { data, error } = await supabase.rpc('clinica_assinar_evolucao', {
    p_tenant_id: tenantId,
    p_evolucao_id: evolucaoId,
  })
  if (error) throw clinicError(error)
  return data
}

export async function criarAlertaPacienteClinica({
  tenantId,
  pacienteId,
  atendimentoId = null,
  profissionalId = null,
  tipo = 'assistencial',
  severidade = 'media',
  descricao,
}) {
  if (!clean(descricao)) throw new Error('Informe a descrição do alerta.')

  const { data, error } = await supabase
    .from('clinica_paciente_alertas')
    .insert({
      tenant_id: tenantId,
      paciente_id: pacienteId,
      atendimento_id: atendimentoId || null,
      profissional_id: profissionalId || null,
      tipo,
      severidade,
      descricao: clean(descricao),
    })
    .select('*')
    .single()

  if (error) throw clinicError(error)
  return data
}

export async function desativarAlertaPacienteClinica({ tenantId, alertaId }) {
  const { error } = await supabase
    .from('clinica_paciente_alertas')
    .update({
      ativo: false,
      fim_em: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId)
    .eq('id', alertaId)

  if (error) throw clinicError(error)
}

export async function criarDiagnosticoClinica({
  tenantId,
  pacienteId,
  atendimentoId,
  profissionalId = null,
  sistemaCodigo = 'CID10',
  codigo = null,
  descricao,
  tipo = 'secundario',
  status = 'suspeito',
}) {
  if (!clean(descricao)) throw new Error('Informe a descrição do diagnóstico ou hipótese.')

  const { data, error } = await supabase
    .from('clinica_diagnosticos')
    .insert({
      tenant_id: tenantId,
      paciente_id: pacienteId,
      atendimento_id: atendimentoId,
      profissional_id: profissionalId || null,
      sistema_codigo: clean(sistemaCodigo) || 'CID10',
      codigo: clean(codigo),
      descricao: clean(descricao),
      tipo,
      status,
    })
    .select('*')
    .single()

  if (error) throw clinicError(error)
  return data
}

export async function encerrarAtendimentoAmbulatorialClinica({
  tenantId,
  atendimentoId,
  desfecho,
  orientacoes,
  retornoEm = null,
  destinoEncaminhamento = null,
}) {
  const { data, error } = await supabase.rpc('clinica_encerrar_atendimento_ambulatorial', {
    p_tenant_id: tenantId,
    p_atendimento_id: atendimentoId,
    p_desfecho: desfecho,
    p_orientacoes: clean(orientacoes),
    p_retorno_em: retornoEm || null,
    p_destino_encaminhamento: clean(destinoEncaminhamento),
  })
  if (error) throw clinicError(error)
  return data
}
