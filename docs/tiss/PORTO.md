# Porto Seguro Saúde / Fundação Saúde Itaú / PortoMed — TISS 4.01.00

Fonte operacional: documento **Endereços dos WebServices** fornecido para o projeto em 05/09/2026.

## Operadoras cobertas pelo mesmo conjunto de serviços

- Porto Seguro Saúde — ANS `000582`
- Fundação Saúde Itaú / Porto Seguros Itaú Saúde — ANS `312126`
- PortoMed — ANS `417491`

O documento informa padrão de comunicação **TISS 4.01.00** e apresenta os mesmos serviços para homologação e produção.

## Ambientes

### Homologação / Teste Prestador

Base informada pela operadora:

`https://hml.portoseguro.com.br/tiss3/services/4.01.00/`

### Produção

Base informada pela operadora:

`https://www.saudeportomed.com.br/tiss3/services/4.01.00/`

## Endpoints operacionais usados pelo MedSync

Os endereços publicados no documento terminam em `?op=<operacao>` porque apontam para a página de documentação da operação ASMX. O MedSync persiste o serviço `.asmx` para o POST SOAP operacional.

| Serviço | Produção |
| --- | --- |
| Elegibilidade | `TissVerificaElegibilidade.asmx` |
| Solicitação de procedimento | `TissSolicitacaoProcedimento.asmx` |
| Status da autorização | `TissSolicitacaoStatusAutorizacao.asmx` |
| Lote de anexo | `TissLoteAnexo.asmx` |
| Lote de guias | `tissLoteGuias.asmx` |
| Status do protocolo | `TissSolicitacaoStatusProtocolo.asmx` |
| Cancelamento de guia | `TissCancelaGuia.asmx` |
| Demonstrativo de retorno | `TissSolicitacaoDemonstrativoRetorno.asmx` |
| Recurso de glosa | `TissRecursoGlosa.asmx` |
| Status do recurso de glosa | `TissSolicitacaoStatusRecursoGlosa.asmx` |

## Escopo MedSync

Embora a operadora disponibilize serviços assistenciais e de envio de lote, o MedSync permanece um sistema **pós-faturamento**. Para o ciclo de conciliação, os endpoints prioritários são:

1. status do protocolo;
2. solicitação de demonstrativo de retorno;
3. recurso de glosa;
4. status do recurso de glosa.

Os demais endpoints ficam registrados para interoperabilidade TISS e evolução futura, sem transformar o MedSync em módulo de faturamento.

## Autenticação

O documento de endpoints fornecido não informa o mecanismo de autenticação SOAP. A Porto mantém Portal TISS/Conectividade com login e senha para prestadores, porém isso **não é evidência suficiente** de que os WebServices usem HTTP Basic, credencial no cabeçalho TISS ou outro mecanismo.

Por segurança:

- não reutilizar automaticamente credencial do portal no SOAP;
- não marcar `HTTP_BASIC` ou `TISS_HEADER` sem confirmação do contrato/manual técnico ou teste homologado;
- manter `auth_type = NONE` enquanto o mecanismo não for confirmado;
- após receber a credencial/instrução correta, configurar o segredo somente no Supabase.

A Porto mantém canal específico de **Conectividade** para dúvidas do Portal TISS/WebService e canal próprio para problemas de acesso/senha. Esse canal deve ser usado para confirmar o mecanismo de autenticação SOAP quando o contrato do prestador não o documentar.

## Rollout seguro

A migration `20260906013000_tiss_porto_direct_endpoints_seed.sql` pré-configura os três convênios existentes como `DIRECT / PRODUCTION / 4.01.00`, sem credenciais e com:

- `ativo = false` quando a configuração ainda não existia;
- `sincronizacao_automatica = false`;
- nenhum segredo versionado;
- nenhum código de prestador inferido.

### Bloqueio atual antes da ativação

Os três convênios possuem múltiplas unidades no banco e ainda não têm código do prestador configurado por unidade. A criação automática de conciliações **não pode escolher unidade por aproximação**. Antes da ativação deve ser definido o vínculo real `convênio + unidade + código do prestador na operadora` e confirmada a forma de autenticação exigida pelo webservice Porto.

## Validação necessária

Antes de ligar a sincronização automática:

1. cadastrar identidade do prestador por unidade/escopo;
2. confirmar e configurar a credencial/mecanismo de autenticação real sem versioná-lo;
3. testar primeiro uma operação de leitura, preferencialmente `Status do Protocolo` com protocolo real;
4. validar retorno SOAP/TISS 4.01.00;
5. validar solicitação de demonstrativo;
6. só depois habilitar `sincronizacao_automatica` por convênio.
