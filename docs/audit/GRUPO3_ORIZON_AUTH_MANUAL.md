# Grupo 3 — Orizon/Fature: autenticação e identidade do remetente

> **Estado documental — 30/10/2026:** Registro histórico de revisão da autenticação Orizon/Fature. Não inferir que credenciais, ambientes, certificados ou identidades de prestador estão homologados na produção; testar sem publicar dados sensíveis. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/_shared/tissProviders/orizon.ts`, `supabase/functions/_shared/tissTransport.ts` e `docs/tiss/PROVIDER_IDENTITY.md`.

## Referência funcional

Os manuais oficiais Orizon/Fature TISS 4.02.00 e 4.03.00 descrevem dois modos de autenticação:

- Login Web Services + Chave de Transmissão, com a chave enviada em MD5 no cabeçalho TISS;
- Certificado Digital, quando previamente acordado/homologado com a área operacional da Orizon, em substituição ao login e chave.

Portanto o certificado não é requisito simultâneo do modo BASIC.

## Alterações

- `fetchTiss` só cria cliente mTLS para Orizon quando `auth_type = CERTIFICATE`;
- o modo BASIC continua usando `loginSenhaPrestador` no cabeçalho TISS e Chave de Transmissão MD5;
- a API segura do provider expõe somente o tipo de autenticação e flags de credencial configurada, nunca os segredos;
- o painel considera a credencial pronta de acordo com o modo escolhido;
- a migração corretiva não reativa sincronização automática: configurações afetadas ficam em `aguardando_teste` quando a credencial correspondente já existe.

## Identidade do remetente

Nos exemplos oficiais e nos XMLs reais de faturamento analisados, o remetente usa `codigoPrestadorNaOperadora`. Quando uma guia/lote/protocolo Orizon resolve explicitamente um código de prestador, esse código passa a ser usado também em `cabecalho/origem/identificacaoPrestador`, mesmo que exista um CNPJ global cadastrado.

A exceção é restrita ao provider Orizon. Integrações diretas mantêm a regra ANS anterior, inclusive o uso de CNPJ global quando ele for a identidade homologada.

## Segurança

- múltiplos códigos continuam exigindo contexto explícito;
- o sistema não escolhe identidade por aproximação;
- teste Orizon continua sendo somente leitura;
- a correção não cria retorno financeiro, não altera conciliações e não reativa sincronização automática;
- pagamento continua dependente de demonstrativo de pagamento válido e persistido.
