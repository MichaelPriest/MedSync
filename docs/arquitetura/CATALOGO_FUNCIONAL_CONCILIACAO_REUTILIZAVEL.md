# Catálogo Funcional Reutilizável do Sistema de Conciliação

> **Estado documental — 30/10/2026:** Catálogo de capacidades do domínio. Uma função listada aqui representa requisito/checklist reutilizável; somente presença de rota, migrations aplicadas, autorização e testes sustentam a classificação de funcionalidade entregue. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `src/App.jsx`, `src/data/manualUsuario.js` e `../STATUS_E_VALIDACAO.md`.

> Inventário funcional baseado no domínio atual de conciliação. Serve como checklist de produto para construir outra aplicação com as mesmas capacidades, independentemente da interface, framework ou banco.

## 1. Escopo deste catálogo

Inclui funcionalidades do ciclo de conciliação:

- cadastro operacional;
- conciliações;
- documentos;
- TISS;
- guias;
- glosas;
- recursos;
- pagamentos;
- retenções;
- banco;
- conferência;
- fechamento;
- relatórios;
- auditoria;
- automação;
- notificações;
- administração da integração.

Não inclui funcionalidades puramente comerciais da plataforma SaaS, como planos, assinatura e cobrança do software, porque não fazem parte do motor de conciliação.

---

## 2. Dashboard Operacional

### Objetivo

Dar visão diária do ciclo financeiro.

### Deve mostrar

- quantidade de conciliações;
- valor apresentado;
- valor recebido com evidência;
- valor glosado;
- saldo em aberto;
- pendências;
- recursos;
- previsões vencidas;
- principais convênios;
- alertas financeiros.

### Regra

Indicadores de recebido só usam pagamento evidenciado.

---

## 3. Cadastro de Unidades

### Funções

- criar;
- editar;
- ativar/inativar;
- vincular CNPJ;
- configurar uso em integrações.

### Regra

Uma unidade pertence a um tenant.

---

## 4. Cadastro de Convênios / Operadoras

### Funções

- nome;
- registro ANS;
- status;
- integração;
- versão TISS;
- regras de prestador.

### Regra

ANS é parte da identidade; nome não é suficiente.

---

## 5. Identidade do Prestador

### Funções

Configurar por unidade + convênio:

- CNPJ;
- código do prestador;
- múltiplos códigos;
- escopo/termo;
- modo de identificação TISS.

### Regra

Se houver mais de uma identidade possível e nenhum contexto resolver, bloquear automação.

---

## 6. Lista de Conciliações

### Filtros

- lote;
- protocolo;
- unidade;
- convênio;
- competência;
- status;
- período;
- origem manual/TISS.

### Ações

- abrir detalhe;
- editar campos permitidos;
- acessar guias;
- glosas;
- recursos;
- documentos;
- recebimentos;
- auditoria.

---

## 7. Nova Conciliação

### Entrada manual

Dados mínimos:

- unidade;
- convênio;
- lote/pré-nota;
- protocolo quando disponível;
- competência;
- valor apresentado;
- previsão.

### Entrada assistida por XML

Pode extrair:

- lote;
- prestador;
- ANS;
- guias;
- valores.

### Entrada assistida por WebService

Pode consultar protocolo antes de criar.

### Regra

Só preencher automaticamente quando os identificadores retornados correspondem deterministicamente ao contexto informado.

---

## 8. Identidade do Lote / Pré-nota

### Tipos atuais

- PS;
- INT;
- AMB;
- EXA;
- SADT quando aplicável.

### Funções

- normalizar;
- exibir tipo;
- aceitar legado sem prefixo;
- impedir inferência ambígua.

---

## 9. Detalhe da Conciliação

Deve funcionar como visão 360º.

### Blocos

- identificação;
- valores;
- status;
- protocolo;
- previsão;
- pagamento real;
- nota fiscal;
- guias;
- glosas;
- recursos;
- demonstrativos;
- retenções;
- banco;
- documentos;
- timeline/auditoria;
- divergências.

