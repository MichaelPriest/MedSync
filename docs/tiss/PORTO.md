# Porto Seguro Saúde / Fundação Saúde Itaú / PortoMed — TISS 4.01.00

> **Estado documental — 30/10/2026:** Registro técnico da Porto Seguro Saúde, Itaú Saúde e PortoMed, com evidências datadas de setembro/2026. **Não** inferir homologação de todas as operadoras pela versão XSD ou pelo retorno de uma delas; cada ANS/canal/ambiente requer evidência separada. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/_shared/`, `schemas/tiss/4.01.00/` e configuração do convênio no ambiente alvo.

Fonte operacional: documento **Endereços dos WebServices** e exemplos XML operacionais fornecidos para o projeto em 05/09/2026.

## Operadoras cobertas pelo material técnico

- Porto Seguro Saúde — ANS `000582`
- Fundação Saúde Itaú / Porto Seguros Itaú Saúde — ANS `312126`
- PortoMed — ANS `417491`

O material técnico apresenta padrão de comunicação TISS 4.01.00 e a mesma família de serviços. Isso **não significa homologação automática das três operadoras**: cada registro ANS precisa ter endpoint, identidade, credencial e retorno real validados separadamente.

## Estado observado em 2026-09-10

### Porto Seguro Saúde — ANS 000582

- integração `DIRECT / PRODUCTION / 4.01.00`;
- sincronização automática atualmente ligada;
- chamadas reais chegaram ao WebService e retornaram HTTP 200;
- demonstrativos sem lote/protocolo financeiro reconhecível permaneceram em revisão e não alteraram conciliações;
- essa evidência vale somente para ANS `000582`.

### Porto Seguros Itaú Saúde — ANS 312126

- integração e sincronização automática permanecem desligadas;
- não existe retorno TISS recebido registrado na fila operacional até o snapshot de 2026-09-10;
- testes do WebService foram relatados com erro;
- **não considerar o endpoint homologado** até obter uma resposta real TISS/SOAP válida com protocolo da própria operadora.

### PortoMed — ANS 417491

- integração e sincronização automática permanecem desligadas;
- não existe retorno TISS recebido registrado na fila operacional até o snapshot de 2026-09-10;
- testes do WebService foram relatados com erro;
- **não considerar o endpoint homologado** até obter uma resposta real TISS/SOAP válida com protocolo da própria operadora.

Enquanto Itaú e PortoMed não forem homologadas, a evidência da Porto Seguro Saúde não pode ser reutilizada para liberar sincronização automática nelas.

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

Essas bases são referências do material técnico. Para ANS `312126` e `417491`, o uso operacional continua condicionado à validação real separada.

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

Os exemplos XML operacionais confirmaram que a credencial da família Porto é enviada em `loginSenhaPrestador` **dentro do cabeçalho TISS**, e não deve ser presumida como HTTP Basic no transporte. No MedSync o modo configurado é `BASIC + TISS_HEADER`.

Identidades fornecidas pelos XMLs:

| Operadora | ANS | Código do prestador na operadora |
| --- | --- | --- |
| Porto Seguro Saúde | `000582` | `00542600-15` |
| Porto Seguros Itaú Saúde | `312126` | `00542600-15` |
| PortoMed | `417491` | `00542600-2` |

Esses códigos não substituem a homologação individual do WebService. Login e senha/chave de transmissão são segredos operacionais: não ficam neste documento, em migrations, commits ou logs. Devem ser provisionados apenas na configuração segura do Supabase.

A migration `IDENTIFICADOR_EXEMPLO_tiss_porto_provider_identity.sql` registra somente os códigos não secretos, versão `4.01.00`, canal `DIRECT` e modo `TISS_HEADER`.

## Rollout seguro

A migration de endpoints pré-configura os três convênios como `DIRECT / PRODUCTION / 4.01.00`. A migration de identidade complementa a configuração sem versionar credenciais. A pré-configuração **não é evidência de que o WebService está funcional** para cada ANS.

- nenhum segredo é versionado;
- não é permitido inferir unidade por aproximação;
- Itaú e PortoMed permanecem sem sincronização automática até homologação real;
- qualquer erro de WebService deve manter o financeiro intacto e ser tratado como falha técnica/auditoria.

## Validação necessária por operadora

Antes de ligar a sincronização automática de cada registro ANS:

1. confirmar URL e operação ASMX específicas fornecidas para aquele contrato/operadora;
2. confirmar login/senha ou chave válidos para aquele registro ANS;
3. confirmar o código do prestador e o vínculo com unidade/escopo;
4. confirmar o gate de XSD 4.01.00 em runtime;
5. testar `Status do Protocolo` com protocolo real da própria operadora;
6. exigir uma resposta SOAP/TISS reconhecível, não apenas HTTP 200;
7. validar solicitação de demonstrativo de análise e pagamento;
8. confirmar que lote/protocolo retornado identifica uma conciliação de forma determinística;
9. somente depois habilitar `sincronizacao_automatica` naquele convênio.

No caso de Porto Seguros Itaú Saúde e PortoMed, os passos 5–8 ainda estão pendentes no snapshot de 2026-09-10.

## Complemento documental — 16/12/2026

Distinguir lote de anexo estruturado de envio de documento binário. Para o fluxo 4.01.00, validar o tipo de mensagem e o XSD exato antes de enviar. Não presumir que ZIP de XMLs ou XML único seja aceito pelo portal sem contrato específico. Não houve nova homologação nesta revisão.
