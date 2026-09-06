# Porto Seguro Saúde / Fundação Saúde Itaú / PortoMed — TISS 4.01.00

Fonte operacional: documento **Endereços dos WebServices** e exemplos XML operacionais fornecidos para o projeto em 05/09/2026.

## Operadoras cobertas pelo mesmo conjunto de serviços

- Porto Seguro Saúde — ANS `000582`
- Fundação Saúde Itaú / Porto Seguros Itaú Saúde — ANS `312126`
- PortoMed — ANS `417491`

O material informa padrão de comunicação **TISS 4.01.00** e apresenta os mesmos serviços para homologação e produção.

## Schema oficial ANS 4.01.00

O conjunto de XSDs oficial do Componente de Comunicação 4.01.00 está versionado no MedSync em:

`schemas/tiss/4.01.00/`

O pacote foi extraído diretamente do ZIP oficial publicado pela ANS e preserva:

- `tissV4_01_00.xsd`;
- `tissSimpleTypesV4_01_00.xsd`;
- `tissComplexTypesV4_01_00.xsd`;
- `tissGuiasV4_01_00.xsd`;
- `tissWebServicesV4_01_00.xsd`;
- `tissAssinaturaDigital_v1.01.xsd`;
- `xmldsig-core-schema.xsd`.

A pasta contém `SHA256SUMS` para verificação de integridade. Os XSDs não devem ser reformatados ou convertidos. A versão 4.01.00 deve usar este conjunto como referência de schema; não reutilizar XSD 4.02/4.03 por semelhança de estrutura.

### Validação obrigatória antes do transporte

O MedSync carrega os bytes exatos dos schemas oficiais 4.01.00 em um bundle de runtime gerado a partir de `SHA256SUMS`. Antes de qualquer chamada TISS configurada como `4.01.00`, o payload completo da mensagem é extraído do `SOAP Body` e validado contra `tissWebServicesV4_01_00.xsd`, resolvendo localmente todos os `include`/`import` do conjunto oficial.

O transporte HTTP/SOAP **não é iniciado** quando:

- o XML não atende ao XSD oficial 4.01.00;
- o `<Padrao>` informado no XML diverge da versão configurada no convênio;
- o envelope SOAP não contém um payload TISS utilizável para validação.

A validação está centralizada em `supabase/functions/_shared/tissSchemaValidation.ts` e é aplicada pelo transporte compartilhado `tissTransport.ts`, utilizado pelo conector operacional atual `integracao-tiss`. O conector legado `integracao-convenio` não pode transmitir mensagens `4.01.00`: ele bloqueia essa tentativa e direciona o fluxo para `integracao-tiss`, evitando qualquer bypass da validação XSD.

O CI executa uma regressão real em Deno/libxml2 com mensagem de status de protocolo gerada pelo próprio MedSync, além de testes de rejeição de XML estruturalmente inválido e de versão incompatível. As mensagens de erro expostas ao usuário são sanitizadas e não reproduzem o XML completo nem credenciais presentes em `loginSenhaPrestador`.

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

## Identidade do prestador e autenticação

Os exemplos XML operacionais confirmaram que a credencial da Porto é enviada em `loginSenhaPrestador` **dentro do cabeçalho TISS**, e não deve ser presumida como HTTP Basic no transporte. No MedSync o modo correto é `BASIC + TISS_HEADER`.

Identidades confirmadas pelos XMLs fornecidos:

| Operadora | ANS | Código do prestador na operadora |
| --- | --- | --- |
| Porto Seguro Saúde | `000582` | `00542600-15` |
| Porto Seguros Itaú Saúde | `312126` | `00542600-15` |
| PortoMed | `417491` | `00542600-2` |

Login e senha/chave de transmissão são segredos operacionais: não ficam neste documento, em migrations, commits ou logs. Devem ser provisionados apenas na configuração segura do Supabase.

A migration `20260906020500_tiss_porto_provider_identity.sql` registra somente os códigos não secretos, versão `4.01.00`, canal `DIRECT` e modo `TISS_HEADER`.

## Rollout seguro

A migration de endpoints pré-configura os três convênios como `DIRECT / PRODUCTION / 4.01.00`. A migration de identidade complementa a configuração sem versionar credenciais. Em ambos os casos:

- a integração automática permanece desligada;
- nenhum segredo é versionado;
- a ativação depende de validação real do webservice;
- não é permitido inferir unidade por aproximação.

### Bloqueio atual antes da ativação

Os três convênios possuem múltiplas unidades no banco. Embora os códigos de prestador por operadora estejam confirmados, o vínculo `convênio + unidade + código do prestador` ainda precisa ser comprovado quando houver mais de uma unidade possível. A criação automática de conciliações não deve escolher uma unidade apenas porque o código existe no nível do convênio.

## Validação necessária

Antes de ligar a sincronização automática:

1. aplicar/confirmar a migration de identidade Porto no ambiente;
2. provisionar login e senha/chave exclusivamente no Supabase;
3. confirmar o vínculo de código do prestador por unidade quando necessário;
4. confirmar o gate de XSD 4.01.00 em runtime;
5. testar uma operação de leitura, preferencialmente `Status do Protocolo` com protocolo real;
6. validar retorno SOAP/TISS 4.01.00;
7. validar solicitação de demonstrativo;
8. somente depois habilitar `sincronizacao_automatica` por convênio.
