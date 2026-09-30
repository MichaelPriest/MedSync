export const TISS_UNIDADES_MEDIDA = [
  ['001','Ampola'],['002','Bilhões de Unidades Internacionais'],['003','Bisnaga'],
  ['004','Bolsa'],['005','Caixa'],['006','Cápsula'],['007','Carpule'],
  ['008','Comprimido'],['009','Dose'],['010','Drágea'],['011','Envelope'],
  ['012','Flaconete'],['013','Frasco'],['014','Frasco ampola'],['015','Galão'],
  ['016','Glóbulo'],['017','Gotas'],['018','Grama'],['019','Litro'],
  ['020','Microgramas'],['021','Milhões de Unidades Internacionais'],
  ['022','Miligrama'],['023','Mililitro'],['024','Óvulo'],['025','Pastilha'],
  ['026','Lata'],['027','Pérola'],['028','Pílula'],['029','Pote'],
  ['030','Quilograma'],['031','Seringa'],['032','Supositório'],['033','Tablete'],
  ['034','Tubete'],['035','Tubo'],['036','Unidade'],['037','Unidade Internacional'],
  ['038','Centímetro'],['039','Conjunto'],['040','Kit'],['041','Maço'],
  ['042','Metro'],['043','Pacote'],['044','Peça'],['045','Rolo'],['046','Gray'],
  ['047','Centgray'],['048','Par'],['049','Adesivo transdérmico'],
  ['050','Comprimido efervescente'],['051','Comprimido mastigável'],['052','Sachê'],
  ['053','Metro'],['054','Metro quadrado'],['055','Metro cúbico'],
  ['056','MG/peso'],['057','MG/m²'],['058','Caloria'],['059','UI/m²'],
  ['060','UI/ml'],['061','cm³'],
].map(([value,label]) => ({ value, label: `${value} · ${label}` }))

export const TISS_CODIGOS_DESPESA = {
  gases: { codigo: '01', label: 'Gases medicinais' },
  medicamento: { codigo: '02', label: 'Medicamentos' },
  material: { codigo: '03', label: 'Materiais' },
  diaria: { codigo: '05', label: 'Diárias' },
  taxa: { codigo: '07', label: 'Taxas e aluguéis' },
  taxa_aluguel: { codigo: '07', label: 'Taxas e aluguéis' },
  opme: { codigo: '08', label: 'OPME' },
}


export const TISS_OUTRAS_DESPESAS_CATEGORIAS = [
  { value: 'taxa_aluguel', label: 'Taxas e aluguéis', tabelaTuss: 18, codigoDespesa: '07' },
  { value: 'diaria', label: 'Diárias', tabelaTuss: 18, codigoDespesa: '05' },
  { value: 'gases', label: 'Gases medicinais', tabelaTuss: 18, codigoDespesa: '01' },
  { value: 'material', label: 'Materiais', tabelaTuss: 19, codigoDespesa: '03' },
  { value: 'opme', label: 'OPME', tabelaTuss: 19, codigoDespesa: '08' },
  { value: 'medicamento', label: 'Medicamentos', tabelaTuss: 20, codigoDespesa: '02' },
]
