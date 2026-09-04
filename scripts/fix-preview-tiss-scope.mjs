import fs from 'node:fs'

const path = 'src/pages/app/ImportarDemonstrativo.jsx'
let source = fs.readFileSync(path, 'utf8')

const before = `    let statusFinal = 'processada';

    if (guiasError) {`
const after = `    let statusFinal = 'processada';
    let totalGlosaGuias = null;
    let totalRecursoDeferidoGuias = null;
    let totalRecursoIndeferidoGuias = null;

    if (guiasError) {`
if (!source.includes(before)) throw new Error('Âncora status/totais não encontrada')
source = source.replace(before, after)

const declarations = `      const totalGlosaGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_glosa_guia) || 0), 0).toFixed(2));
      const totalRecursoDeferidoGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_recurso_deferido) || 0), 0).toFixed(2));
      const totalRecursoIndeferidoGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_recurso_indeferido) || 0), 0).toFixed(2));`
const assignments = `      totalGlosaGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_glosa_guia) || 0), 0).toFixed(2));
      totalRecursoDeferidoGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_recurso_deferido) || 0), 0).toFixed(2));
      totalRecursoIndeferidoGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_recurso_indeferido) || 0), 0).toFixed(2));`
if (!source.includes(declarations)) throw new Error('Âncora declarações totais não encontrada')
source = source.replace(declarations, assignments)

source = source.replace(
  "valor_glosa: typeof totalGlosaGuias === 'number' ? totalGlosaGuias : valorTotalGlosa,",
  "valor_glosa: totalGlosaGuias !== null ? totalGlosaGuias : valorTotalGlosa,"
)
source = source.replace(
  "valor_recurso_deferido: typeof totalRecursoDeferidoGuias === 'number' ? totalRecursoDeferidoGuias : (Number(conciliacao.valor_recurso_deferido) || 0),",
  "valor_recurso_deferido: totalRecursoDeferidoGuias !== null ? totalRecursoDeferidoGuias : (Number(conciliacao.valor_recurso_deferido) || 0),"
)
source = source.replace(
  "valor_recurso_indeferido: typeof totalRecursoIndeferidoGuias === 'number' ? totalRecursoIndeferidoGuias : (Number(conciliacao.valor_recurso_indeferido) || 0),",
  "valor_recurso_indeferido: totalRecursoIndeferidoGuias !== null ? totalRecursoIndeferidoGuias : (Number(conciliacao.valor_recurso_indeferido) || 0),"
)

fs.writeFileSync(path, source)
console.log('Escopo dos totais TISS corrigido.')
