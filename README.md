# MedSync — Sistema de Conciliação Hospitalar

O MedSync acompanha o ciclo financeiro hospitalar depois do faturamento externo: lote, protocolo, análise da operadora, pagamento, glosa, recurso, conferência e fechamento.

## Escopo

O MedSync não substitui o sistema de faturamento assistencial. Ele recebe ou localiza o lote já apresentado e integra os retornos TISS ao mesmo domínio usado pelo fluxo manual.

## Fluxo operacional obrigatório

1. O faturamento externo apresenta o lote e registra o protocolo.
2. O MedSync consulta a situação do protocolo.
3. O demonstrativo de análise atualiza guias, valores analisados e glosas.
4. O demonstrativo de pagamento atualiza recebimentos, retenções e data efetiva.
5. Havendo glosa, o recurso e seu retorno permanecem vinculados à conciliação.
6. A Conferência e Fechamento só libera o encerramento sem diferença financeira e sem recurso aberto.

A associação automática exige tenant, convênio, unidade, identidade do prestador e lote/protocolo determinísticos. Identificadores ambíguos seguem para revisão humana e não alteram valores financeiros.

## Segurança e consistência

- XML recebido é deduplicado por SHA-256 e preservado em Storage privado.
- Reprocessamento não pode duplicar pagamento, glosa ou recurso, mesmo quando a operadora alterna o lote entre formato legado (`250`) e tipado (`AMB/250`).
- Situações de demonstrativo atualizam primeiro o histórico técnico e depois saem da fila operacional.
- Resposta vazia ou com erro permanece na auditoria sem atualizar o financeiro.
- Retorno financeiro solicitado manualmente permanece visível até ser processado.
- Testes de WebService usam operações somente leitura ou retornos marcados como teste, sem aplicar valores financeiros.
- O fluxo manual continua disponível.
- Segredos e credenciais não são versionados.
- A sincronização automática é ativada por convênio somente após homologação.

## Tecnologias

- React 18
- Vite
- Tailwind CSS
- Supabase
- Recharts
- SweetAlert2

## Desenvolvimento

```bash
npm install
npm run dev
```

Antes de integrar uma PR, execute os testes e o build definidos no projeto. As mudanças são agrupadas em pacotes para reduzir builds de Preview na Vercel: revisão e testes locais, um único push do pacote, validação do Preview e somente então merge.

### Runtime TISS

O código em `main` é a referência do runtime TISS. Quando uma mudança em `supabase/functions`, `_shared` ou `supabase/config.toml` chega à `main`, o workflow `.github/workflows/deploy-tiss-runtime.yml` publica sequencialmente as Edge Functions TISS no projeto Supabase de produção.

As APIs TISS usadas por usuário/admin mantêm `verify_jwt=true`. As funções internas `tiss-sync-worker` e `tiss-orizon-smoke` usam `verify_jwt=false` somente porque exigem `x-medsync-sync-key`, validada no banco. A regra é coberta por regressão; o smoke Orizon é estritamente somente leitura.

Porto Seguros Itaú Saúde (ANS `312126`) e PortoMed (ANS `417491`) permanecem fora da sincronização automática enquanto os respectivos WebServices não tiverem retorno real TISS validado. A evidência da Porto Seguro Saúde (ANS `000582`) não deve ser reaproveitada como homologação das outras duas operadoras.

## Documentação

A arquitetura e o processo TISS ficam em [docs/tiss/README.md](docs/tiss/README.md). O teste seguro Orizon está documentado em [docs/tiss/ORIZON_SMOKE_TEST.md](docs/tiss/ORIZON_SMOKE_TEST.md). O processo operacional também é mantido na Central de Ajuda do próprio sistema.