### Regra

Toda diferença entre original e consolidado deve ser explicável.

---

## 10. Edição da Conciliação

Permitir editar somente campos administrativos que não violem evidência financeira.

### Não permitir sem evidência

- alterar pagamento real;
- criar data real;
- fechar financeiramente por simples edição.

---

## 11. Upload de XML de Faturamento

### Objetivo

Materializar informações iniciais do lote/guias.

### Funções

- ler XML;
- detectar tipo de guia;
- extrair valores;
- cadastrar guias;
- guardar arquivo original.

### Regra

Não inventar categoria PS/AMB/EXA quando XML estruturalmente não distingue.

---

## 12. Upload de Protocolo

### Objetivo

Anexar evidência documental do protocolo.

### Dados

- número;
- arquivo;
- data;
- metadata.

### Regra

Documento preservado; protocolo pode entrar no histórico de identidade.

---

## 13. Upload de Nota Fiscal

### Funções

- número;
- data de emissão;
- arquivo;
- metadata.

### Uso

- conferência;
- relatório;
- comparação tributária.

---

## 14. Guias da Conciliação

### Lista

Mostrar:

- guia prestador;
- guia operadora;
- beneficiário quando permitido;
- valor informado;
- processado;
- liberado;
- glosa;
- pago;
- status.

### Regra

Guia deve ser ligada à conciliação e ao tenant.

---

## 15. Detalhe da Guia

### Deve permitir visualizar

- identificação;
- autorização;
- datas;
- valores;
- procedimentos;
- glosas;
- recursos;
- pagamentos;
- demonstrativos relacionados;
- auditoria.

---

## 16. Importar Demonstrativo TISS

### Tipos

- análise;
- pagamento;
- recurso de glosa conforme XML;
- múltiplos arquivos em lote.

### Fluxo

1. selecionar arquivos;
2. parsear;
3. identificar operadora/prestador;
4. separar grupos;
5. localizar conciliações;
6. aplicar;
7. resumir;
8. mostrar alertas/logs.

### Resumo

- arquivos;
- demonstrativos;
- lotes;
- guias;
- valor informado;
- glosa;
- tributos;
- líquido;
- alertas.

### Regra de UX

Com alerta, permanecer na página.

---

## 17. Retornos TISS

### Objetivo

Caixa técnica/auditável.

### Estados

- recebido;
- processando;
- processado;
- erro;
- aguardando revisão.

### Deve permitir

- filtrar;
- abrir detalhe;
- ver XML/referência;
- ver normalização;
- ver vínculo;
- ver erro;
- reprocessar com autorização.

---

## 18. Detalhe do Retorno TISS

Mostrar:

- versão;
- tipo;
- operadora;
- protocolo;
- lote;
- demonstrativo;
- grupo(s);
- valores;
- critério de vínculo;
- conciliações afetadas;
- alertas;
- logs;
- auditoria.

---

## 19. Atualização TISS

### Objetivo

Executar/acompanhar consultas permitidas para protocolos existentes.

### Regra

Status técnico não vira financeiro.

---

## 20. Automação TISS

### Painel

Mostrar:

- integrações ativas;
- última execução;
- pendências;
- mensagens;
- erros;
- próximas tentativas.

### Regra

Painel diagnóstico não deve alterar financeiro.

---

## 21. Configuração de Integração

### Dados

- canal/provider;
- ambiente;
- versão;
- endpoints;
- prestador;
- autenticação;
- certificado;
- sync automática.

### Ações

- salvar;
- testar;
- diagnóstico;
- homologar/desabilitar.

### Regra

Teste é leitura/diagnóstico; não deve gerar evento financeiro real.

---

## 22. Recebimento

### Objetivo

Visualizar e administrar o estágio de recebimento.

### Regra

