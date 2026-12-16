# Testes de Aceitação do Motor de Conciliação Reutilizável

> **Estado documental — 30/10/2026:** Matriz de cenários e critérios de aceite, não evidência de que os testes foram executados com sucesso. Para cada implementação registrar fixture, ambiente, resultado, versão e aprovação; cobrir pagamento parcial, reemissão, glosa/recurso e vínculo ambíguo. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `tests/`, `supabase/functions/processar-tiss-retorno/` e contrato de domínio.

> Matriz de regressão para validar uma nova implementação das lógicas atuais de conciliação em qualquer tecnologia.

## 1. Objetivo

Esses testes não verificam apenas telas. Eles validam os invariantes financeiros e operacionais que precisam sobreviver quando o motor for reconstruído em outro sistema.

A recomendação é dividir a suíte em:

- unitários de normalização e cálculo;
- integração de persistência;
- contratos de parser TISS;
- idempotência;
- regressões históricas;
- segurança/autorização;
- ponta a ponta.

---

## 2. Normalização de identificadores

### T01 — Protocolo numérico

Entrada:

```text
000740114433142
740114433142
```

Esperado: ambos normalizam para `740114433142`.

### T02 — Lote tipado

Entradas:

```text
AMB/102
AMB102
AMBULATORIAL 102
```

Esperado: `AMB:102`.

### T03 — Lote sem tipo

Entrada: `102`.

Esperado: `REF:102`.

### T04 — Referência sem tipo ambígua

Dado:

- AMB/102;
- INT/102.

Ao receber lote `102` sem outro identificador forte:

Esperado: vínculo bloqueado por ambiguidade.

---

## 3. Evidência de pagamento

### T05 — Análise não vira pagamento

Dado um demonstrativo de análise:

- informado 275,00;
- liberado 275,00;
- glosa 0.

Esperado:

- guia/análise atualizadas;
- `valor_pago` permanece 0;
- nenhuma data real de pagamento criada.

### T06 — Status técnico não vira pagamento

Status de protocolo da operadora: “Pagamento efetuado”.

Sem demonstrativo de pagamento:

Esperado:

- atualizar status técnico;
- solicitar/buscar demonstrativo;
- não lançar financeiro.

### T07 — Previsão vencida

Conciliação:

- previsão de pagamento ontem;
- sem demonstrativo;
- sem data realizada.

Esperado:

- pendência/previsão vencida;
- não recebido.

### T08 — Valor pago isolado legado

Registro possui `valor_pago > 0`, mas não possui:

- data realizada;
- histórico;
- demonstrativo;
- metadata de evidência.

Esperado em visão estrita:

- não considerar pagamento evidenciado.

### T09 — Guarda de persistência

Uma tela comum tenta atualizar:

```json
{
  "valor_pago": 500,
  "data_pagamento_realizada": "2026-09-17"
}
```

sem evidência.

Esperado:

- bloquear ou sanitizar;
- registrar mensagem de segurança;
- valores protegidos não são persistidos.

---

## 4. Demonstrativo de análise e guias

### T10 — Guia existente

Análise informa uma guia já cadastrada pelo número do prestador.

Esperado: atualizar a mesma guia.

### T11 — Guia nova

Análise informa guia não existente.

Esperado: criar guia vinculada à conciliação.

### T12 — Guia conflitante

Número da guia do prestador aponta para guia A e número da operadora para guia B.

Esperado:

- erro de ambiguidade;
- nenhuma atualização parcial.

### T13 — Reemissão de análise

Dois XMLs possuem:

- mesmo protocolo;
- mesmos totais;
- mesmas glosas;
- número de demonstrativo diferente.

Esperado:

- histórico técnico pode registrar a reemissão;
- valor de glosa não duplica;
- guias não duplicam.

---

## 5. Glosas

### T14 — Chave semântica

Mesma glosa reemitida com novo ID de mensagem.

Esperado: uma glosa de negócio.

### T15 — Glosa disponível para decisão

Glosa:

- status pendente;
- `possui_recurso=false`;
- nenhum recurso ligado.

Esperado: aparece em “glosas para decisão”.

### T16 — Glosa já com recurso

Esperado: não reaparece como disponível para nova decisão.

---

## 6. Pagamento por múltiplos lotes

### T17 — Demonstrativo agregado

XML total:

- lote A = 9.390,00;
- lote B = 9.390,00;
- total global = 18.780,00.

Esperado:

- A recebe 9.390,00;
- B recebe 9.390,00;
- nenhuma conciliação recebe 18.780,00.

### T18 — Reprocessamento do mesmo movimento

Mesmo lote/data/tipo/guias em nova reemissão.

Esperado: não duplicar pagamento.

