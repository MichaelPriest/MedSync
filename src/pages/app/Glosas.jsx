import { swalConfirmText, swalInfo } from '../../lib/swal'
import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { abrirAnexoPrivado } from '../../services/anexosService'
import { recalcularFinanceiroConciliacao } from '../../services/conciliacaoFinanceiroService'
import {
  ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader, ClinicStatusBadge,
  clinicPrimaryButtonClass, clinicSecondaryButtonClass,
} from '../../components/clinica/ClinicUI'
import { Plus, AlertCircle, Paperclip, Eye, Trash2, ChevronDown, ChevronRight, Image, File, ArrowLeft, X, CheckCircle, Hash, Loader, Check, AlertTriangle, List, ExternalLink, Database, Search, Info, User, Phone, Mail, MapPin, Clock, ClipboardList, Stethoscope, Pill, Activity, Heart, Shield, Truck, Package, Settings, HelpCircle } from 'lucide-react'
import { FinanceiroClinicoIcon as DollarSign, ImportarDemonstrativoIcon as Upload, DocumentoClinicoIcon as FileText, ImportarDemonstrativoIcon as FileUp, AgendaClinicaIcon as Calendar, UnidadeClinicaIcon as Building2, NotaFiscalIcon as Receipt } from '../../components/layout/MedSyncCoreIcons'
import { GuiaFaturamentoIcon as FileCode, ConvenioCardIcon as CreditCard, GlosaGuiaIcon as FileWarning, GlosaGuiaIcon } from '../../components/layout/MedSyncTissIcons'

