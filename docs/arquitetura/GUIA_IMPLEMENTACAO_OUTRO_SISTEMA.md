# Guia de Implementação em Outro Sistema de Conciliação

> **Estado documental — 30/10/2026:** Roteiro para **reimplementar** o domínio fora do MedSync. As etapas são recomendações de projeto, não uma garantia de funcionalidades já presentes no sistema-alvo; exigir isolamento por tenant, trilha auditável e testes antes do primeiro lote financeiro. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `MOTOR_CONCILIACAO_REUTILIZAVEL.md`, `MODELO_DADOS_CONCILIACAO_REUTILIZAVEL.md` e matriz de testes.

> Roteiro prático para reconstruir as lógicas atuais de conciliação em uma aplicação nova, sem depender do MedSync ou da stack atual.

## 1. O que deve ser reaproveitado

Reaproveitar:

- regras de negócio;
- invariantes financeiros;
- critérios de vínculo;
- fórmulas;
- estados;
- regras de idempotência;
- contratos de auditoria;
- cenários de teste;
- comportamento diante de ambiguidade.

Não é obrigatório reaproveitar:

- React;
- Supabase;
- Vercel;
- nomes de tabelas;
- nomes de componentes;
- rotas;
- estrutura de pastas;
- bibliotecas atuais.

---

## 2. Arquitetura alvo sugerida

O novo sistema deve ser organizado em módulos independentes:

```text
core/
  identity/
  matching/
  analysis/
  payment/
  taxes/
  denials/
  appeals/
  banking/
  reconciliation/
  closing/

adapters/
  tiss/
  bank/
  files/
  notifications/

application/
  use-cases/
  queues/
  reports/

infrastructure/
  database/
  storage/
  secrets/
  jobs/
  audit/

ui/
  operation/
  review/
  configuration/
  reports/
```

A regra financeira deve viver no `core`, não na interface.

---

## 3. Ordem de construção recomendada

### Etapa 1 — fundação de dados

Construir:

- tenant;
- usuário/perfil;
- unidade;
- convênio;
- identidade do prestador;
- conciliação;
- guia;
- glosa;
- recurso;
- documento;
- auditoria.

Critério de aceite:

- nenhuma query pode atravessar tenant;
- documentos ficam privados;
- valores usam decimal/centavos.

### Etapa 2 — identidade

Implementar:

- normalização de protocolo;
- lote canônico;
- prefixos;
- códigos de prestador;
- índices de matching.

Critério de aceite:

- testes T01–T04 passam.

### Etapa 3 — parser TISS

Criar uma interface por versão/operadora.

O parser não deve gravar banco; deve apenas transformar XML em objeto normalizado.

Critério de aceite:

- fixtures produzem snapshots determinísticos.

### Etapa 4 — localizador

Implementar matching determinístico.

Critério:

- nenhum fallback por valor/nome;
- todo resultado retorna critério e alertas.

### Etapa 5 — análise

Aplicar:

- grupos;
- guias;
- glosas;
- idempotência.

Critério:

- análise não altera pagamento.

### Etapa 6 — pagamento

Aplicar:

- movimentos por lote/protocolo;
- histórico;
- data real;
- tributos;
- pagamento de produção/recurso.

Critério:

- reprocessamento não duplica.

### Etapa 7 — retenções

Implementar:

- débitos/créditos;
- assinatura tributária;
- rateio;
- normalização auditada.

Critério:

- 09/mar e 11/fev passam.

### Etapa 8 — glosa/recurso

Implementar:

- decisão;
- protocolo;
- retorno;
- estados;
- totais.

Critério:

- deferimento não vira recebimento.

### Etapa 9 — banco

Implementar:

- CSV/OFX/CNAB;
- movimentos;
- score;
- decisão;
- auditoria.

Critério:

- banco nunca escreve pagamento.

### Etapa 10 — conferência

Implementar:

- motor financeiro;
- diferenças;
- recursos abertos;
- tolerância.

