// O catálogo TUSS 38 fornece o motivo padrão; a descrição do procedimento
// é informação clínica/faturamento distinta, jamais um motivo de glosa.
export function resolveTissGlosaMotivo(item, descricaoCatalogo = '') {
  const codigo = String(item?.codigo_glosa || '').trim()
  const catalogo = String(descricaoCatalogo || '').trim()
  const xml = String(item?.descricao_glosa || '').trim()
  const procedimento = String(item?.descricao_procedimento || '').trim()
  const motivo = catalogo || (xml && xml.toLowerCase() !== procedimento.toLowerCase() ? xml : '') ||
    (codigo ? `Glosa TISS ${codigo}` : 'Glosa informada no demonstrativo TISS')
  return { motivo, descricaoCatalogo: catalogo, descricaoProcedimento: procedimento }
}