// =============================================
// MAPEAMENTO DE CÓDIGOS DE GLOSA ANS (TABELA 38)
// =============================================
const CODIGOS_GLOSA_ANS = {
  '1001': 'Número da carteira inválido.',
  '1002': 'Número do cartão nacional de saúde inválido.',
  '1003': 'A admissão do beneficiário no prestador ocorreu antes da inclusão do beneficiário na operadora.',
  '1004': 'Solicitação anterior à inclusão do beneficiário.',
  '1005': 'Atendimento anterior à inclusão do beneficiário.',
  '1006': 'Atendimento após o desligamento do beneficiário.',
  '1007': 'Atendimento dentro da carência do beneficiário.',
  '1008': 'Assinatura divergente.',
  '1009': 'Beneficiário com pagamento em aberto.',
  '1010': 'Assinatura do titular / responsável inexistente.',
  '1011': 'Identificação do beneficiário não consistente.',
  '1012': 'Serviço profissional hospitalar não é coberto pelo plano do beneficiário.',
  '1013': 'Cadastro do beneficiário com problemas.',
  '1014': 'Beneficiário com data de exclusão.',
  '1015': 'Idade do beneficiário acima idade limite.',
  '1016': 'Beneficiário com atendimento suspenso.',
  '1017': 'Data validade da carteira vencida.',
  '1018': 'Empresa do beneficiário suspensa / excluída.',
  '1019': 'Família do beneficiário com atendimento suspenso.',
  '1020': 'Via de cartão do beneficiário cancelada.',
  '1021': 'Via de cartão do beneficiário não liberada.',
  '1022': 'Via de cartão do beneficiário não compatível.',
  '1023': 'Nome do titular inválido.',
  '1024': 'Plano não existente.',
  '1025': 'Beneficiário não possui cobertura para assistência odontológica.',
  '1101': 'Quantidade de guias informadas no protocolo diferente das cadastradas.',
  '1102': 'Protocolo é de reapresentação.',
  '1103': 'Protocolo não é de reapresentação.',
  '1104': 'Valor total do protocolo diferente do valor total das guias.',
  '1201': 'Atendimento fora da vigência do contrato com o credenciado.',
  '1202': 'Número do CNES inválido.',
  '1203': 'Código prestador inválido.',
  '1204': 'Admissão anterior à inclusão do credenciado na rede.',
  '1205': 'Admissão após o desligamento do credenciado da rede.',
  '1206': 'CPF/CNPJ inválido.',
  '1207': 'Credenciado não pertence à rede credenciada.',
  '1208': 'Solicitação anterior à inclusão do credenciado.',
  '1209': 'Solicitação após o desligamento do credenciado.',
  '1210': 'Solicitante credenciado não cadastrado.',
  '1211': 'Assinatura / carimbo do credenciado inexistente.',
  '1212': 'Atendimento / referência fora da vigência do contrato do prestador.',
  '1213': 'CBO (especialidade) inválido.',
  '1214': 'Credenciado não habilitado a realizar o procedimento.',
  '1215': 'Credenciado fora da abrangência geográfica do plano.',
  '1216': 'Especialidade não cadastrada.',
  '1217': 'Especialidade não cadastrada para o prestador.',
  '1218': 'Código de prestador incompatível com procedimento / exame cobrado.',
  '1301': 'Tipo guia inválido.',
  '1302': 'Código tipo guia principal e número guias incompatíveis.',
  '1303': 'Não existe o número guia principal informado.',
  '1304': 'Cobrança em guia indevida.',
  '1305': 'Item pago em outra guia.',
  '1306': 'Não existe número guia principal e/ou código guia principal.',
  '1307': 'Número da guia inválido.',
  '1308': 'Guia já apresentada.',
  '1309': 'Procedimento contratado não está de acordo com o tipo de guia utilizado.',
  '1310': 'Serviço do tipo cirúrgico e invasivo. Equipe médica não informada na guia.',
  '1311': 'Prestador executante não informado.',
  '1312': 'Prestador contratado não informado.',
  '1313': 'Guia com rasura.',
  '1314': 'Guia sem assinatura e/ou carimbo do credenciado.',
  '1315': 'Guia sem data do ato cirúrgico.',
  '1316': 'Guia com local de atendimento preenchido incorretamente.',
  '1317': 'Guia sem data do atendimento.',
  '1318': 'Guia com código de serviço preenchido incorretamente.',
  '1319': 'Guia sem assinatura do assistido.',
  '1320': 'Identificação do assistido incompleta.',
  '1321': 'Validade da guia expirada.',
  '1322': 'Comprovante presencial ou GTO não enviado.',
  '1323': 'Data preenchida incorretamente.',
  '1401': 'Acomodação não autorizada.',
  '1402': 'Procedimento não autorizado.',
  '1403': 'Não existe informação sobre a senha de autorização do procedimento.',
  '1404': 'Não existe guia de autorização relacionada.',
  '1405': 'Data de validade da senha é anterior à data do atendimento.',
  '1406': 'Número da senha informado diferente do liberado.',
  '1407': 'Serviço solicitado não possui cobertura.',
  '1408': 'Quantidade serviço solicitada acima da autorizada.',
  '1409': 'Quantidade serviço solicitada acima coberta.',
  '1410': 'Serviço solicitado em carência.',
  '1411': 'Solicitante não informado.',
  '1412': 'Problemas no sistema autorizador.',
  '1413': 'Acomodação não possui cobertura.',
  '1414': 'Data de validade da senha expirada.',
  '1415': 'Procedimento não autorizado para o beneficiário.',
  '1416': 'Solicitante não cadastrado.',
  '1417': 'Solicitante não habilitado.',
  '1418': 'Solicitante suspenso.',
  '1419': 'Serviço solicitado já autorizado.',
  '1420': 'Serviço solicitado fora da cobertura.',
  '1421': 'Serviço solicitado é de pré-existência.',
  '1422': 'Especialidade não cadastrada para o solicitante.',
  '1423': 'Quantidade solicitada acima da quantidade permitida.',
  '1424': 'Quantidade autorizada acima da quantidade permitida.',
  '1425': 'Necessita pré-autorização da empresa.',
  '1426': 'Não autorizado pela auditoria médica.',
  '1427': 'Necessidade de auditoria médica.',
  '1428': 'Falta de autorização da empresa de conectividade.',
  '1429': 'CBO-s (especialidade) não autorizado a realizar o serviço.',
  '1430': 'Procedimento odontológico não autorizado.',
  '1431': 'Procedimento não autorizado na face solicitada.',
  '1432': 'Procedimento não autorizado para dente/região solicitada.',
  '1433': 'Procedimento não autorizado, dente ausente.',
  '1434': 'Cobrança de conta de CTI neonatal na senha do parto.',
  '1435': 'Vigência do acordo posterior à data de realização do procedimento.',
  '1436': 'Cancelamento do acordo anterior à data de realização do procedimento.',
  '1437': 'Senha de autorização cancelada.',
  '1438': 'Procedimento solicitado não autorizado por não atender a diretriz de utilização (DUT) do rol de procedimentos e eventos em saúde da ANS.',
  '1501': 'Tempo de evolução da doença inválido.',
  '1502': 'Tipo de doença inválido.',
  '1503': 'Indicador de acidente inválido.',
  '1504': 'Caráter de internação inválido.',
  '1505': 'Regime da internação inválido.',
  '1506': 'Tipo de internação inválido.',
  '1507': 'Urgência não aplicável.',
  '1508': 'Código CID não informado.',
  '1509': 'Código CID inválido.',
  '1601': 'Reincidência no atendimento.',
  '1602': 'Tipo de atendimento inválido ou não informado.',
  '1603': 'Tipo de consulta inválido.',
  '1604': 'Tipo de saída inválido.',
  '1605': 'Intervenção anterior à admissão.',
  '1606': 'Final da intervenção anterior ao início da intervenção.',
  '1607': 'Alta hospitalar anterior ao final da intervenção.',
  '1608': 'Alta anterior à data de internação.',
  '1609': 'Motivo saída inválido.',
  '1610': 'Óbito mulher inválido.',
  '1611': 'Intervenção anterior a internação.',
  '1612': 'Serviço não pode ser realizado no local especificado.',
  '1613': 'Consulta não autorizada.',
  '1614': 'Serviço ambulatorial não autorizado.',
  '1615': 'Internação não autorizada.',
  '1701': 'Cobrança fora do prazo de validade.',
  '1702': 'Cobrança de procedimento em duplicidade.',
  '1703': 'Horário do atendimento não está na faixa de urgência/emergência.',
  '1704': 'Valor cobrado superior ao acordado em pacote.',
  '1705': 'Valor apresentado a maior.',
  '1706': 'Valor apresentado a menor.',
  '1707': 'Não existe informação sobre a tabela que será utilizada na valoração. Verifique o contrato do prestador.',
  '1708': 'Não existe valor para o procedimento realizado.',
  '1709': 'Falta prescrição médica.',
  '1710': 'Falta visto da enfermagem.',
  '1711': 'Procedimento pertence a um pacote acordado e já cobrado.',
  '1712': 'Assinatura do médico responsável pelo exame inexistente.',
  '1713': 'Faturamento inválido.',
  '1714': 'Valor do serviço superior ao valor de tabela.',
  '1715': 'Valor do serviço inferior ao valor de tabela.',
  '1716': 'Percentual de redução/acréscimo fora dos valores definidos em tabela.',
  '1717': 'Pago conforme relatório de auditoria externa - conta inicial.',
  '1718': 'Reanálise negada, pago conforme relatório auditoria.',
  '1719': 'Reanálise negada, análise conforme tabela acordada.',
  '1720': 'Liberados 150% de vídeo, sem cobertura para adicional de acomodação.',
  '1721': 'Código cobrado substituído pelo código pago.',
  '1722': 'Pago conforme negociação.',
  '1723': 'Adicional de urgência não previsto para atendimento clínico.',
  '1724': 'Visita médica cobrada pela equipe cirúrgica incluída no período de 10 dias após realização do procedimento cirúrgico.',
  '1725': 'Valor pago a maior referente à taxa administrativa.',
  '1726': 'Valor apresentado a maior - plano individual.',
  '1727': 'Pago valor compatível com o procedimento.',
  '1728': 'Cobrança de material incluso no procedimento / exame realizado.',
  '1729': 'Cobrança de material com valor acima do permitido para procedimento/exame realizado.',
  '1730': 'Filme incluso no exame realizado.',
  '1731': 'Taxa incompatível para atendimento ambulatorial.',
  '1732': 'QT com data de evento divergente da liberada.',
  '1733': 'Recuperação de valores por pagamento indevido.',
  '1734': 'Cobrado conta aberta, pago o pacote conforme negociação.',
  '1735': 'Cobrança de pacote não negociado com o prestador.',
  '1736': 'Conta aguardando negociação para pagamento.',
  '1737': 'Diferença deve ser cobrada do beneficiário pelo prestador como franquia.',
  '1738': 'Documento fiscal não enviado.',
  '1739': 'Duplicidade de conta devido a período cobrado já efetuado em outra parcial.',
  '1740': 'Estorno do valor de procedimento pago.',
  '1741': 'Honorário ou procedimento já pago a outro prestador.',
  '1742': 'Honorário ou procedimento já pago por reembolso ao beneficiário.',
  '1743': 'Não há negociação para cobrança do kit, discriminar por itens.',
  '1744': 'Negociação diferenciada devido a liminar.',
  '1745': 'Pagamento da equipe conforme relatório do cirurgião.',
  '1746': 'Percentual de acréscimo diferente do negociado.',
  '1747': 'Plano do beneficiário e o tipo de acomodação não permitem acréscimo de honorários.',
  '1748': 'Procedimento não caracteriza urgência/emergência.',
  '1749': 'Relatório de auditoria não enviado na conta.',
  '1801': 'Procedimento inválido.',
  '1802': 'Procedimento incompatível com o sexo do beneficiário.',
  '1803': 'Idade do beneficiário incompatível com o procedimento.',
  '1804': 'Número de dias liberados / sessões autorizadas não informadas.',
  '1805': 'Valor total do procedimento diferente do valor processado.',
  '1806': 'Quantidade de procedimento deve ser maior que zero.',
  '1807': 'Procedimentos médicos duplicados.',
  '1808': 'Procedimento não conforme com CID.',
  '1809': 'Cobrança de procedimento não executado.',
  '1810': 'Cobrança de procedimento não solicitado pelo médico.',
  '1811': 'Procedimento sem registro de execução.',
  '1812': 'Cobrança de procedimento não correlacionado ao relatório específico.',
  '1813': 'Cobrança de procedimento sem justificativa para realização ou com justificativa insuficiente.',
  '1814': 'Cobrança de procedimento com data de autorização posterior à do atendimento.',
  '1815': 'Procedimento não autorizado.',
  '1816': 'Cobrança de procedimento em quantidade incompatível com o procedimento/evolução clínica.',
  '1817': 'Cobrança de procedimento incluso no procedimento principal.',
  '1818': 'Cobrança de procedimento que exige autorização prévia.',
  '1819': 'Cobrança de procedimento com história clínica/hipótese diagnóstica não compatível.',
  '1820': 'Cobrança de procedimento em quantidade acima da máxima permitida/autorizada.',
  '1821': 'Cobrança de procedimento não compatível com a idade.',
  '1822': 'Cobrança de procedimento com ausência de resultado ou laudo técnico.',
  '1823': 'Procedimento realizado pelo mesmo profissional, na mesma especialidade, no prazo inferior ao estipulado sem justificativa adequada.',
  '1824': 'Procedimento cobrado não corresponde ao exame executado.',
  '1825': 'Cobrança de procedimento ambulatorial com data de autorização posterior à do atendimento.',
  '1826': 'Vias de acesso dos procedimentos cobrados não estão previstas na listagem de procedimentos múltiplos.',
  '1827': 'Cobrança de outro procedimento em outra guia, na mesma data, pelo mesmo profissional com mesmo grau de participação - liberado valor referente à via de acesso do procedimento secundário.',
  '1828': 'Adicional de urgência não previsto para procedimento cirúrgico eletivo.',
  '1829': 'Adicional de vídeo não previsto para o procedimento.',
  '1830': 'Cobrança de procedimento sem informação das datas de atendimento- visita, plantão, intensivista, avaliação enteral/parenteral.',
  '1831': 'Laudo do exame enviado não justifica a cobrança do procedimento.',
  '1832': 'Procedimento não permite cobrança de auxiliar de anestesista.',
  '1833': 'Procedimento cobrado não permite acréscimo de acomodação.',
  '1834': 'Porte anestésico cobrado incompatível com o porte do procedimento realizado.',
  '1835': '"Analgesia por dia subsequente" não justificada em relatório médico, para o procedimento realizado e/ou data do atendimento.',
  '1836': '"Analgesia por dia subsequente" incompatível com a via de administração do medicamento - vo ou iv periférica - sendo liberada visita hospitalar.',
  '1837': 'Não cabe pagamento do honorário integral por ser via de acesso cirúrgico diferente.',
  '1838': 'Grau de participação informado incompatível com evento cobrado.',
  '1839': 'Necessário envio do resultado do exame anátomo patológico.',
  '1840': 'Procedimento executado antes da autorização.',
  '1901': 'Acomodação inválida.',
  '1902': 'Acomodação informada não está de acordo com acomodação contratada.',
  '1903': 'Permanência hospitalar incompatível com a evolução clínica.',
  '1904': 'Permanência hospitalar incompatível com o procedimento autorizado.',
  '1905': 'Quantidade de diárias deve ser maior que zero.',
  '1906': 'Acomodação não informada.',
  '1907': 'Quantidade UTI não prevista para procedimento.',
  '1908': 'Usuário não possui cobertura de UTI.',
  '1909': 'Acomodação não autorizada.',
  '1910': 'Cobrança de diárias em locais de acomodações diferentes, no mesmo dia.',
  '1911': 'Permanência hospitalar para investigação injustificada.',
  '1912': 'Evolução clínica não compatível com a permanência em UTI.',
  '1913': 'Código de diária incompatível com o local de atendimento.',
  '1914': 'Cobrança de diária em quantidade incompatível com a permanência hospitalar.',
  '1915': 'Mudança de acomodação sem comunicação ao paciente, familiar ou acompanhante, ou sem solicitação destes.',
  '1916': 'Cobrança de diárias de UTI incompatível com diagnóstico e evolução clínica.',
  '1917': 'Falta prorrogação para quantidade de diárias cobradas.',
  '1918': 'Plano do beneficiário não contempla diária de acompanhante.',
  '2001': 'Material inválido.',
  '2002': 'Material sem cobertura para atendimento ambulatorial.',
  '2003': 'Material não especificado.',
  '2004': 'Material sem nota fiscal do fornecedor.',
  '2005': 'Quantidade de material deve ser maior que zero.',
  '2006': 'Material informado não coberto.',
  '2007': 'Cobrança de material em quantidade incompatível com a permanência.',
  '2008': 'Cobrança de material em quantidades incompatíveis com o procedimento realizado.',
  '2009': 'Quantidade de material superior à quantidade coberta.',
  '2010': 'Cobrança de materiais inclusos nas taxas.',
  '2011': 'Cobrança de material incluso no pacote negociado.',
  '2012': 'Cobrança de material incompatível com o relatório técnico.',
  '2013': 'Cobrança de material em permanência hospitalar não autorizada.',
  '2014': 'Cobrança de material não utilizado.',
  '2015': 'Material não autorizado.',
  '2101': 'Medicamento inválido.',
  '2102': 'Medicamento sem cobertura para atendimento ambulatorial.',
  '2103': 'Medicamento não especificado.',
  '2104': 'Medicamento sem nota fiscal do fornecedor.',
  '2105': 'Quantidade de medicamentos deve ser maior que zero.',
  '2106': 'Medicamento informado não coberto.',
  '2107': 'Cobrança de medicamento em quantidade incompatível com a permanência.',
  '2108': 'Cobrança de medicamento em quantidades incompatíveis com o procedimento realizado.',
  '2109': 'Quantidade de medicamento superior à quantidade coberta.',
  '2110': 'Cobrança de medicamentos inclusos nas taxas.',
  '2111': 'Cobrança de medicamento incluso no pacote negociado.',
  '2112': 'Cobrança de medicamento incompatível com o relatório técnico.',
  '2113': 'Cobrança de medicamento em permanência hospitalar não autorizada.',
  '2114': 'Cobrança de medicamento não utilizado.',
  '2115': 'Medicamento não autorizado.',
  '2201': 'OPME inválido.',
  '2202': 'OPME sem cobertura para atendimento ambulatorial.',
  '2203': 'OPME sem nota fiscal do fornecedor.',
  '2204': 'Quantidade de OPME deve ser maior que zero.',
  '2205': 'OPME informado não coberto.',
  '2206': 'OPME informado não autorizado.',
  '2207': 'Cobrança de OPME não utilizado.',
  '2208': 'Cobrança de OPME no item material e medicamentos.',
  '2209': 'Cobrança de OPME em desacordo com relatório técnico.',
  '2210': 'Cobrança de OPME em quantidade incompatível com o procedimento realizado.',
  '2211': 'Cobrança de OPME inclusa no pacote.',
  '2212': 'OPME em desacordo com os critérios técnicos adotados pela operadora.',
  '2213': 'OPME pago a fornecedor terceirizado.',
  '2301': 'Gases medicinais inválidos.',
  '2302': 'Cobrança de oxigenoterapia sem prescrição médica.',
  '2303': 'Cobrança de oxigenoterapia com quantitativo de uso em divergência/pago valor corrigido.',
  '2304': 'Cobrança de oxigênio incluso na taxa de nebulização especificada.',
  '2305': 'Cobrança de oxigenoterapia em uso prolongado sem justificativa de uso.',
  '2306': 'Cobrança de oxigenoterapia sem registro de controle de uso (entrada e saída).',
  '2307': 'Cobrança de gases em quantidade superior ao período de permanência.',
  '2308': 'Cobrança de co2 nas cirurgias videolaparoscópicas durante toda a realização do procedimento (início ao fim).',
  '2309': 'Cobrança de ar comprimido sem registro no boletim anestésico e duração de uso.',
  '2310': 'Cobrança de gases incompatível com o utilizado/ prescrito.',
  '2401': 'Taxa / aluguel inválido.',
  '2402': 'Cobrança de taxa por uso de equipamento incompatível com o procedimento realizado/uso previsto no procedimento.',
  '2403': 'Cobrança de taxa de uso de bomba de infusão em paciente internado na UTI.',
  '2404': 'Cobrança de outras taxas associadas/inclusas na cobrança da taxa de sala prevista.',
  '2405': 'Cobrança de mais de uma taxa de sala de cirurgia, por conta do número de procedimentos realizados no mesmo tempo cirúrgico.',
  '2406': 'Cobrança indevida de taxa de sala por administração de medicamentos.',
  '2407': 'Cobrança de taxas, de serviços realizados em ambientes incompatíveis com o uso de equipamentos.',
  '2408': 'Cobrança de taxas em quantidade superior ao tempo de permanência hospitalar.',
  '2409': 'Cobrança de taxa de observação em pronto socorro com permanência menor que o período estipulado.',
  '2410': 'Cobrança de taxa de observação em pronto socorro sem o registro da permanência.',
  '2411': 'Cobrança de taxa de sala de pronto socorro, para aplicação de medicamentos.',
  '2412': 'Cobrança de taxa de recuperação anestésica não justificada para o procedimento.',
  '2413': 'Cobrança de taxa inclusa no pacote negociado.',
  '2414': 'Cobrança de taxa de equipamento em concomitância com a cobrança de taxa para o procedimento.',
  '2415': 'Taxa exige informação do valor na guia.',
  '2416': 'Cobrança de taxa de recuperação anestésica para pacientes com pós-operatório imediato realizado na UTI/CTI.',
  '2417': 'Cobrança de taxa de recuperação anestésica sem a presença do anestesista.',
  '2418': 'Cobrança de taxa de sala incompatível com o procedimento.',
  '2419': 'Cobrança de taxa de observação para atendimento que gerou uma internação.',
  '2420': 'Cobrança de taxa de sala cirúrgica com porte anestésico diferente do procedimento autorizado/realizado.',
  '2421': 'Cobrança de taxa em quantidade incorreta.',
  '2422': 'Cobrança de taxa por uso de equipamento de uso obrigatório na sala de cirurgia, cuja taxa de sala cirúrgica já inclui seu uso.',
  '2423': 'Cobrança de taxa de equipamentos de uso obrigatório no local de atendimento.',
  '2424': 'Cobrança de taxa de observação para atendimento que gerou uma internação.',
  '2501': 'Procedimento em série inválido.',
  '2502': 'Cobrança de duas avaliações fisioterápicas.',
  '2503': 'Cobrança de psicoterapia individual, quando o aplicado é a cobrança de psicoterapia em grupo.',
  '2504': 'Quantidade de sessões cobradas não condizem com as assinaturas no controle de tratamento seriado.',
  '2505': 'O código cobrado é diferente do código autorizado.',
  '2506': 'A quantidade de sessões cobradas é diferente da quantidade autorizada.',
  '2507': 'O código autorizado está incompatível com a prescrição médica solicitada.',
  '2508': 'Cobrança de sessões sem o devido plano de tratamento e, ou, com o prazo de pagamento expirado.',
  '2509': 'Cobrança do procedimento seriado incompatível com o quadro clínico.',
  '2510': 'Cobrança do procedimento seriado em número de sessões acima da quantidade estabelecida.',
  '2511': 'Ausência de evolução no prontuário médico do tratamento seriado realizado.',
  '2512': 'Cobrança de sessões de fisioterapia em desacordo com as evoluções do prontuário médico.',
  '2513': 'Cobrança de tratamento seriado sem justificativa clínica/técnica.',
  '2514': 'Serviço não contratado para o prestador.',
  '2515': 'Local de atendimento inadequado.',
  '2516': 'Quantidade cobrada diferente da realizada.',
  '2601': 'Codificação incorreta/inadequada do procedimento.',
  '2602': 'Cobrança de honorário incluso no procedimento principal.',
  '2603': 'Cobrança de honorário sem registro da efetiva participação do profissional.',
  '2604': 'Procedimento principal não requer equipe médica.',
  '2605': 'Não cabe pagamento do honorário integral por ser a mesma via de acesso cirúrgico.',
  '2606': 'Cobrança do honorário em local de atendimento incorreto (inexistente).',
  '2607': 'Cobrança de honorários em duplicidade.',
  '2608': 'Cobrança de consulta indevida, quando o procedimento principal já está sendo remunerado.',
  '2609': 'Local de atendimento não informado.',
  '2610': 'Grau de participação de auxiliar incompatível com procedimento cobrado.',
  '2611': 'Cobrança de especialista não justificada no evento.',
  '2612': 'Cobrança indevida de equipe "stand-by", já que angioplastia seguida de cirurgia cardíaca.',
  '2613': 'Honorário médico do anestesista já liberado no procedimento cirúrgico, pois "analgesia por dia subsequente" cobrada na mesma data do evento cirúrgico.',
  '2614': 'Cobrança de cada participante da equipe deve ser feita em guias diferentes.',
  '2701': 'Procedimento inválido.',
  '2702': 'Cobrança de exame não solicitado pelo médico.',
  '2703': 'Exame sem registro de execução.',
  '2704': 'Cobrança de exame não correlacionado ao relatório específico.',
  '2705': 'Cobrança de procedimento/exame sem justificativa para realização ou com justificativa insuficiente.',
  '2706': 'Cobrança de procedimento/exame com data de autorização posterior à do atendimento.',
  '2707': 'Exame não autorizado.',
  '2708': 'Cobrança de exame em quantidade incompatível com o procedimento/evolução clínica.',
  '2709': 'Cobrança de procedimento incluso no procedimento principal.',
  '2710': 'Cobrança de exame que exige autorização prévia.',
  '2711': 'Cobrança de exame com história clínica/hipótese diagnóstica não compatível.',
  '2712': 'Cobrança de exame em quantidade acima da máxima permitida/autorizada.',
  '2713': 'Cobrança de exame não compatível com a idade.',
  '2714': 'Cobrança de exame com ausência de resultado ou laudo técnico.',
  '2715': 'Exame realizado pelo mesmo profissional, na mesma especialidade, no prazo inferior ao estipulado sem justificativa adequada.',
  '2716': 'Exame cobrado não corresponde ao exame executado.',
  '2717': 'Cobrança de exame ambulatorial com data de autorização posterior à do atendimento.',
  '2718': 'Exames não justificam caráter de urgência.',
  '2801': 'Pacote inválido.',
  '2802': 'Pacote incompatível com o sexo do beneficiário.',
  '2803': 'Idade do beneficiário incompatível com o pacote.',
  '2804': 'Valor total do pacote diferente do valor processado.',
  '2805': 'Valor do pacote superior ao valor dos itens.',
  '2806': 'Cobrança de pacote não executado.',
  '2807': 'Cobrança de pacote não solicitado pelo médico.',
  '2808': 'Pacote sem registro de execução.',
  '2809': 'Cobrança de pacote não correlacionado ao relatório específico.',
  '2810': 'Cobrança de pacote sem justificativa para realização ou com justificativa insuficiente.',
  '2811': 'Cobrança de pacote com data de autorização posterior à do atendimento.',
  '2812': 'Pacote não autorizado.',
  '2813': 'Cobrança de pacote em quantidade incompatível com o procedimento/evolução clínica.',
  '2814': 'Itens de composição do pacote não realizados.',
  '2815': 'Cobrança do pacote exige autorização prévia.',
  '2816': 'Cobrança de pacote com história clínica/hipótese diagnóstica não compatível.',
  '2817': 'Cobrança de pacote em quantidade acima da máxima permitida/autorizada.',
  '2818': 'Cobrança de pacote não compatível com a idade.',
  '2819': 'Cobrança de pacote com ausência de resultado ou laudo técnico.',
  '2820': 'Pacote realizado pelo mesmo profissional, na mesma especialidade, no prazo inferior ao estipulado sem justificativa adequada.',
  '2821': 'Pacote cobrado não corresponde ao exame executado.',
  '2822': 'Cobrança de pacote ambulatorial com data de autorização posterior à do atendimento.',
  '2901': 'Revisão de glosa inválida.',
  '2902': 'Glosa mantida.',
  '2903': 'Pedido de revisão sem justificativa.',
  '2904': 'Mais de um recurso de glosa para a mesma guia/protocolo.',
  '2905': 'A guia não é de revisão.',
  '2906': 'Número da guia inválido.',
  '2907': 'Prazo de 180 dias ultrapassado para solicitação de reanálise.',
  '2908': 'Solicitação de reanálise efetuada de forma incorreta.',
  '2909': 'Prazo para solicitação de recurso de glosa prescrito.',
  '3001': 'Procedimento odontológico inválido.',
  '3002': 'Cobrança de procedimento odontológico que exige autorização prévia.',
  '3003': 'Idade do beneficiário incompatível com o procedimento odontológico.',
  '3004': 'Cobrança de procedimento odontológico em quantidade acima da máxima permitida/autorizada.',
  '3005': 'Valor total do procedimento diferente do valor processado.',
  '3006': 'Quantidade de procedimento deve ser maior que zero.',
  '3007': 'Procedimentos odontológicos duplicados.',
  '3008': 'Cobrança de procedimento odontológico incluso no procedimento principal.',
  '3009': 'Cobrança de procedimento odontológico não executado.',
  '3010': 'Cobrança de procedimento não solicitado pelo cirurgião-dentista.',
  '3011': 'Procedimento odontológico sem registro de execução.',
  '3012': 'Cobrança de procedimento odontológico não correlacionado ao relatório específico.',
  '3013': 'Cobrança de procedimento odontológico sem justificativa para realização ou com justificativa insuficiente.',
  '3014': 'Cobrança de procedimento odontológico com data de autorização posterior à do atendimento.',
  '3015': 'Cobrança de procedimento odontológico com ausência de resultado ou laudo técnico.',
  '3016': 'Procedimento odontológico realizado pelo mesmo profissional, na mesma especialidade, no prazo inferior ao estipulado sem justificativa adequada.',
  '3017': 'Procedimento cobrado não corresponde a perícia (especificar).',
  '3018': 'Evento glosado por auditoria (especificar)',
  '3019': 'Evento sob análise técnica, aguardando liberação de confirmação para posterior pagamento.',
  '3020': 'Conforme documentação radiográfica enviada, evento realizado inadequadamente.',
  '3021': 'Falha em informação de dados de arcadas/hemi-arcos.',
  '3022': 'Falha em informação de dados de dente inicial e/ou final.',
  '3023': 'Falha em informação de dados de faces dos dentes.',
  '3024': 'Evento só possível em dentes decíduos.',
  '3025': 'Evento só possível em dentes permanentes.',
  '3026': 'Erro nas informações de ordem dos dentes inicial e final.',
  '3027': 'Desacordo entre o tipo de dente e o número de canais solicitados.',
  '3028': 'Evento restrito à especialistas.',
  '3029': 'Evento não indicado pela auditoria inicial.',
  '3030': 'Auditoria final consta que a restauração foi realizada em outro material.',
  '3031': 'Radiografia fora dos padrões técnicos.',
  '3032': 'Intervalo da última MPP inferior a três meses.',
  '3033': 'Intervalo da última MPP inferior a quatro meses.',
  '3034': 'Justificativa tecnicamente não satisfatória.',
  '3035': 'Paciente em tratamento com o mesmo profissional.',
  '3036': 'Paciente em tratamento com outro profissional.',
  '3037': 'Procedimento cobrado não é igual ao executado.',
  '3038': 'Radiografia inicial incongruente com a radiografia final.',
  '3039': 'Radiografia não corresponde ao procedimento cobrado.',
  '3040': 'Glosa técnica (especificar detalhadamente).',
  '3041': 'Aguardando documentação de ortodontia.',
  '3042': 'Após análise da radiografia inicial verificou-se exodontia de incluso.',
  '3043': 'Após análise da radiografia inicial verificou-se exodontia de semi-incluso.',
  '3044': 'Após análise da radiografia inicial verificou-se exodontia simples.',
  '3045': 'Após análise da radiografia inicial, verificou-se exodontia de fragmento radicular.',
  '3046': 'Auditoria final consta que o procedimento foi realizado com outro material.',
  '3047': 'Ausência de imagem/foto/radiografia/ diagnóstico pós-procedimento odontológico.',
  '3048': 'Cancelamento do procedimento odontológico por solicitação do beneficiário.',
  '3049': 'Cancelamento do procedimento odontológico por solicitação do prestador.',
  '3050': 'Cobrança de urgência/emergência na vigência do tratamento odontológico.',
  '3051': 'Documentação em análise.',
  '3052': 'Documentação incompleta, incorreta ou ausente.',
  '3053': 'Elementos podem ser visualizados em uma mesma película.',
  '3054': 'Identificado conduto(s) não obturado(s).',
  '3055': 'Identificado tratamento endodôntico e não retratamento.',
  '3056': 'Na auditoria foi constatada divergência na quantidade de faces restauradas.',
  '3057': 'Não apresenta a quantidade mínima de elementos dentários por segmento.',
  '3058': 'Necessária auditoria final.',
  '3059': 'Necessária auditoria inicial.',
  '3060': 'Necessária auditoria intermediária.',
  '3061': 'Necessária avaliação do especialista.',
  '3062': 'Necessário enviar laudo ou relatório técnico sobre o tratamento solicitado.',
  '3063': 'O plano de tratamento autorizado será cancelado devido à troca de profissional.',
  '3064': 'Procedimento autorizado apenas para dentes tratados endodonticamente.',
  '3065': 'Procedimento autorizado somente para dentes anteriores.',
  '3066': 'Procedimento em desacordo com o anexo guia tratamento odontológico situação inicial.',
  '3067': 'Radiografia final não enviada.',
  '3068': 'Radiografia final sem dissociação dos condutos.',
  '3069': 'Radiografia indica a necessidade de tratamento endodôntico.',
  '3070': 'Radiografia indica a presença de raiz residual no alvéolo.',
  '3071': 'Radiografia indica ausência de núcleo.',
  '3072': 'Radiografia indica canal (ais) não obturado(s).',
  '3073': 'Radiografia indica desvio da trajetória do canal.',
  '3074': 'Radiografia indica excesso de material.',
  '3075': 'Radiografia indica falha na obturação do(s) conduto(s).',
  '3076': 'Radiografia indica falta de adaptação da coroa/núcleo.',
  '3077': 'Radiografia indica falta de adaptação da coroa/peça protética.',
  '3078': 'Radiografia indica núcleo inadequado.',
  '3079': 'Radiografia indica tratamento endodôntico e não retratatamento endodôntico.',
  '3080': 'Radiografia inicial e final não enviada.',
  '3081': 'Radiografia inicial não enviada.',
  '3082': 'Radiografia/imagem indica falha na restauração.',
  '3083': 'Reavaliar o plano de tratamento observando critérios de indicação, oportunidade e viabilidade.',
  '3084': 'Relatório analise técnica sem carimbo/assinatura do prestador.',
  '3085': 'Radiografia não corresponde ao procedimento solicitado.',
  '3086': 'Tratamento odontológico não caracterizado como urgência.',
  '5001': 'Mensagem eletrônica fora do Padrão TISS.',
  '5002': 'Não foi possível validar o arquivo XML.',
  '5003': 'Endereço do remetente inválido.',
  '5004': 'Endereço do destinatário inválido.',
  '5005': 'Remetente não identificado.',
  '5006': 'Destinatário não identificado.',
  '5007': 'Mensagem inconsistente ou incompleta.',
  '5008': 'Espaço reservado para a caixa de saída insuficiente.',
  '5009': 'Espaço reservado para a caixa de entrada insuficiente.',
  '5010': 'Envio de mensagem não foi terminado.',
  '5011': 'Envio de mensagem finalizada.',
  '5012': 'Recebimento de mensagem não finalizado.',
  '5013': 'Recebimento de mensagem finalizada.',
  '5014': 'Código HASH inválido. Mensagem pode estar corrompida.',
  '5015': 'Número de guias/demonstrativos dentro da mensagem superior ao tamanho máximo permitido.',
  '5016': 'Sem nenhuma ocorrência de movimento de inclusão na competência para envio a ANS.',
  '5017': 'Arquivo processado pela ANS.',
  '5018': 'Certificado digital inválido.',
  '5019': 'Certificado digital vencido.',
  '5020': 'Certificado digital revogado.',
  '5021': 'Cadeia de certificação inválida.',
  '5022': 'Assinatura digital não confere.',
  '5023': 'Competência não está liberada para envio de dados.',
  '5024': 'Operadora inativa na competência dos dados.',
  '5025': 'Data de registro da transação inválida.',
  '5026': 'Hora de registro da transação inválida.',
  '5027': 'Registro ANS da operadora inválido.',
  '5028': 'Versão do padrão inválida.',
  '5029': 'Indicador inválido.',
  '5030': 'Código do munícipio inválido.',
  '5031': 'Caráter de atendimento inválido.',
  '5032': 'Indicador de recém-nato inválido.',
  '5033': 'Motivo de encerramento inválido.',
  '5034': 'Valor não informado.',
  '5035': 'Código da tabela de referência não informado.',
  '5036': 'Código do grupo do procedimento inválido.',
  '5037': 'Código do dente inválido.',
  '5038': 'Código da região da boca inválido.',
  '5039': 'Código da face do dente inválido.',
  '5040': 'Valor deve ser maior que zero.',
  '5041': 'Quantidade não informada.',
  '5042': 'Valor informado da guia diferente do somatório do valor informado dos itens.',
  '5043': 'Motivo inválido.',
  '5044': 'Já existem informações na ANS para a competência informada.',
  '5045': 'Competência anterior não enviada.',
  '5046': 'Competência inválida.',
}

