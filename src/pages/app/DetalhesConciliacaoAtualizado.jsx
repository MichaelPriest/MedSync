import DetalhesConciliacao from './DetalhesConciliacao'

// A rota continua apontando para este arquivo por compatibilidade,
// mas a experiência visual permanece a tela original de detalhes.
// Novos campos financeiros/TISS devem ser integrados no próprio
// DetalhesConciliacao, sem criar uma segunda camada ou redesign paralelo.
export default function DetalhesConciliacaoAtualizado() {
  return <DetalhesConciliacao />
}
