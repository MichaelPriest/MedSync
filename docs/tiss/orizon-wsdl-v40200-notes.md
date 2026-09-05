# Orizon/Fature — WSDL homologação TISS 4.02.00

Referência operacional recebida para homologação do Bradesco/Bloomy.

## SOAP addresses confirmados

| Serviço | SOAP address |
|---|---|
| Lote de guias | `https://wsp.hom.orizonbrasil.com.br:6281/fature/tiss/v40200/tissLoteGuias` |
| Status do protocolo | `https://wsp.hom.orizonbrasil.com.br:6281/fature/tiss/v40200/tissSolicitacaoStatusProtocolo` |
| Recurso de glosa | `https://wsp-hom.orizonbrasil.com.br:6281/tiss/v40200/tissEnviaRecursoGlosa` |
| Status do recurso | `https://wsp-hom.orizonbrasil.com.br:6281/tiss/v40200/tissSolicitaStatusRecurso` |

## Binding observado

- SOAP 1.1 (`http://schemas.xmlsoap.org/soap/http`)
- estilo `document`
- `soapAction=""`
- `soap:body use="literal"`
- namespace de schema TISS: `http://www.ans.gov.br/padroes/tiss/schemas`

## Observação importante

No WSDL 4.02.00 de homologação, recurso de glosa e status do recurso usam o host `wsp-hom.orizonbrasil.com.br` (com hífen), enquanto lote e status de protocolo usam `wsp.hom.orizonbrasil.com.br` e o prefixo `/fature`.

Essa diferença foi aplicada somente ao preset **4.02.00/HOMOLOG**. Não deve ser extrapolada para 4.03.00 ou produção sem WSDL correspondente.