// =============================================
// FUNÇÕES AUXILIARES PARA NAMESPACES
// =============================================

const getElementText = (element, tagName) => {
  if (!element) return ''

  let found = element.getElementsByTagName(`ans:${tagName}`)[0]
  if (found) return found.textContent || ''

  found = element.getElementsByTagName(tagName)[0]
  if (found) return found.textContent || ''

  const allElements = element.getElementsByTagName('*')
  for (let i = 0; i < allElements.length; i++) {
    if (allElements[i].localName === tagName) {
      return allElements[i].textContent || ''
    }
  }

  return ''
}

const getElements = (element, tagName) => {
  if (!element) return []

  let elements = element.getElementsByTagName(`ans:${tagName}`)
  if (elements.length > 0) return Array.from(elements)

  elements = element.getElementsByTagName(tagName)
  if (elements.length > 0) return Array.from(elements)

  const allElements = element.getElementsByTagName('*')
  const result = []
  for (let i = 0; i < allElements.length; i++) {
    if (allElements[i].localName === tagName) {
      result.push(allElements[i])
    }
  }

  return result
}

const findNestedElement = (element, tagName) => {
  if (!element) return null

  let found = getElements(element, tagName)[0]
  if (found) return found

  const children = element.childNodes
  for (let i = 0; i < children.length; i++) {
    if (children[i].nodeType === 1) {
      found = findNestedElement(children[i], tagName)
      if (found) return found
    }
  }

  return null
}

