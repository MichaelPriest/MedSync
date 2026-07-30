import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  Save, FileText, DollarSign, Calendar, Upload, FileUp, 
  ArrowLeft, Check, Loader, AlertCircle, X, Eye, ChevronDown,
  ChevronRight, Building2, CreditCard, Hash, FileCode, User,
  Clock, Package, Receipt, Plus, RefreshCw, Trash2, Link as LinkIcon,
  Smartphone, Shield, Target, TrendingUp, HelpCircle, List, Database,
  CheckSquare, Square, Unlock, Lock, Copy, FileCheck, FileWarning,
  Search, Info, AlertTriangle, Edit3, ClipboardList, ChevronUp, Menu,
  ArrowRight, Filter, Download, FileArchive
} from 'lucide-react'

// =============================================
// MAPEAMENTO COMPLETO DE CÓDIGOS DE GLOSA ANS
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
// UTILITÁRIOS PARA XML COM NAMESPACES
// =============================================

const getElementByTagNameIgnoreNS = (element, tagName) => {
  if (!element) return null
  let result = element.querySelector(`ans\\:${tagName}`)
  if (result) return result
  result = element.querySelector(tagName)
  if (result) return result
  const allElements = element.querySelectorAll('*')
  for (const el of allElements) {
    if (el.localName === tagName || el.tagName.endsWith(`:${tagName}`)) return el
  }
  return null
}

const getElementsByTagNameIgnoreNS = (element, tagName) => {
  if (!element) return []
  let elements = element.querySelectorAll(`ans\\:${tagName}`)
  if (elements.length > 0) return Array.from(elements)
  elements = element.querySelectorAll(tagName)
  if (elements.length > 0) return Array.from(elements)
  const allElements = element.querySelectorAll('*')
  return Array.from(allElements).filter(el => el.localName === tagName || el.tagName.endsWith(`:${tagName}`))
}

const extractText = (element, tagName) => {
  if (!element) return ''
  const target = getElementByTagNameIgnoreNS(element, tagName)
  return target?.textContent?.trim() || ''
}

const extractNumberCorrigido = (element, tagName) => {
  let text = extractText(element, tagName)
  if (!text) return 0
  text = text.trim()
  if (text.includes(',')) {
    text = text.replace(/\./g, '')
    text = text.replace(',', '.')
  }
  const parsed = parseFloat(text)
  return isNaN(parsed) ? 0 : parsed
}

