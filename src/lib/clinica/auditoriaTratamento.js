export const SITUACOES_TRATAMENTO={pendente:'Pendente',em_tratamento:'Em tratamento',aguardando:'Aguardando retorno',revisado:'Revisado'}
export function validarTratamentoAuditoria({situacao,responsavelId,justificativa}){
  if(!Object.hasOwn(SITUACOES_TRATAMENTO,situacao))throw new Error('Selecione uma situação válida.')
  const nota=String(justificativa??'').trim()
  if(nota.length<3||nota.length>500)throw new Error('Informe uma justificativa de 3 a 500 caracteres.')
  if(situacao!=='pendente'&&!responsavelId)throw new Error('Selecione um responsável.')
  return {situacao,responsavelId:responsavelId||null,justificativa:nota}
}
export function situacaoTratamentoAuditoria(registro){
  if(!registro?.tratamentoConsultado)return 'indisponivel'
  const situacao=registro.tratamento?.situacao
  return situacao&&Object.hasOwn(SITUACOES_TRATAMENTO,situacao)?situacao:'pendente'
}
export const rotuloTratamentoAuditoria = registro => SITUACOES_TRATAMENTO[situacaoTratamentoAuditoria(registro)]||'Não consultado'