// =============================================
// FUNÇÃO CORRIGIDA PARA PARSE DE NÚMEROS
// =============================================
const parseNumber = (value) => {
  if (!value) return 0

  let str = String(value).trim()

  if (typeof value === 'number') return value

  str = str.replace(/[^\d,.-]/g, '')

  if (str.includes(',')) {
    str = str.replace(/\./g, '')
    str = str.replace(',', '.')
  }

  const parsed = parseFloat(str)
  return isNaN(parsed) ? 0 : parsed
}

// =============================================
// COMPONENTE: UploadAnexo
// =============================================
const UploadAnexo = ({ conciliacaoId, categoria, onUploaded, tenantId }) => {
  const [uploading, setUploading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [descricao, setDescricao] = useState('')

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true)
    try {
      const fileName = `${tenantId}/${categoria}/${Date.now()}_${file.name}`
      const { error } = await supabase.storage.from('anexos').upload(fileName, file)
      if (error) throw error
      const { data: { publicUrl } } = supabase.storage.from('anexos').getPublicUrl(fileName)
      await supabase.from('anexos').insert({
        tenant_id: tenantId,
        conciliacao_id: conciliacaoId,
        categoria,
        nome: file.name,
        descricao,
        url: publicUrl,
        tipo: file.type,
        tamanho: file.size
      })
      setDescricao('')
      setShowForm(false)
      onUploaded()
    } catch (error) {
      console.error('Erro ao enviar:', error)
      void swalInfo('Aviso', 'Erro ao enviar arquivo')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      {!showForm ? (
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700">
          <Plus className="w-3.5 h-3.5" /> Adicionar anexo
        </button>
      ) : (
        <div className="border rounded-lg p-3 bg-gray-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium">Novo Anexo</span>
            <button onClick={() => setShowForm(false)}><X className="w-3.5 h-3.5" /></button>
          </div>
          <input type="text" placeholder="Descrição" value={descricao} onChange={(e) => setDescricao(e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg mb-2 text-xs" />
          <div className="flex items-center gap-2">
            <input type="file" onChange={handleFileSelect} className="hidden" id={`upload-${Date.now()}`} />
            <label htmlFor={`upload-${Date.now()}`} className="flex-1 px-3 py-1.5 border-2 border-dashed border-gray-300 rounded-lg text-center cursor-pointer text-xs">
              <Upload className="w-3.5 h-3.5 inline mr-1" /> {uploading ? 'Enviando...' : 'Selecionar'}
            </label>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: SecaoAnexos
// =============================================
const SecaoAnexos = ({ titulo, categoria, anexos, conciliacaoId, tenantId, onRefresh }) => {
  const [expanded, setExpanded] = useState(true)
  const anexosFiltrados = anexos.filter(a => a.categoria === categoria)

  return (
    <div className="border rounded-lg overflow-hidden bg-white">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 hover:bg-gray-100">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-gray-500" />
          <span className="font-medium text-sm">{titulo}</span>
          {anexosFiltrados.length > 0 && (
            <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">{anexosFiltrados.length}</span>
          )}
        </div>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
      {expanded && (
        <div className="p-4">
          {anexosFiltrados.length === 0 ? (
            <div className="text-center py-6">
              <Paperclip className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">Nenhum anexo</p>
            </div>
          ) : (
            <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
              {anexosFiltrados.map((anexo) => (
                <div key={anexo.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="p-2 bg-gray-100 rounded">
                      {anexo.tipo?.includes('image') ? <Image className="w-4 h-4 text-blue-600" /> :
                       anexo.tipo?.includes('pdf') ? <File className="w-4 h-4 text-red-600" /> :
                       <FileCode className="w-4 h-4 text-purple-600" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{anexo.nome}</p>
                      <p className="text-xs text-gray-400">{new Date(anexo.created_at).toLocaleDateString('pt-BR')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => abrirAnexoPrivado(anexo).catch((error) => { console.error('Erro ao abrir anexo:', error); void swalInfo('Aviso', 'Não foi possível abrir o anexo.') })} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button onClick={async () => {
                      if (await swalConfirmText('Excluir este anexo?')) {
                        await supabase.from('anexos').delete().eq('id', anexo.id)
                        onRefresh()
                      }
                    }} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <UploadAnexo conciliacaoId={conciliacaoId} categoria={categoria} tenantId={tenantId} onUploaded={onRefresh} />
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: UploadXMLGlosas - COMPLETO CORRIGIDO
// =============================================
const UploadXMLGlosas = ({ conciliacaoId, tenantId, conciliacao, onProcessado, valorDisponivel }) => {
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [preview, setPreview] = useState(null)
  const [glosasEncontradas, setGlosasEncontradas] = useState([])
  const [guiasCompletas, setGuiasCompletas] = useState([])
  const [showPreview, setShowPreview] = useState(false)
  const [versaoPadrao, setVersaoPadrao] = useState('')
  const [_demonstrativosList, setDemonstrativosList] = useState([])
  const [_dadosDemonstrativo, setDadosDemonstrativo] = useState({
    registroANS: '',
    numeroDemonstrativo: '',
    nomeOperadora: '',
    cnpjOperadora: '',
    dataEmissao: '',
    numeroProtocolo: '',
    numeroLote: '',
    dataProtocolo: '',
    situacaoProtocolo: '',
    valorInformadoProtocolo: 0,
    valorProcessadoProtocolo: 0,
    valorLiberadoProtocolo: 0,
    valorGlosaProtocolo: 0,
    valorInformadoGeral: 0,
    valorProcessadoGeral: 0,
    valorLiberadoGeral: 0,
    valorGlosaGeral: 0,
    codigoPrestadorNaOperadora: '' // <-- ADICIONADO
  })
  const fileInputRef = useRef(null)

  const buscarDescricaoGlosa = async (codigoGlosa) => {
    if (!codigoGlosa) return null

    if (CODIGOS_GLOSA_ANS[codigoGlosa]) {
      return CODIGOS_GLOSA_ANS[codigoGlosa]
    }

    try {
      const { data, error } = await supabase
        .rpc('buscar_descricao_glosa', { codigo_glosa: codigoGlosa })

      if (error) throw error
      return data || CODIGOS_GLOSA_ANS[codigoGlosa] || null
    } catch (error) {
      console.error('Erro ao buscar descrição da glosa:', error)
      return CODIGOS_GLOSA_ANS[codigoGlosa] || null
    }
  }

  const processarGuia = async (guia, dadosProtocolo, dadosCabecalho, codigoPrestadorNaOperadora) => {
    const numeroGuiaPrestador = getElementText(guia, 'numeroGuiaPrestador')
    const numeroGuiaOperadora = getElementText(guia, 'numeroGuiaOperadora')
    const senha = getElementText(guia, 'senha')
    const numeroCarteira = getElementText(guia, 'numeroCarteira')
    const dataInicioFat = getElementText(guia, 'dataInicioFat')
    const dataFimFat = getElementText(guia, 'dataFimFat')
    const horaInicioFat = getElementText(guia, 'horaInicioFat')
    const horaFimFat = getElementText(guia, 'horaFimFat')
    const situacaoGuia = getElementText(guia, 'situacaoGuia')
    const nomeBeneficiario = getElementText(guia, 'nomeBeneficiario')

    const valorInformadoGuia = parseNumber(getElementText(guia, 'valorInformadoGuia'))
    const valorProcessadoGuia = parseNumber(getElementText(guia, 'valorProcessadoGuia'))
    const valorLiberadoGuia = parseNumber(getElementText(guia, 'valorLiberadoGuia'))
    const valorGlosaGuia = parseNumber(getElementText(guia, 'valorGlosaGuia'))

    const detalhesGuias = getElements(guia, 'detalhesGuia')
    const itensProcessados = []
    let glosaPorItem = 0
    const codigosGlosaPorItem = []

    for (const detalhe of detalhesGuias) {
      const sequencialItem = getElementText(detalhe, 'sequencialItem')
      const dataRealizacao = getElementText(detalhe, 'dataRealizacao')
      const valorInformado = parseNumber(getElementText(detalhe, 'valorInformado'))
      const valorProcessado = parseNumber(getElementText(detalhe, 'valorProcessado'))
      const valorLiberado = parseNumber(getElementText(detalhe, 'valorLiberado'))
      const qtdExecutada = parseNumber(getElementText(detalhe, 'qtdExecutada')) || 1
      const grauParticipacao = getElementText(detalhe, 'grauParticipacao')

      const procedimento = getElements(detalhe, 'procedimento')[0]
      let codigoTabela = '', codigoProcedimento = '', descricaoProcedimento = ''

      if (procedimento) {
        codigoTabela = getElementText(procedimento, 'codigoTabela')
        codigoProcedimento = getElementText(procedimento, 'codigoProcedimento')
        descricaoProcedimento = getElementText(procedimento, 'descricaoProcedimento')
      }

      // Buscar TODAS as glosas do item (pode ter múltiplas)
      const relacoesGlosa = getElements(detalhe, 'relacaoGlosa')
      const glosasItem = []

      for (const relGlosa of relacoesGlosa) {
        const valorGlosaItem = parseNumber(getElementText(relGlosa, 'valorGlosa'))
        const codigoGlosaItem = getElementText(relGlosa, 'tipoGlosa') || getElementText(relGlosa, 'codigoGlosa')

        if (codigoGlosaItem) {
          const descricaoANS = await buscarDescricaoGlosa(codigoGlosaItem)
          glosasItem.push({
            codigo_glosa: codigoGlosaItem,
            valor_glosa: valorGlosaItem,
            descricao: descricaoANS || `Código de glosa: ${codigoGlosaItem}`
          })
          codigosGlosaPorItem.push(codigoGlosaItem)
          glosaPorItem += valorGlosaItem
        }
      }

      const valorGlosaDesteItem = glosasItem.reduce((total, glosa) => total + (Number(glosa.valor_glosa) || 0), 0)
      const codigosGlosaDesteItem = glosasItem.map(glosa => glosa.codigo_glosa).filter(Boolean)

      itensProcessados.push({
        sequencial_item: sequencialItem,
        data_realizacao: dataRealizacao,
        codigo_tabela: codigoTabela,
        codigo_procedimento: codigoProcedimento,
        descricao_procedimento: descricaoProcedimento,
        grau_participacao: grauParticipacao,
        quantidade: qtdExecutada,
        valor_informado: valorInformado,
        valor_processado: valorProcessado,
        valor_liberado: valorLiberado,
        valor_glosa: valorGlosaDesteItem,
        glosas: glosasItem,
        codigos_glosa: codigosGlosaDesteItem.join(', ')
      })
    }

    let codigoGlosa = ''
    let descricaoGlosa = ''
    let motivoGlosa = ''
    let todasGlosasGuia = []

    // Buscar glosa no nível da guia
    const motivoGlosaGuia = findNestedElement(guia, 'motivoGlosaGuia')
    if (motivoGlosaGuia) {
      codigoGlosa = getElementText(motivoGlosaGuia, 'codigoGlosa')
      descricaoGlosa = getElementText(motivoGlosaGuia, 'descricaoGlosa')
      motivoGlosa = descricaoGlosa
      if (codigoGlosa) {
        const descricaoANS = await buscarDescricaoGlosa(codigoGlosa)
        todasGlosasGuia.push({
          codigo_glosa: codigoGlosa,
          descricao: descricaoANS || descricaoGlosa || `Código de glosa: ${codigoGlosa}`,
          nivel: 'guia'
        })
      }
    }

    // Buscar glosas no nível do protocolo
    const glosasProtocolo = getElements(guia, 'relacaoGlosa')
    for (const glosaNode of glosasProtocolo) {
      const codigo = getElementText(glosaNode, 'tipoGlosa') || getElementText(glosaNode, 'codigoGlosa')
      if (codigo) {
        const descricaoANS = await buscarDescricaoGlosa(codigo)
        todasGlosasGuia.push({
          codigo_glosa: codigo,
          descricao: descricaoANS || `Código de glosa: ${codigo}`,
          nivel: 'protocolo'
        })
      }
    }

    // Se não encontrou glosa, usar dos itens
    if (!codigoGlosa && codigosGlosaPorItem.length > 0) {
      codigoGlosa = codigosGlosaPorItem[0]
      const descricaoANS = await buscarDescricaoGlosa(codigoGlosa)
      descricaoGlosa = descricaoANS || `Código de glosa: ${codigoGlosa}`
      motivoGlosa = descricaoGlosa
    }

    const valorGlosaFinal = valorGlosaGuia > 0 ? valorGlosaGuia : glosaPorItem

    return {
      registro_ans: dadosCabecalho?.registroANS || '',
      numero_demonstrativo: dadosCabecalho?.numeroDemonstrativo || '',
      nome_operadora: dadosCabecalho?.nomeOperadora || '',
      cnpj_operadora: dadosCabecalho?.cnpjOperadora || '',
      data_emissao: dadosCabecalho?.dataEmissao || '',
      codigo_prestador_operadora: codigoPrestadorNaOperadora || '', // <-- ADICIONADO
      numero_lote_prestador: dadosProtocolo?.numeroLotePrestador || '',
      numero_protocolo: dadosProtocolo?.numeroProtocolo || '',
      data_protocolo: dadosProtocolo?.dataProtocolo || '',
      situacao_protocolo: dadosProtocolo?.situacaoProtocolo || '',
      numero_guia_prestador: numeroGuiaPrestador,
      numero_guia_operadora: numeroGuiaOperadora,
      senha: senha,
      numero_carteira: numeroCarteira,
      data_inicio_fat: dataInicioFat,
      data_fim_fat: dataFimFat,
      hora_inicio_fat: horaInicioFat,
      hora_fim_fat: horaFimFat,
      situacao_guia: situacaoGuia,
      nome_beneficiario: nomeBeneficiario,
      valor_informado_guia: valorInformadoGuia,
      valor_processado_guia: valorProcessadoGuia,
      valor_liberado_guia: valorLiberadoGuia,
      valor_glosa_guia: valorGlosaFinal,
      codigo_glosa: codigoGlosa,
      descricao_glosa: descricaoGlosa,
      motivo_glosa: motivoGlosa,
      itens: itensProcessados,
      todas_glosas: todasGlosasGuia,
      valor_informado_protocolo: dadosProtocolo?.valorInformadoProtocolo || 0,
      valor_processado_protocolo: dadosProtocolo?.valorProcessadoProtocolo || 0,
      valor_liberado_protocolo: dadosProtocolo?.valorLiberadoProtocolo || 0,
      valor_glosa_protocolo: dadosProtocolo?.valorGlosaProtocolo || 0
    }
  }

  const parseXMLTISS = async (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')

    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) throw new Error('XML inválido ou mal formatado')

    const cabecalhoPrincipal = getElements(xmlDoc, 'cabecalho')[0] || xmlDoc
    const padrao = getElementText(cabecalhoPrincipal, 'Padrao') || getElementText(cabecalhoPrincipal, 'padrao') || '4.01.00'
    const tipoTransacao = getElementText(xmlDoc, 'tipoTransacao')
    const isDemoAnaliseConta = tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA'

    setVersaoPadrao(padrao)

    const sequencialTransacao = getElementText(cabecalhoPrincipal, 'sequencialTransacao')
    const dataRegistroTransacao = getElementText(cabecalhoPrincipal, 'dataRegistroTransacao')
    const horaRegistroTransacao = getElementText(cabecalhoPrincipal, 'horaRegistroTransacao')

    const origem = getElements(cabecalhoPrincipal, 'origem')[0] || cabecalhoPrincipal
    const registroANSOrigem = getElementText(origem, 'registroANS')

    // =============================================
    // EXTRAIR codigoPrestadorNaOperadora
    // =============================================
    const destino = getElements(cabecalhoPrincipal, 'destino')[0] || cabecalhoPrincipal
    const identificacaoPrestador = getElements(destino, 'identificacaoPrestador')[0] || destino
    const codigoPrestadorNaOperadora = getElementText(identificacaoPrestador, 'codigoPrestadorNaOperadora')
    const registroANSDestino = getElementText(destino, 'registroANS')
    const nomeOperadoraDestino = getElementText(destino, 'nomeOperadora')

    const valorInformadoGeral = parseNumber(getElementText(xmlDoc, 'valorInformadoGeral'))
    const valorProcessadoGeral = parseNumber(getElementText(xmlDoc, 'valorProcessadoGeral'))
    const valorLiberadoGeral = parseNumber(getElementText(xmlDoc, 'valorLiberadoGeral'))
    const valorGlosaGeral = parseNumber(getElementText(xmlDoc, 'valorGlosaGeral'))

    // ===========================================
    // BUSCAR MÚLTIPLOS DEMONSTRATIVOS
    // ===========================================
    let demonstrativos = []
    let guiasDiretas = []

    if (isDemoAnaliseConta) {
      const operadoraParaPrestador = getElements(xmlDoc, 'operadoraParaPrestador')[0] || xmlDoc
      const demonstrativosRetorno = getElements(operadoraParaPrestador, 'demonstrativosRetorno')[0] || operadoraParaPrestador
      demonstrativos = getElements(demonstrativosRetorno, 'demonstrativoAnaliseConta')

      if (demonstrativos.length === 0) {
        demonstrativos = getElements(xmlDoc, 'demonstrativoAnaliseConta')
      }
    } else {
      const prestadorParaOperadora = getElements(xmlDoc, 'prestadorParaOperadora')[0] || xmlDoc
      guiasDiretas = getElements(prestadorParaOperadora, 'relacaoGuias')
    }

    console.log(`📊 Demonstrativos encontrados: ${demonstrativos.length}`)

    const todosGuiasCompletas = []
    const todasGlosas = []
    const demonstrativosInfo = []
    let totalGeralGlosas = 0
    let dadosDemoPrincipal = null

    // Processar cada demonstrativo
    for (let demoIndex = 0; demoIndex < demonstrativos.length; demoIndex++) {
      const demonstrativo = demonstrativos[demoIndex]

      console.log(`📋 Processando Demonstrativo ${demoIndex + 1}/${demonstrativos.length}`)

      const cabecalhoDemo = getElements(demonstrativo, 'cabecalhoDemonstrativo')[0] || demonstrativo
      const dadosCabecalho = {
        registroANS: getElementText(cabecalhoDemo, 'registroANS'),
        numeroDemonstrativo: getElementText(cabecalhoDemo, 'numeroDemonstrativo'),
        nomeOperadora: getElementText(cabecalhoDemo, 'nomeOperadora'),
        cnpjOperadora: getElementText(cabecalhoDemo, 'numeroCNPJ'),
        dataEmissao: getElementText(cabecalhoDemo, 'dataEmissao')
      }

      const dadosConta = getElements(demonstrativo, 'dadosConta')[0] || demonstrativo
      const dadosProtocoloNode = getElements(dadosConta, 'dadosProtocolo')[0] || dadosConta

      const dadosProtocoloObj = {
        numeroLotePrestador: getElementText(dadosProtocoloNode, 'numeroLotePrestador'),
        numeroProtocolo: getElementText(dadosProtocoloNode, 'numeroProtocolo'),
        dataProtocolo: getElementText(dadosProtocoloNode, 'dataProtocolo'),
        situacaoProtocolo: getElementText(dadosProtocoloNode, 'situacaoProtocolo'),
        valorInformadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorInformadoProtocolo')),
        valorProcessadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorProcessadoProtocolo')),
        valorLiberadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorLiberadoProtocolo')),
        valorGlosaProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorGlosaProtocolo'))
      }

      const valorInformadoGeralDemo = parseNumber(getElementText(demonstrativo, 'valorInformadoGeral')) || dadosProtocoloObj.valorInformadoProtocolo
      const valorGlosaGeralDemo = parseNumber(getElementText(demonstrativo, 'valorGlosaGeral')) || dadosProtocoloObj.valorGlosaProtocolo

      demonstrativosInfo.push({
        registroANS: dadosCabecalho.registroANS,
        numeroDemonstrativo: dadosCabecalho.numeroDemonstrativo,
        nomeOperadora: dadosCabecalho.nomeOperadora,
        dataEmissao: dadosCabecalho.dataEmissao,
        numeroProtocolo: dadosProtocoloObj.numeroProtocolo,
        numeroLote: dadosProtocoloObj.numeroLotePrestador,
        valorInformado: valorInformadoGeralDemo,
        valorGlosa: valorGlosaGeralDemo,
        totalGuias: 0
      })

      if (demoIndex === 0) {
        dadosDemoPrincipal = {
          registroANS: dadosCabecalho.registroANS,
          numeroDemonstrativo: dadosCabecalho.numeroDemonstrativo,
          nomeOperadora: dadosCabecalho.nomeOperadora,
          cnpjOperadora: dadosCabecalho.cnpjOperadora,
          dataEmissao: dadosCabecalho.dataEmissao,
          numeroProtocolo: dadosProtocoloObj.numeroProtocolo,
          numeroLote: dadosProtocoloObj.numeroLotePrestador,
          dataProtocolo: dadosProtocoloObj.dataProtocolo,
          situacaoProtocolo: dadosProtocoloObj.situacaoProtocolo,
          valorInformadoProtocolo: dadosProtocoloObj.valorInformadoProtocolo,
          valorProcessadoProtocolo: dadosProtocoloObj.valorProcessadoProtocolo,
          valorLiberadoProtocolo: dadosProtocoloObj.valorLiberadoProtocolo,
          valorGlosaProtocolo: dadosProtocoloObj.valorGlosaProtocolo,
          valorInformadoGeral,
          valorProcessadoGeral,
          valorLiberadoGeral,
          valorGlosaGeral,
          codigoPrestadorNaOperadora // <-- ADICIONADO
        }
      }

      const guias = getElements(dadosProtocoloNode, 'relacaoGuias')
      console.log(`   Guias encontradas: ${guias.length}`)
      demonstrativosInfo[demoIndex].totalGuias = guias.length

      for (const guia of guias) {
        const guiaCompleta = await processarGuia(guia, dadosProtocoloObj, dadosCabecalho, codigoPrestadorNaOperadora)
        todosGuiasCompletas.push(guiaCompleta)

        if (guiaCompleta.valor_glosa_guia > 0) {
          todasGlosas.push(guiaCompleta)
          totalGeralGlosas += guiaCompleta.valor_glosa_guia
        }
      }
    }

    // Fallback: buscar guias diretamente se não encontrou demonstrativos
    if (demonstrativos.length === 0 && guiasDiretas.length > 0) {
      console.log(`⚠️ Nenhum demonstrativo encontrado, processando ${guiasDiretas.length} guias diretamente...`)

      let dadosProtocoloObj = {}
      let dadosCabecalhoObj = {}

      const dadosProtocoloNode = getElements(xmlDoc, 'dadosProtocolo')[0]
      if (dadosProtocoloNode) {
        dadosProtocoloObj = {
          numeroLotePrestador: getElementText(dadosProtocoloNode, 'numeroLotePrestador'),
          numeroProtocolo: getElementText(dadosProtocoloNode, 'numeroProtocolo'),
          dataProtocolo: getElementText(dadosProtocoloNode, 'dataProtocolo'),
          situacaoProtocolo: getElementText(dadosProtocoloNode, 'situacaoProtocolo'),
          valorInformadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorInformadoProtocolo')),
          valorProcessadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorProcessadoProtocolo')),
          valorLiberadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorLiberadoProtocolo')),
          valorGlosaProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorGlosaProtocolo'))
        }
      }

      dadosCabecalhoObj = {
        registroANS: registroANSDestino || registroANSOrigem,
        numeroDemonstrativo: '1',
        nomeOperadora: nomeOperadoraDestino || '',
        cnpjOperadora: '',
        dataEmissao: new Date().toISOString().split('T')[0]
      }

      for (const guia of guiasDiretas) {
        const guiaCompleta = await processarGuia(guia, dadosProtocoloObj, dadosCabecalhoObj, codigoPrestadorNaOperadora)
        todosGuiasCompletas.push(guiaCompleta)

        if (guiaCompleta.valor_glosa_guia > 0) {
          todasGlosas.push(guiaCompleta)
          totalGeralGlosas += guiaCompleta.valor_glosa_guia
        }
      }
    }

    const epilogo = getElements(xmlDoc, 'epilogo')[0] || xmlDoc
    const hash = getElementText(epilogo, 'hash')

    console.log(`✅ Processado! Demonstrativos: ${demonstrativos.length} | Guias: ${todosGuiasCompletas.length} | Glosas: ${todasGlosas.length} | Valor: R$ ${totalGeralGlosas.toFixed(2)}`)

    setDemonstrativosList(demonstrativosInfo)
    setDadosDemonstrativo(dadosDemoPrincipal || {})

    return {
      sequencialTransacao,
      dataRegistroTransacao,
      horaRegistroTransacao,
      registroANS: registroANSDestino || registroANSOrigem,
      codigoPrestadorNaOperadora, // <-- RETORNADO
      nomeOperadora: nomeOperadoraDestino,
      padrao,
      tipoTransacao,
      codigoPrestador: codigoPrestadorNaOperadora,
      dadosDemonstrativo: dadosDemoPrincipal,
      demonstrativos: demonstrativosInfo,
      valorInformadoGeral,
      valorProcessadoGeral,
      valorLiberadoGeral,
      valorGlosaGeral,
      guias: todosGuiasCompletas,
      glosas: todasGlosas,
      totalGuias: todosGuiasCompletas.length,
      totalGlosas: todasGlosas.length,
      valorTotalGlosas: totalGeralGlosas,
      hash,
      xmlOriginal: xmlText
    }
  }

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    if (!file.name.toLowerCase().endsWith('.xml')) {
      void swalInfo('Aviso', 'Por favor, selecione um arquivo XML válido')
      return
    }

    setUploading(true)
    try {
      const text = await file.text()
      const dados = await parseXMLTISS(text)
      setPreview(dados)
      setGlosasEncontradas(dados.glosas)
      setGuiasCompletas(dados.guias)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao processar XML:', error)
      void swalInfo('Aviso', `Erro ao processar XML: ${error.message}`)
    } finally {
      setUploading(false)
    }
  }

  const handleConfirmarImportacao = async () => {
    if (!preview || glosasEncontradas.length === 0) {
      void swalInfo('Aviso', 'Nenhuma glosa para importar')
      return
    }

    const tolerancia = 0.01
    if (preview.valorTotalGlosas - valorDisponivel > tolerancia) {
      void swalInfo('Aviso', `Valor total das glosas (R$ ${preview.valorTotalGlosas.toFixed(2)}) excede o valor disponível (R$ ${valorDisponivel.toFixed(2)})`)
      return
    }

    setProcessing(true)
    try {
      let totalImportado = 0
      let glosasInseridas = 0
      let guiasImportadas = 0
      let guiasAtualizadas = 0

      for (const guiaCompleta of guiasCompletas) {
        const { data: guiaExistente } = await supabase
          .from('guias_tiss')
          .select('id, valor_glosa_guia')
          .eq('conciliacao_id', conciliacaoId)
          .eq('numero_guia_prestador', guiaCompleta.numero_guia_prestador)
          .maybeSingle()

        const guiaData = {
          conciliacao_id: conciliacaoId,
          tenant_id: tenantId,
          unidade_id: conciliacao?.unidade_id || null,
          convenio_id: conciliacao?.convenio_id || null,
          numero_demonstrativo: guiaCompleta.numero_demonstrativo,
          registro_ans: guiaCompleta.registro_ans,
          nome_operadora: guiaCompleta.nome_operadora,
          cnpj_operadora: guiaCompleta.cnpj_operadora,
          codigo_prestador_operadora: guiaCompleta.codigo_prestador_operadora, // <-- SALVANDO
          data_emissao: guiaCompleta.data_emissao || null,
          numero_lote_prestador: guiaCompleta.numero_lote_prestador,
          numero_protocolo: guiaCompleta.numero_protocolo,
          data_protocolo: guiaCompleta.data_protocolo || null,
          situacao_protocolo: guiaCompleta.situacao_protocolo,
          numero_guia_prestador: guiaCompleta.numero_guia_prestador,
          numero_guia_operadora: guiaCompleta.numero_guia_operadora,
          senha: guiaCompleta.senha,
          numero_carteira: guiaCompleta.numero_carteira,
          data_inicio_fat: guiaCompleta.data_inicio_fat || null,
          data_fim_fat: guiaCompleta.data_fim_fat || null,
          hora_inicio_fat: guiaCompleta.hora_inicio_fat || null,
          hora_fim_fat: guiaCompleta.hora_fim_fat || null,
          situacao_guia: guiaCompleta.situacao_guia,
          nome_beneficiario: guiaCompleta.nome_beneficiario,
          valor_informado_guia: guiaCompleta.valor_informado_guia,
          valor_processado_guia: guiaCompleta.valor_processado_guia,
          valor_liberado_guia: guiaCompleta.valor_liberado_guia,
          valor_glosa_guia: guiaCompleta.valor_glosa_guia,
          codigo_glosa: guiaCompleta.codigo_glosa,
          descricao_glosa: guiaCompleta.descricao_glosa,
          motivo_glosa: guiaCompleta.motivo_glosa,
          status_conciliacao: guiaCompleta.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente',
          itens: guiaCompleta.itens,
          itens_processados: guiaCompleta.itens,
          todas_glosas: guiaCompleta.todas_glosas,
          versao_padrao: versaoPadrao,
          tipo_transacao: preview.tipoTransacao,
          hash_xml: preview.hash,
          updated_at: new Date()
        }

        let guiaId

        if (guiaExistente) {
          const { error: updateError } = await supabase
            .from('guias_tiss')
            .update(guiaData)
            .eq('id', guiaExistente.id)

          if (updateError) throw new Error(`Erro ao atualizar guia: ${updateError.message}`)
          guiaId = guiaExistente.id
          guiasAtualizadas++
          console.log(`✅ Guia atualizada: ${guiaCompleta.numero_guia_prestador}`)
        } else {
          const { data: insertedGuia, error: insertError } = await supabase
            .from('guias_tiss')
            .insert([{ ...guiaData, created_at: new Date() }])
            .select()
            .single()

          if (insertError) throw new Error(`Erro ao inserir guia: ${insertError.message}`)
          guiaId = insertedGuia.id
          guiasImportadas++
          console.log(`✅ Guia inserida: ${guiaCompleta.numero_guia_prestador}`)
        }

        // SALVAR GLOSA DA GUIA
        if (guiaCompleta.valor_glosa_guia > 0) {
          const { data: glosaExistente } = await supabase
            .from('glosas')
            .select('id, status, possui_recurso, recurso_id, valor, metadata')
            .eq('conciliacao_id', conciliacaoId)
            .eq('guia_tiss_id', guiaId)
            .maybeSingle()

          const glosaData = {
            tenant_id: tenantId,
            conciliacao_id: conciliacaoId,
            unidade_id: conciliacao?.unidade_id || null,
            convenio_id: conciliacao?.convenio_id || null,
            guia_tiss_id: guiaId,
            codigo_glosa: String(guiaCompleta.codigo_glosa || 'N/A').substring(0, 50),
            descricao: String(guiaCompleta.descricao_glosa || `Glosa na guia ${guiaCompleta.numero_guia_prestador}`).substring(0, 255),
            motivo: (guiaCompleta.motivo_glosa || '').substring(0, 500),
            valor: guiaCompleta.valor_glosa_guia,
            status: 'pendente',
            data_identificacao: new Date().toISOString().split('T')[0],
            possui_recurso: false,
            metadata: {
              origem: 'importacao_xml',
              protocolo: preview.dadosDemonstrativo?.numeroProtocolo,
              versao_padrao: preview.padrao,
              codigo_ans: guiaCompleta.codigo_glosa,
              numero_guia: guiaCompleta.numero_guia_prestador,
              senha: guiaCompleta.senha,
              numero_carteira: guiaCompleta.numero_carteira,
              itens: guiaCompleta.itens,
              todas_glosas: guiaCompleta.todas_glosas,
              data_importacao: new Date().toISOString(),
              nome_operadora: guiaCompleta.nome_operadora,
              registro_ans: guiaCompleta.registro_ans,
              numero_demonstrativo: guiaCompleta.numero_demonstrativo,
              data_emissao: guiaCompleta.data_emissao,
              situacao_protocolo: guiaCompleta.situacao_protocolo,
              valor_informado_guia: guiaCompleta.valor_informado_guia,
              valor_processado_guia: guiaCompleta.valor_processado_guia,
              valor_liberado_guia: guiaCompleta.valor_liberado_guia,
              codigo_prestador_operadora: guiaCompleta.codigo_prestador_operadora // <-- SALVANDO
            }
          }

          if (glosaExistente) {
            const temRecursoVinculado = glosaExistente.possui_recurso === true || Boolean(glosaExistente.recurso_id)
            const atualizacaoGlosa = {
              ...glosaData,
              // Reimportar o demonstrativo nunca pode reabrir/desfazer uma decisão já existente.
              status: glosaExistente.status || glosaData.status,
              possui_recurso: glosaExistente.possui_recurso === true,
              valor: temRecursoVinculado ? glosaExistente.valor : glosaData.valor,
              metadata: {
                ...(glosaExistente.metadata || {}),
                ...(glosaData.metadata || {})
              }
            }
            await supabase
              .from('glosas')
              .update(atualizacaoGlosa)
              .eq('id', glosaExistente.id)
          } else {
            await supabase
              .from('glosas')
              .insert([{ ...glosaData, created_at: new Date() }])
          }
          glosasInseridas++
          totalImportado += guiaCompleta.valor_glosa_guia
        }
      }

      const { data: todasGlosas } = await supabase
        .from('glosas')
        .select('valor')
        .eq('conciliacao_id', conciliacaoId)

      const novoTotalGlosas = todasGlosas.reduce((sum, g) => sum + (g.valor || 0), 0)

      await supabase
        .from('conciliacoes')
        .update({
          valor_glosa: novoTotalGlosas,
          status: novoTotalGlosas > 0 ? 'pendente' : 'conciliado',
          codigo_prestador_operadora: preview.codigoPrestadorNaOperadora, // <-- SALVANDO NA CONCILIAÇÃO
          updated_at: new Date()
        })
        .eq('id', conciliacaoId)

      let mensagem = []
      if (guiasImportadas > 0) mensagem.push(`${guiasImportadas} guia(s) importada(s)`)
      if (guiasAtualizadas > 0) mensagem.push(`${guiasAtualizadas} guia(s) atualizada(s)`)
      if (glosasInseridas > 0) mensagem.push(`${glosasInseridas} glosa(s) inserida(s)`)

      if (preview.demonstrativos && preview.demonstrativos.length > 1) {
        mensagem.push(`📋 ${preview.demonstrativos.length} demonstrativos processados`)
      }

      mensagem.push(`Versão: ${versaoPadrao}`)
      mensagem.push(`Total de glosas: R$ ${totalImportado.toFixed(2)}`)

      void swalInfo('Aviso', mensagem.join('\n'))

      setShowPreview(false)
      setPreview(null)
      setGlosasEncontradas([])
      setGuiasCompletas([])
      if (fileInputRef.current) fileInputRef.current.value = ''
      onProcessado()

    } catch (error) {
      console.error('Erro na importação:', error)
      void swalInfo('Aviso', `Erro na importação: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleCancelarPreview = () => {
    setShowPreview(false)
    setPreview(null)
    setGlosasEncontradas([])
    setGuiasCompletas([])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="mb-4">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 bg-blue-100 rounded-lg">
            <Database className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-medium text-gray-900">Importar XML TISS</h3>
            <p className="text-xs text-gray-600">Upload do Demonstrativo de Análise de Conta (Padrão ANS 4.01.00, 4.02.00 e 4.03.00)</p>
            <p className="text-xs text-green-600 mt-1">✓ Suporte a MÚLTIPLOS demonstrativos no mesmo arquivo</p>
            <p className="text-xs text-green-600">✓ Busca automática da descrição das glosas pela Tabela 38 ANS</p>
            <p className="text-xs text-green-600">✓ Suporte a detalhes de guia e glosas por item</p>
            <p className="text-xs text-green-600">✓ Salva TODOS os dados do XML (itens, glosas, valores)</p>
            <p className="text-xs text-green-600">✓ Salva código do prestador na operadora (codigoPrestadorNaOperadora)</p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xml,text/xml,application/xml"
          onChange={handleFileSelect}
          className="hidden"
          id="xml-tiss-upload"
        />

        <label
          htmlFor="xml-tiss-upload"
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 sm:inline-flex sm:w-auto"
        >
          <Upload className="w-4 h-4" />
          {uploading ? 'Processando...' : 'Selecionar XML TISS'}
        </label>
      </div>

      {showPreview && preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-2 sm:p-4">
          <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-6xl">
            <div className="sticky top-0 flex items-start justify-between gap-3 border-b bg-gradient-to-r from-blue-50 to-indigo-50 p-3 sm:p-4">
              <div className="min-w-0">
                <h3 className="font-bold text-gray-900 text-lg">Confirmar Importação de Glosas</h3>
                <p className="break-words text-sm text-gray-600">Versão: {preview.padrao} | Tipo: {preview.tipoTransacao}</p>
                <p className="text-xs text-blue-600">Código Prestador: {preview.codigoPrestadorNaOperadora || 'N/A'}</p>
                {preview.demonstrativos && preview.demonstrativos.length > 1 && (
                  <p className="text-xs text-blue-600 mt-1">📋 {preview.demonstrativos.length} demonstrativos encontrados</p>
                )}
              </div>
              <button onClick={handleCancelarPreview} className="p-1.5 hover:bg-white/50 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-4">
              {preview.demonstrativos && preview.demonstrativos.length > 0 && (
                <div className="bg-gray-50 rounded-lg p-4 border">
                  <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    Demonstrativos ({preview.demonstrativos.length})
                  </h4>
                  <div className="space-y-2">
                    {preview.demonstrativos.map((demo, idx) => (
                      <div key={idx} className="bg-white rounded-lg p-3 border">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="font-medium text-sm">{demo.nomeOperadora}</p>
                            <p className="text-xs text-gray-500">Nº {demo.numeroDemonstrativo} | Registro ANS: {demo.registroANS}</p>
                            <p className="text-xs text-gray-500">Protocolo: {demo.numeroProtocolo} | Lote: {demo.numeroLote}</p>
                          </div>
                          <div className="text-left sm:text-right">
                            <p className="text-sm font-semibold text-blue-600">R$ {demo.valorInformado?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                            {demo.valorGlosa > 0 && (
                              <p className="text-xs text-red-600">Glosa: R$ {demo.valorGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                            )}
                            <p className="text-xs text-gray-400">{demo.totalGuias} guias</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-semibold text-gray-900 mb-3">Resumo da Importação</h4>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
                  <div className="bg-white rounded-lg p-3 text-center">
                    <p className="text-gray-500">Demonstrativos</p>
                    <p className="text-2xl font-bold text-purple-600">{preview.demonstrativos?.length || 1}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 text-center">
                    <p className="text-gray-500">Total Guias</p>
                    <p className="text-2xl font-bold text-blue-600">{guiasCompletas.length}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 text-center">
                    <p className="text-gray-500">Guias com Glosa</p>
                    <p className="text-2xl font-bold text-orange-600">{glosasEncontradas.length}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 text-center">
                    <p className="text-gray-500">Valor Informado</p>
                    <p className="text-lg font-bold text-blue-600">R$ {preview.valorInformadoGeral?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 text-center bg-red-50">
                    <p className="text-gray-500">Total Glosas</p>
                    <p className="text-2xl font-bold text-red-600">R$ {preview.valorTotalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>
              </div>

              {glosasEncontradas.length > 0 && (
                <div className="border rounded-lg overflow-hidden">
                  <h4 className="font-semibold text-gray-900 p-4 bg-gray-50 border-b flex items-center gap-2">
                    <List className="w-4 h-4 text-red-600" />
                    Guias com Glosa ({glosasEncontradas.length})
                  </h4>
                  <div className="divide-y max-h-96 overflow-y-auto">
                    {glosasEncontradas.map((guia, idx) => (
                      <div key={idx} className="p-4 hover:bg-gray-50">
                        <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="font-medium text-gray-900">Guia: {guia.numero_guia_prestador}</p>
                            <p className="text-xs text-gray-500">Senha: {guia.senha} | Carteira: {guia.numero_carteira}</p>
                            {guia.nome_beneficiario && (
                              <p className="text-xs text-gray-500 mt-1">Beneficiário: {guia.nome_beneficiario}</p>
                            )}
                            {guia.codigo_prestador_operadora && (
                              <p className="text-xs text-blue-600 mt-1">Cód. Prestador: {guia.codigo_prestador_operadora}</p>
                            )}
                            {guia.data_inicio_fat && guia.data_inicio_fat !== '0001-01-01' && (
                              <p className="text-xs text-gray-500">Data Início: {new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR')}</p>
                            )}
                          </div>
                          <div className="text-left sm:text-right">
                            <p className="font-bold text-red-600">R$ {guia.valor_glosa_guia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                            {guia.codigo_glosa && (
                              <span className="inline-block mt-1 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs">
                                Cód: {guia.codigo_glosa}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-sm text-gray-700">{guia.descricao_glosa || guia.motivo_glosa}</p>
                        {guia.itens && guia.itens.length > 0 && (
                          <details className="mt-2">
                            <summary className="text-xs text-blue-600 cursor-pointer">
                              {guia.itens.length} procedimento(s) na guia
                            </summary>
                            <div className="mt-2 space-y-2 pl-2 border-l-2 border-gray-200">
                              {guia.itens.map((item, itemIdx) => (
                                <div key={itemIdx} className="text-xs p-2 bg-gray-50 rounded">
                                  <p className="font-medium">Item {item.sequencial_item}: {item.descricao_procedimento}</p>
                                  <p className="text-gray-500">
                                    Data: {item.data_realizacao} |
                                    Valor: R$ {item.valor_informado.toFixed(2)} |
                                    Processado: R$ {item.valor_processado.toFixed(2)}
                                  </p>
                                  {item.glosas && item.glosas.length > 0 && (
                                    <div className="mt-1">
                                      <p className="text-red-600 font-medium">Glosas do item:</p>
                                      {item.glosas.map((g, gIdx) => (
                                        <p key={gIdx} className="text-red-500 ml-2">
                                          Cód: {g.codigo_glosa} - R$ {g.valor_glosa.toFixed(2)} - {g.descricao}
                                        </p>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t bg-gray-50 p-3 sm:flex-row sm:justify-end sm:p-4">
              <button onClick={handleCancelarPreview} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">
                Cancelar
              </button>
              <button
                onClick={handleConfirmarImportacao}
                disabled={processing || preview.valorTotalGlosas === 0}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 disabled:opacity-50 sm:w-auto"
              >
                {processing ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                {processing ? 'Importando...' : `Confirmar Importação (R$ ${preview.valorTotalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL - Glosas
// =============================================
export default function Glosas() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const isClinicRoute = location.pathname.startsWith('/clinica/')
  const backHref = isClinicRoute ? '/clinica/glosas-recursos' : '/conciliacao'
  const recursoHref = isClinicRoute ? `/clinica/conciliacao/${id}/recursos` : `/conciliacao/recursos/${id}`
  const [loading, setLoading] = useState(true)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [guias, setGuias] = useState([])
  const [anexos, setAnexos] = useState([])
  const [buscarDescricao, setBuscarDescricao] = useState(false)
  const [descricaoEncontrada, setDescricaoEncontrada] = useState(null)
  const [showFormularioCompleto, setShowFormularioCompleto] = useState(false)

  const [formData, setFormData] = useState({
    numero_guia_prestador: '',
    numero_guia_operadora: '',
    senha: '',
    numero_carteira: '',
    data_atendimento: '',
    codigo_glosa: '',
    descricao: '',
    motivo: '',
    valor: '',
    procedimento: '',
    especialidade: '',
    profissional: '',
    observacoes: ''
  })

  useEffect(() => { carregarDados() }, [id])

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data: conc } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      setConciliacao(conc)

      // Se a glosa já foi reconhecida em uma guia por análise/pagamento,
      // materializa o registro operacional sem exigir nova importação.
      const { error: materializacaoError } = await supabase.rpc(
        'materializar_glosas_existentes_conciliacao',
        { p_conciliacao_id: id }
      )
      if (materializacaoError) {
        console.warn('Não foi possível materializar glosas já existentes:', materializacaoError)
      }

      const { data: glos } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setGlosas(glos || [])

      const { data: guiasData } = await supabase
        .from('guias_tiss')
        .select('*, codigo_prestador_operadora, itens_processados, todas_glosas')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setGuias(guiasData || [])

      const { data: anex } = await supabase
        .from('anexos')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setAnexos(anex || [])
    } catch (error) {
      console.error('Erro:', error)
    } finally {
      setLoading(false)
    }
  }

  const buscarDescricaoGlosaOnline = async (codigo) => {
    if (!codigo || codigo.length < 2) {
      setDescricaoEncontrada(null)
      return null
    }

    if (CODIGOS_GLOSA_ANS[codigo]) {
      setDescricaoEncontrada(CODIGOS_GLOSA_ANS[codigo])
      setFormData(prev => ({ ...prev, descricao: CODIGOS_GLOSA_ANS[codigo] }))
      return CODIGOS_GLOSA_ANS[codigo]
    }

    setBuscarDescricao(true)
    try {
      const { data, error } = await supabase
        .rpc('buscar_descricao_glosa', { codigo_glosa: codigo })

      if (error) throw error

      if (data) {
        setDescricaoEncontrada(data)
        setFormData(prev => ({ ...prev, descricao: data }))
        return data
      } else {
        setDescricaoEncontrada(null)
        return null
      }
    } catch (error) {
      console.error('Erro ao buscar descrição:', error)
      setDescricaoEncontrada(null)
      return null
    } finally {
      setBuscarDescricao(false)
    }
  }

  const handleCodigoGlosaChange = async (e) => {
    const codigo = e.target.value
    setFormData({ ...formData, codigo_glosa: codigo })

    if (codigo && codigo.trim()) {
      await buscarDescricaoGlosaOnline(codigo.trim())
    } else {
      setDescricaoEncontrada(null)
    }
  }

  const handleAddGlosa = async (e) => {
    e.preventDefault()

    const valor = parseFloat(formData.valor)
    const valorDisponivelCalc = (conciliacao?.valor_cobrado || 0) - (conciliacao?.valor_pago || 0)

    if (isNaN(valor) || valor <= 0) {
      void swalInfo('Aviso', 'Valor inválido')
      return
    }

    if (valor > valorDisponivelCalc) {
      void swalInfo('Aviso', `Valor excede o disponível (R$ ${valorDisponivelCalc.toFixed(2)})`)
      return
    }

    if (!formData.codigo_glosa.trim()) {
      void swalInfo('Aviso', 'Código da glosa é obrigatório')
      return
    }

    if (!formData.descricao.trim()) {
      void swalInfo('Aviso', 'Descrição da glosa é obrigatória')
      return
    }

    if (!formData.numero_guia_prestador.trim()) {
      void swalInfo('Aviso', 'Número da Guia é obrigatório')
      return
    }

    try {
      let guiaId = null
      const { data: guiaExistente } = await supabase
        .from('guias_tiss')
        .select('id, valor_glosa_guia, valor_glosa_original')
        .eq('conciliacao_id', id)
        .eq('numero_guia_prestador', formData.numero_guia_prestador)
        .maybeSingle()

      if (guiaExistente) {
        guiaId = guiaExistente.id
      } else {
        const guiaData = {
          conciliacao_id: id,
          tenant_id: conciliacao.tenant_id,
          unidade_id: conciliacao.unidade_id,
          convenio_id: conciliacao.convenio_id || null,
          numero_guia_prestador: formData.numero_guia_prestador,
          numero_guia_operadora: formData.numero_guia_operadora || null,
          senha: formData.senha || null,
          numero_carteira: formData.numero_carteira || null,
          data_inicio_fat: formData.data_atendimento || null,
          status_conciliacao: 'com_glosa',
          valor_glosa_guia: valor,
          valor_glosa_original: valor,
          created_at: new Date(),
          updated_at: new Date()
        }

        Object.keys(guiaData).forEach(key => {
          if (guiaData[key] === undefined || guiaData[key] === '') delete guiaData[key]
        })

        const { data: novaGuia, error: guiaError } = await supabase
          .from('guias_tiss')
          .insert(guiaData)
          .select()
          .single()

        if (guiaError) throw new Error(`Erro ao criar guia: ${guiaError.message}`)
        guiaId = novaGuia.id
      }

      const glosaData = {
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        unidade_id: conciliacao.unidade_id,
        convenio_id: conciliacao.convenio_id || null,
        guia_tiss_id: guiaId,
        codigo_glosa: formData.codigo_glosa.substring(0, 50),
        descricao: formData.descricao.substring(0, 255),
        motivo: (formData.motivo || formData.descricao).substring(0, 500),
        valor: valor,
        status: 'pendente',
        data_identificacao: new Date().toISOString().split('T')[0],
        possui_recurso: false,
        metadata: {
          origem: 'manual',
          codigo_ans: formData.codigo_glosa,
          numero_guia: formData.numero_guia_prestador,
          senha: formData.senha,
          numero_carteira: formData.numero_carteira,
          data_atendimento: formData.data_atendimento,
          procedimento: formData.procedimento,
          especialidade: formData.especialidade,
          profissional: formData.profissional,
          observacoes: formData.observacoes,
          data_criacao: new Date().toISOString()
        }
      }

      Object.keys(glosaData).forEach(key => {
        if (glosaData[key] === undefined) delete glosaData[key]
      })

      const { error: insertError } = await supabase.from('glosas').insert(glosaData)
      if (insertError) throw new Error(insertError.message)

      if (guiaExistente) {
        const glosaAtual = Number(guiaExistente.valor_glosa_guia) || 0
        const glosaOriginal = Math.max(Number(guiaExistente.valor_glosa_original) || 0, glosaAtual)
        const { error: guiaUpdateError } = await supabase.from('guias_tiss').update({
          valor_glosa_guia: glosaAtual + valor,
          valor_glosa_original: glosaOriginal + valor,
          status_conciliacao: 'com_glosa',
          updated_at: new Date().toISOString()
        }).eq('id', guiaId)
        if (guiaUpdateError) throw guiaUpdateError
      }

      await recalcularFinanceiroConciliacao(supabase, id, { recalcularPagamento: false })
      void swalInfo('Aviso', 'Glosa adicionada com sucesso!')

      setFormData({
        numero_guia_prestador: '',
        numero_guia_operadora: '',
        senha: '',
        numero_carteira: '',
        data_atendimento: '',
        codigo_glosa: '',
        descricao: '',
        motivo: '',
        valor: '',
        procedimento: '',
        especialidade: '',
        profissional: '',
        observacoes: ''
      })
      setDescricaoEncontrada(null)
      setShowFormularioCompleto(false)
      carregarDados()
    } catch (error) {
      console.error('Erro:', error)
      void swalInfo('Aviso', `Erro: ${error.message}`)
    }
  }

  const handleRemoverGlosa = async (glosaId, valor) => {
    if (!await swalConfirmText('Remover esta glosa?')) return
    try {
      const { data: glosaRemovida, error: glosaFetchError } = await supabase
        .from('glosas')
        .select('id, guia_tiss_id, possui_recurso, recurso_id')
        .eq('id', glosaId)
        .single()
      if (glosaFetchError) throw glosaFetchError
      if (glosaRemovida?.possui_recurso || glosaRemovida?.recurso_id) {
        void swalInfo('Aviso', 'Esta glosa possui recurso vinculado e não pode ser removida diretamente.')
        return
      }

      const { data: guiaAtual } = glosaRemovida?.guia_tiss_id
        ? await supabase.from('guias_tiss')
            .select('valor_glosa_guia, valor_glosa_original')
            .eq('id', glosaRemovida.guia_tiss_id)
            .single()
        : { data: null }

      const { error: deleteError } = await supabase.from('glosas').delete().eq('id', glosaId)
      if (deleteError) throw deleteError

      if (glosaRemovida?.guia_tiss_id && guiaAtual) {
        await supabase.from('guias_tiss').update({
          valor_glosa_guia: Math.max(0, (Number(guiaAtual.valor_glosa_guia) || 0) - valor),
          valor_glosa_original: Math.max(0, (Number(guiaAtual.valor_glosa_original) || 0) - valor),
          updated_at: new Date().toISOString()
        }).eq('id', glosaRemovida.guia_tiss_id)
      }

      await recalcularFinanceiroConciliacao(supabase, id, { recalcularPagamento: false })
      carregarDados()
    } catch (error) {
      console.error('Erro:', error)
      void swalInfo('Aviso', 'Erro ao remover')
    }
  }

  const handleVerGuia = (guiaId) => {
    navigate(`/conciliacao/guia/${guiaId}`)
  }

  const handleIrParaRecurso = () => {
    navigate(recursoHref)
  }

  const handleVoltar = async () => {
    if (glosas.length > 0) {
      if (await swalConfirmText('Glosas adicionadas. Deseja registrar um recurso agora?')) {
        navigate(recursoHref)
      } else {
        navigate(backHref)
      }
    } else {
      navigate(backHref)
    }
  }

  if (loading) {
    if (isClinicRoute) return <ClinicPage><ClinicLoading label="Carregando glosas da conciliação..." /></ClinicPage>
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  const valorDisponivelCalc = (conciliacao?.valor_cobrado || 0) - (conciliacao?.valor_pago || 0)
  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)

  const Shell = isClinicRoute ? ClinicPage : 'div'

  return (
    <Shell className={isClinicRoute ? '' : 'min-h-screen bg-gray-50'}>
      {isClinicRoute ? (
        <>
          <ClinicPageHeader
            title="Glosas da conciliação"
            description="Revise glosas identificadas, complemente dados e encaminhe os itens para recurso sem perder o vínculo com a guia clínica."
            icon={AlertCircle}
            eyebrow="Clínica › Glosas e recursos"
            meta={<ClinicStatusBadge tone="rose">Lote {conciliacao?.numero_lote || '—'}</ClinicStatusBadge>}
            actions={<Link to={backHref} className={clinicSecondaryButtonClass}><ArrowLeft className="h-4 w-4" />Voltar à central</Link>}
          />
          <section className="grid gap-3 sm:grid-cols-3">
            <ClinicMetricCard label="Valor cobrado" value={`R$ ${Number(conciliacao?.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={Receipt} tone="sky" />
            <ClinicMetricCard label="Total de glosas" value={`R$ ${Number(totalGlosas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={FileWarning} tone="rose" />
            <ClinicMetricCard label="Saldo disponível" value={`R$ ${Number(valorDisponivelCalc || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={DollarSign} tone="amber" />
          </section>
        </>
      ) : (
        <div className="flex items-center gap-3 border-b bg-white px-3 py-3 sm:px-4">
          <Link to={backHref} className="p-1.5 hover:bg-gray-100 rounded-lg">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-lg font-bold text-gray-900">
              <GlosaGuiaIcon className="h-5 w-5 text-rose-600"/>
              Adicionar Glosas
            </h1>
            <p className="break-all text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
          </div>
        </div>
      )}

      <div className={isClinicRoute ? 'grid grid-cols-1 gap-4 lg:grid-cols-3' : 'grid grid-cols-1 gap-0 lg:grid-cols-3'}>
        <div className="lg:col-span-2 lg:border-r">
          <div className="p-3 sm:p-4">
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-600" />
                <div>
                  <p className="text-sm font-medium text-yellow-800">Status: {conciliacao?.status?.toUpperCase()}</p>
                  <p className="text-xs text-yellow-700">Glosas já identificadas em demonstrativos de análise ou pagamento são aproveitadas automaticamente. Não é necessário reimportar o demonstrativo para registrar recurso.</p>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-r from-red-50 to-orange-50 rounded-lg p-4 mb-4 border border-red-200">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4">
                <div><p className="text-xs text-gray-600">Valor Cobrado</p><p className="font-bold">R$ {conciliacao?.valor_cobrado?.toLocaleString('pt-BR')}</p></div>
                <div><p className="text-xs text-gray-600">Valor Pago</p><p className="font-bold text-green-600">R$ {conciliacao?.valor_pago?.toLocaleString('pt-BR')}</p></div>
                <div><p className="text-xs text-gray-600">Disponível</p><p className="font-bold text-orange-600">R$ {valorDisponivelCalc.toLocaleString('pt-BR')}</p></div>
              </div>
            </div>

            <UploadXMLGlosas
              conciliacaoId={id}
              tenantId={conciliacao?.tenant_id}
              conciliacao={conciliacao}
              onProcessado={carregarDados}
              valorDisponivel={valorDisponivelCalc}
            />

            <button
              onClick={() => setShowFormularioCompleto(!showFormularioCompleto)}
              className={isClinicRoute ? clinicPrimaryButtonClass + ' mb-4 w-full' : 'w-full mb-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center justify-center gap-2'}
            >
              <Plus className="w-4 h-4" />
              {showFormularioCompleto ? 'Ocultar Formulário' : 'Nova Glosa Manual com Dados da Guia'}
            </button>

            {showFormularioCompleto && (
              <form onSubmit={handleAddGlosa} className="bg-white rounded-lg border mb-4 overflow-hidden">
                <div className="bg-gradient-to-r from-blue-600 to-indigo-700 px-4 py-2.5">
                  <h3 className="font-medium text-white flex items-center gap-2">
                    <FileCode className="w-4 h-4" /> Dados da Guia e Glosa
                  </h3>
                </div>

                <div className="p-4 space-y-4">
                  <div className="border rounded-lg p-3 bg-gray-50">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-blue-700">
                      <FileText className="w-4 h-4" /> Dados da Guia
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          <Hash className="w-3.5 h-3.5 inline mr-1" /> Número da Guia *
                        </label>
                        <input
                          type="text"
                          value={formData.numero_guia_prestador}
                          onChange={(e) => setFormData({...formData, numero_guia_prestador: e.target.value})}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm"
                          placeholder="Ex: 1057671"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Número da Guia (Operadora)</label>
                        <input
                          type="text"
                          value={formData.numero_guia_operadora}
                          onChange={(e) => setFormData({...formData, numero_guia_operadora: e.target.value})}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm"
                          placeholder="Ex: 1057671"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Senha</label>
                        <input
                          type="text"
                          value={formData.senha}
                          onChange={(e) => setFormData({...formData, senha: e.target.value})}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm"
                          placeholder="Ex: 2505339452"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Número da Carteira</label>
                        <input
                          type="text"
                          value={formData.numero_carteira}
                          onChange={(e) => setFormData({...formData, numero_carteira: e.target.value})}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm"
                          placeholder="Ex: 09700032001684262"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Data do Atendimento</label>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                          <input
                            type="date"
                            value={formData.data_atendimento}
                            onChange={(e) => setFormData({...formData, data_atendimento: e.target.value})}
                            className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border rounded-lg p-3 bg-gray-50">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-red-700">
                      <AlertCircle className="w-4 h-4" /> Dados da Glosa
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1 flex items-center gap-1">
                          <Hash className="w-3.5 h-3.5" /> Código ANS *
                          <span className="text-gray-400 text-xs ml-1">(Tabela 38)</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={formData.codigo_glosa}
                            onChange={handleCodigoGlosaChange}
                            className="w-full px-3 py-1.5 border rounded-lg text-sm pr-8"
                            placeholder="Ex: 1705, 1814, 1414"
                            required
                          />
                          {buscarDescricao && (
                            <div className="absolute right-2 top-1/2 -translate-y-1/2">
                              <Loader className="w-4 h-4 animate-spin text-blue-500" />
                            </div>
                          )}
                        </div>
                        {descricaoEncontrada && (
                          <div className="mt-1 p-1.5 bg-green-50 border border-green-200 rounded text-xs text-green-700 flex items-start gap-1">
                            <Check className="w-3 h-3 mt-0.5 flex-shrink-0" />
                            <span>{descricaoEncontrada}</span>
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          <DollarSign className="w-3.5 h-3.5 inline mr-1" /> Valor da Glosa *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max={valorDisponivelCalc}
                          value={formData.valor}
                          onChange={(e) => setFormData({...formData, valor: e.target.value})}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm"
                          placeholder="0,00"
                          required
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium mb-1">Descrição *</label>
                        <input
                          type="text"
                          value={formData.descricao}
                          onChange={(e) => setFormData({...formData, descricao: e.target.value})}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm"
                          placeholder="Descrição da glosa (auto-preenchida ao digitar o código)"
                          required
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium mb-1">Motivo / Justificativa</label>
                        <textarea
                          rows={2}
                          value={formData.motivo}
                          onChange={(e) => setFormData({...formData, motivo: e.target.value})}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm resize-none"
                          placeholder="Informe o motivo detalhado da glosa..."
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border rounded-lg p-3 bg-gray-50">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-gray-700">
                      <ClipboardList className="w-4 h-4" /> Dados Adicionais (Opcionais)
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1">Procedimento</label>
                        <input
                          type="text"
                          value={formData.procedimento}
                          onChange={(e) => setFormData({...formData, procedimento: e.target.value})}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm"
                          placeholder="Ex: PACOTE PRONTO SOCORRO"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Especialidade</label>
                        <input
                          type="text"
                          value={formData.especialidade}
                          onChange={(e) => setFormData({...formData, especialidade: e.target.value})}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm"
                          placeholder="Ex: Ortopedia"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Profissional</label>
                        <input
                          type="text"
                          value={formData.profissional}
                          onChange={(e) => setFormData({...formData, profissional: e.target.value})}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm"
                          placeholder="Nome do médico/profissional"
                        />
                      </div>
                    </div>
                    <div className="mt-3">
                      <label className="block text-xs font-medium mb-1">Observações Gerais</label>
                      <textarea
                        rows={2}
                        value={formData.observacoes}
                        onChange={(e) => setFormData({...formData, observacoes: e.target.value})}
                        className="w-full px-3 py-1.5 border rounded-lg text-sm resize-none"
                        placeholder="Informações adicionais sobre a glosa ou guia..."
                      />
                    </div>
                  </div>

                  <div className="flex flex-col-reverse gap-2 border-t pt-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setShowFormularioCompleto(false)}
                      className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 sm:w-auto"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700 sm:w-auto"
                    >
                      <Plus className="w-4 h-4" /> Adicionar Glosa
                    </button>
                  </div>
                </div>
              </form>
            )}

            {guias.length > 0 && (
              <div className="bg-white rounded-lg border mb-4">
                <div className="px-4 py-2.5 border-b bg-gray-50 flex items-center justify-between">
                  <h3 className="font-medium text-sm flex items-center gap-2">
                    <FileCode className="w-4 h-4 text-blue-600" /> Guias Importadas ({guias.length})
                  </h3>
                  <Link to={`/conciliacao/guias/${id}`} className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                    Ver todas <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <div className="divide-y max-h-60 overflow-y-auto">
                  {guias.slice(0, 3).map((guia) => (
                    <div key={guia.id} className="p-3 hover:bg-gray-50 cursor-pointer" onClick={() => handleVerGuia(guia.id)}>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="font-medium text-sm">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
                          <p className="text-xs text-gray-500">Senha: {guia.senha} | Carteira: {guia.numero_carteira}</p>
                          {guia.codigo_prestador_operadora && (
                            <p className="text-xs text-blue-600">Cód. Prestador: {guia.codigo_prestador_operadora}</p>
                          )}
                          {guia.codigo_glosa && (
                            <p className="text-xs text-red-600 mt-1">Código ANS: {guia.codigo_glosa}</p>
                          )}
                          {guia.itens && guia.itens.length > 0 && (
                            <p className="text-xs text-gray-400 mt-1">{guia.itens.length} procedimento(s)</p>
                          )}
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-sm">Informado: R$ {guia.valor_informado_guia?.toLocaleString('pt-BR')}</p>
                          {guia.valor_glosa_guia > 0 && <p className="font-bold text-red-600">Glosa: R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR')}</p>}
                        </div>
                      </div>
                    </div>
                  ))}
                  {guias.length > 3 && (
                    <div className="p-2 text-center">
                      <Link to={`/conciliacao/guias/${id}`} className="text-xs text-blue-600 hover:underline">
                        + {guias.length - 3} guia(s) a mais
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="bg-white rounded-lg border">
              <div className="px-4 py-2.5 border-b bg-gray-50">
                <h3 className="font-medium text-sm">Glosas Adicionadas ({glosas.length})</h3>
              </div>
              <div className="divide-y max-h-80 overflow-y-auto">
                {glosas.length === 0 ? (
                  <p className="p-6 text-center text-gray-500 text-sm">Nenhuma glosa adicionada</p>
                ) : (
                  glosas.map((glosa) => (
                    <div key={glosa.id} className="p-3 hover:bg-gray-50">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-sm">{glosa.descricao}</p>
                            {glosa.codigo_glosa && (
                              <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-mono">
                                Código: {glosa.codigo_glosa}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-600 mt-1">Valor: R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                          {Number(glosa.valor_aceito) > 0 && (
                            <p className="text-xs font-medium text-emerald-600 mt-1">
                              Valor aceito: R$ {Number(glosa.valor_aceito).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </p>
                          )}
                          {glosa.motivo && glosa.motivo !== glosa.descricao && (
                            <p className="text-xs text-gray-500 mt-1">Obs: {glosa.motivo}</p>
                          )}
                          {glosa.guia_tiss_id && (
                            <button
                              onClick={() => handleVerGuia(glosa.guia_tiss_id)}
                              className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded hover:bg-blue-200"
                            >
                              <FileCode className="w-3 h-3" /> Ver guia
                            </button>
                          )}
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="font-bold text-red-600">R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                          {Number(glosa.valor_aceito) > 0 && (
                            <p className="text-xs font-semibold text-emerald-600">
                              Aceito: R$ {Number(glosa.valor_aceito).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </p>
                          )}
                          <button
                            onClick={() => handleRemoverGlosa(glosa.id, glosa.valor)}
                            className="text-xs text-red-500 hover:text-red-700 mt-1"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {glosas.length > 0 && (
                <div className="px-4 py-2.5 border-t bg-gray-50 flex justify-between">
                  <span className="font-medium text-sm">Total Glosas</span>
                  <span className="font-bold text-red-600">R$ {totalGlosas.toLocaleString('pt-BR')}</span>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Link to={backHref} className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-4 py-2 hover:bg-gray-50 sm:w-auto">
                <X className="w-4 h-4" /> Cancelar
              </Link>
              {glosas.length > 0 ? (
                <button onClick={handleIrParaRecurso} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-5 py-2 text-white hover:bg-orange-700 sm:w-auto">
                  <AlertCircle className="w-4 h-4" /> Ir para Recursos
                </button>
              ) : (
                <button onClick={handleVoltar} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-gray-400 px-5 py-2 text-white hover:bg-gray-500 sm:w-auto">
                  Voltar
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="bg-gray-50 lg:col-span-1">
          <div className="p-3 sm:p-4">
            <SecaoAnexos
              titulo="Documentos de Glosa"
              categoria="glosa"
              anexos={anexos}
              conciliacaoId={id}
              tenantId={conciliacao?.tenant_id}
              onRefresh={carregarDados}
            />
          </div>
        </div>
      </div>
    </Shell>
  )
}