// =============================================
// COMPONENTE: JustificativaEmMassaComFiltro
// =============================================
const JustificativaEmMassaComFiltro = ({ 
  itensDisponiveis, 
  indiceItemAtual, 
  onAplicarJustificativa,
  onSelecionarPorCodigo,
  codigosFiltrados,
  setCodigosFiltrados,
  modoFiltro,
  setModoFiltro
}) => {
  const [justificativa, setJustificativa] = useState('')
  const [codigoProcedimento, setCodigoProcedimento] = useState('')
  const [codigosDisponiveis, setCodigosDisponiveis] = useState([])
  const [mostrarFiltro, setMostrarFiltro] = useState(false)
  const [quantidadeAplicada, setQuantidadeAplicada] = useState(0)
  const [itensFiltrados, setItensFiltrados] = useState([])

  // Extrair códigos de procedimento únicos dos itens disponíveis
  useEffect(() => {
    const codigosUnicos = new Set()
    itensDisponiveis.forEach(guia => {
      guia.itens?.forEach(item => {
        if (item.codigoProcedimento) {
          codigosUnicos.add(item.codigoProcedimento)
        }
        if (item.item?.codigo_procedimento) {
          codigosUnicos.add(item.item.codigo_procedimento)
        }
      })
    })
    setCodigosDisponiveis(Array.from(codigosUnicos).sort())
  }, [itensDisponiveis])

  // Filtrar itens pelo código de procedimento
  useEffect(() => {
    if (!codigoProcedimento.trim()) {
      setItensFiltrados([])
      return
    }

    const filtrados = []
    itensDisponiveis.forEach(guia => {
      guia.itens?.forEach(item => {
        const codigoItem = item.codigoProcedimento || item.item?.codigo_procedimento
        if (codigoItem && codigoItem === codigoProcedimento.trim()) {
          filtrados.push({
            guia: guia,
            item: item,
            guiaIndex: itensDisponiveis.indexOf(guia)
          })
        }
      })
    })
    setItensFiltrados(filtrados)
  }, [codigoProcedimento, itensDisponiveis])

  const handleAplicar = () => {
    if (!justificativa.trim()) {
      notify.warning('Digite uma justificativa para aplicar')
      return
    }

    let aplicados = 0

    if (modoFiltro === 'codigo' && codigoProcedimento.trim()) {
      // Aplicar apenas aos itens com o código específico
      itensFiltrados.forEach(({ guia, item, guiaIndex }) => {
        if (item.glosa && !item.glosa.possui_recurso) {
          onAplicarJustificativa(guiaIndex, item.glosa.id, justificativa)
          aplicados++
        }
      })
    } else if (modoFiltro === 'todos') {
      // Aplicar a todos os itens selecionados (já existentes no Batch)
      onAplicarJustificativa(null, null, justificativa)
      aplicados = itensDisponiveis.reduce((sum, g) => sum + (g.itens?.length || 0), 0)
    } else {
      // Aplicar à guia atual
      const guiaAtual = itensDisponiveis[indiceItemAtual]
      if (guiaAtual) {
        guiaAtual.itens?.forEach(item => {
          if (item.glosa && !item.glosa.possui_recurso) {
            onAplicarJustificativa(indiceItemAtual, item.glosa.id, justificativa)
            aplicados++
          }
        })
      }
    }

    setQuantidadeAplicada(aplicados)
    notify.success(`Justificativa aplicada a ${aplicados} item(ns)!`)
    
    // Limpar após 3 segundos
    setTimeout(() => setQuantidadeAplicada(0), 3000)
  }

  return (
    <div className="bg-white rounded-lg border p-4 mb-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Edit3 className="w-4 h-4 text-purple-600" />
          <h4 className="font-medium text-sm text-gray-700">Justificativa em Massa</h4>
          <span className="text-xs text-gray-400">
            {modoFiltro === 'codigo' && codigoProcedimento 
              ? `Filtrando por código: ${codigoProcedimento} (${itensFiltrados.length} itens)`
              : modoFiltro === 'todos' 
                ? 'Aplicar a todos os itens'
                : 'Aplicar à guia atual'}
          </span>
        </div>
        <button 
          onClick={() => setMostrarFiltro(!mostrarFiltro)}
          className="text-xs text-purple-600 hover:text-purple-700 flex items-center gap-1"
        >
          <Filter className="w-3 h-3" />
          {mostrarFiltro ? 'Ocultar filtros' : 'Mostrar filtros'}
        </button>
      </div>

      <div className="space-y-3">
        <div className="flex gap-2">
          <select
            value={modoFiltro}
            onChange={(e) => setModoFiltro(e.target.value)}
            className="px-3 py-1.5 border rounded-lg text-sm bg-gray-50"
          >
            <option value="guia_atual">Guia Atual</option>
            <option value="codigo">Por Código do Procedimento</option>
            <option value="todos">Todos os Itens</option>
          </select>

          {modoFiltro === 'codigo' && (
            <div className="flex-1 flex gap-2">
              <select
                value={codigoProcedimento}
                onChange={(e) => setCodigoProcedimento(e.target.value)}
                className="flex-1 px-3 py-1.5 border rounded-lg text-sm"
              >
                <option value="">Selecione um código...</option>
                {codigosDisponiveis.map(cod => (
                  <option key={cod} value={cod}>{cod}</option>
                ))}
              </select>
              {codigoProcedimento && (
                <span className="text-xs text-gray-500 self-center">
                  {itensFiltrados.length} item(ns) encontrado(s)
                </span>
              )}
            </div>
          )}
        </div>

        {mostrarFiltro && modoFiltro === 'codigo' && codigoProcedimento && (
          <div className="bg-blue-50 rounded-lg p-3 max-h-32 overflow-y-auto">
            <p className="text-xs font-medium text-blue-700 mb-1">Itens com este código:</p>
            <div className="space-y-1">
              {itensFiltrados.slice(0, 10).map(({ guia, item }, idx) => (
                <div key={idx} className="text-xs text-gray-600 flex justify-between">
                  <span>Guia: {guia.numeroGuia}</span>
                  <span>Seq: {item.sequencialItem}</span>
                  <span className="text-red-500">R$ {item.valorGlosa?.toFixed(2)}</span>
                </div>
              ))}
              {itensFiltrados.length > 10 && (
                <p className="text-xs text-gray-400">+ {itensFiltrados.length - 10} itens</p>
              )}
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <textarea
            value={justificativa}
            onChange={(e) => setJustificativa(e.target.value)}
            placeholder="Digite a justificativa que será aplicada..."
            className="flex-1 px-3 py-2 border rounded-lg text-sm resize-none"
            rows={2}
          />
          <button
            onClick={handleAplicar}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm whitespace-nowrap flex items-center gap-2"
          >
            <Check className="w-4 h-4" />
            Aplicar
          </button>
        </div>

        {quantidadeAplicada > 0 && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-2 text-sm text-green-700 flex items-center gap-2">
            <Check className="w-4 h-4" />
            Justificativa aplicada a {quantidadeAplicada} item(ns)!
          </div>
        )}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: UploadXMLRecurso (Parser Completo)
// =============================================
const UploadXMLRecurso = ({ conciliacaoId, tenantId, conciliacao, onProcessado }) => {
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [preview, setPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef(null)

  const parseXMLRecurso = (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) throw new Error('XML inválido ou mal formatado')

    const tipoTransacao = extractText(xmlDoc, 'tipoTransacao')
    if (tipoTransacao !== 'RECURSO_GLOSA') {
      throw new Error(`XML não é do tipo RECURSO_GLOSA. Tipo: ${tipoTransacao || 'NÃO IDENTIFICADO'}`)
    }

    const cabecalho = getElementByTagNameIgnoreNS(xmlDoc, 'cabecalho') || xmlDoc
    const identificacaoTransacao = getElementByTagNameIgnoreNS(cabecalho, 'identificacaoTransacao') || cabecalho
    const sequencialTransacao = extractText(identificacaoTransacao, 'sequencialTransacao')
    const dataRegistroTransacao = extractText(identificacaoTransacao, 'dataRegistroTransacao')
    const horaRegistroTransacao = extractText(identificacaoTransacao, 'horaRegistroTransacao')

    const origem = getElementByTagNameIgnoreNS(cabecalho, 'origem') || cabecalho
    const identificacaoPrestador = getElementByTagNameIgnoreNS(origem, 'identificacaoPrestador') || origem
    const codigoPrestadorNaOperadora = extractText(identificacaoPrestador, 'codigoPrestadorNaOperadora')

    const destino = getElementByTagNameIgnoreNS(cabecalho, 'destino') || cabecalho
    const registroANS = extractText(destino, 'registroANS')

    const prestadorParaOperadora = getElementByTagNameIgnoreNS(xmlDoc, 'prestadorParaOperadora') || xmlDoc
    let recursoGlosa = getElementByTagNameIgnoreNS(prestadorParaOperadora, 'recursoGlosa')
    if (!recursoGlosa) recursoGlosa = getElementByTagNameIgnoreNS(xmlDoc, 'recursoGlosa')
    
    const guiaRecursoGlosa = getElementByTagNameIgnoreNS(recursoGlosa, 'guiaRecursoGlosa') || recursoGlosa
    const numeroProtocolo = extractText(guiaRecursoGlosa, 'numeroProtocolo')
    const dataRecurso = extractText(guiaRecursoGlosa, 'dataRecurso')
    const valorTotalRecursado = extractNumberCorrigido(guiaRecursoGlosa, 'valorTotalRecursado')
    const numeroLote = extractText(guiaRecursoGlosa, 'numeroLote')

    const opcaoRecurso = getElementByTagNameIgnoreNS(guiaRecursoGlosa, 'opcaoRecurso') || guiaRecursoGlosa
    const recursoGuias = getElementsByTagNameIgnoreNS(opcaoRecurso, 'recursoGuia')
    
    const recursos = []
    
    for (const recursoGuia of recursoGuias) {
      const numeroGuiaOrigem = extractText(recursoGuia, 'numeroGuiaOrigem')
      const numeroGuiaOperadora = extractText(recursoGuia, 'numeroGuiaOperadora')
      const senha = extractText(recursoGuia, 'senha')
      
      const opcaoRecursoGuia = getElementByTagNameIgnoreNS(recursoGuia, 'opcaoRecursoGuia') || recursoGuia
      const itensGuia = getElementsByTagNameIgnoreNS(opcaoRecursoGuia, 'itensGuia')
      
      for (const item of itensGuia) {
        const sequencialItem = extractText(item, 'sequencialItem')
        const dataInicio = extractText(item, 'dataInicio')
        
        const procRecurso = getElementByTagNameIgnoreNS(item, 'procRecurso') || item
        const codigoTabela = extractText(procRecurso, 'codigoTabela')
        const codigoProcedimento = extractText(procRecurso, 'codigoProcedimento')
        const descricaoProcedimento = extractText(procRecurso, 'descricaoProcedimento')
        
        const codGlosaItem = extractText(item, 'codGlosaItem')
        const valorRecursado = extractNumberCorrigido(item, 'valorRecursado')
        const justificativaItem = extractText(item, 'justificativaItem')
        
        recursos.push({
          numeroGuiaOrigem,
          numeroGuiaOperadora,
          senha,
          sequencialItem,
          dataInicio,
          codigoTabela,
          codigoProcedimento,
          descricaoProcedimento,
          codGlosaItem,
          valorRecursado,
          justificativaItem
        })
      }
    }
    
    return {
      sequencialTransacao,
      dataRegistroTransacao,
      horaRegistroTransacao,
      codigoPrestadorNaOperadora,
      registroANS,
      numeroProtocolo,
      dataRecurso,
      valorTotalRecursado,
      numeroLote,
      recursos,
      totalRecursos: recursos.length
    }
  }

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.xml')) {
      notify.error('Selecione um arquivo XML válido')
      return
    }

    setUploading(true)
    try {
      const text = await file.text()
      const dados = parseXMLRecurso(text)
      setPreview(dados)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao processar XML:', error)
      notify.error(`Erro: ${error.message}`)
    } finally {
      setUploading(false)
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setDragOver(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setDragOver(false)
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file && file.name.toLowerCase().endsWith('.xml')) {
      const fakeEvent = { target: { files: [file] } }
      await handleFileSelect(fakeEvent)
    } else {
      notify.error('Arraste apenas arquivos XML')
    }
  }

  const handleConfirmarImportacao = async () => {
    if (!preview || preview.recursos.length === 0) {
      notify.error('Nenhum recurso para importar')
      return
    }

    setProcessing(true)
    try {
      let recursosInseridos = 0
      let valorTotal = 0

      for (const recurso of preview.recursos) {
        const recursoData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          glosa_id: null,
          unidade_id: conciliacao?.unidade_id,
          numero_protocolo: recurso.numeroProtocolo || preview.numeroProtocolo,
          data_abertura: recurso.dataInicio || preview.dataRecurso || new Date().toISOString().split('T')[0],
          valor_solicitado: recurso.valorRecursado,
          valor_deferido: 0,
          status: 'aberto',
          justificativa: recurso.justificativaItem,
          metadata: {
            origem: 'XML_RECURSO_GLOSA',
            sequencial_transacao: preview.sequencialTransacao,
            codigo_prestador: preview.codigoPrestadorNaOperadora,
            registro_ans: preview.registroANS,
            numero_guia_origem: recurso.numeroGuiaOrigem,
            senha: recurso.senha,
            sequencial_item: recurso.sequencialItem,
            cod_glosa: recurso.codGlosaItem,
            descricao_procedimento: recurso.descricaoProcedimento
          }
        }

        const { error } = await supabase.from('recursos').insert(recursoData)
        if (error) throw error

        recursosInseridos++
        valorTotal += recurso.valorRecursado
      }

      await supabase
        .from('conciliacoes')
        .update({ valor_recurso: (conciliacao?.valor_recurso || 0) + valorTotal })
        .eq('id', conciliacaoId)

      notify.success(`${recursosInseridos} recurso(s) importado(s)! Total: R$ ${valorTotal.toFixed(2)}`)
      
      setShowPreview(false)
      setPreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      onProcessado()
    } catch (error) {
      console.error('Erro:', error)
      notify.error(`Erro ao importar: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="mb-4">
      <div 
        className={`bg-gradient-to-r from-purple-50 to-pink-50 border-2 rounded-lg p-4 transition-all ${
          dragOver ? 'border-purple-500 bg-purple-100' : 'border-purple-200'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-100 rounded-lg">
            <FileUp className="w-5 h-5 text-purple-600" />
          </div>
          <div className="flex-1">
            <h3 className="font-medium text-gray-900">Importar XML de Recurso</h3>
            <p className="text-xs text-gray-600">
              Upload do arquivo RECURSO_GLOSA (Padrão ANS TISS) ou arraste o arquivo aqui
            </p>
          </div>
          <input 
            ref={fileInputRef} 
            type="file" 
            accept=".xml" 
            onChange={handleFileSelect} 
            className="hidden" 
            id="xml-recurso-upload" 
          />
          <label 
            htmlFor="xml-recurso-upload" 
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 cursor-pointer text-sm flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            {uploading ? 'Processando...' : 'Selecionar XML'}
          </label>
        </div>
      </div>

      {showPreview && preview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b bg-purple-50 flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-gray-900">Confirmar Importação</h3>
                <p className="text-xs text-gray-600">
                  Protocolo: {preview.numeroProtocolo} | Itens: {preview.totalRecursos} | 
                  Valor: R$ {preview.valorTotalRecursado.toFixed(2)}
                </p>
              </div>
              <button 
                onClick={() => setShowPreview(false)} 
                className="p-1 hover:bg-white/50 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="bg-gray-50 rounded-lg p-3">
                <h4 className="font-medium text-sm mb-2">Dados da Transação</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-gray-500">Sequencial:</span> {preview.sequencialTransacao}</div>
                  <div><span className="text-gray-500">Data/Hora:</span> {preview.dataRegistroTransacao} {preview.horaRegistroTransacao}</div>
                  <div><span className="text-gray-500">Prestador:</span> {preview.codigoPrestadorNaOperadora}</div>
                  <div><span className="text-gray-500">Registro ANS:</span> {preview.registroANS}</div>
                </div>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {preview.recursos.map((recurso, idx) => (
                  <div key={idx} className="border rounded-lg p-3 bg-white">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-mono text-sm font-medium">Guia: {recurso.numeroGuiaOrigem}</p>
                        <p className="text-xs text-gray-600">Senha: {recurso.senha} | Seq: {recurso.sequencialItem}</p>
                        <p className="text-sm mt-1">{recurso.descricaoProcedimento}</p>
                        <p className="text-xs text-gray-500 mt-1">Cód. Glosa: {recurso.codGlosaItem}</p>
                        <p className="text-xs text-gray-600 mt-1 line-clamp-2">Justificativa: {recurso.justificativaItem}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-purple-600">R$ {recurso.valorRecursado.toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t bg-gray-50 flex justify-end gap-2 shrink-0">
              <button 
                onClick={() => setShowPreview(false)} 
                className="px-4 py-2 border rounded-lg text-sm"
              >
                Cancelar
              </button>
              <button 
                onClick={handleConfirmarImportacao} 
                disabled={processing} 
                className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm flex items-center gap-2"
              >
                {processing ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Confirmar Importação
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Sidebar de Glosas Disponíveis
// =============================================
const GlosasDisponiveisSidebar = ({ 
  itensDisponiveis = [], 
  indiceAtual = 0, 
  onIrParaItem,
  sidebarCollapsed,
  setSidebarCollapsed
}) => {
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedGuias, setExpandedGuias] = useState({})
  const [isCollapsed, setIsCollapsed] = useState(sidebarCollapsed !== undefined ? sidebarCollapsed : false)

  const toggleSidebar = () => {
    const newState = !isCollapsed
    setIsCollapsed(newState)
    if (setSidebarCollapsed) setSidebarCollapsed(newState)
  }

  const toggleGuiaExpandida = (numeroGuia) => {
    setExpandedGuias(prev => ({
      ...prev,
      [numeroGuia]: !prev[numeroGuia]
    }))
  }

  const guiasFiltradas = searchTerm === '' 
    ? itensDisponiveis 
    : itensDisponiveis.filter(guia => 
        guia.numeroGuia?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        guia.guia?.nome_beneficiario?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        guia.itens.some(item => 
          item.descricaoProcedimento?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.glosa?.codigo_glosa?.includes(searchTerm)
        )
      )

  const totalGlosaGeral = itensDisponiveis.reduce((sum, g) => sum + g.totalGlosa, 0)

  return (
    <div className={`bg-white rounded-lg border overflow-hidden sticky top-20 transition-all duration-300 ${isCollapsed ? 'shadow-sm' : ''}`}>
      <button 
        onClick={toggleSidebar}
        className="w-full px-4 py-3 bg-gradient-to-r from-purple-50 to-indigo-50 border-b flex items-center justify-between hover:bg-purple-100 transition"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-purple-600" />
          <h3 className="font-medium text-sm">Guias com Glosa</h3>
          <span className="px-1.5 py-0.5 bg-purple-200 text-purple-800 text-xs rounded-full">
            {itensDisponiveis.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-red-500">
            R$ {totalGlosaGeral.toFixed(2)}
          </span>
          {isCollapsed ? <ChevronDown className="w-4 h-4 text-gray-500" /> : <ChevronUp className="w-4 h-4 text-gray-500" />}
        </div>
      </button>

      {!isCollapsed && (
        <div className="p-3">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por guia, procedimento..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border rounded-lg focus:ring-1 focus:ring-purple-500"
            />
          </div>
          
          <div className="space-y-3 max-h-[calc(100vh-480px)] overflow-y-auto pr-1">
            {guiasFiltradas.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-xs text-gray-500">Nenhuma guia disponível</p>
              </div>
            ) : (
              guiasFiltradas.map((guia, index) => {
                const isCurrent = index === indiceAtual
                const isExpanded = expandedGuias[guia.numeroGuia] || isCurrent
                const totalValor = guia.totalGlosa
                
                return (
                  <div 
                    key={guia.numeroGuia} 
                    className={`border rounded-lg overflow-hidden transition ${isCurrent ? 'ring-2 ring-purple-400' : ''}`}
                  >
                    <div 
                      className={`p-2.5 cursor-pointer hover:bg-gray-50 ${isCurrent ? 'bg-purple-50' : 'bg-white'}`}
                      onClick={() => {
                        toggleGuiaExpandida(guia.numeroGuia)
                        if (!isExpanded && onIrParaItem) onIrParaItem(index)
                      }}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-xs text-gray-900 truncate">
                              Guia: {guia.numeroGuia}
                            </span>
                            {isCurrent && (
                              <span className="px-1 py-0.5 bg-purple-200 text-purple-800 text-[9px] rounded-full whitespace-nowrap">
                                Atual
                              </span>
                            )}
                            {guia.totalItens > 1 && (
                              <span className="px-1 py-0.5 bg-gray-200 text-gray-700 text-[9px] rounded-full whitespace-nowrap">
                                {guia.totalItens} itens
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-gray-500 truncate">Senha: {guia.senha || '-'}</p>
                        </div>
                        <div className="text-right ml-2">
                          <p className="font-bold text-red-600 text-xs">
                            R$ {totalValor.toFixed(2)}
                          </p>
                          {isExpanded ? 
                            <ChevronDown className="w-3 h-3 text-gray-400 mx-auto" /> : 
                            <ChevronRight className="w-3 h-3 text-gray-400 mx-auto" />
                          }
                        </div>
                      </div>
                    </div>
                    
                    {isExpanded && (
                      <div className="border-t bg-gray-50 divide-y max-h-48 overflow-y-auto">
                        {guia.itens.map((item, itemIndex) => (
                          <div 
                            key={`${guia.numeroGuia}_${item.sequencialItem}`}
                            className="p-2 hover:bg-purple-50 cursor-pointer transition"
                            onClick={() => {
                              if (onIrParaItem) onIrParaItem(index)
                            }}
                          >
                            <div className="flex justify-between items-start">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1">
                                  <span className="text-[10px] font-medium text-gray-700">Item {item.sequencialItem}</span>
                                  {item.codigoProcedimento && (
                                    <span className="text-[9px] text-gray-500 truncate">Cód: {item.codigoProcedimento}</span>
                                  )}
                                </div>
                                {item.descricaoProcedimento && (
                                  <p className="text-[10px] text-gray-600 truncate">{item.descricaoProcedimento}</p>
                                )}
                                {item.glosa?.codigo_glosa && (
                                  <p className="text-[9px] text-red-500 truncate">
                                    {CODIGOS_GLOSA_ANS[item.glosa.codigo_glosa] || `Cód. ${item.glosa.codigo_glosa}`}
                                  </p>
                                )}
                              </div>
                              <div className="text-right ml-2">
                                <p className="font-bold text-red-600 text-xs">
                                  R$ {item.valorGlosa.toFixed(2)}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
          
          {itensDisponiveis.length > 0 && (
            <div className="mt-3 pt-2 border-t">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">
                  {indiceAtual + 1}/{itensDisponiveis.length}
                </span>
                <div className="flex gap-1">
                  <button 
                    onClick={() => {
                      if (indiceAtual > 0 && onIrParaItem) onIrParaItem(indiceAtual - 1)
                    }}
                    className="text-purple-600 hover:text-purple-700 text-xs flex items-center gap-1 disabled:opacity-50"
                    disabled={indiceAtual === 0}
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button 
                    onClick={() => {
                      if (indiceAtual < itensDisponiveis.length - 1 && onIrParaItem) {
                        onIrParaItem(indiceAtual + 1)
                      }
                    }}
                    className="text-purple-600 hover:text-purple-700 text-xs flex items-center gap-1 disabled:opacity-50"
                    disabled={indiceAtual >= itensDisponiveis.length - 1}
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-1 mt-1">
                <div 
                  className="bg-purple-600 h-1 rounded-full transition-all duration-300"
                  style={{ width: `${((indiceAtual + 1) / itensDisponiveis.length) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL - Recursos.jsx
// =============================================
export default function Recursos() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [recursosExistentes, setRecursosExistentes] = useState([])
  const [showManualForm, setShowManualForm] = useState(false)
  const [glosaSelecionada, setGlosaSelecionada] = useState(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [itensDisponiveis, setItensDisponiveis] = useState([])
  const [indiceItemAtual, setIndiceItemAtual] = useState(0)
  
  // Estados para justificativa em massa
  const [modoFiltro, setModoFiltro] = useState('guia_atual')
  const [codigosFiltrados, setCodigosFiltrados] = useState([])
  const [justificativasPorItem, setJustificativasPorItem] = useState({})

  useEffect(() => { 
    carregarDados() 
  }, [id])

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data: conc } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      setConciliacao(conc)
      
      const { data: glos } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
        .eq('possui_recurso', false)
      setGlosas(glos || [])
      
      const { data: rec } = await supabase
        .from('recursos')
        .select('*, glosas(descricao, valor)')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setRecursosExistentes(rec || [])
      
      await carregarItensDisponiveis(glos || [])
      
    } catch (error) { 
      console.error('Erro:', error)
    } finally { 
      setLoading(false) 
    }
  }

  const carregarItensDisponiveis = async (glosasList) => {
    const guiasMap = new Map()
    
    for (const glosa of glosasList) {
      let guia = null
      if (glosa.guia_tiss_id) {
        const { data } = await supabase
          .from('guias_tiss')
          .select('*')
          .eq('id', glosa.guia_tiss_id)
          .single()
        guia = data
      }
      
      const numeroGuia = guia?.numero_guia_prestador || glosa.metadata?.numero_guia || 'SEM GUIA'
      
      // Processar itens da guia
      let itensArray = []
      if (guia?.itens) {
        if (typeof guia.itens === 'string') {
          try { itensArray = JSON.parse(guia.itens) } catch (e) { itensArray = [] }
        } else if (Array.isArray(guia.itens)) {
          itensArray = guia.itens
        }
      }
      
      // Encontrar o item específico
      let itemEncontrado = null
      if (glosa.sequencial_item) {
        itemEncontrado = itensArray.find(item => 
          String(item.sequencial_item) === String(glosa.sequencial_item)
        )
      }
      if (!itemEncontrado && glosa.codigo_glosa) {
        itemEncontrado = itensArray.find(item => 
          item.codigo_glosa === glosa.codigo_glosa
        )
      }
      
      const valorGlosa = glosa.valor || itemEncontrado?.valor_glosa || 0
      
      if (guiasMap.has(numeroGuia)) {
        const existing = guiasMap.get(numeroGuia)
        existing.itens.push({
          glosa: glosa,
          item: itemEncontrado,
          sequencialItem: glosa.sequencial_item || itemEncontrado?.sequencial_item || '1',
          descricaoProcedimento: itemEncontrado?.descricao_procedimento || '',
          codigoProcedimento: itemEncontrado?.codigo_procedimento || '',
          valorGlosa: valorGlosa,
          dataRealizacao: itemEncontrado?.data_realizacao || ''
        })
        existing.totalGlosa += valorGlosa
        existing.totalItens = existing.itens.length
      } else {
        guiasMap.set(numeroGuia, {
          glosa: glosa,
          guia: guia,
          numeroGuia: numeroGuia,
          numeroGuiaOperadora: guia?.numero_guia_operadora || '',
          senha: guia?.senha || '',
          totalGlosa: valorGlosa,
          totalItens: 1,
          itens: [{
            glosa: glosa,
            item: itemEncontrado,
            sequencialItem: glosa.sequencial_item || itemEncontrado?.sequencial_item || '1',
            descricaoProcedimento: itemEncontrado?.descricao_procedimento || '',
            codigoProcedimento: itemEncontrado?.codigo_procedimento || '',
            valorGlosa: valorGlosa,
            dataRealizacao: itemEncontrado?.data_realizacao || ''
          }]
        })
      }
    }
    
    setItensDisponiveis(Array.from(guiasMap.values()))
  }

  const aplicarJustificativaEmMassa = (guiaIndex, glosaId, justificativa) => {
    if (guiaIndex !== null && guiaIndex !== undefined) {
      // Aplicar a uma guia específica
      const guia = itensDisponiveis[guiaIndex]
      if (guia) {
        guia.itens.forEach(item => {
          if (item.glosa && !item.glosa.possui_recurso) {
            const key = `${guiaIndex}_${item.glosa.id}`
            setJustificativasPorItem(prev => ({ ...prev, [key]: justificativa }))
          }
        })
      }
    } else if (glosaId) {
      // Aplicar a um item específico
      const key = `${guiaIndex}_${glosaId}`
      setJustificativasPorItem(prev => ({ ...prev, [key]: justificativa }))
    } else {
      // Aplicar a todos os itens
      itensDisponiveis.forEach((guia, idx) => {
        guia.itens.forEach(item => {
          if (item.glosa && !item.glosa.possui_recurso) {
            const key = `${idx}_${item.glosa.id}`
            setJustificativasPorItem(prev => ({ ...prev, [key]: justificativa }))
          }
        })
      })
    }
  }

  const proximoItem = () => {
    if (indiceItemAtual < itensDisponiveis.length - 1) {
      const novoIndice = indiceItemAtual + 1
      setIndiceItemAtual(novoIndice)
      const proximaGuia = itensDisponiveis[novoIndice]
      if (proximaGuia && proximaGuia.itens.length > 0) {
        setGlosaSelecionada(proximaGuia.itens[0].glosa)
      }
      setShowManualForm(true)
    } else {
      notify.success('Você chegou à última guia disponível!')
    }
  }
  
  const anteriorItem = () => {
    if (indiceItemAtual > 0) {
      const novoIndice = indiceItemAtual - 1
      setIndiceItemAtual(novoIndice)
      const guiaAnterior = itensDisponiveis[novoIndice]
      if (guiaAnterior && guiaAnterior.itens.length > 0) {
        setGlosaSelecionada(guiaAnterior.itens[0].glosa)
      }
      setShowManualForm(true)
    } else {
      notify.info('Você está na primeira guia')
    }
  }

  const irParaItem = (index) => {
    if (index >= 0 && index < itensDisponiveis.length) {
      setIndiceItemAtual(index)
      const guia = itensDisponiveis[index]
      if (guia && guia.itens.length > 0) {
        setGlosaSelecionada(guia.itens[0].glosa)
      }
      setShowManualForm(true)
    }
  }

  const handleSubmitManual = async (formData) => {
    setSaving(true)
    try {
      const valor = formData.valorRecursado
      
      // Buscar ou criar glosa
      let glosaId = null
      if (glosaSelecionada) {
        glosaId = glosaSelecionada.id
        await supabase.from('glosas').update({ possui_recurso: true, status: 'em_recurso' }).eq('id', glosaId)
      } else {
        const glosaExistente = glosas.find(g => g.codigo_glosa === formData.codigoGlosa)
        if (glosaExistente) {
          glosaId = glosaExistente.id
          await supabase.from('glosas').update({ possui_recurso: true, status: 'em_recurso' }).eq('id', glosaId)
        } else {
          const { data: novaGlosa } = await supabase
            .from('glosas')
            .insert({
              tenant_id: conciliacao.tenant_id,
              conciliacao_id: id,
              unidade_id: conciliacao.unidade_id,
              convenio_id: conciliacao.convenio_id,
              codigo_glosa: formData.codigoGlosa,
              descricao: formData.descricaoGlosa || formData.descricaoProcedimento || `Glosa código ${formData.codigoGlosa}`,
              motivo: formData.justificativa?.substring(0, 500),
              valor: valor,
              status: 'em_recurso',
              data_identificacao: formData.dataRealizacao,
              possui_recurso: true
            })
            .select()
            .single()
          glosaId = novaGlosa.id
        }
      }
      
      const recursoData = {
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        glosa_id: glosaId,
        unidade_id: conciliacao.unidade_id,
        numero_protocolo: formData.protocolo,
        data_abertura: formData.dataRealizacao,
        valor_solicitado: valor,
        valor_deferido: 0,
        status: 'aberto',
        justificativa: formData.justificativa,
        metadata: {
          origem: 'MANUAL',
          registro_ans: formData.registroANS,
          codigo_prestador: formData.codigoPrestador,
          nome_operadora: formData.nomeOperadora,
          numero_demonstrativo: formData.numeroDemonstrativo,
          numero_guia_origem: formData.numeroGuia,
          numero_guia_operadora: formData.numeroGuiaOperadora,
          senha: formData.senha,
          sequencial_item: formData.sequencialItem,
          codigo_procedimento: formData.codigoProcedimento,
          descricao_procedimento: formData.descricaoProcedimento,
          data_realizacao: formData.dataRealizacao,
          codigo_tabela: formData.codigoTabela,
          grau_participacao: formData.grauParticipacao,
          cod_glosa: formData.codigoGlosa,
          descricao_glosa: formData.descricaoGlosa
        }
      }
      
      const { error } = await supabase.from('recursos').insert(recursoData)
      if (error) throw error
      
      await supabase
        .from('conciliacoes')
        .update({ valor_recurso: (conciliacao.valor_recurso || 0) + valor })
        .eq('id', id)
      
      notify.success('Recurso registrado com sucesso!')
      
      // Avançar para o próximo item
      if (indiceItemAtual < itensDisponiveis.length - 1) {
        const novoIndice = indiceItemAtual + 1
        setIndiceItemAtual(novoIndice)
        const proximaGuia = itensDisponiveis[novoIndice]
        if (proximaGuia && proximaGuia.itens.length > 0) {
          setGlosaSelecionada(proximaGuia.itens[0].glosa)
        }
        await carregarDados()
      } else {
        setShowManualForm(false)
        setGlosaSelecionada(null)
        await carregarDados()
        notify.success('Todos os recursos foram registrados!')
      }
      
    } catch (error) {
      console.error('Erro:', error)
      notify.error('Erro ao registrar recurso: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteRecurso = async (recurso) => {
    if (!confirm('Excluir este recurso?')) return
    try {
      const { error } = await supabase.from('recursos').delete().eq('id', recurso.id)
      if (error) throw error

      const novoValor = (conciliacao.valor_recurso || 0) - (recurso.valor_solicitado || 0)
      await supabase.from('conciliacoes').update({ valor_recurso: Math.max(0, novoValor) }).eq('id', id)

      if (recurso.glosa_id) {
        const { data: outros } = await supabase.from('recursos').select('id').eq('glosa_id', recurso.glosa_id).neq('id', recurso.id)
        if (!outros || outros.length === 0) {
          await supabase.from('glosas').update({ possui_recurso: false, status: 'pendente' }).eq('id', recurso.glosa_id)
        }
      }

      notify.success('Recurso excluído!')
      carregarDados()
    } catch (error) {
      notify.error('Erro ao excluir: ' + error.message)
    }
  }

  // =============================================
  // GERADOR DE XML DE RECURSO (TISS 4.02.00)
  // =============================================
  const gerarXMLRecurso = async (dadosRecurso) => {
    try {
      // Buscar recursos selecionados
      const recursosParaXML = recursosExistentes.filter(r => r.status === 'aberto')
      
      if (recursosParaXML.length === 0) {
        notify.warning('Não há recursos abertos para gerar XML')
        return
      }

      // Construir XML manualmente
      let xml = `<?xml version="1.0" encoding="ISO-8859-1"?>\n`
      xml += `<ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas" xmlns:ns2="http://www.w3.org/2000/09/xmldsig#">\n`
      
      // CABEÇALHO
      xml += `  <ans:cabecalho>\n`
      xml += `    <ans:identificacaoTransacao>\n`
      xml += `      <ans:tipoTransacao>RECURSO_GLOSA</ans:tipoTransacao>\n`
      xml += `      <ans:sequencialTransacao>${Date.now()}</ans:sequencialTransacao>\n`
      xml += `      <ans:dataRegistroTransacao>${new Date().toISOString().split('T')[0]}</ans:dataRegistroTransacao>\n`
      xml += `      <ans:horaRegistroTransacao>${new Date().toTimeString().slice(0, 8)}</ans:horaRegistroTransacao>\n`
      xml += `    </ans:identificacaoTransacao>\n`
      xml += `    <ans:origem>\n`
      xml += `      <ans:identificacaoPrestador>\n`
      xml += `        <ans:codigoPrestadorNaOperadora>${conciliacao?.cnpj_operadora || ''}</ans:codigoPrestadorNaOperadora>\n`
      xml += `      </ans:identificacaoPrestador>\n`
      xml += `    </ans:origem>\n`
      xml += `    <ans:destino>\n`
      xml += `      <ans:registroANS>${conciliacao?.registro_ans || ''}</ans:registroANS>\n`
      xml += `    </ans:destino>\n`
      xml += `    <ans:Padrao>4.02.00</ans:Padrao>\n`
      xml += `  </ans:cabecalho>\n`
      
      // CORPO
      xml += `  <ans:prestadorParaOperadora>\n`
      xml += `    <ans:recursoGlosa>\n`
      xml += `      <ans:guiaRecursoGlosa>\n`
      xml += `        <ans:registroANS>${conciliacao?.registro_ans || ''}</ans:registroANS>\n`
      xml += `        <ans:numeroGuiaRecGlosaPrestador>REC${Date.now()}</ans:numeroGuiaRecGlosaPrestador>\n`
      xml += `        <ans:nomeOperadora>${conciliacao?.convenios?.nome || ''}</ans:nomeOperadora>\n`
      xml += `        <ans:objetoRecurso>2</ans:objetoRecurso>\n`
      xml += `        <ans:dadosContratado>\n`
      xml += `          <ans:codigoPrestadorNaOperadora>${conciliacao?.cnpj_operadora || ''}</ans:codigoPrestadorNaOperadora>\n`
      xml += `        </ans:dadosContratado>\n`
      xml += `        <ans:numeroLote>${new Date().toISOString().split('T')[0].replace(/-/g, '')}${String(Math.floor(Math.random() * 100)).padStart(3, '0')}</ans:numeroLote>\n`
      xml += `        <ans:numeroProtocolo>${conciliacao?.numero_lote || ''}</ans:numeroProtocolo>\n`
      xml += `        <ans:opcaoRecurso>\n`
      
      // Agrupar recursos por guia
      const guiasRecurso = {}
      for (const recurso of recursosParaXML) {
        const guiaOrigem = recurso.metadata?.numero_guia_origem || 'SEM_GUIA'
        if (!guiasRecurso[guiaOrigem]) {
          guiasRecurso[guiaOrigem] = {
            guia: guiaOrigem,
            operadora: recurso.metadata?.numero_guia_operadora || '',
            senha: recurso.metadata?.senha || '',
            itens: []
          }
        }
        guiasRecurso[guiaOrigem].itens.push({
          sequencialItem: recurso.metadata?.sequencial_item || '1',
          dataInicio: recurso.data_abertura || new Date().toISOString().split('T')[0],
          codigoTabela: recurso.metadata?.codigo_tabela || '00',
          codigoProcedimento: recurso.metadata?.codigo_procedimento || '00000000',
          descricaoProcedimento: recurso.metadata?.descricao_procedimento || 'Procedimento não especificado',
          codGlosaItem: recurso.metadata?.cod_glosa || '',
          valorRecursado: recurso.valor_solicitado || 0,
          justificativaItem: recurso.justificativa || 'Recurso conforme documentação anexa'
        })
      }
      
      let valorTotalGeral = 0
      for (const guiaKey of Object.keys(guiasRecurso)) {
        const guia = guiasRecurso[guiaKey]
        let valorTotalGuia = 0
        
        xml += `          <ans:recursoGuia>\n`
        xml += `            <ans:numeroGuiaOrigem>${guia.guia}</ans:numeroGuiaOrigem>\n`
        if (guia.operadora) xml += `            <ans:numeroGuiaOperadora>${guia.operadora}</ans:numeroGuiaOperadora>\n`
        if (guia.senha) xml += `            <ans:senha>${guia.senha}</ans:senha>\n`
        xml += `            <ans:opcaoRecursoGuia>\n`
        
        for (const item of guia.itens) {
          xml += `              <ans:itensGuia>\n`
          xml += `                <ans:sequencialItem>${item.sequencialItem}</ans:sequencialItem>\n`
          xml += `                <ans:dataInicio>${item.dataInicio}</ans:dataInicio>\n`
          xml += `                <ans:procRecurso>\n`
          xml += `                  <ans:codigoTabela>${item.codigoTabela}</ans:codigoTabela>\n`
          xml += `                  <ans:codigoProcedimento>${item.codigoProcedimento}</ans:codigoProcedimento>\n`
          xml += `                  <ans:descricaoProcedimento>${item.descricaoProcedimento}</ans:descricaoProcedimento>\n`
          xml += `                </ans:procRecurso>\n`
          xml += `                <ans:grauParticipacao>00</ans:grauParticipacao>\n`
          xml += `                <ans:codGlosaItem>${item.codGlosaItem}</ans:codGlosaItem>\n`
          xml += `                <ans:valorRecursado>${item.valorRecursado.toFixed(2)}</ans:valorRecursado>\n`
          xml += `                <ans:justificativaItem>${item.justificativaItem}</ans:justificativaItem>\n`
          xml += `              </ans:itensGuia>\n`
          valorTotalGuia += item.valorRecursado
        }
        
        xml += `            </ans:opcaoRecursoGuia>\n`
        xml += `          </ans:recursoGuia>\n`
        valorTotalGeral += valorTotalGuia
      }
      
      xml += `        </ans:opcaoRecurso>\n`
      xml += `        <ans:valorTotalRecursado>${valorTotalGeral.toFixed(2)}</ans:valorTotalRecursado>\n`
      xml += `        <ans:dataRecurso>${new Date().toISOString().split('T')[0]}</ans:dataRecurso>\n`
      xml += `      </ans:guiaRecursoGlosa>\n`
      xml += `    </ans:recursoGlosa>\n`
      xml += `  </ans:prestadorParaOperadora>\n`
      
      // EPÍLOGO COM HASH
      // Remover epílogo temporariamente para calcular hash
      const xmlSemEpilogo = xml
      const hash = await calcularMD5(xmlSemEpilogo.replace(/<\?xml.*?\?>\n?/, ''))
      
      xml += `  <ans:epilogo>\n`
      xml += `    <ans:hash>${hash}</ans:hash>\n`
      xml += `  </ans:epilogo>\n`
      xml += `</ans:mensagemTISS>`
      
      // Download do arquivo
      const blob = new Blob([xml], { type: 'application/xml' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `RECURSO_GLOSA_${conciliacao?.convenios?.nome || 'OPERADORA'}_${conciliacao?.numero_lote || 'SEMPROTOCOLO'}_${new Date().toISOString().split('T')[0]}.xml`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      
      notify.success('XML de recurso gerado com sucesso!')
      
    } catch (error) {
      console.error('Erro ao gerar XML:', error)
      notify.error('Erro ao gerar XML: ' + error.message)
    }
  }

  // Função auxiliar para calcular MD5
  const calcularMD5 = async (texto) => {
    const encoder = new TextEncoder()
    const data = encoder.encode(texto)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 32)
  }

  // =============================================
  // RENDER
  // =============================================
  
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)
  const totalRecursos = recursosExistentes.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
  const totalItens = itensDisponiveis.reduce((sum, g) => sum + g.totalItens, 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3 sticky top-0 z-10">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-purple-600" />
            Recursos de Glosa
          </h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
            {itensDisponiveis.length} guias | {totalItens} itens
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
        <div className={`${sidebarCollapsed ? 'lg:col-span-3' : 'lg:col-span-2'} border-r transition-all duration-300`}>
          <div className="p-4">
            {/* Cards Resumo */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-red-500 shadow-sm">
                <p className="text-xs text-gray-500">Total Glosas</p>
                <p className="font-bold text-red-600 text-lg">R$ {totalGlosas.toFixed(2)}</p>
                <p className="text-xs text-gray-400">{glosas.length} glosa(s)</p>
              </div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-purple-500 shadow-sm">
                <p className="text-xs text-gray-500">Total Recursos</p>
                <p className="font-bold text-purple-600 text-lg">R$ {totalRecursos.toFixed(2)}</p>
                <p className="text-xs text-gray-400">{recursosExistentes.filter(r => r.status === 'aberto').length} aberto(s)</p>
              </div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-blue-500 shadow-sm">
                <p className="text-xs text-gray-500">Disponível</p>
                <p className="font-bold text-blue-600 text-lg">R$ {(totalGlosas - totalRecursos).toFixed(2)}</p>
                <p className="text-xs text-gray-400">{itensDisponiveis.length} guias pendentes</p>
              </div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-green-500 shadow-sm">
                <p className="text-xs text-gray-500">Progresso</p>
                <p className="font-bold text-green-600 text-lg">
                  {totalGlosas > 0 ? Math.round((totalRecursos / totalGlosas) * 100) : 0}%
                </p>
                <p className="text-xs text-gray-400">{Math.round((totalRecursos / (totalGlosas || 1)) * 100)}% concluído</p>
              </div>
            </div>

            {/* Upload XML */}
            <UploadXMLRecurso 
              conciliacaoId={id} 
              tenantId={conciliacao?.tenant_id} 
              conciliacao={conciliacao} 
              onProcessado={carregarDados} 
            />

            {/* Justificativa em Massa com Filtro */}
            {itensDisponiveis.length > 0 && (
              <JustificativaEmMassaComFiltro
                itensDisponiveis={itensDisponiveis}
                indiceItemAtual={indiceItemAtual}
                onAplicarJustificativa={aplicarJustificativaEmMassa}
                codigosFiltrados={codigosFiltrados}
                setCodigosFiltrados={setCodigosFiltrados}
                modoFiltro={modoFiltro}
                setModoFiltro={setModoFiltro}
              />
            )}

            {!showManualForm && (
              <button 
                onClick={() => {
                  setGlosaSelecionada(null)
                  setIndiceItemAtual(0)
                  setShowManualForm(true)
                }} 
                className="w-full mb-4 px-4 py-2 border-2 border-dashed border-purple-300 rounded-lg text-purple-600 hover:bg-purple-50 text-sm flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> Adicionar Recurso Manual
              </button>
            )}

            {showManualForm && (
              <div className="bg-white rounded-lg border mb-4">
                <div className="bg-gradient-to-r from-purple-600 to-indigo-700 px-4 py-2.5 rounded-t-lg flex justify-between items-center">
                  <h3 className="font-medium text-white flex items-center gap-2">
                    <FileText className="w-4 h-4" /> 
                    {glosaSelecionada 
                      ? `Recurso - Guia ${itensDisponiveis[indiceItemAtual]?.numeroGuia || 'N/A'} - ${itensDisponiveis[indiceItemAtual]?.itens?.length || 0} itens`
                      : 'Novo Recurso Manual'}
                  </h3>
                  <button 
                    onClick={() => {
                      setShowManualForm(false)
                      setGlosaSelecionada(null)
                    }} 
                    className="p-1 text-white hover:bg-white/20 rounded"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-4">
                  <RecursoManualForm 
                    onSubmit={handleSubmitManual}
                    saving={saving}
                    onCancel={() => {
                      setShowManualForm(false)
                      setGlosaSelecionada(null)
                    }}
                    conciliacao={conciliacao}
                    glosaParaPreencher={glosaSelecionada}
                    justificativaPreenchida={glosaSelecionada ? justificativasPorItem[`${indiceItemAtual}_${glosaSelecionada.id}`] : ''}
                  />
                  
                  {itensDisponiveis.length > 0 && (
                    <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t">
                      <button
                        type="button"
                        onClick={anteriorItem}
                        disabled={indiceItemAtual === 0}
                        className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-sm flex items-center gap-2"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        Anterior
                      </button>
                      
                      <div className="text-center">
                        <span className="text-xs text-gray-500">
                          {indiceItemAtual + 1} de {itensDisponiveis.length}
                        </span>
                        <p className="text-xs font-medium text-gray-700">
                          Guia: {itensDisponiveis[indiceItemAtual]?.numeroGuia || 'N/A'}
                        </p>
                      </div>
                      
                      <button
                        type="button"
                        onClick={proximoItem}
                        disabled={indiceItemAtual === itensDisponiveis.length - 1}
                        className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm flex items-center gap-2"
                      >
                        Próximo
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Botão Gerar XML */}
            {recursosExistentes.filter(r => r.status === 'aberto').length > 0 && (
              <button
                onClick={() => gerarXMLRecurso(null)}
                className="w-full mb-4 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                Gerar XML de Recurso TISS ({recursosExistentes.filter(r => r.status === 'aberto').length} recursos)
              </button>
            )}

            {/* Lista de Recursos */}
            <div className="bg-white rounded-lg border">
              <div className="px-4 py-2.5 border-b bg-gray-50 flex justify-between items-center">
                <h3 className="font-medium text-sm">Recursos Registrados ({recursosExistentes.length})</h3>
                <span className="text-xs text-purple-600 bg-purple-50 px-2 py-1 rounded-full">
                  Total: R$ {totalRecursos.toFixed(2)}
                </span>
              </div>
              <div className="divide-y max-h-80 overflow-y-auto">
                {recursosExistentes.length === 0 ? (
                  <p className="p-6 text-center text-gray-500 text-sm">Nenhum recurso registrado</p>
                ) : (
                  recursosExistentes.map((recurso) => (
                    <div key={recurso.id} className="p-3 hover:bg-gray-50">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-sm">
                            {recurso.glosas?.descricao || recurso.metadata?.descricao_procedimento || 'Recurso'}
                          </p>
                          <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                          {recurso.metadata?.numero_guia_origem && (
                            <p className="text-xs text-gray-500">Guia: {recurso.metadata.numero_guia_origem}</p>
                          )}
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full text-xs ${
                              recurso.status === 'aberto' ? 'bg-yellow-100 text-yellow-700' : 
                              recurso.status === 'deferido' ? 'bg-green-100 text-green-700' : 
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {recurso.status === 'aberto' ? 'Aberto' : 
                               recurso.status === 'deferido' ? 'Deferido' : 
                               recurso.status === 'indeferido' ? 'Indeferido' : recurso.status}
                            </span>
                            {recurso.metadata?.origem === 'XML_RECURSO_GLOSA' && (
                              <span className="text-xs text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">
                                <FileCode className="w-3 h-3 inline mr-1" />Importado
                              </span>
                            )}
                            {recurso.metadata?.origem === 'MANUAL' && (
                              <span className="text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                                <FileText className="w-3 h-3 inline mr-1" />Manual
                              </span>
                            )}
                            {recurso.metadata?.origem === 'LOTE_GLOSA' && (
                              <span className="text-xs text-green-600 bg-green-50 px-1.5 py-0.5 rounded">
                                <CheckSquare className="w-3 h-3 inline mr-1" />Lote
                              </span>
                            )}
                          </div>
                          {recurso.justificativa && (
                            <p className="text-xs text-gray-600 mt-1 line-clamp-2">{recurso.justificativa}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toFixed(2)}</p>
                          {recurso.valor_deferido > 0 && (
                            <p className="text-xs text-green-600">Deferido: R$ {recurso.valor_deferido?.toFixed(2)}</p>
                          )}
                          <p className="text-xs text-gray-400">{new Date(recurso.created_at).toLocaleDateString()}</p>
                          {recurso.status === 'aberto' && (
                            <button 
                              onClick={() => handleDeleteRecurso(recurso)} 
                              className="mt-1 text-xs text-red-600 hover:text-red-700 flex items-center gap-1 ml-auto"
                            >
                              <Trash2 className="w-3.5 h-3.5" />Excluir
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Direita */}
        <div className="lg:col-span-1 bg-gray-50 p-4">
          <GlosasDisponiveisSidebar 
            itensDisponiveis={itensDisponiveis}
            indiceAtual={indiceItemAtual}
            onIrParaItem={irParaItem}
            sidebarCollapsed={sidebarCollapsed}
            setSidebarCollapsed={setSidebarCollapsed}
          />
          
          <div className="mt-4 flex flex-col gap-2">
            <Link 
              to="/conciliacao" 
              className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm text-center flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar para Conciliações
            </Link>
            <button
              onClick={() => carregarDados()}
              className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm text-center flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Recarregar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: RecursoManualForm (adaptado)
// =============================================
const RecursoManualForm = ({ onSubmit, saving, onCancel, conciliacao, glosaParaPreencher, justificativaPreenchida }) => {
  const [formData, setFormData] = useState({
    protocolo: '',
    registroANS: '',
    codigoPrestador: '',
    nomeOperadora: '',
    numeroDemonstrativo: '',
    numeroGuia: '',
    numeroGuiaOperadora: '',
    senha: '',
    sequencialItem: '1',
    codigoProcedimento: '',
    descricaoProcedimento: '',
    dataRealizacao: new Date().toISOString().split('T')[0],
    codigoTabela: '00',
    grauParticipacao: '00',
    codigoGlosa: '',
    valorGlosa: '',
    valorRecursado: '',
    justificativa: ''
  })

  const [descricaoGlosaEncontrada, setDescricaoGlosaEncontrada] = useState('')
  const [buscandoDescricao, setBuscandoDescricao] = useState(false)
  const [carregandoDados, setCarregandoDados] = useState(false)

  // Preencher com dados da glosa selecionada
  useEffect(() => {
    if (glosaParaPreencher) {
      const glosa = glosaParaPreencher
      const valorGlosa = glosa.valor || 0
      
      setFormData(prev => ({
        ...prev,
        codigoGlosa: glosa.codigo_glosa || '',
        valorGlosa: valorGlosa.toString(),
        valorRecursado: valorGlosa.toString(),
        justificativa: justificativaPreenchida || '',
        codigoProcedimento: glosa.metadata?.codigo_procedimento || '',
        descricaoProcedimento: glosa.descricao || '',
        dataRealizacao: glosa.data_identificacao || prev.dataRealizacao,
        sequencialItem: glosa.sequencial_item || '1'
      }))
      
      if (glosa.codigo_glosa) {
        buscarDescricaoGlosa(glosa.codigo_glosa)
      }
      
      // Buscar dados da guia
      if (glosa.guia_tiss_id) {
        carregarDadosGuia(glosa.guia_tiss_id)
      }
    }
  }, [glosaParaPreencher, justificativaPreenchida])

  const carregarDadosGuia = async (guiaId) => {
    setCarregandoDados(true)
    try {
      const { data: guia } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('id', guiaId)
        .single()
      
      if (guia) {
        setFormData(prev => ({
          ...prev,
          numeroGuia: guia.numero_guia_prestador || prev.numeroGuia,
          numeroGuiaOperadora: guia.numero_guia_operadora || prev.numeroGuiaOperadora,
          senha: guia.senha || prev.senha,
          protocolo: guia.numero_demonstrativo || prev.protocolo,
          registroANS: guia.registro_ans || prev.registroANS
        }))
      }
    } catch (error) {
      console.error('Erro ao carregar guia:', error)
    } finally {
      setCarregandoDados(false)
    }
  }

  const buscarDescricaoGlosa = async (codigo) => {
    if (!codigo || codigo.length < 2) {
      setDescricaoGlosaEncontrada('')
      return
    }
    
    setBuscandoDescricao(true)
    try {
      // Primeiro tentar buscar no mapeamento estático
      const descricaoEstatica = CODIGOS_GLOSA_ANS[codigo.trim()]
      if (descricaoEstatica) {
        setDescricaoGlosaEncontrada(descricaoEstatica)
        setBuscandoDescricao(false)
        return
      }
      
      // Se não encontrou, buscar no banco
      const { data, error } = await supabase
        .from('glosas_ans')
        .select('descricao')
        .eq('codigo', codigo)
        .maybeSingle()
      
      if (error) throw error
      
      if (data) {
        setDescricaoGlosaEncontrada(data.descricao)
      } else {
        setDescricaoGlosaEncontrada('')
      }
    } catch (error) {
      console.error('Erro ao buscar descrição:', error)
      setDescricaoGlosaEncontrada('')
    } finally {
      setBuscandoDescricao(false)
    }
  }

  const handleCodigoGlosaChange = async (e) => {
    const codigo = e.target.value
    setFormData({ ...formData, codigoGlosa: codigo })
    if (codigo && codigo.trim()) {
      await buscarDescricaoGlosa(codigo.trim())
    } else {
      setDescricaoGlosaEncontrada('')
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    
    const valorRecursado = parseFloat(String(formData.valorRecursado).replace(',', '.') || 0)
    if (isNaN(valorRecursado) || valorRecursado <= 0) {
      notify.error('Informe um valor válido para o recurso')
      return
    }
    
    if (!formData.protocolo) {
      notify.error('Informe o número do protocolo')
      return
    }
    
    if (!formData.codigoGlosa) {
      notify.error('Informe o código da glosa')
      return
    }
    
    if (!formData.justificativa) {
      notify.error('Informe a justificativa do recurso')
      return
    }
    
    onSubmit({
      ...formData,
      valorRecursado,
      descricaoGlosa: descricaoGlosaEncontrada
    })
  }

  if (carregandoDados) {
    return (
      <div className="p-8 text-center">
        <Loader className="w-8 h-8 animate-spin text-purple-600 mx-auto mb-2" />
        <p className="text-sm text-gray-500">Carregando dados da guia...</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Dados do Demonstrativo */}
      <div className="border rounded-lg p-4 bg-gray-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-gray-700">
          <FileText className="w-4 h-4" /> Dados do Demonstrativo
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Número do Protocolo *</label>
            <input
              type="text"
              value={formData.protocolo || ''}
              onChange={(e) => setFormData({...formData, protocolo: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Número do demonstrativo"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Registro ANS</label>
            <input
              type="text"
              value={formData.registroANS || ''}
              onChange={(e) => setFormData({...formData, registroANS: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Registro ANS da operadora"
            />
          </div>
        </div>
      </div>

      {/* Dados da Guia */}
      <div className="border rounded-lg p-4 bg-blue-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-blue-700">
          <FileCode className="w-4 h-4" /> Dados da Guia
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Número da Guia</label>
            <input
              type="text"
              value={formData.numeroGuia}
              onChange={(e) => setFormData({...formData, numeroGuia: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Número da guia prestador"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Nº Guia Operadora</label>
            <input
              type="text"
              value={formData.numeroGuiaOperadora}
              onChange={(e) => setFormData({...formData, numeroGuiaOperadora: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Número da guia operadora"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Senha</label>
            <input
              type="text"
              value={formData.senha}
              onChange={(e) => setFormData({...formData, senha: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Senha da guia"
            />
          </div>
        </div>
      </div>

      {/* Dados do Item */}
      <div className="border rounded-lg p-4 bg-green-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-green-700">
          <ClipboardList className="w-4 h-4" /> Dados do Item
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Sequencial Item</label>
            <input
              type="text"
              value={formData.sequencialItem}
              onChange={(e) => setFormData({...formData, sequencialItem: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="1"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Código do Procedimento</label>
            <input
              type="text"
              value={formData.codigoProcedimento}
              onChange={(e) => setFormData({...formData, codigoProcedimento: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Código do procedimento"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Data Realização</label>
            <input
              type="date"
              value={formData.dataRealizacao}
              onChange={(e) => setFormData({...formData, dataRealizacao: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium mb-1">Descrição do Procedimento</label>
            <input
              type="text"
              value={formData.descricaoProcedimento}
              onChange={(e) => setFormData({...formData, descricaoProcedimento: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Descrição do procedimento"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Código Tabela</label>
              <input
                type="text"
                value={formData.codigoTabela}
                onChange={(e) => setFormData({...formData, codigoTabela: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Grau Participação</label>
              <input
                type="text"
                value={formData.grauParticipacao}
                onChange={(e) => setFormData({...formData, grauParticipacao: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="00"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Dados da Glosa */}
      <div className="border rounded-lg p-4 bg-red-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-red-700">
          <AlertCircle className="w-4 h-4" /> Dados da Glosa
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Código da Glosa (ANS) *</label>
            <div className="relative">
              <input
                type="text"
                value={formData.codigoGlosa}
                onChange={handleCodigoGlosaChange}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="Ex: 1705, 1814"
                required
              />
              {buscandoDescricao && <Loader className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-blue-500" />}
            </div>
            {descricaoGlosaEncontrada && (
              <div className="mt-1 p-2 bg-green-50 border border-green-200 rounded text-xs text-green-700">
                <Check className="w-3 h-3 inline mr-1" />
                {descricaoGlosaEncontrada}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Valor da Glosa</label>
            <input
              type="text"
              value={formData.valorGlosa}
              className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-100"
              readOnly
              disabled
            />
            <p className="text-xs text-gray-400 mt-1">Valor bloqueado para alteração</p>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Valor a Recursar *</label>
            <input
              type="text"
              value={formData.valorRecursado}
              onChange={(e) => setFormData({...formData, valorRecursado: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm font-medium"
              placeholder="0,00"
              required
            />
          </div>
        </div>
      </div>

      {/* Justificativa */}
      <div className="border rounded-lg p-4 bg-yellow-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-yellow-700">
          <Edit3 className="w-4 h-4" /> Justificativa do Recurso *
        </h4>
        <textarea
          rows={4}
          value={formData.justificativa}
          onChange={(e) => setFormData({...formData, justificativa: e.target.value})}
          className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
          placeholder="Informe os argumentos técnicos e legais para o recurso..."
          required
        />
        <p className="text-xs text-gray-400 mt-1">Campo obrigatório</p>
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t">
        <button type="button" onClick={onCancel} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">
          Cancelar
        </button>
        <button type="submit" disabled={saving} className="px-5 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm flex items-center gap-2">
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Registrar Recurso'}
        </button>
      </div>
    </form>
  )
}