### Etapa 11 — fechamento

Implementar:

- gate;
- aprovação;
- devolução;
- status final.

### Etapa 12 — automação

Implementar:

- fila TISS;
- worker;
- retries;
- webservices;
- notificações.

---

## 4. Serviços de domínio necessários

### IdentityService

Responsável por:

- normalizeProtocol;
- canonicalizeLot;
- normalizeProviderCode.

### ConciliationLocator

Responsável por:

- localizar conciliação;
- explicar critério;
- recusar ambiguidade.

### AnalysisProcessor

Responsável por:

- materializar guias;
- glosas;
- resumo de análise.

### PaymentProcessor

Responsável por:

- pagamentos;
- tipos de pagamento;
- histórico;
- data real.

### TaxEngine

Responsável por:

- tributos XML;
- composição;
- rateio;
- normalização.

### AppealEngine

Responsável por:

- recursos;
- retorno;
- totais administrativos.

### BankMatcher

Responsável por:

- score;
- sugestões;
- revisão.

### FinancialReconciliationEngine

Responsável por:

- esperado;
- pago;
- líquido;
- banco;
- diferença.

### ClosingEngine

Responsável por:

- bloqueios;
- etapa;
- decisão final.

---

## 5. Casos de uso de aplicação

Recomenda-se implementar comandos explícitos:

```text
CreateConciliation
AttachBillingXml
ImportAnalysisReturn
ImportPaymentReturn
ApplyAppealReturn
RegisterDenialDecision
CreateAppeal
ImportBankFile
SuggestBankMatches
ConfirmBankMatch
RejectBankMatch
RequestClosing
ApproveClosing
ReturnClosingForAdjustment
ReprocessTissMessage
```

Consultas:

```text
GetConciliationDetails
GetPaymentByDateReport
GetOpenGuidesReport
GetPaidGuidesReport
GetDenialAppealCenter
GetMonthlyClosing
GetExecutiveDashboard
GetAuditTimeline
GetPendingItems
```

---

## 6. Transações e consistência

### Importação TISS

Dentro de uma transação:

1. validar mensagem;
2. localizar vínculo;
3. inserir/atualizar detalhes;
4. inserir histórico;
5. atualizar agregado;
6. inserir auditoria.

Se falhar no meio, rollback.

### Recurso

Dentro da mesma transação:

1. atualizar itens;
2. recalcular totais;
3. auditar.

### Banco

Importação de arquivo + movimentos na mesma transação.

---

## 7. Como migrar as lógicas sem copiar bugs históricos

### Não copiar `valor_pago` ambíguo

No sistema novo criar:

- `paidGross`;
- `withheldTaxes`;
- `paidNet`.

### Não guardar tudo em JSON

Use entidades próprias para:

- demonstrativos;
- pagamentos;
- protocolos;
- normalizações;
- auditoria.

JSON pode complementar, não substituir o modelo.

### Não misturar status

Separar:

- status da operadora;
- status de processamento;
- status financeiro;
- status operacional;
- status de fechamento.

---

## 8. Sistema de regras versionadas

Algumas regras evoluem.

Recomenda-se guardar a versão:

```json
{
  "rule": "operator-retention-normalization",
  "version": "2"
}
```

Na auditoria.

Benefícios:

- explicar decisões antigas;
- reprocessar com regra nova;
- comparar resultados.

---

## 9. Estratégia de reprocessamento

O sistema precisa conseguir reprocessar um documento preservado.

Fluxo:

```text
documento original
→ parser atual
→ simulação
→ diff do estado
→ validação
→ aplicação
→ auditoria
```

Para correção histórica, disponibilizar modo dry-run.

---

## 10. Dry-run obrigatório para operações sensíveis

Antes de aplicar reparo em massa:

```json
{
  "would_update": 10,
  "would_insert": 2,
  "would_delete": 0,
  "ambiguous": 1,
  "financial_impact": 66666
}
```