### T19 — Dois pagamentos reais iguais

Dois demonstrativos modernos legítimos possuem valores iguais, mas identidades diferentes.

Esperado: não deduplicar apenas por valor.

---

## 7. Compatibilidade legada

### T20 — Registro antigo substituído por moderno

Legado sem protocolo/guia/liberado explícito e moderno detalhado fecham mesmo lote/data/valor/tributos + sinal estrutural adicional.

Esperado: visão financeira usa o detalhado.

### T21 — Legado agregado distribuído

Um registro legado de 3.800,00 é exatamente a soma de múltiplos movimentos modernos, inclusive tributos e quantidade de guias.

Esperado:

- agregado não entra de novo no total;
- original segue preservado.

### T22 — Agregado que não fecha

Se faltar 0,01, uma guia ou os tributos não fecharem:

Esperado: não remover automaticamente.

---

## 8. Tributos internos do XML

### T23 — PorData + total demonstrativo

O mesmo R$ 549,80 aparece:

- no subtotal por data;
- no total do demonstrativo.

Esperado: tributo do movimento = R$ 549,80, nunca R$ 1.099,60.

### T24 — Rateio em centavos

Total de tributos: R$ 100,00 dividido em 3 lotes.

Esperado:

- parcelas somam exatamente R$ 100,00;
- resíduo de centavo é distribuído deterministicamente.

---

## 9. Repetição de retenção entre XMLs

### T25 — Mesma assinatura no mesmo escopo

Dois demonstrativos no mesmo:

- dia;
- unidade;
- convênio;
- ANS;

possuem mesma composição tributária e evidência de retenção repetida.

Esperado conforme regra aprovada:

- XML de ambos preservado;
- um pode ser marcado como repetido;
- relatório mostra tributo XML e considerado separadamente.

### T26 — Mesmo valor, composição diferente

Dois demonstrativos têm total R$ 549,80, mas composição tributária diferente.

Esperado: não deduplicar.

### T27 — Mesmo tributo em datas diferentes

Esperado: não deduplicar.

### T28 — Mesmo tributo em prestadores/contextos diferentes

Esperado: não deduplicar automaticamente.

---

## 10. Regressão 11/02/2026 — retenção legítima entre convênios

Cenário de referência:

```text
Demonstrativo A líquido: R$ 1.201,27
Demonstrativo B líquido: R$ 5.864,03
Demonstrativo C líquido: R$   224,03
Total líquido:          R$ 7.289,33
```

O demonstrativo C possui retenção de R$ 415,97 que coincide com outra assinatura, porém pertence a convênio interno distinto.

Totais esperados:

```text
bruto:                 R$ 8.200,00
tributos XML:          R$   910,67
tributos considerados: R$   910,67
líquido:               R$ 7.289,33
```

Esperado:

- demonstrativo C = Normal;
- tributos considerados = R$ 415,97;
- líquido = R$ 224,03;
- nenhuma divergência automática.

Esse teste impede deduplicação agressiva por assinatura tributária.

---

## 11. Regressão 09/03/2026 — retenção auditada repetida

Cenário:

Quatro XMLs totalizam, documentalmente:

```text
valor liberado: R$ 25.540,00
tributos XML:   R$  1.333,32
```

Foram comprovadas duas retenções repetidas:

```text
R$ 549,80
R$ 116,86
impacto total = R$ 666,66
```

Consolidado esperado:

```text
tributos considerados = R$   666,66
líquido consolidado   = R$ 24.873,34
```

Esperado:

- tributos originais continuam no XML;
- normalização auditada é respeitada;
- relatório sinaliza divergência;
- impacto = R$ 666,66.

Esse teste deve continuar passando mesmo se os demonstrativos de referência estiverem ligados a convênios internos distintos, desde que exista normalização persistida e auditada.

---

## 12. Recurso de glosa

### T29 — Retorno com item único

Recurso solicitado: R$ 160,00.

Retorno:

- deferido 0;
- indeferido 160;
- guia identificada.

Esperado:

- recurso = indeferido;
- solicitado = 160;
- deferido = 0;
- indeferido = 160;
- conciliação recalcula agregados.

### T30 — Parcialmente deferido

Solicitado 1.000,00;
deferido 600,00.

Esperado:

- status parcialmente_deferido;
- indeferido 400,00 se resposta não o trouxer e a diferença for determinística.

### T31 — Deferimento não vira caixa

Após T30, sem demonstrativo financeiro de recurso:

Esperado:

- pagamento não aumenta;
- dashboard pode mostrar recuperação administrativa;
- recebido permanece inalterado.

### T32 — Múltiplos itens sem detalhe

