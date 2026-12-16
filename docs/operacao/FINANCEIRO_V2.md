# Ciclo Operacional/Financeiro V2

> **Histórico:** documento originado na PR #112. As rotas desta fase aparecem no `src/App.jsx` da `main` consultada em 30/10/2026; isso **não comprova ativação, aplicação de migrations ou homologação em produção**. A liberação continua condicionada à validação técnica e autorização operacional.

## Objetivo

Consolidar o ciclo pós-faturamento em uma visão operacional e financeira única, sem transformar previsão ou análise documental em recebimento real por inferência.

## Invariantes financeiras

1. `data_pagamento` é previsão e nunca comprova recebimento.
2. `data_pagamento_realizada` é evidência explícita de pagamento realizado.
3. `metadata.historico_pagamentos` é a fonte preferencial quando existem múltiplos pagamentos efetivos.
4. `valor_pago` isolado não é evidência suficiente de recebimento.
5. Demonstrativo de análise de conta não confirma pagamento.
6. Demonstrativo de pagamento só materializa recebimento quando o retorno TISS possui evidência compatível.
7. Crédito bancário vinculado não altera automaticamente `valor_pago`, `data_pagamento_realizada` ou histórico de pagamentos.
8. Ambiguidade de vínculo bancário exige revisão humana.
9. Nenhuma tela somente leitura pode executar `insert`, `update` ou `upsert` nas entidades financeiras.

## Módulos desta fase

### Central de Pendências

Rota: `/conciliacao/pendencias`

Sinaliza protocolo ausente, previsão vencida sem recebimento efetivo, glosa sem recurso, recurso aberto, nota fiscal ausente e saldo operacional em revisão.

### Timeline/Auditoria

Integrada à tela original de Detalhes da Conciliação sem criar novo tab nem substituir o layout legado.

### Conciliação Bancária

Rota: `/conciliacao/bancaria`

- importação CSV, OFX e CNAB;
- sugestões por valor, data e referência textual;
- vínculos ambíguos em revisão manual;
- persistência protegida por `VITE_BANK_PERSISTENCE_ENABLED`, desligada por padrão;
- vínculo bancário não equivale a confirmação de pagamento.

### Persistência bancária

Migrations da PR:

- `20260913224500_bank_reconciliation_foundation.sql`
- `20260913225500_bank_match_audit_rpc.sql`

Estruturas:

- `bank_imports`
- `bank_movements`
- `bank_match_decisions`
- `bank_match_audit`
- RPC `register_bank_match_decision`

A auditoria é append-only. As migrations ainda precisam ser validadas em ambiente Supabase isolado antes de qualquer liberação.

### Motor de Conciliação Financeira

Separa explicitamente:

`valor apresentado → glosa → liberado → tributos → pagamento evidenciado → crédito bancário`

O motor não fecha financeiramente uma conciliação apenas porque existe previsão ou valor preenchido sem evidência.

### Central de Glosas e Recursos

Rota: `/conciliacao/glosas-recursos`

Classifica glosa sem recurso, recurso em andamento, parcialmente deferido, deferido, indeferido e concluído. Mostra total glosado, recursado, recuperado e saldo.

### Fechamento Mensal

Rota: `/conciliacao/fechamento-mensal`

Consolida por competência: apresentado, glosa, pagamento com evidência, saldo operacional e pendências. Previsão de pagamento não entra como recebido.

### Automação TISS

Rota: `/integracoes/tiss/automacao`

Painel somente leitura de diagnóstico da sincronização automática. A ordem operacional existente é preservada:

1. análise de conta;
2. pagamento;
3. recurso de glosa.

O painel não dispara o worker e não escreve valores financeiros.

### Dashboard Executivo

Rota: `/conciliacao/dashboard-executivo`

Consolida apresentado, glosa, recebido com evidência, saldo operacional, previsões vencidas, recursos abertos, valor recuperado e desempenho por convênio.

A visão executiva oferece filtros por período, convênio e unidade; tendência mensal; concentração de receita; aging das previsões vencidas; prioridades acionáveis; tributos registrados; recuperação de recursos; cobertura por unidade e tabela comparativa de convênios. O painel permanece estritamente somente leitura e nunca trata `data_pagamento` ou `valor_pago` isolado como evidência de recebimento.

## Checklist antes de release

- [ ] Quality Gate do head final concluído com sucesso.
- [ ] Preview Vercel do head final em estado READY.
- [ ] Validar migrations bancárias em Supabase isolado.
- [ ] Confirmar RLS de todas as tabelas bancárias por tenant.
- [ ] Testar CSV real.
- [ ] Testar OFX real.
- [ ] Testar CNAB de cada banco suportado.
- [ ] Testar um crédito para uma conciliação.
- [ ] Testar vários créditos para uma conciliação.
- [ ] Testar um crédito candidato a várias conciliações e exigir revisão manual.
- [ ] Testar pagamento parcial.
- [ ] Testar recurso aberto impedindo fechamento.
- [ ] Confirmar que `valor_pago` isolado não vira recebimento.
- [ ] Confirmar que `data_pagamento` vencida gera pendência, não pagamento.
- [ ] Revisar UX com dados reais.
- [ ] Revisar documentação e README.
- [ ] Obter autorização explícita para release.

## Regra de release

A presença dos componentes na `main` **não libera automaticamente** as funcionalidades para produção. Antes de habilitar persistência bancária, executar migrations ou liberar módulos financeiros, concluir o checklist, validar RLS e evidências de recebimento em ambiente isolado, registrar aprovação explícita e confirmar o estado real da implantação. Consulte [status e evidências](../STATUS_E_VALIDACAO.md).


## Complemento documental — 16/12/2026

Pagamentos de recurso já materializados no histórico não podem ser somados novamente ao atualizar o recurso individual. A auditoria de dezembro confirmou ausência de duplicidade no agregado de nove lotes, mas a aplicação individual permanece pendente. Ver ../ATUALIZACOES_20261216.md.
