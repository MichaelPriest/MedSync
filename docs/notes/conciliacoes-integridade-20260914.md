# Correções da página Conciliações — 14/09/2026

> **Estado documental — 30/10/2026:** **Nota de alteração de 14/09/2026**, preservada para rastreabilidade. Conferir a regressão e os guards atuais antes de reaproveitar a nota como evidência de proteção em produção. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `src/lib/supabase/client.js`, `src/utils/paymentEvidenceGuard.js` e `src/pages/app/Conciliacao.jsx`.

- Finalização não grava mais `data_pagamento_realizada` automaticamente.
- Finalização exige evidência real de pagamento já persistida.
- `valor_pago` isolado não é usado como prova de recebimento na página.
- Consultas auxiliares de glosas/recursos passam a tratar erros do Supabase.
- Exclusão e finalização passam a tratar explicitamente erros retornados pelo Supabase.
- Teste de regressão cobre as regras acima.