Se houver ambiguidade, não aplicar aquele item.

---

## 11. Observabilidade

Logs estruturados devem conter:

- correlation_id;
- tenant_id;
- message_id;
- document_id;
- conciliation_id;
- operation;
- outcome;
- error_code.

Nunca logar:

- senha;
- chave de transmissão;
- certificado;
- XML completo com dados pessoais.

---

## 12. Fila de erros

Erros devem ser classificáveis:

```text
PARSING_ERROR
UNSUPPORTED_TISS_VERSION
CONCILIATION_NOT_FOUND
AMBIGUOUS_MATCH
PROVIDER_IDENTITY_CONFLICT
GUIDE_CONFLICT
RESOURCE_NOT_FOUND
RESOURCE_AMBIGUOUS
FINANCIAL_INCONSISTENCY
DUPLICATE_DOCUMENT
BANK_MATCH_AMBIGUOUS
```

Isso deve alimentar a UI de revisão.

---

## 13. Interface operacional mínima

### Dashboard

- apresentado;
- pago evidenciado;
- glosa;
- saldo;
- atrasos;
- recursos.

### Lista de conciliações

Filtros:

- competência;
- unidade;
- convênio;
- status;
- lote;
- protocolo.

### Detalhe

Seções:

- identidade;
- valores;
- protocolos;
- guias;
- glosas;
- recursos;
- pagamentos;
- retenções;
- banco;
- documentos;
- timeline.

### Importador

- drag/drop;
- preview;
- progresso;
- resumo;
- alertas;
- logs.

### Revisão

Mostrar candidatos e critérios, nunca apenas “falhou”.

---

## 14. Interface de divergência tributária

Exibir lado a lado:

```text
Tributo informado no XML
Tributo considerado no consolidado
Impacto
Motivo
Demonstrativo de referência
```

Usuário deve conseguir abrir o documento original.

---

## 15. Motor de regras de operadora

Evitar hardcode espalhado.

Estrutura sugerida:

```text
OperatorProfile
  ans
  provider
  supported_versions
  endpoints
  auth
  transport_rules
  parser_quirks
  financial_quirks
```

Exceções de transporte e parsing devem ficar no adapter, não no motor financeiro.

---

## 16. Configuração segura

Segredos em:

- secret manager;
- vault;
- environment protegido.

Banco guarda apenas referência.

Certificados:

- criptografados;
- acesso mínimo;
- sem exposição no frontend.

---

## 17. Workers

Workers recomendados:

- TISS status;
- TISS demonstrativos;
- recursos;
- notificações;
- retries.

Cada worker deve ser:

- idempotente;
- paginado;
- limitado;
- observável.

---

## 18. Competência de busca de pagamento

Para conciliações ainda não pagas:

1. verificar previsão de pagamento;
2. usar o mês da previsão como primeira competência;
3. fallback para competência da conciliação;
4. limitar competências históricas por ciclo;
5. fallback corrente somente quando não houver referência melhor.

Evita esquecer pagamentos antigos.

---

## 19. Relatórios como projeções do domínio

Relatórios não devem possuir regra financeira própria divergente.

Eles devem reutilizar funções/queries do domínio:

- pagamento por movimento;
- tributo normalizado;
- saldo;
- evidência;
- fechamento.

Se um relatório precisa “corrigir” valores sozinho, a regra deveria estar no domínio.

---

## 20. Exportação

Permitir:

- CSV;
- XLSX;
- PDF.

Exportado deve respeitar os mesmos filtros e valores da tela.

Colunas financeiras precisam declarar claramente:

- bruto;
- tributos XML;
- tributos considerados;
- líquido.

---

## 21. Controle de mudanças

Toda alteração de regra crítica precisa:

1. teste novo;
2. regressões existentes;
3. documentação;
4. versão da regra se necessário;
5. migration quando schema mudar.

---

## 22. Estratégia de rollout

### Ambiente de teste

Usar fixtures anonimizadas.

