// Categorias aceitas por clinica_anexos_categoria_check.
// Uma condição documental antiga não vira obrigação por inferência textual.
export const CATEGORIAS_ANEXOS_AUDITORIA = {
  documento:'Documento',imagem:'Imagem',laudo:'Laudo',exame:'Exame',
  termo:'Termo',outro:'Outro',atendimento:'Atendimento',prontuario:'Prontuário',
}
export const ESCOPOS_ANEXOS_AUDITORIA = {
  atendimento:'Atendimentos vinculados à guia',
  paciente:'Cadastro do paciente (sem atendimento)',
  qualquer:'Atendimentos ou cadastro do paciente',
}
export const TIPOS_GUIA_ANEXOS_AUDITORIA = {todas:'Todas as guias',SP_SADT:'SP/SADT',CONSULTA:'Consulta'}

export function normalizarExigenciaAnexo(config) {
  if(config==null)return null
  if(typeof config!=='object'||Array.isArray(config)||
     !Object.hasOwn(CATEGORIAS_ANEXOS_AUDITORIA,config.categoria)||
     !Object.hasOwn(ESCOPOS_ANEXOS_AUDITORIA,config.escopo)||
     !Object.hasOwn(TIPOS_GUIA_ANEXOS_AUDITORIA,config.tipo_guia))
    throw new Error('Selecione categoria, origem e tipo de guia válidos.')
  const quantidade=Number(config.quantidade_minima)
  if(!Number.isInteger(quantidade)||quantidade<1||quantidade>100)throw new Error('Quantidade mínima deve ser um inteiro entre 1 e 100.')
  return {categoria:config.categoria,escopo:config.escopo,tipo_guia:config.tipo_guia,quantidade_minima:quantidade}
}

// As regras já foram selecionadas por organização, convênio, unidade e
// vigência. Presença por categoria não valida conteúdo, assinatura ou data.
export function conferirChecklistDocumental(guia,contratos,anexos) {
  const resultado=[]
  for(const contrato of contratos){
    for(const regra of contrato.regras){
      if(regra.auditoria_anexo==null)continue
      const base={contratoId:contrato.id,contrato:contrato.nome,codigo:regra.codigo,titulo:regra.titulo||regra.codigo||'Condição documental'}
      let config
      try{config=normalizarExigenciaAnexo(regra.auditoria_anexo)}catch{
        resultado.push({...base,situacao:'configuracao_invalida'});continue
      }
      if(config.tipo_guia!=='todas'&&config.tipo_guia!==guia.tipo_guia)continue
      if(!Array.isArray(anexos)){
        resultado.push({...base,...config,situacao:'inconclusivo'});continue
      }
      const encontrados=[...new Map(anexos.filter(a=>a.id&&a.categoria===config.categoria&&(a.atendimento_id===null||Boolean(a.atendimento_id))&&(
        config.escopo==='qualquer'||(config.escopo==='atendimento'&&a.atendimento_id)||
        (config.escopo==='paciente'&&a.atendimento_id===null))).map(a=>[a.id,a])).values()]
      resultado.push({...base,...config,encontrados:encontrados.length,situacao:encontrados.length>=config.quantidade_minima?'localizado':'revisar_ausencia'})
    }
  }
  return resultado
}
