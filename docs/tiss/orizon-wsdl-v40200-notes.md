# Orizon/Fature — TISS 4.02.00

> **Estado documental — 30/10/2026:** Anotações sobre manual/WSDL Orizon 4.02.00 com precedência do contrato técnico citado no texto. Endpoint de homologação e produção devem permanecer distintos; a anotação não equivale a teste de credencial, certificado ou resposta válida. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/_shared/tissProviders/orizon.ts` e documentação técnica controlada.

Referência operacional para homologação do Bradesco/Bloomy.

> Atualização de 11/09/2026: o manual oficial **Fature Integração Técnica Webservice — TISS 4.02.00**, versão emitida em outubro/2025, passa a prevalecer sobre a anotação antiga extraída de um WSDL isolado.

## Endpoints oficiais — homologação

| Serviço | Endpoint |
|---|---|
| Lote de guias | `https://wsp.hom.orizonbrasil.com.br:6281/fature/tiss/v40200/tissLoteGuias` |
| Status do protocolo | `https://wsp.hom.orizonbrasil.com.br:6281/fature/tiss/v40200/tissSolicitacaoStatusProtocolo` |
| Demonstrativos | `https://wsp.hom.orizonbrasil.com.br:6281/fature/tiss/v40200/tissSolicitaDemonstrativo` |
| Recurso de glosa | `https://wsp.hom.orizonbrasil.com.br:6281/tiss/v40200/tissEnviaRecursoGlosa` |
| Status do recurso | `https://wsp.hom.orizonbrasil.com.br:6281/tiss/v40200/tissSolicitaStatusRecurso` |

## Endpoints oficiais — produção

| Serviço | Endpoint |
|---|---|
| Lote de guias | `https://wsp.orizonbrasil.com.br:6281/fature/tiss/v40200/tissLoteGuias` |
| Status do protocolo | `https://wsp.orizonbrasil.com.br:6281/fature/tiss/v40200/tissSolicitacaoStatusProtocolo` |
| Demonstrativos | `https://wsp.orizonbrasil.com.br:6281/tiss/v40200/tissSolicitaDemonstrativo` |
| Recurso de glosa | `https://wsp.orizonbrasil.com.br:6281/tiss/v40200/tissEnviaRecursoGlosa` |
| Status do recurso | `https://wsp.orizonbrasil.com.br:6281/tiss/v40200/tissSolicitaStatusRecurso` |

## Contrato observado

- SOAP 1.1;
- estilo `document` / `literal`;
- namespace TISS `http://www.ans.gov.br/padroes/tiss/schemas`;
- login Web Services + Chave de Transmissão no `loginSenhaPrestador`;
- a Chave de Transmissão deve ser enviada como MD5;
- mensagens Orizon usam `Content-Encoding: gzip` conforme o manual;
- no exemplo oficial de `SOLIC_STATUS_PROTOCOLO`, `codigoPrestadorNaOperadora` aparece tanto no remetente do cabeçalho quanto em `dadosPrestador` no corpo.

## Correção da referência antiga

A anotação anterior indicava `wsp-hom.orizonbrasil.com.br` (com hífen) para recurso de glosa. O manual oficial 4.02.00 atual usa **`wsp.hom.orizonbrasil.com.br`** (com ponto) para todos esses serviços de homologação. O adapter e o trigger de configuração foram atualizados para seguir o manual atual.


## Complemento documental — 16/12/2026

Na auditoria de dezembro, importação de demonstrativos XML Bradesco 4.02.00 foi validada; isso não comprova transmissão SOAP Orizon. Distinguir ANS 005711 e 421715, identidade do prestador e escopo de consulta/terapia.
