# Web Services TISS da Clínica

O catálogo compartilhado expõe os 12 serviços oficiais. A presença no catálogo não significa disponibilidade na operadora nem autorização para transmissão. O laboratório da Central de Anexos usa as ações autenticadas `capacidades`, `validar_xml_webservice_clinica` e `simular_webservice_clinica`, sem consultar endpoints de operadoras, credenciais ou gravar dados de produção.

- 4.01.00 e 4.03.00: XSD empacotado.
- 4.02.00: suporte no motor condicionado à importação e validação do pacote oficial. Sem fallback para outro XSD. O manifesto gerado indica as versões efetivamente disponíveis.
- WSDL: nomes de referência e estado de empacotamento oficial; não equivale à homologação de bindings/SOAPAction por operadora.
- Cancelamento, documento Base64 e solicitação SP/SADT: construtores com validação, simulador com dados fictícios; sem transmissão e sem atualização de estados clínicos. O fluxo operacional exige vínculo por tenant/unidade, aprovação, tratamento de retorno, idempotência e auditoria antes de ativação.
- Anexo clínico estruturado (loteAnexo) não equivale a documento binário (envioDocumento).

Testes: `npm test` para o catálogo; `deno test --no-check supabase/functions/_shared/tissClinicalServicePreview.test.ts` para os XMLs sintéticos (sem permissões de rede durante os testes).

A sincronização da branch de trabalho utiliza exclusivamente os pacotes públicos ANS, preserva os XSDs por versão, verifica os 12 WSDLs e só publica os artefatos de 4.02.00 após a regressão. Nenhuma configuração de operadora é lida.
