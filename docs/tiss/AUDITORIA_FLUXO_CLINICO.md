# Auditoria do fluxo clínico TISS — 15/12/2026

Escopo: código-fonte, schemas oficiais disponíveis, integrações existentes e regressão CI na branch feat/clinica-tiss-catalogo. Não houve transmissão real, deploy de produção ou alterações no banco. A revisão não constitui homologação de operadora nem auditoria completa dos dados em produção.

| Etapa | Achado | Melhoria / próximo controle |
|---|---|---|
| Cadastro e contrato | Configuração por operadora, unidade, vigência e CBO já existe; diferentes credenciais e prestadores podem coexistir | Manter catálogo único e validar seleção de código antes de gerar/enviar; verificar vigência por procedimento |
| Elegibilidade | Ausência de resposta podia ser interpretada como negativa | XSD e conferência de carteira/ANS, resposta S/N explícita e HTTP de sucesso; erros não mudam cadastro |
| Solicitação | Construtor SP/SADT e autorização prévia existem, mas ainda falta envio controlado | Vincular ao cadastro antecipado existente, armazenar identificador da solicitação e permitir acompanhamento; nunca criar atendimento fictício |
| Acompanhamento | Consulta criava nova autorização e podia substituir autorização compartilhada | Guardar observação validada na guia, exibir itens, separar aplicação transacional e saldo |
| Agenda/baixa | Já há baixa sequencial e vínculos compartilhados | Testar faltas, cancelamentos, supervisor de estágio, consumo concorrente, limites e vigência de autorização |
| Faturamento | Geração XSD já existe; XML registrado podia divergir dos vínculos do lote | Conferir ANS, lote e conjunto de guias; separar tipos e códigos de prestador; não transmitir simulações |
| Transmissão | HTTP positivo não comprova aceite da operadora; risco de repetição após timeout | Marcador de tentativa, comparação de versão do lote, bloquear reenvio até conferência, validar recibo completo e arquivar XML técnico |
| Documentos | Anexo estruturado e arquivo binário são serviços diferentes | Documento privado com Base64 e assinatura binária, vínculo de guia/paciente, protocolo de documento próprio. Envio ainda pendente |
| Cancelamento | Local e eletrônico não são equivalentes | Preparação e parser de recibo; status 4 em processamento não encerra guia. Aplicação precisa de RPC transacional |
| Protocolo | Consulta operacional não é comprovante de pagamento | XSD, vínculo ANS/lote/protocolo, informação de status separada dos valores financeiros; monitoramento automático ainda pendente |
| Retornos financeiros | Extração de tags quebrada em ambos normalizadores; caminhos antigos de gravação concorrentes | Correção da extração e remoção de caminho de pagamento direto desativado. Um motor central de conciliação. Regressão da análise e pagamento |
| Glosas/recursos | Status pendente não pode gerar glosa, e deferimento não é caixa recebido | Preservar saldos e valores já materializados; aplicar somente demonstrativos financeiros identificados; conferir valores e vínculo item/guia |
| Governança | Suíte geral ainda tem falhas, algumas esperam regras antigas incompatíveis com segurança financeira | Revisar cada falha com comportamento real, não enfraquecer testes para obter aprovação. Homologação por operadora, revisão de acesso, RPCs transacionais, recuperação de transmissão incerta |

## Ordem de fechamento
1. Finalizar idempotência persistente e recuperação administrativa da tentativa incerta; atomicidade entre lote e guias e travas também no banco/RPC, inclusive canal portal.
2. Ligar solicitação SP/SADT, envio de documento e cancelamento à operação real de forma opt-in por operadora/unidade, com recibo validado e sem repetição automática.
3. Monitorar protocolos com worker existente e seleção por unidade/operadora, limites de frequência e backoff. Teste apenas com dados sintéticos.
4. Consolidar aplicação de autorização (itens/saldos), análise, pagamento e recurso com histórico e segregação de efeitos.
5. Rodar regressão completa, homologar WSDL/endpoint por operadora e revisar PR antes de qualquer merge.

### Atualização: recuperação e atomicidade

Implementados no código: RPC de início/confirmacão, proteção de composição e guias durante tentativa incerta, recuperação administrativa por recibo XML e atualização conjunta de lote/guias. Corrigido estado esperado das guias para `em_lote`. A validação isolada em PostgreSQL deve anteceder qualquer aplicação em produção. Ainda faltam os fluxos de novos serviços e o monitoramento, e recuperação de negativa formal de recebimento com evidência auditável.

### Atualização: novos serviços eletrônicos

Implementados envio de documento e solicitação de cancelamento com opt-in por unidade/convênio/ambiente, confirmação explícita, registro idempotente da tentativa e histórico de recibos. Não há atualização automática de saldo ou cancelamento local. A autorização SP/SADT, o anexo estruturado e monitoramento automático permanecem pendentes.

Recuperação de documentos/cancelamentos: implementado histórico imutável por recibo e confirmação transacional; importação administrativa sem retransmissão, usando a referência e versão da tentativa original. Mantido bloqueio de aplicação financeira/local automática. Corrigidas as expectativas de regressão do status operacional e da preservação de glosas já registradas em análise pendente.

Solicitação SP/SADT: adicionado fluxo de preparação/transmissão a partir de rascunho de autorização prévia, com identificação profissional, opt-in explícito, chave única, validação de itens e recuperação de retorno incerto. O saldo permanece no fluxo de registro/vinculação manual existente. Monitoramento pendente.

## Complemento de 16/12/2026

A PR #221 foi integrada à main com CI aprovado e otimização de histórico medida no Supabase. Isso não fecha pendências de homologação, monitoramento ou aplicação de autorizações e recursos. [Evidências](../ATUALIZACOES_20261216.md).
