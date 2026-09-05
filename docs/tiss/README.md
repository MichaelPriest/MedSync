# TISS no MedSync

Este diretório documenta a implementação TISS do MedSync. O objetivo é manter código, banco, Edge Functions, configuração operacional e evidências de integração rastreáveis no GitHub.

## Princípios

- A ANS é a fonte dos domínios e estruturas TISS; códigos de status e tipos de demonstrativo não devem ser tratados como regras particulares de uma operadora.
- Adapters de operadora/provider (por exemplo, Orizon/Fature) cuidam apenas de transporte, endpoint, autenticação e particularidades comprovadas do canal.
- Nenhum segredo deve ser versionado: login, senha, chave de transmissão, API key, certificado ou token ficam exclusivamente no cofre/configuração segura do Supabase.
- O XML original recebido é preservado no Storage privado e a aplicação trabalha com uma representação normalizada.
- Sincronização automática permanece opt-in por convênio.
- Mudanças de produção devem manter o fluxo de faturamento/checkout fora do escopo TISS.

## Versões suportadas

O normalizador de retornos suporta:

- 3.05.00
- 4.00.00
- 4.00.01
- 4.01.00
- 4.02.00
- 4.03.00

A versão preferencial atual é 4.03.00, mas cada convênio mantém sua versão configurável.

## Domínios ANS centralizados

Os domínios TISS usados por frontend e Edge Functions ficam centralizados em:

- `src/utils/tissDomains.js`
- `supabase/functions/_shared/tissDomains.ts`

### Status de guia/protocolo

O MedSync normaliza os códigos do domínio ANS em vez de manter mapas por operadora. O conjunto atual inclui códigos 1 a 10 e sua descrição, terminalidade e indicação operacional.

### Tipo de demonstrativo

O fluxo de solicitação/retorno distingue explicitamente:

- `1` — Demonstrativo de pagamento;
- `2` — Demonstrativo de análise de conta;
- `3` — Demonstrativo de pagamento odontológico.

Retorno/status de recurso de glosa não é um tipo da mesma tabela: permanece no fluxo TISS próprio de recurso, mas aparece no mesmo histórico financeiro do MedSync.

## Tipos internos de retorno

- `DEMONSTRATIVO_ANALISE_CONTA`
- `DEMONSTRATIVO_PAGAMENTO`
- `DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO`
- `SITUACAO_DEMONSTRATIVO_RETORNO`
- `RETORNO_RECURSO_GLOSA`
- `STATUS_RECURSO_GLOSA`

## Pipeline de retorno

1. `integracao-tiss` ou `tiss-sync-worker` chama o webservice configurado.
2. O XML retornado é preservado em Storage privado.
3. `tiss_mensagens_recebidas` registra hash SHA-256, versão, tipo, protocolo, demonstrativo e metadados técnicos sanitizados.
4. `processar-tiss-retorno` lê o XML privado e normaliza o conteúdo.
5. O retorno é vinculado à conciliação por identificadores determinísticos (conciliação explícita, protocolo e/ou lote).
6. Análise de conta alimenta glosas e demonstrativos importados.
7. Pagamento e pagamento odontológico alimentam histórico de pagamentos/demonstrativos sem duplicar movimentos.
8. Recurso/status de glosa atualiza `recursos` e totais da conciliação.
9. `situacaoDemonstrativoRetorno` é persistida como status do pedido de demonstrativo e não deve ser confundida com um demonstrativo financeiro completo.

## Arquivos principais

### Frontend

- `src/utils/tissDomains.js`
- `src/utils/tissRetornoNormalizer.js`
- `src/services/tissMensagensService.js`
- `src/pages/app/ConfiguracoesIntegracao.jsx`

### Edge/shared

- `supabase/functions/_shared/tiss.ts`
- `supabase/functions/_shared/tissDomains.ts`
- `supabase/functions/_shared/tissRequests.ts`
- `supabase/functions/_shared/tiss-return.ts`
- `supabase/functions/_shared/tissQueue.ts`
- `supabase/functions/_shared/tissTransport.ts`
- `supabase/functions/integracao-tiss/index.ts`
- `supabase/functions/processar-tiss-retorno/index.ts`
- `supabase/functions/tiss-sync-worker/index.ts`
- `supabase/functions/integracao-orizon/index.ts`

## Regras de segurança

- Nunca registrar segredo em `integracao_logs` ou metadata de fila.
- URLs precisam usar HTTPS para execução de webservice.
- URL terminada em `?wsdl` é referência de contrato, não endpoint de POST SOAP; o endpoint operacional deve apontar para o serviço.
- Funções de diagnóstico devem ser temporárias, restritas, protegidas e desativadas após o teste.
- `verify_jwt=false` só é permitido quando a função possui autenticação interna explícita ou webhook externo controlado.
- XML de documentos/imagens que exigir XMLDSIG/XAdES permanece bloqueado até o assinador/certificado ser validado.

## Testes reais registrados

- Unimed Seguradora S.A. / ANS 000701 / DIRECT / produção / TISS 4.03.00:
  - protocolo `1148441958`;
  - HTTP 200;
  - situação TISS `6` — Pagamento efetuado;
  - valida endpoint, autenticação HTTP Basic, geração SOAP e leitura do retorno.
- Bradesco / Orizon:
  - foi identificado comportamento incompatível com gzip em consulta de status (`0x1F`);
  - fallback fica restrito à consulta de status e somente para o fault específico observado;
  - `RemetenteInvalido` deve ser tratado como resposta de autenticação/elegibilidade do remetente no canal, não como erro de parser local.

## Documentos relacionados

- `SUPABASE_RUNTIME.md` — estado de migrations e Edge Functions.
- `OPERADORAS.md` — configuração operacional por operadora sem segredos.
- `orizon-wsdl-v40200-notes.md` — observações específicas dos WSDLs Orizon 4.02.