### Shadow mode

Quando substituir sistema existente:

- novo motor calcula;
- não grava financeiro;
- comparar saídas por período.

### Critério para ativar

Diferenças devem ser explicadas e aprovadas.

### Rollback

Manter capacidade de desativar automação sem perder dados.

---

## 23. Checklist de MVP funcional

- [ ] tenant/RLS
- [ ] unidades
- [ ] convênios
- [ ] identidade do prestador
- [ ] conciliações
- [ ] guias
- [ ] documentos privados
- [ ] parser TISS
- [ ] localizador
- [ ] análise
- [ ] glosa
- [ ] pagamento
- [ ] tributos
- [ ] histórico
- [ ] auditoria
- [ ] relatórios básicos

---

## 24. Checklist de produção completa

- [ ] recursos
- [ ] pagamento de recurso
- [ ] retenção auditável
- [ ] importação bancária
- [ ] matching bancário
- [ ] conferência
- [ ] fechamento
- [ ] webservice
- [ ] worker
- [ ] retry
- [ ] notificações
- [ ] dashboard executivo
- [ ] central de pendências
- [ ] testes completos
- [ ] monitoramento
- [ ] backup/restore
- [ ] política de retenção de documentos

---

## 25. Definition of Done por regra financeira

Uma regra só está pronta quando:

- existe especificação;
- existe teste unitário;
- existe teste de integração;
- existe auditoria;
- existe mensagem amigável de erro;
- reprocessamento é idempotente;
- comportamento ambíguo é seguro;
- relatório usa a mesma regra.

---

## 26. O que não fazer

Não:

- inferir pagamento por status;
- inferir pagamento por previsão;
- inferir recebimento por banco;
- inferir recurso por lote isolado;
- somar todo XML agregado na primeira conciliação;
- deduplicar por valor igual;
- alterar XML fonte;
- usar mocks na produção;
- esconder divergência;
- sobrescrever histórico de auditoria.

---

## 27. Pacote mínimo de documentação para a nova equipe

Entregar juntos:

1. `MOTOR_CONCILIACAO_REUTILIZAVEL.md`;
2. `MODELO_DADOS_CONCILIACAO_REUTILIZAVEL.md`;
3. `TESTES_ACEITACAO_MOTOR_CONCILIACAO.md`;
4. este guia;
5. `FLUXOGRAMAS_MOTOR_CONCILIACAO.md`;
6. fixtures TISS anonimizadas;
7. catálogo de códigos de erro;
8. matriz de operadoras homologadas.

---

## 28. Dependências externas conceituais

O novo sistema precisará de:

- banco transacional;
- storage privado de documentos;
- secret manager;
- scheduler/queue;
- parser XML/SOAP;
- SMTP ou provedor de notificação;
- biblioteca OFX/CNAB se usados;
- mecanismo de autenticação;
- autorização multi-tenant.

A tecnologia pode variar.

---

## 29. Ordem de prioridade de segurança

Em caso de conflito entre conveniência e segurança financeira:

1. preservar fonte;
2. impedir duplicidade;
3. impedir vínculo incorreto;
4. impedir lançamento sem evidência;
5. sinalizar revisão;
6. somente depois otimizar automação.

---

## 30. Resultado esperado

Ao terminar, o novo sistema deve ser capaz de receber o mesmo conjunto de documentos e produzir:

- os mesmos vínculos determinísticos;
- os mesmos valores consolidados;
- os mesmos bloqueios;
- as mesmas divergências auditáveis;
- os mesmos estados financeiros;
- os mesmos critérios de fechamento;

mesmo que a interface e a tecnologia sejam completamente diferentes.


## Complemento de revisão — 16/12/2026

Implementar importação de vários arquivos com resultado por lote, transação atômica por agregado, validação de totais no servidor e deduplicação concorrente. Separar protocolo de cobrança e recurso; preservar histórico ao substituir identificadores internos. Testar reprocessamento sem duplicar caixa.
