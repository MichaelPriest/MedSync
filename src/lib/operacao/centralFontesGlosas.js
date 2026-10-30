// Fontes distintas: conciliação (lote), glosa detalhada e recursos.
// Não inferir que uma base é equivalente à outra, nem lançar pagamentos.
const centavos = (v) => { const n = Number(v || 0); return Number.isFinite(n) ? Math.round(n * 100) : 0 }
const reais = (v) => Math.round(v) / 100
export function auditarFontesGlosas({ conciliacoes = [], glosas = [], recursos = [], deferidoItensConsiderado = 0 } = {}) {
  const lotes = new Map(conciliacoes.filter(c => c?.id).map(c => [c.id, c]))
  const glosasPorLote = new Map()
  let totalDetalhado = 0
  let glosasSemConcil = 0
  for (const g of glosas) {
    const valor = centavos(g?.valor)
    totalDetalhado += valor
    if (!lotes.has(g.conciliacao_id)) { glosasSemConcil += 1; continue }
    const v = glosasPorLote.get(g.conciliacao_id) || { valor: 0, qtd: 0 }
    v.valor += valor
    v.qtd += 1
    glosasPorLote.set(g.conciliacao_id, v)
  }
  let atual = 0, original = 0, deferidoLotes = 0, divergencias = 0
  let semGlosaNoLote = 0, valorSemGlosaNoLote = 0, coincidenciasOriginal = 0
  for (const c of lotes.values()) {
    const valorAtual = centavos(c.valor_glosa)
    const valorOriginal = centavos(c.valor_glosa_original)
    const detalhado = glosasPorLote.get(c.id)
    atual += valorAtual
    original += valorOriginal
    deferidoLotes += centavos(c.valor_recurso_deferido)
    if (detalhado?.qtd) {
      if (detalhado.valor !== valorAtual) divergencias++
      if (detalhado.valor === valorOriginal) coincidenciasOriginal++
      if (detalhado.valor > 0 && valorAtual === 0 && valorOriginal === 0) {
        semGlosaNoLote++
        valorSemGlosaNoLote += detalhado.valor
      }
    }
  }
  let deferidoRecursos = 0, deferidoSemGlosa = 0, recursosSemGlosa = 0
  for (const r of recursos) {
    const deferido = centavos(r.valor_deferido)
    deferidoRecursos += deferido
    if (!r.glosa_id) {
      recursosSemGlosa++
      deferidoSemGlosa += deferido
    }
  }
  return {
    glosa_atual_lotes: reais(atual),
    glosa_original_lotes: reais(original),
    glosas_detalhadas: reais(totalDetalhado),
    deferido_lotes: reais(deferidoLotes),
    deferido_recursos: reais(deferidoRecursos),
    deferido_itens_considerado: reais(centavos(deferidoItensConsiderado)),
    deferido_recursos_sem_glosa: reais(deferidoSemGlosa),
    qtd_recursos_sem_glosa: recursosSemGlosa,
    glosas_sem_conciliacao_na_consulta: glosasSemConcil,
    lotes_com_glosa_detalhada: glosasPorLote.size,
    lotes_com_divergencia: divergencias,
    lotes_detalhados_igual_original: coincidenciasOriginal,
    lotes_detalhados_sem_glosa_cabecalho: semGlosaNoLote,
    valor_detalhado_sem_glosa_cabecalho: reais(valorSemGlosaNoLote),
    total_lotes: lotes.size,
  }
}
