# Correções da página Conciliações — 14/09/2026

- Finalização não grava mais `data_pagamento_realizada` automaticamente.
- Finalização exige evidência real de pagamento já persistida.
- `valor_pago` isolado não é usado como prova de recebimento na página.
- Consultas auxiliares de glosas/recursos passam a tratar erros do Supabase.
- Exclusão e finalização passam a tratar explicitamente erros retornados pelo Supabase.
- Teste de regressão cobre as regras acima.
