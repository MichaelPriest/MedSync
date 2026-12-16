# Catálogo de erros do WebService TISS

> **Estado documental — 30/10/2026:** Contrato de apresentação de erros, não um atestado de que todas as operadoras retornam os mesmos códigos. Mostrar explicação operacional e preservar detalhe técnico sanitizado, sem expor XML identificável, tokens ou segredos. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `src/services/integracaoTissService.js`, `src/pages/app/ConfiguracoesIntegracao.jsx` e o runtime TISS.

A interface do MedSync traduz falhas técnicas do WebService para mensagens operacionais, sem esconder o código original necessário para suporte.

## Regra de exibição

O SweetAlert mostra primeiro uma explicação clara do problema. Quando houver tradução, o rodapé **Detalhe técnico** preserva o código/HTTP e a mensagem original sanitizada. XML bruto, login, senha, chave de transmissão, API Key e certificado nunca devem aparecer no alerta.

O cliente Supabase também tenta recuperar o JSON retornado pela Edge Function quando o SDK gera `FunctionsHttpError`. Isso evita que a interface mostre apenas `Edge Function returned a non-2xx status code` quando o backend forneceu uma causa mais específica.

## Códigos operacionais do frontend

| Código | Significado para o usuário | Ação esperada |
| --- | --- | --- |
| `ORIZON_REMETENTE_INVALIDO` | Orizon/Fature não validou a elegibilidade do remetente para aquele serviço/protocolo | Confirmar vínculo do protocolo com o código do prestador e habilitação do Login Web Services no Fature; não trocar credencial por tentativa |
| `REMETENTE_INVALIDO` | Prestador/remetente não reconhecido | Conferir CNPJ, código do prestador e identidade no cabeçalho TISS |
| `DESTINATARIO_INVALIDO` | Operadora/destinatário não reconhecido | Conferir registro ANS e endpoint |
| `LOGIN_INVALIDO` | Credencial recusada | Conferir login, senha/chave, API Key ou credencial configurada |
| `CERTIFICADO_INVALIDO` | Certificado não aceito | Conferir arquivo, senha, validade e mTLS |
| `VERSAO_TISS_INVALIDA` | Versão TISS incompatível | Conferir versão homologada e endpoint correspondente |
| `SCHEMA_TISS_INVALIDO` | Layout XML/TISS recusado | Conferir schema, transação e campos obrigatórios |
| `PROTOCOLO_NAO_LOCALIZADO` | Protocolo não encontrado | Conferir número, prestador e ambiente |
| `IDENTIDADE_AMBIGUA` | Mais de um código de prestador possível | Exigir escolha explícita; nunca adivinhar |
| `TIMEOUT_WEBSERVICE` | Operadora demorou para responder | Em leitura, repetir com backoff; em transmissão incerta, bloquear reenvio e conferir recibo/protocolo antes de recuperar |
| `ENDPOINT_NAO_ENCONTRADO` | URL não corresponde ao serviço | Conferir URL, versão e ambiente |
| `LIMITE_REQUISICOES` | Muitas chamadas | Reduzir frequência e repetir depois |
| `TRANSPORTE_TISS` | Falha HTTPS/SOAP ou operadora indisponível | Conferir TLS, DNS, endpoint e disponibilidade |
| `REQUISICAO_TISS_RECUSADA` | Operadora recebeu mas recusou os dados | Conferir detalhe técnico e parâmetros TISS |
| `ERRO_INTERNO_MEDSYNC` | Backend não concluiu a operação | Investigar runtime antes de alterar configuração da operadora |
| `EDGE_FUNCTION_HTTP_ERROR` | SDK ocultou a causa detalhada do non-2xx | Consultar detalhe/log; o cliente tenta substituir pelo JSON real |

## Timeout de banco de dados

`canceling statement due to statement timeout` é falha de execução PostgreSQL, não necessariamente falha SOAP. Em Lotes TISS, foi identificado Sequential Scan no histórico; a consulta indexada passou de 26,875 s para 3,115 ms. Não aumentar o limite global como primeira medida. [Evidência](../ATUALIZACOES_20261216.md).

## Orizon/Fature

Os faults conhecidos `SchemaInvalido`, `DestinatarioInvalido`, `RemetenteInvalido`, `LoginInvalido` e `VersaoInvalida` são traduzidos para categorias operacionais. O código original continua visível no detalhe técnico.

`RemetenteInvalido` da Orizon tem tratamento próprio porque representa falha de **elegibilidade do remetente no serviço**, e não prova sozinho que login ou Chave de Transmissão estejam incorretos. Quando a mesma credencial já funciona em outro serviço Orizon, a orientação é confirmar se o protocolo pertence ao mesmo código de prestador e se o Login Web Services está habilitado no módulo Fature/status antes de substituir qualquer credencial.

Um HTTP 200 isolado não significa sucesso de negócio: SOAP Fault ou fault do provider continua sendo tratado como falha operacional. Do mesmo modo, um HTTP não-2xx não deve ser mostrado ao usuário apenas como erro genérico do SDK quando existe mensagem estruturada do backend.

## Segurança

A tradução é somente de apresentação. Ela não muda status financeiro, não reprocessa mensagem, não altera credenciais e não relaxa as regras determinísticas de vínculo de tenant, convênio, unidade, prestador, lote ou protocolo.