Um protocolo possui 5 recursos, mas retorno traz apenas valor total sem guias/procedimentos suficientes.

Esperado: revisão manual; não distribuir arbitrariamente.

---

## 13. Regressão do lote 102

Entrada de recurso:

- lote `102`;
- protocolo de recurso `740114433142`;
- guia `1607061460`;
- XML pode usar convênio/ANS diferente da conciliação original.

Base existente possui:

- lote correspondente;
- protocolo no histórico de demonstrativos;
- guia vinculada à conciliação.

Esperado:

- localizar a conciliação por **protocolo histórico + lote + guia global**;
- permitir vínculo único;
- emitir alerta de convênio divergente se necessário;
- não retornar `recurso_nao_localizado`.

Controle negativo:

- remova a guia confirmatória.

Esperado: não cruzar convênio automaticamente.

---

## 14. XML com resumo global inconsistente

Cenário:

Protocolos detalhados somam R$ 1.260,00 liberados e R$ 0 de glosa.

Bloco global informa incorretamente:

- informado bruto = 0;
- glosa bruta = 1.260.

Esperado:

- operação usa grupos/protocolos detalhados;
- resumo da importação não fica negativo;
- XML original preservado;
- alerta de inconsistência emitido.

---

## 15. Conciliação bancária

### T33 — Crédito exato e único

Movimento de crédito tem:

- valor exato;
- data próxima;
- texto compatível.

Esperado: sugestão forte.

### T34 — Duas candidatas próximas

Duas conciliações têm mesmo valor e datas próximas.

Esperado: revisão manual.

### T35 — Vínculo confirmado

Usuário confirma movimento → conciliação.

Esperado:

- decisão auditada;
- `valor_pago` não muda;
- data real não muda.

### T36 — Movimento negativo

Esperado: ignorado no matching de recebimento.

---

## 16. Motor financeiro

### T37 — Pagamento evidenciado sem banco

Esperado: status `pagamento_evidenciado`.

### T38 — Banco sem TISS

Esperado: `credito_sem_pagamento_tiss`.

### T39 — Banco fecha em centavos

Diferença <= R$ 0,01.

Esperado: conciliado.

### T40 — Divergência bancária

Diferença > R$ 0,01.

Esperado: `divergencia_bancaria`.

---

## 17. Fechamento

### T41 — Sem recebimento

Esperado: `aguardando_recebimento`.

### T42 — Recurso aberto

Com financeiro reconciliado, mas recurso em análise.

Esperado: `em_recurso`; fechamento bloqueado.

### T43 — Diferença financeira

Esperado: `com_diferenca`.

### T44 — Pronta para fechar

Com:

- pagamento evidenciado;
- financeiro reconciliado;
- nenhum recurso aberto.

Esperado: `pronta`.

### T45 — Aprovação pendente

Se política usa gate humano:

Esperado: `aguardando_aprovacao`.

### T46 — Fechada com glosa

Após aprovação, se `valor_glosa > 0`:

Esperado: `conciliada_com_glosa`.

### T47 — Histórico marcado fechado, mas valores mudaram

Conciliação antiga marcada fechada, porém diferença atual > tolerância.

Esperado:

- não esconder divergência;
- voltar para conferência.

---

## 18. Relatórios

### T48 — Pagamentos por data usa movimento, não acumulado

Uma conciliação possui histórico de vários meses.

Filtrar uma data específica.

Esperado: relatório usa somente o movimento daquele demonstrativo/data.

### T49 — Valor liberado agregado não contamina lote

Demonstrativo de um lote traz:

- valor informado próprio;
- glosa própria;
- valor liberado agregado de vários lotes.

Esperado:

```text
bruto_lote = informado_lote - glosa_lote
```

### T50 — Glosa integral

Movimento com valor financeiro efetivo zero.

Esperado: não entra como pagamento real positivo.

### T51 — Tributo NF

Para bruto R$ 1.000,00:

Esperado comparativo NF = R$ 61,50.

Esse valor não altera tributo XML.

---

## 19. Notificações

### T52 — Reemissão sem mudança de negócio

Novo número de demonstrativo, mas mesmo estado financeiro.

Esperado: não gerar novo e-mail operacional.

### T53 — Mudança real

Novo pagamento/glosa/recurso altera fingerprint.

Esperado: nova notificação permitida.

### T54 — Falha de e-mail

Esperado:

- conciliação permanece processada;
- notificação fica em retry;
- financeiro não é revertido.

---

## 20. Importador e UX

### T55 — Processamento com alerta

Três arquivos processados; um possui alerta.

Esperado:

- modal “concluído com alertas”;
- usuário permanece na página;
- logs continuam visíveis.

### T56 — Processamento limpo

Esperado:

- sucesso;
- navegação automática pode ocorrer conforme UX definida.

### T57 — Arquivo inválido

Esperado:

- erro amigável;
- detalhe técnico disponível;
- nenhum lançamento parcial indevido.

---

## 21. Segurança multi-tenant

### T58 — Consulta cruzada

Usuário do tenant A tenta ler conciliação do tenant B.

Esperado: bloqueado no backend/RLS.

### T59 — Convênio fora do tenant

Filtro ou payload informa convênio de outra organização.

Esperado: 403/erro equivalente.

### T60 — Anexo privado

Esperado: arquivo não possui URL pública permanente.

---

## 22. WebService

### T61 — URL WSDL usada como endpoint operacional

Configuração contém `?wsdl`.

Esperado: validação rejeita ou normaliza para endpoint de execução comprovado.

### T62 — Teste de integração

Esperado:

- consulta somente leitura;
- não cria pagamento/glosa/recurso real.

### T63 — Prestador ambíguo

Dois códigos válidos e nenhum contexto resolve.

Esperado: chamada bloqueada antes do envio.

---

## 23. Idempotência

### T64 — Mesmo arquivo literal

Mesmo SHA-256 importado duas vezes.

Esperado: segunda entrada não duplica efeitos.

### T65 — Arquivo reemitido com conteúdo financeiro equivalente

Hash diferente, movimento semântico igual.

Esperado: auditoria da reemissão sem duplicar financeiro.

### T66 — Duas mensagens simultâneas

Esperado:

- chave única/transação evita duplicidade;
- resultado final consistente.

---

## 24. Auditoria

### T67 — Normalização de retenção

Esperado que a auditoria responda:

- qual XML informou;
- qual valor original;
- qual valor considerado;
- qual regra;
- qual referência;
- impacto.

### T68 — Matching bancário

Esperado:

- decisão anterior permanece;
- alterações criam novo evento;
- histórico não é sobrescrito.

### T69 — Reprocessamento histórico

Esperado:

- documento original identificado;
- ator/serviço registrado;
- antes/depois disponíveis.

---

## 25. Critérios mínimos de cobertura

Antes de declarar o novo motor equivalente:

- 100% dos testes T01–T69 definidos ou explicitamente classificados como não aplicáveis;
- todas as regressões reais (11/02, 09/03, lote 102, XML inconsistente) automatizadas;
- cálculos monetários validados em centavos;
- teste de concorrência para idempotência;
- teste multi-tenant;
- teste de reprocessamento;
- teste de rollback transacional.

---

## 26. Testes de contrato recomendados

Cada adapter de operadora deve executar contra fixtures anonimizadas:

```text
fixture XML
→ parser
→ mensagem normalizada
→ snapshot esperado
```

O snapshot deve validar:

- versão;
- tipo;
- protocolo;
- lote;
- guia;
- valores;
- glosa;
- débitos/créditos;
- data;
- tipo de pagamento.

Isso protege o domínio de mudanças no parser.

---

## 27. Teste ponta a ponta ideal

Cenário completo:

```text
1. criar conciliação do lote
2. registrar protocolo
3. importar análise
4. criar guias
5. criar glosa
6. decidir recurso
7. aplicar retorno do recurso
8. importar pagamento de produção
9. importar pagamento de recurso
10. importar banco
11. confirmar vínculo bancário
12. conferir diferença
13. fechar
14. validar relatório e auditoria
```

Em cada etapa, validar que nenhum estágio seguinte foi antecipado por inferência.

---

## 28. Antirregressões obrigatórias

Falhar a suíte se qualquer mudança passar a permitir:

- análise → pagamento;
- previsão → pagamento;
- deferimento → pagamento;
- banco → pagamento;
- dedupe apenas por valor;
- vínculo por lote isolado em contexto ambíguo;
- alteração do XML para “corrigir” consolidado;
- fechamento com recurso aberto;
- soma de subtotal e total do mesmo tributo;
- aplicação integral de XML agregado a um único lote.

---

## 29. Regra de ouro da suíte

Todo teste financeiro deve responder três perguntas:

1. **Qual documento/evidência originou esse valor?**
2. **Qual regra permitiu que ele entrasse no consolidado?**
3. **É possível reprocessar sem duplicar?**

Se uma implementação não consegue responder às três, a regra ainda não está suficientemente auditável.


## Complemento documental — 16/12/2026

Cenários adicionais de aceite: importação multi-XML com falha isolada por lote; reimportação de arquivo armazenado com hash idêntico; pagamento de recurso já recebido sem duplicar caixa; protocolo externo distinto do original; consulta de histórico clínico indexada. Estes cenários são requisitos de teste, não resultados executados.
