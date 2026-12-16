# Grupo 3 — UX TISS, erros de WebService e SweetAlert global

> **Estado documental — 30/10/2026:** Registro histórico de revisão de UX e erros TISS. Antes de afirmar padronização global concluída, conferir as páginas e os diálogos atuais; mudanças de interface não podem alterar a evidência financeira. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `src/pages/app/ConfiguracoesIntegracao.jsx`, `src/pages/app/RetornosTiss.jsx` e `docs/tiss/WEBSERVICE_ERRORS.md`.

## Escopo

Este pacote padroniza os diálogos do frontend e melhora a leitura operacional de falhas TISS sem alterar regras financeiras.

## SweetAlert global

- `src/` não deve usar `alert()`, `confirm()` ou `prompt()` nativos do navegador.
- avisos usam `swalInfo`/`swalWarning`/`swalError` conforme o contexto;
- confirmações usam `swalConfirm`, `swalConfirmText` ou `swalDelete`;
- entradas curtas que antes usavam `prompt()` usam `swalPromptText`;
- `tests/noNativeBrowserDialogs.test.mjs` impede regressão futura.

A migração cobre telas operacionais, conciliação, financeiro, cadastros, notificações e backoffice SaaS. O objetivo é consistência de UX; nenhuma substituição deve mudar a regra de negócio executada após confirmação/cancelamento.

## Erros de WebService legíveis

`src/lib/tissWebserviceErrors.js` converte falhas técnicas conhecidas em mensagens orientadas à ação e mantém o detalhe técnico para auditoria. Entre os casos tratados estão:

- remetente/destinatário inválido;
- credencial recusada;
- certificado cliente ausente ou inválido;
- reset de conexão pela operadora;
- falha DNS;
- falha TLS/mTLS;
- ambiente HOMOLOG/PRODUCTION inconsistente;
- versão ou schema TISS incompatível;
- protocolo não localizado;
- identidade de prestador ambígua;
- timeout, rate limit, endpoint 404 e indisponibilidade 502/503;
- `FunctionsHttpError`/non-2xx sem detalhe específico.

A Caixa de Retornos TISS reutiliza o mesmo catálogo por meio de `tissRetornoHumano.js`, portanto o operador vê uma explicação funcional em vez de apenas o erro técnico bruto. O detalhe original continua preservado para diagnóstico.

## Regras financeiras preservadas

- status técnico de protocolo nunca comprova pagamento;
- previsão de pagamento nunca vira `valor_pago`;
- somente demonstrativo de pagamento pode materializar recebimento;
- análise de conta pode atualizar guias e glosas, mas não pagamento;
- ambiguidade de protocolo/lote/unidade/prestador permanece em revisão humana;
- erros de transporte, certificado ou endpoint não alteram conciliações.

## Próxima etapa

A revisão do `tiss-sync-worker` é tratada em pacote separado para validar explicitamente a progressão operacional dos lotes e evitar misturar uma mudança ampla de UX com alterações de orquestração TISS.


## Complemento de revisão — 16/12/2026

Distinguir timeout PostgreSQL, timeout de leitura SOAP e transmissão incerta. Exibir causa e ação segura sem expor identificadores pessoais ou credenciais. Ver ../tiss/WEBSERVICE_ERRORS.md.
