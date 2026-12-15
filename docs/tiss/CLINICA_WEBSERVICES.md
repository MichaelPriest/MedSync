# Web Services TISS da Clínica

O catálogo compartilhado expõe os 12 serviços oficiais. A presença no catálogo não significa disponibilidade na operadora nem autorização para transmissão. O laboratório da Central de Anexos usa as ações autenticadas `capacidades`, `validar_xml_webservice_clinica` e `simular_webservice_clinica`, sem consultar endpoints de operadoras, credenciais ou gravar dados de produção.

- 4.01.00 e 4.03.00: XSD empacotado.
- 4.02.00: não usar fallback; bloqueada até importar e validar o pacote oficial.
- WSDL: nomes de referência, não homologação de bindings/SOAPAction.
- Cancelamento, documento Base64 e solicitação SP/SADT: construtores com validação, simulador com dados fictícios; sem transmissão e sem atualização de estados clínicos. O fluxo operacional exige vínculo por tenant/unidade, aprovação, tratamento de retorno, idempotência e auditoria antes de ativação.
- Anexo clínico estruturado (loteAnexo) não equivale a documento binário (envioDocumento).

Testes: `npm test` para o catálogo; `deno test --no-check supabase/functions/_shared/tissClinicalServicePreview.test.ts` para os XMLs sintéticos (sem permissões de rede durante os testes).
