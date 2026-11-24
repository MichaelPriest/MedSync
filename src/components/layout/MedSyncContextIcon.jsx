import { AgendaClinicaIcon, BaixaSequencialIcon, VinculoAutorizacaoIcon, DocumentoClinicoIcon, PlanoPicIcon, AnamneseIcon, PacienteIcon, ResponsavelIcon, ProfissionalClinicoIcon, AtendimentoClinicoIcon, ProntuarioClinicoIcon, EvolucaoIcon, FinanceiroClinicoIcon, NotaFiscalIcon, EstoqueClinicoIcon, CatalogoClinicoIcon, EstruturaClinicaIcon, UnidadeClinicaIcon, ConfiguracaoClinicaIcon, RelatorioClinicoIcon, HistoricoGuiasIcon, EnvioTissIcon, FaltasIcon, ConsentimentoIcon, NpsIcon, RecepcaoIcon, PainelChamadasIcon, ImportarDemonstrativoIcon, ConferenciaIcon } from './MedSyncCoreIcons'
import { GuiaAutorizadaIcon, GuiaFaturamentoIcon, LoteGuiasIcon, GlosaGuiaIcon, ConvenioCardIcon, ContratoConvenioIcon, TabelaTissIcon, RetornoTissIcon } from './MedSyncTissIcons'

// Para componentes compartilhados cujo chamador não fornece icon, usa o
// significado do título/rótulo. Conteúdo React não textual usa o documento neutro.
const rules = [
  [/baixa sequencial/,BaixaSequencialIcon],
  [/vincul.*autoriza|reserva.*saldo/,VinculoAutorizacaoIcon],
  [/autoriz|elegibil|senha/,GuiaAutorizadaIcon],
  [/glosa|recurso|rejeic/,GlosaGuiaIcon],
  [/retorno tiss/,RetornoTissIcon],
  [/lote/,LoteGuiasIcon],
  [/envio|transmissao/,EnvioTissIcon],
  [/historico|auditoria/,HistoricoGuiasIcon],
  [/nota fiscal|nfs-e|tribut/,NotaFiscalIcon],
  [/faturamento|guia tiss|lancamentos|procedimentos/,GuiaFaturamentoIcon],
  [/convenio|operadora|plano de saude|beneficiario|carteirinha/,ConvenioCardIcon],
  [/contrato|precificacao|vigencia/,ContratoConvenioIcon],
  [/tabela|tuss|codigo de cobranca/,TabelaTissIcon],
  [/pic|protocolo.*comportament|metas|intervencao|execucoes de programa/,PlanoPicIcon],
  [/anamnese/,AnamneseIcon],
  [/prontuario/,ProntuarioClinicoIcon],
  [/evolucao|performance/,EvolucaoIcon],
  [/responsave|responsabil/,ResponsavelIcon],
  [/profiss|equipe|cbo|especialidade/,ProfissionalClinicoIcon],
  [/paciente|dados pessoais/,PacienteIcon],
  [/faltas|cancelamento/,FaltasIcon],
  [/agenda|horario|sessao|sessoes|disponibilidade|recorrencia/,AgendaClinicaIcon],
  [/check.in|recepcao/,RecepcaoIcon],
  [/chamada|painel de chamada/,PainelChamadasIcon],
  [/atendimento|assistencia|clinico/,AtendimentoClinicoIcon],
  [/financeiro|recebimento|pagamento|titulo|valor/,FinanceiroClinicoIcon],
  [/estoque|compras|movimentac/,EstoqueClinicoIcon],
  [/catalogo|materia|medicamento|itens/,CatalogoClinicoIcon],
  [/estrutura|salas|ambiente/,EstruturaClinicaIcon],
  [/unidade/,UnidadeClinicaIcon],
  [/consentimento|privacidade/,ConsentimentoIcon],
  [/nps|satisfacao/,NpsIcon],
  [/configurac|parametr|preferenc/,ConfiguracaoClinicaIcon],
  [/relatorio|indicador|resumo/,RelatorioClinicoIcon],
  [/import|arquivo xml/,ImportarDemonstrativoIcon],
  [/confer|revisao|validacao/,ConferenciaIcon],
]
export default function MedSyncContextIcon({label,className='h-4 w-4 shrink-0',...props}){
  const text=typeof label==='string'?label.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase():''
  const Icon=rules.find(([pattern])=>pattern.test(text))?.[1]||DocumentoClinicoIcon
  return <Icon className={className} {...props}/>
}
