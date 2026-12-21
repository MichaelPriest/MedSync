// Synthetic fixture only. No real patient, TUSS/SIGTAP linkage, prices or clinical reference intervals.
const text = (id, label) => ({ id, label, type: 'text', required: true })
const entry = (id, name, specialty, workflow, fields) => ({ id, name, specialty, workflow, template: { id: 'modelo-' + id, name, version: 1, fields } })
export const DEMO_EXAMS = [
  entry('lab', 'Painel laboratorial demonstrativo', 'LIS', 'sample', [{ id: 'resultado', label: 'Resultado numérico simulado', type: 'number', required: true }, text('metodo', 'Método demonstrativo')]),
  entry('ris', 'Estudo de imagem demonstrativo', 'RIS', 'study', [text('tecnica', 'Técnica'), text('achados', 'Achados'), text('conclusao', 'Conclusão')]),
  entry('pat', 'Anatomia patológica demonstrativa', 'PATOLOGIA', 'sample', [text('macro', 'Macroscopia'), text('micro', 'Microscopia'), text('conclusao', 'Conclusão')]),
  entry('card', 'Exame cardiológico demonstrativo', 'CARDIOLOGIA', 'procedure', [text('medidas', 'Medidas'), text('conclusao', 'Conclusão')]),
  entry('graf', 'Método gráfico demonstrativo', 'METODOS_GRAFICOS', 'procedure', [text('registro', 'Registro'), text('conclusao', 'Conclusão')]),
  entry('endo', 'Endoscopia demonstrativa', 'ENDOSCOPIA', 'procedure', [text('tecnica', 'Técnica'), text('descricao', 'Descrição'), text('conclusao', 'Conclusão')]),
  entry('esp', 'Exame especializado demonstrativo', 'ESPECIALIZADOS', 'procedure', [text('descricao', 'Descrição'), text('conclusao', 'Conclusão')]),
]
export const DEMO_PAYERS = {
  PARTICULAR: { type: 'PARTICULAR', tableId: 'demo-particular' },
  CONVENIO: { type: 'CONVENIO', tableId: 'demo-convenio', contractId: 'demo-contrato' },
  SUS: { type: 'SUS', tableId: 'demo-sus' },
}
export const DEMO_MAPPINGS = DEMO_EXAMS.flatMap((exam, index) => Object.values(DEMO_PAYERS).map(payer => ({
  ...payer, examId: exam.id, from: '2026-01-01', until: null, version: 'DEMO-1',
  code: payer.type === 'SUS' ? String(index).padStart(10, '0') : payer.type === 'CONVENIO' ? String(index).padStart(8, '0') : exam.id,
  priceCents: 1000, ...(payer.type === 'SUS' ? { instrument: 'BPA-I' } : {}),
})))
