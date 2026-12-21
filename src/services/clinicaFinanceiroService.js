import { carregarCicloFinanceiroClinica } from './clinicaCicloFinanceiroService'

/**
 * Financeiro da Clínica usa as estruturas financeiras oficiais do MedSync.
 *
 * Fontes autoritativas:
 * - conciliacoes: cobrança, recebimento, tributos e situação financeira;
 * - guias_tiss: detalhamento financeiro por guia;
 * - glosas: glosas;
 * - recursos: recursos de glosa.
 *
 * As antigas tabelas clinica_financeiro_titulos / clinica_financeiro_movimentos
 * permanecem somente como legado histórico e não são usadas por este runtime.
 */
export async function carregarFinanceiroClinica({ tenantId, unidadeId = null }) {
  if (!tenantId) {
    return {
      cicloConvenios: {
        guiasClinica: [],
        guiasConciliacao: [],
        conciliacoes: [],
        glosas: [],
        recursos: [],
      },
    }
  }

  const cicloConvenios = await carregarCicloFinanceiroClinica({ tenantId, unidadeId })
  return { cicloConvenios }
}
