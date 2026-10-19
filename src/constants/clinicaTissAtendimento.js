export const TISS_TIPO_ATENDIMENTO = [
  { value: '01', label: '01 · Remoção' },
  { value: '02', label: '02 · Pequena Cirurgia' },
  { value: '03', label: '03 · Outras Terapias' },
  { value: '04', label: '04 · Consulta' },
  { value: '08', label: '08 · Quimioterapia' },
  { value: '09', label: '09 · Radioterapia' },
  { value: '10', label: '10 · Terapia Renal Substitutiva (TRS)' },
  { value: '13', label: '13 · Pequeno atendimento (sutura, gesso e outros)' },
  { value: '23', label: '23 · Exame' },
]

export const TISS_INDICADOR_ACIDENTE = [
  { value: '0', label: '0 · Trabalho' },
  { value: '1', label: '1 · Trânsito' },
  { value: '2', label: '2 · Outros' },
  { value: '9', label: '9 · Não Acidente' },
]

export const TISS_TIPO_CONSULTA = [
  { value: '1', label: '1 · Primeira Consulta' },
  { value: '2', label: '2 · Retorno' },
  { value: '3', label: '3 · Pré-Natal' },
  { value: '4', label: '4 · Por Encaminhamento' },
]

export const TISS_MOTIVO_ENCERRAMENTO = [
  { value: '11', label: '11 · Alta Curado' },
  { value: '12', label: '12 · Alta Melhorado' },
  { value: '14', label: '14 · Alta a pedido' },
  { value: '15', label: '15 · Alta com previsão de retorno para acompanhamento do paciente' },
  { value: '16', label: '16 · Alta por Evasão' },
  { value: '18', label: '18 · Alta por outros motivos' },
  {
    value: '19',
    label: '19 · Alta de Paciente Agudo em Psiquiatria',
    disabled: true,
    disabledReason: 'Exclusivo de contexto hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '21',
    label: '21 · Permanência, por características próprias da doença',
    disabled: true,
    disabledReason: 'Motivo de permanência hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '22',
    label: '22 · Permanência, por intercorrência',
    disabled: true,
    disabledReason: 'Motivo de permanência hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '23',
    label: '23 · Permanência, por impossibilidade sócio-familiar',
    disabled: true,
    disabledReason: 'Motivo de permanência hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '24',
    label: '24 · Permanência, por Processo de doação de órgãos, tecidos e células - doador vivo',
    disabled: true,
    disabledReason: 'Motivo hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '25',
    label: '25 · Permanência, por Processo de doação de órgãos, tecidos e células - doador morto',
    disabled: true,
    disabledReason: 'Motivo hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '26',
    label: '26 · Permanência, por mudança de Procedimento',
    disabled: true,
    disabledReason: 'Motivo de permanência hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '27',
    label: '27 · Permanência, por reoperação',
    disabled: true,
    disabledReason: 'Motivo hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '28',
    label: '28 · Permanência, outros motivos',
    disabled: true,
    disabledReason: 'Motivo de permanência hospitalar; indisponível no MedSync Clínica.',
  },
  { value: '31', label: '31 · Transferido para outro estabelecimento' },
  {
    value: '32',
    label: '32 · Transferência para Internação Domiciliar',
    disabled: true,
    disabledReason: 'Fluxo de internação; indisponível no MedSync Clínica.',
  },
  { value: '41', label: '41 · Óbito com declaração de óbito fornecida pelo médico assistente' },
  { value: '42', label: '42 · Óbito com declaração de óbito fornecida pelo Instituto Médico Legal - IML' },
  { value: '43', label: '43 · Óbito com declaração de óbito fornecida pelo Serviço de Verificação de Óbito - SVO' },
  { value: '51', label: '51 · Encerramento Administrativo' },
  {
    value: '61',
    label: '61 · Alta da mãe/puérpera e do recém-nascido',
    disabled: true,
    disabledReason: 'Contexto obstétrico hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '62',
    label: '62 · Alta da mãe/puérpera e permanência do recém-nascido',
    disabled: true,
    disabledReason: 'Contexto obstétrico hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '63',
    label: '63 · Alta da mãe/puérpera e óbito do recém-nascido',
    disabled: true,
    disabledReason: 'Contexto obstétrico hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '64',
    label: '64 · Alta da mãe/puérpera com óbito fetal',
    disabled: true,
    disabledReason: 'Contexto obstétrico hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '65',
    label: '65 · Óbito da gestante e do concepto',
    disabled: true,
    disabledReason: 'Contexto obstétrico hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '66',
    label: '66 · Óbito da mãe/puérpera e alta do recém-nascido',
    disabled: true,
    disabledReason: 'Contexto obstétrico hospitalar; indisponível no MedSync Clínica.',
  },
  {
    value: '67',
    label: '67 · Óbito da mãe/puérpera e permanência do recém-nascido',
    disabled: true,
    disabledReason: 'Contexto obstétrico hospitalar; indisponível no MedSync Clínica.',
  },
]

export const TISS_COBERTURA_ESPECIAL = [
  { value: '01', label: '01 · Gestante' },
  { value: '02', label: '02 · Pré-operatório' },
  { value: '03', label: '03 · Pós-operatório' },
]

export const TISS_REGIME_ATENDIMENTO = [
  { value: '01', label: '01 · Ambulatorial' },
  { value: '02', label: '02 · Domiciliar' },
  {
    value: '03',
    label: '03 · Internação',
    disabled: true,
    disabledReason: 'Internação hospitalar está fora do escopo do MedSync Clínica.',
  },
  { value: '04', label: '04 · Pronto-socorro' },
  { value: '05', label: '05 · TELESSAÚDE' },
]

export const TISS_SAUDE_OCUPACIONAL = [
  { value: '01', label: '01 · Admissional' },
  { value: '02', label: '02 · Demissional' },
  { value: '03', label: '03 · Periódico' },
  { value: '04', label: '04 · Retorno ao trabalho' },
  { value: '05', label: '05 · Mudança de função' },
  { value: '06', label: '06 · Promoção à saúde' },
]

export const TISS_ATENDIMENTO_RN = [
  { value: 'S', label: 'Sim' },
  { value: 'N', label: 'Não' },
]

export const TISS_TIPO_GUIA_CLINICA = [
  { value: 'CONSULTA', label: 'Consulta' },
  { value: 'SP_SADT', label: 'SP/SADT' },
  { value: 'HONORARIO_INDIVIDUAL', label: 'Honorário individual ambulatorial' },
]

export const TISS_CARATER_ATENDIMENTO = [
  { value: 'ELETIVO', label: 'Eletivo' },
  { value: 'URGENCIA_EMERGENCIA', label: 'Urgência/Emergência' },
]