Recebimento real precisa de evidência.

A interface não deve permitir que um usuário transforme previsão em pagamento sem documento compatível.

---

## 23. Glosas

### Funções

- listar glosas;
- filtrar por guia;
- código/motivo;
- valor;
- decidir;
- selecionar para recurso.

### Estados

- pendente;
- aceita;
- rejeitada/recursável;
- com recurso.

---

## 24. Recurso de Glosas

### Funções

- selecionar glosas;
- informar justificativa;
- criar recurso;
- gerar documento/XML quando aplicável;
- guardar protocolo real;
- acompanhar retorno.

### Regra

Não gerar protocolo aleatório.

Protocolo deve ser o retornado/confirmado pela operadora ou informado de forma auditável.

---

## 25. Recebimento de Recurso

### Funções

- visualizar protocolo;
- itens;
- solicitado;
- deferido;
- indeferido;
- status;
- retorno;
- parecer.

### Regra

Deferido é resultado administrativo; pagamento vem depois.

---

## 26. Central de Glosas e Recursos

### Visão consolidada

- total glosado;
- total recursado;
- deferido;
- saldo administrativo;
- sem recurso;
- recursos em andamento.

### Estados

- glosa_sem_recurso;
- recurso_em_andamento;
- parcialmente_deferido;
- deferido;
- indeferido;
- recurso_concluido.

---

## 27. Central de Pendências

### Tipos

- protocolo ausente;
- previsão vencida;
- pagamento ausente;
- glosa sem decisão;
- recurso aberto;
- NF ausente;
- diferença financeira;
- retorno ambíguo.

### Objetivo

Priorizar trabalho sem alterar o domínio.

---

## 28. Conferência Financeira

### Filas

- glosas para decisão;
- recursos em andamento;
- outras diferenças;
- resolvidas.

### Função

Explicar por que a conciliação ainda não pode fechar.

### Regra

A tela não toma decisão de glosa por conta própria; direciona ao módulo oficial.

---

## 29. Conciliação Bancária

### Importação

- CSV;
- OFX;
- CNAB.

### Funções

- listar movimentos;
- sugerir conciliações;
- mostrar score;
- confirmar/rejeitar;
- auditar.

### Regra

Vínculo bancário não materializa pagamento.

---

## 30. Fechamento Mensal

### Agrupamento

Por competência.

### Mostrar

- apresentado;
- glosa;
- pago com evidência;
- saldo;
- quantidade;
- pendências.

### Regra

Previsão não entra como pago.

---

## 31. Fechamento Individual

### Pré-condições

- recebimento evidenciado;
- diferença dentro da tolerância;
- sem recurso aberto;
- aprovação quando configurada.

### Ações

- solicitar;
- aprovar;
- devolver para ajuste;
- concluir.

---

## 32. Dashboard Executivo

### Indicadores

- apresentado;
- recebido;
- glosa;
- saldo;
- previsões vencidas;
- recursos;
- recuperação;
- performance por convênio.

### Regra

Métricas gerenciais não alteram dados financeiros.

---

## 33. Relatórios

### Conjunto mínimo

- pagamentos reais por data;
- guias abertas;
- guias pagas;
- glosas;
- recursos;
- atendimentos/beneficiários conforme permissão;
- pendências;
- performance por convênio;
- fechamento mensal.

### Recursos de UI

- filtros;
- busca;
- seleção de colunas;
- ordenação;
- exportação;
- impressão.

---

## 34. Pagamentos Reais por Data

### Regra principal

Usar movimento do demonstrativo/data.

### Deve expor divergência tributária

- tributos XML;
- considerados;
- status;
- impacto.

---

## 35. Exportações

Formatos atuais recomendados:

- CSV;
- XLSX;
- PDF.

A exportação deve usar os mesmos cálculos e filtros da tela.

---

## 36. Notificações

### Tipos

- atualizações TISS;
- pendências;
- eventos relevantes.

