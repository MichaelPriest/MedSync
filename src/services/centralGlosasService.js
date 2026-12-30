import { supabase } from '../lib/supabase/client'
import { restringirCentralGlosas, unidadesAutorizadasCentral } from '../lib/operacao/escopoCentralGlosas.js'

// Fonte compartilhada pela Conciliação e Clínica. Não copia nem grava registros.
export async function carregarCentralGlosas({ tenantId, unidadeId = null, unidades = null, conferirUnidade = false, ativo = () => true, client = supabase }) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  let autorizadas = null
  if (conferirUnidade) {
    autorizadas = await unidadesAutorizadasCentral({
      unidadeId, unidades,
      consultar: async id => {
        const { data, error } = await client.rpc('usuario_tem_acesso_unidade', { unidade_id_param: id })
        if (error) throw error
        return data === true
      },
    })
    if (!autorizadas.length || !ativo()) return { glosas: [], recursos: [], conciliacoes: [] }
  }
  const paginar = async (tabela, campos) => {
    const rows = []
    const pageSize = 500
    for (let offset = 0; ; offset += pageSize) {
      if (!ativo()) return []
      let query = client.from(tabela).select(campos).eq('tenant_id', tenantId)
      if (autorizadas) query = query.in('unidade_id', autorizadas)
      else if (unidadeId) query = query.eq('unidade_id', unidadeId)
      const { data, error } = await query.order('id').range(offset, offset + pageSize - 1)
      if (error) throw error
      rows.push(...(data || []))
      if ((data || []).length < pageSize) return rows
    }
  }
  const campos = 'id,tenant_id,unidade_id,numero_lote,protocolo,data_competencia,valor_cobrado,valor_glosa,valor_glosa_aceito,unidades(nome),convenios(nome)'
  const [glosas, recursos, conciliacoes] = await Promise.all([
    paginar('glosas','*'),
    paginar('recursos','*'),
    paginar('conciliacoes', conferirUnidade ? campos + ',clinica_lote_id:metadata->>clinica_lote_id' : campos),
  ])
  const dados = { glosas, recursos, conciliacoes }
  return conferirUnidade ? restringirCentralGlosas(dados, tenantId, autorizadas) : dados
}