### Regra

Notificação automática só é disparada quando o estado de negócio muda.

---

## 37. Timeline / Auditoria

### Eventos

- criação;
- documento;
- protocolo;
- análise;
- guia;
- glosa;
- recurso;
- pagamento;
- retenção;
- banco;
- fechamento.

### Objetivo

Responder “como chegamos a esse valor/status?”.

---

## 38. Administração de Regras

Um sistema novo deve permitir parametrizar sem alterar código:

- tolerância de fechamento;
- dias de matching bancário;
- score mínimo;
- limites de criticidade;
- versões TISS por convênio;
- sincronização automática;
- identidades de prestador;
- entitlements de módulos.

---

## 39. Segurança de Acesso

### Requisitos

- autenticação;
- tenant;
- papel;
- feature/entitlement;
- status ativo.

### Regra de restauração

Ao recarregar uma rota protegida, aguardar contexto de sessão/tenant/permissões antes de redirecionar, evitando mandar usuário para dashboard por estado transitório.

---

## 40. Estados vazios e loading

Toda tela deve tratar explicitamente:

- carregando;
- vazio;
- erro;
- sem permissão;
- aguardando dado da operadora.

Não preencher produção com dados fictícios.

---

## 41. Tratamento de erro amigável

O usuário recebe:

- título de negócio;
- mensagem compreensível;
- ação possível.

Detalhe técnico fica secundário.

Exemplo:

```text
Não foi possível localizar a conciliação do recurso.
Detalhe técnico: recurso_nao_localizado
```

---

## 42. Busca e filtros

Filtros devem funcionar por dados reais persistidos e respeitar tenant.

Busca textual pode incluir:

- lote;
- protocolo;
- guia;
- convênio;
- unidade;
- código de glosa.

---

## 43. Reprocessamento

Funcionalidade administrativa:

- selecionar retorno;
- rodar dry-run;
- mostrar impacto;
- aplicar quando seguro;
- auditar.

Não apagar registro anterior.

---

## 44. Diagnóstico de Integração

Deve separar:

- erro de endpoint;
- autenticação;
- certificado;
- versão TISS;
- identidade do prestador;
- SOAP fault;
- parsing;
- vínculo;
- erro financeiro.

Isso evita mensagens genéricas como “Edge Function returned non-2xx”.

---

## 45. Catálogo de alertas

Categorias:

- integração;
- identidade;
- XML inconsistente;
- vínculo;
- duplicidade;
- retenção;
- recurso;
- banco;
- fechamento.

Alertas não fatais não devem cancelar arquivos válidos do mesmo lote de importação, salvo quando atomicidade de negócio exigir.

---

## 46. Ajuda Operacional

Um sistema completo deve possuir documentação in-app sobre:

- fluxo;
- estados;
- significados de valores;
- como tratar divergência;
- como tratar glosa;
- como tratar recurso;
- interpretação de alertas.

---

## 47. Funcionalidades administrativas opcionais

Podem existir:

- gestão de usuários;
- perfis;
- limites;
- preferências;
- tema;
- auditoria de acesso.

São úteis, mas não fazem parte do cálculo financeiro central.

---

## 48. Critério de equivalência funcional

Uma nova aplicação deve ser considerada equivalente quando conseguir executar todo o ciclo:

```text
cadastro
→ criação/localização de lote
→ protocolo
→ análise
→ guia
→ glosa
→ recurso
→ pagamento
→ retenção
→ banco
→ conferência
→ fechamento
→ relatório
→ auditoria
```

com os mesmos bloqueios e resultados definidos nos demais documentos.


## Complemento de revisão — 16/12/2026

Acrescentar ao catálogo: seleção multi-XML, resultado individual, reimportação controlada por hash, histórico indexável de documentos e distinção entre crédito de produção e recurso. Conferir evidências e limites em ../ATUALIZACOES_20261216.md.
