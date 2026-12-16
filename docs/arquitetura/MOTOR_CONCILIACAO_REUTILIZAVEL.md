# Especificação Reutilizável do Motor de Conciliação

> **Estado documental — 30/10/2026:** Contrato do domínio para implementações futuras. Nenhum adaptador, UI ou banco pode converter previsão/análise em recebimento, escolher vínculo ambíguo por aproximação, duplicar demonstrativo reemitido ou contabilizar recurso deferido como dinheiro recebido. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `docs/tiss/CONCILIATION_APPLICATION.md`, `docs/operacao/FINANCEIRO_V2.md` e os testes de aceitação.

> Documento de referência para implementar, em outro sistema e em qualquer stack, as regras de negócio atualmente consolidadas no MedSync.
>
> O objetivo deste documento **não é copiar a aplicação MedSync**. Ele descreve as regras, invariantes, decisões, cálculos, estados, controles de segurança e casos de borda que um novo sistema de conciliação deve reproduzir para manter o mesmo comportamento funcional.
>
> Os fluxos visuais desta especificação estão em [FLUXOGRAMAS_MOTOR_CONCILIACAO.md](FLUXOGRAMAS_MOTOR_CONCILIACAO.md).
>

## 1. Objetivo e escopo

O sistema de conciliação começa **depois do faturamento assistencial**. O faturamento externo já gerou lote, protocolo e cobrança. A conciliação acompanha o ciclo:

```text
lote apresentado
→ protocolo
→ análise da operadora
→ guias analisadas
→ glosa
→ recurso
→ demonstrativo de pagamento
→ retenções/tributos
→ crédito bancário
→ conferência
→ fechamento
```

O sistema deve suportar operação manual e automática, mas ambas devem usar o **mesmo domínio financeiro** e as mesmas regras de idempotência.

## Fluxograma geral do ciclo

```mermaid
flowchart LR
    A[Lote faturado] --> B[Protocolo]
    B --> C[Análise da operadora]
    C --> D[Guias e Glosas]
    D --> E[Recurso, se necessário]
    C --> F[Demonstrativo de Pagamento]
    E --> F
    F --> G[Tributos e Retenções]
    G --> H[Pagamento Evidenciado]
    H --> I[Conciliação Bancária]
    I --> J[Conferência]
    J --> K{Sem diferença e sem recurso aberto?}
    K -- Não --> L[Pendência / Revisão]
    L --> J
    K -- Sim --> M[Fechamento]
    M --> N[Relatórios e Auditoria]
```

Os fluxos detalhados de TISS, matching, retenções, recursos, banco, fechamento, automação e reprocessamento estão em [FLUXOGRAMAS_MOTOR_CONCILIACAO.md](FLUXOGRAMAS_MOTOR_CONCILIACAO.md).

## 2. Princípios que não podem ser quebrados

### 2.1 Análise não é pagamento

Um demonstrativo de análise pode informar valor liberado, glosa e guias, mas **não comprova recebimento**.

Ele pode atualizar:

- valor informado;
- valor processado;
- valor liberado na análise;
- valor glosado;
- guias;
- motivos de glosa;
- metadata/auditoria.

Ele não deve, por inferência, atualizar:

- valor efetivamente pago;
- data efetiva de pagamento;
- crédito bancário;
- fechamento financeiro.

### 2.2 Previsão não é recebimento

`data_pagamento`, previsão, vencimento ou status técnico “pagamento efetuado” não bastam para reconhecer caixa.

Evidência de recebimento deve vir de um evento financeiro compatível, preferencialmente:

1. demonstrativo de pagamento TISS;
2. histórico de pagamento materializado a partir desse demonstrativo;
3. data de pagamento realizada vinculada à evidência documental.

### 2.3 Crédito bancário não substitui demonstrativo

Um crédito encontrado no extrato é uma **evidência bancária**, não uma autorização para escrever automaticamente o pagamento da conciliação.

O vínculo bancário pode ser:

- sugerido;
- enviado para revisão;
- confirmado como vínculo;
- rejeitado.

Mesmo um vínculo confirmado deve permanecer separado da evidência TISS de pagamento.

### 2.4 Deferimento de recurso não é dinheiro recebido

Um recurso deferido representa decisão administrativa da operadora. Só vira recuperação financeira quando aparecer em um demonstrativo de pagamento.

### 2.5 Ambiguidade bloqueia automação

Se houver mais de uma conciliação possível, mais de uma guia possível, mais de um prestador possível ou dados conflitantes, o sistema deve:

- preservar o retorno;
- registrar o motivo;
- sinalizar revisão humana;
- **não escolher por aproximação**;
- não alterar financeiro.

### 2.6 Documento original é imutável

XML, arquivo bancário, nota fiscal, protocolo e anexos devem ser preservados como evidência original.

Correções devem ocorrer em uma **camada de interpretação/normalização**, nunca sobrescrevendo o documento da operadora.

---

## 3. Domínio funcional mínimo

Um novo sistema deve possuir, no mínimo, os seguintes domínios:

1. Organização/tenant.
2. Unidade/prestador.
3. Convênio/operadora.
4. Identidade do prestador por operadora/unidade.
5. Conciliação/lote.
6. Guia TISS.
7. Glosa.
8. Recurso de glosa.
9. Demonstrativo de análise.
10. Demonstrativo de pagamento.
11. Movimento financeiro de pagamento.
12. Retenções/tributos.
13. Nota fiscal.
14. Movimento bancário.
15. Decisão de vínculo bancário.
16. Mensagem/retorno TISS.
17. Anexo/documento original.
18. Auditoria.
19. Pendência operacional.
20. Notificação.

O modelo sugerido está detalhado em `MODELO_DADOS_CONCILIACAO_REUTILIZAVEL.md`.

---

## 4. Identidade da conciliação

### 4.1 Normalização de identificadores

Protocolos numéricos devem ser comparados sem zeros à esquerda.

Exemplos:

```text
000123456 → 123456
123456    → 123456
```

Códigos alfanuméricos devem ser:

- trim;
- caixa consistente;
- sem variações de espaço irrelevantes.

### 4.2 Identidade de lote

Lotes podem existir com ou sem prefixo de atendimento.

Prefixos canônicos:

- PS — Pronto Socorro;
- INT — Internação;
- AMB — Ambulatorial;
- EXA — Exames;
- SADT — quando aplicável.

Exemplos equivalentes:

```text
AMB/102
AMB102
AMBULATORIAL 102
→ canonical: AMB:102
```

Um lote sem prefixo, por exemplo `102`, deve virar `REF:102`.

**Regra de segurança:** se `REF:102` puder significar mais de uma conciliação tipada, não inferir o tipo automaticamente.

### 4.3 Identidade do prestador

A identificação TISS pode usar alternativas diferentes conforme operadora:

- CNPJ;
- código do prestador na operadora.

Nunca serializar os dois como se fossem o mesmo campo.

Quando houver múltiplos códigos válidos por operadora/unidade, o sistema deve resolver o código pelo contexto. Se o contexto não for suficiente, bloquear a chamada.

### 4.4 Ordem das evidências de vínculo

As evidências mais fortes são combinações determinísticas:

1. protocolo + lote;
2. protocolo + guia;
3. lote + código do prestador;
4. lote + guia;
5. para recurso: protocolo histórico + lote + guia.

Lote isolado, valor isolado ou nome da operadora isolado não devem ser considerados vínculo financeiro suficiente.

---

## 5. Localizador de conciliação

O localizador deve construir índices previamente para evitar lógica ad hoc.

Índices recomendados:

- por ID;
- por protocolo atual;
- por protocolos históricos;
- por lote canônico;
- por lote + convênio;
- por referência numérica de lote;
- por referência + convênio;
- por guia do prestador;
- por guia da operadora;
- por carteira, quando usada como sinal auxiliar;
- códigos de prestador válidos por convênio + unidade.

### 5.1 Produção médica

Algoritmo recomendado:

```text
se protocolo + lote dentro do convênio apontam para uma única conciliação:
    vincular
    se código do prestador divergir do cadastro:
        vincular com alerta
senão se protocolo + lote globalmente apontarem para uma única conciliação:
    permitir somente como fallback de operadora divergente
    registrar alerta de convênio/ANS divergente
senão se código de prestador cadastrado conflitar:
    bloquear
senão tentar protocolo + guia
senão lote + prestador
senão lote + guia
senão:
    não vincular
```

### 5.2 Recurso de glosa

Algumas operadoras devolvem recurso usando ANS/CNPJ diferente do cadastro original.

Pode haver fallback entre convênios **somente** quando:

- lote;
- protocolo histórico do recurso;
- guia;

convergem globalmente para uma única conciliação.

Isso evita vincular recurso apenas por número de lote.

### 5.3 Resultado do localizador

O localizador deve devolver algo semelhante a:

```json
{
  "conciliacao_id": "...",
  "criterio": "protocolo_lote_producao",
  "alertas": ["codigo_prestador_divergente"],
  "candidatos": []
}
```

Quando não houver vínculo, retornar motivo explícito, por exemplo:

- `protocolo_lote_conflitantes`;
- `lote_sem_prefixo_ambiguo`;
- `codigo_prestador_divergente`;
- `recurso_nao_localizado`;
- `producao_nao_localizada`;
- `protocolo_lote_global_ambiguo`.

Esses códigos devem ser auditáveis e traduzidos para linguagem amigável na UI.

---

## 6. Pipeline de entrada TISS

### 6.1 Recepção

Para cada XML:

1. calcular SHA-256;
2. verificar duplicidade por tenant + hash;
3. preservar o XML original em storage privado;
4. registrar mensagem recebida;
5. identificar versão TISS;
6. identificar tipo de mensagem;
7. normalizar o conteúdo;
8. localizar a conciliação;
9. aplicar somente se o vínculo for determinístico;
10. registrar auditoria.

### 6.2 Versões

O motor deve aceitar versões configuráveis por operadora. A implementação atual trabalha com:

- 3.05.00;
- 4.00.00;
- 4.00.01;
- 4.01.00;
- 4.02.00;
- 4.03.00.

Nunca assumir que toda operadora usa a versão mais nova.

### 6.3 Tipos relevantes

O sistema deve distinguir pelo menos:

- demonstrativo de análise de conta;
- demonstrativo de pagamento;
- demonstrativo de pagamento odontológico;
- situação de demonstrativo;
- retorno de recurso de glosa;
- status de recurso de glosa;
- status de protocolo.

A classificação técnica da mensagem deve permanecer separada do estado financeiro.

---

## 7. Aplicação do demonstrativo de análise

### 7.1 Grupos independentes

Um único XML pode conter vários protocolos/lotes.

Nunca aplicar o total global do XML à primeira conciliação localizada.

Cada grupo deve preservar:

- protocolo;
- lote;
- valores daquele grupo;
- guias daquele grupo;
- glosas daquele grupo.

### 7.2 Materialização de guias

A guia deve ser localizada, preferencialmente, por:

1. número da guia do prestador;
2. número da guia da operadora.

Se os dois números apontarem para guias diferentes, o processamento deve parar por ambiguidade.

Se a guia existir:

- atualizar dados de análise.

Se não existir:

- criar guia vinculada a tenant, unidade, convênio e conciliação.

### 7.3 Valor da guia

Quando o XML original de faturamento precisa ser lido, a estratégia de extração deve respeitar precedência:

1. `valorTotalGeral`;
2. `valorTotal/valorTotalGeral`;
3. soma dos componentes;
4. soma dos procedimentos;
5. se nada for encontrado, zero + alerta.

Nunca inventar valor.

### 7.4 Glosas

Glosas devem preservar a identidade da guia.

Uma chave semântica segura pode combinar:

```text
protocolo
+ guia
+ sequencial
+ código/procedimento
+ valor
```

O ID técnico da mensagem não deve participar da identidade principal da glosa, pois uma reemissão da operadora não pode duplicar a mesma glosa.

### 7.5 Reemissão de análise

Dois demonstrativos com números técnicos diferentes podem representar o mesmo movimento.

A deduplicação deve considerar o conteúdo financeiro e identidade do protocolo, não somente `numeroDemonstrativo`.

---

## 8. Aplicação do demonstrativo de pagamento

Somente o pagamento pode materializar recebimento.

### 8.1 Movimento independente por lote/protocolo

Se o XML contém vários lotes, criar movimentos separados.

O total global do demonstrativo serve para conferência, não para distribuição automática.

### 8.2 Identidade semântica do movimento

A identidade deve privilegiar:

```text
lote canônico
+ data de pagamento
+ tipo de pagamento
+ guias do movimento, quando existirem
```

Como fallback documental, pode usar:

```text
demonstrativo + protocolo + lote + data
```

O número técnico do demonstrativo não deve, sozinho, determinar unicidade.

### 8.3 Tipos de pagamento

No domínio atual:

- tipo 1: produção médica;
- tipo 2: recurso de glosa.

O pagamento de recurso deve permanecer identificável separadamente para que relatórios consigam distinguir:

- pagamento da produção original;
- recuperação financeira do recurso.

### 8.4 Evidência de pagamento

Uma conciliação possui evidência de pagamento quando existe ao menos uma das condições:

- histórico de pagamentos;
- demonstrativo de pagamento persistido;
- metadata de pagamento TISS;
- data de pagamento realizada acompanhada de evidência.

`valor_pago > 0` isoladamente não basta.

### 8.5 Guarda contra mutações indevidas

Toda camada de persistência deve possuir um guard.

Se uma tela ou serviço sem evidência tentar inserir/atualizar:

- valor pago;
- data efetiva;
- status terminal de conciliação;

o sistema deve:

- remover campos protegidos, quando a operação ainda possuir campos válidos; ou
- bloquear completamente.

Mensagem funcional recomendada:

> Pagamento é atualizado somente por evidência financeira válida, preferencialmente Demonstrativo de Pagamento TISS.

---

## 9. Demonstrativos, reemissões e compatibilidade legada

### 9.1 Deduplicação moderna

Dois demonstrativos modernos com valores iguais não devem ser fundidos automaticamente.

### 9.2 Registro legado sem identidade

Versões antigas podem ter armazenado um pagamento sem:

- protocolo;
- valor liberado explícito;
- guias;
- tipo.

Esse registro pode ser substituído por um demonstrativo moderno somente quando existirem sinais estruturais fortes, por exemplo:

- mesmo lote;
- mesma data;
- mesmo valor financeiro;
- mesmos tributos;
- mesma quantidade original de contas ou mesmo protocolo;
- um é claramente legado e o outro detalhado.

### 9.3 Agregado legado distribuído

Um registro legado agregado pode representar a soma de vários demonstrativos modernos.

Só remover o agregado da visão financeira se um subconjunto de 2 ou mais movimentos modernos fechar **exatamente**, em centavos:

- valor bruto;
- tributos;
- quantidade de guias.

O registro documental original deve continuar preservado.

---

## 10. Pagamentos reais por data

O relatório por data de pagamento deve usar o **movimento do demonstrativo**, não o total atual acumulado da conciliação.

Para cada demonstrativo:

```text
valorBruto =
    se valor_informado ou glosa do lote existem:
        max(0, valor_informado - valor_glosa)
    senão:
        max(0, valor_liberado declarado)
```

Motivo: algumas operadoras repetem em `valor_liberado` um total agregado que não pertence ao lote individual.

Só incluir no relatório:

- data de pagamento válida;
- valor bruto positivo.

Uma glosa integral sem valor financeiro positivo não entra como pagamento real.

---

## 11. Tributos e retenções da operadora

### 11.1 Fonte

Tributos da operadora devem vir dos débitos tributários informados pelo XML.

O sistema deve manter:

- composição por natureza;
- valor total;
- origem documental;
- demonstrativo;
- data;
- lote/protocolo.

### 11.2 Regra “PorData” versus total do demonstrativo

O TISS pode repetir o mesmo débito em:

- subtotal por data;
- total do demonstrativo.

Isso é estrutura do XML, não dois descontos.

A implementação deve escolher uma única fonte de cálculo, usando o nível por data quando o movimento é por data e o total geral apenas como fallback/conferência.

### 11.3 Rateio

Quando um demonstrativo cobre vários lotes, um total de tributos pode precisar ser rateado.

O rateio deve:

- trabalhar em centavos inteiros;
- distribuir resíduos de centavo deterministicamente;
- garantir que a soma das parcelas seja exatamente o total original;
- preservar composição por natureza quando possível.

Nunca usar ponto flutuante direto para fechamento financeiro.

### 11.4 Retenção repetida entre XMLs

A operadora pode repetir a mesma retenção em demonstrativos separados.

O sistema deve manter dois conceitos:

- **tributo XML**: exatamente o que veio da operadora;
- **tributo considerado**: o que entra no consolidado financeiro.

O dado original nunca é apagado.

### 11.5 Detecção automática conservadora

Uma retenção só pode ser tratada automaticamente como repetida quando houver forte coincidência de contexto.

A assinatura deve considerar a composição completa, por exemplo:

```text
indicador + tipo de débito/crédito + valor
```

e o escopo deve incluir:

- data;
- unidade;
- convênio;
- registro ANS;
- assinatura tributária.

**Regra atual importante:** convênios distintos não devem ser deduplicados automaticamente só porque possuem a mesma assinatura tributária.

### 11.6 Normalização financeira auditada

Casos comprovados podem possuir uma normalização persistida:

```json
{
  "tipo": "retencao_repetida_operadora",
  "tributo_original": 549.80,
  "tributo_considerado": 0,
  "impacto": 549.80,
  "divergencia_operadora": true,
  "demonstrativo_referencia": "..."
}
```

Essa normalização:

- não modifica XML;
- não modifica o valor documental;
- altera somente a camada consolidada;
- precisa aparecer no relatório como divergência auditável.

### 11.7 Exibição obrigatória em relatório

Para auditoria, o relatório deve poder mostrar:

- tributos XML;
- tributos considerados;
- situação da retenção;
- impacto da normalização;
- demonstrativo de referência.

---

## 12. Tributos da nota fiscal

O cálculo fixo de 6,15%, quando utilizado, deve ser tratado como **comparativo de relatório**, não como verdade documental da operadora.

```text
tributos_nf_comparativo = valor_bruto × 0,0615
```

Ele serve para comparação entre:

- retenção efetivamente informada no XML;
- retenção esperada por regra fiscal interna.

Não deve substituir automaticamente os tributos TISS.

---

## 13. Glosas

Cada glosa deve possuir:

- conciliação;
- guia, quando identificável;
- código;
- descrição;
- valor;
- status;
- indicador de recurso;
- metadata de origem.

Estados úteis:

- pendente de decisão;
- aceita;
- rejeitada/para recurso;
- com recurso.

Uma glosa fica disponível para decisão quando:

- não foi aceita/rejeitada;
- não está marcada como possuindo recurso;
- não existe recurso já ligado a ela.

---

## 14. Recursos de glosa

### 14.1 Entidade separada

Recurso não deve ser apenas um campo na conciliação.

Campos mínimos:

- protocolo do recurso;
- glosa;
- guia;
- valor solicitado;
- valor deferido;
- valor indeferido;
- status;
- data da resposta;
- parecer;
- metadata de retornos.

### 14.2 Status

Estados recomendados:

- aberto;
- protocolado;
- em análise;
- deferido;
- parcialmente deferido;
- indeferido;
- cancelado;
- finalizado/encerrado.

### 14.3 Aplicação do retorno

O retorno deve localizar os itens por:

```text
protocolo do recurso
+ guia
+ procedimento/sequencial, se presentes
```

Se houver vários itens e a resposta não trouxer detalhe suficiente para distribuir valores, não ratear automaticamente.

### 14.4 Totais da conciliação

Após atualizar recursos, recalcular:

- total solicitado;
- total deferido;
- total indeferido;
- total em aberto.

### 14.5 Valor administrativo versus valor recebido

`valor_deferido` é recuperação administrativa.

O sistema só registra recuperação financeira quando o pagamento tipo recurso chegar no demonstrativo financeiro.

---

## 15. Conciliação bancária

### 15.1 Formatos

O módulo pode importar:

- CSV;
- OFX;
- CNAB.

O arquivo e os movimentos devem ser persistidos de forma atômica.

### 15.2 Movimento bancário

Guardar:

- ID externo;
- data;
- valor;
- descrição;
- documento;
- payload bruto sanitizado;
- importação de origem.

### 15.3 Sugestão de vínculo

Uma sugestão pode combinar:

- valor exato;
- proximidade de data;
- similaridade textual com convênio/protocolo/lote;
- existência de evidência de pagamento.

Modelo atual de pontuação:

```text
score base por valor exato = 70
+ até 20 por proximidade de data
+ até 10 por similaridade textual
```

Uma sugestão forte exige, por exemplo:

- score >= 85;
- diferença para a segunda sugestão >= 8.

Esses parâmetros podem ser configuráveis, mas o comportamento de ambiguidade deve permanecer.

### 15.4 Decisão auditável

Estados de decisão:

- sugerido;
- revisão manual;
- vínculo confirmado;
- rejeitado.

A auditoria deve ser append-only.

### 15.5 Proibição essencial

O módulo bancário não deve escrever diretamente em:

- valor pago;
- data real de pagamento;
- histórico de pagamentos.

---

## 16. Motor financeiro

Separar sempre:

```text
apresentado
→ glosa
→ liberado
→ tributos
→ pagamento evidenciado
→ líquido esperado
→ crédito bancário
→ diferença
```

### 16.1 Fórmulas base

```text
liberado = max(0, apresentado - glosa)
```

Quando há pagamento evidenciado:

```text
liquido_esperado = max(0, pagamento_evidenciado - tributos_considerados)
```

Sem pagamento evidenciado, apenas como expectativa operacional:

```text
liquido_esperado = max(0, liberado - tributos_considerados)
```

### 16.2 Status do ciclo

Estados úteis:

- aguardando_pagamento;
- pagamento_evidenciado;
- credito_sem_pagamento_tiss;
- conciliado_banco;
- divergencia_bancaria.

### 16.3 Tolerância

Para fechamento em moeda, comparar por centavos.

Tolerância atual: até 1 centavo.

---

## 17. Compatibilidade bruto versus líquido

Dados históricos podem ter usado `valor_pago` com duas convenções:

- bruto antes da retenção;
- líquido creditado.

Para não reabrir histórico correto artificialmente, uma conferência de legado pode calcular:

```text
diferenca_liquida = cobrado - glosa - tributos - pago
diferenca_bruta   = cobrado - glosa - pago
```

e considerar a convenção que melhor explica o registro existente.

**Para um sistema novo**, recomenda-se não repetir essa ambiguidade: armazenar explicitamente:

- pago_bruto;
- tributos;
- pago_liquido.

---

## 18. Saldo a receber

É importante separar pagamento de produção e pagamento de recurso.

Uma fórmula reutilizável deve considerar:

- valor apresentado;
- pagamento bruto total;
- parcela de pagamento de recurso;
- glosa aceita;
- valor recursado.

O pagamento de recurso não pode ser abatido duas vezes da produção original.

---

## 19. Conferência e fechamento

### 19.1 Pré-condições

Uma conciliação não pode ser fechada se existir:

- ausência de pagamento evidenciado;
- diferença financeira;
- recurso aberto;
- crédito bancário obrigatório não localizado, quando a política exigir;
- pendência de liberação humana, quando configurada.

### 19.2 Filas

Classificação operacional recomendada:

1. glosas para decisão;
2. recursos em andamento;
3. outras diferenças;
4. resolvidas;
5. fora de fila/aguardando recebimento.

### 19.3 Estados de fechamento

- aguardando_recebimento;
- em_recurso;
- com_diferenca;
- pronta;
- aguardando_aprovacao;
- devolvida;
- fechada.

### 19.4 Status final

Quando fechado:

- sem glosa: `conciliada`;
- com glosa: `conciliada_com_glosa`.

Status histórico não pode esconder uma diferença financeira atual. Se os valores mudarem e deixarem de reconciliar, o item precisa voltar à conferência.

---

## 20. Pendências e indicadores

### 20.1 Valor em aberto simples

Para indicadores operacionais:

```text
aberto = max(0, faturado - pago - glosa)
```

### 20.2 Dias de atraso

Só há atraso se ainda existir valor em aberto.

A data de referência pode usar previsão/vencimento.

### 20.3 Classificação de criticidade

Modelo atual:

- crítico: > 30 dias ou valor >= 50.000;
- alerta: > 0 dias ou valor >= 10.000;
- normal: demais.

Valores devem ser configuráveis no novo sistema.

### 20.4 Performance por convênio

Modelo atual:

```text
70% taxa de recebimento
20% inverso da taxa de glosa
10% inverso da taxa de atraso
```

### 20.5 Score financeiro

Pode adicionar penalidade por recursos abertos.

Esses scores são gerenciais; não devem alterar o financeiro.

---

## 21. Relatórios essenciais

### 21.1 Pagamentos reais por data

Colunas recomendadas:

- data real;
- unidade;
- convênio;
- lote;
- demonstrativo;
- nota fiscal;
- emissão da nota;
- valor apresentado;
- glosa;
- bruto;
- tributos XML;
- tributos considerados;
- situação da retenção;
- tributos NF comparativos;
- líquido com tributos da operadora;
- líquido com tributos NF;
- quantidade de guias;
- status.

### 21.2 Guias abertas

Por guia:

- valor;
- pago;
- glosa;
- recurso recuperado;
- aberto;
- status.

### 21.3 Guias pagas

Só considerar guia paga com evidência compatível.

### 21.4 Fechamento mensal

Agrupar por competência:

- conciliações;
- apresentado;
- glosa;
- pago com evidência;
- saldo operacional;
- pendentes.

Previsão não entra em “pago”.

### 21.5 Central de glosas e recursos

Mostrar:

- total glosado;
- total recursado;
- total deferido administrativamente;
- saldo glosado administrativo;
- recursos abertos;
- etapa de cada glosa.

### 21.6 Dashboard executivo

Indicadores:

- valor apresentado;
- glosa;
- pago evidenciado;
- saldo operacional;
- quantidade com pagamento;
- quantidade aguardando pagamento;
- previsão vencida;
- recursos abertos;
- valor recuperado administrativamente;
- visão por convênio.

---

## 22. Nota fiscal

A nota fiscal deve permanecer como documento associado à conciliação, com:

- número;
- data de emissão;
- arquivo;
- origem;
- metadata.

A data de emissão deve ser obtida de forma tolerante a versões de schema, mas um sistema novo deve escolher um campo canônico.

---

## 23. WebServices TISS

### 23.1 Configuração por operadora

Guardar:

- ANS;
- canal/provedor;
- ambiente;
- versão TISS;
- endpoints;
- modo de autenticação;
- identidade do prestador;
- certificado, quando exigido;
- sincronização automática habilitada ou não.

Segredos nunca entram em Git ou metadata funcional.

### 23.2 Endpoint operacional

Não usar URL `?wsdl` nem página `?op=...` como destino de POST SOAP.

### 23.3 Teste seguro

Testes de configuração devem ser:

- somente leitura; ou
- explicitamente marcados como teste.

Um teste de conexão nunca deve aplicar pagamento, glosa ou recurso no financeiro.

### 23.4 Automação

Pipeline automático recomendado:

```text
identificar pendências
→ consultar status
→ buscar análise
→ processar análise
→ buscar pagamento
→ processar pagamento
→ buscar recurso/status
→ processar recurso
```

A ordem deve respeitar dependências do negócio.

---

## 24. Fila técnica de retornos

Todo retorno recebido deve ter estado de processamento, por exemplo:

- recebido;
- aguardando vínculo;
- processando;
- processado;
- erro;
- revisão necessária.

Respostas vazias, ambíguas ou inválidas devem permanecer consultáveis.

Nunca descartar silenciosamente uma mensagem.

---

## 25. Alertas de importação

Quando uma importação termina com alertas:

- mostrar resumo;
- mostrar cada lote/protocolo afetado;
- manter usuário na página;
- preservar logs;
- não navegar automaticamente.

Alertas são diferentes de erro fatal.

Exemplos:

- código de prestador divergente;
- convênio/ANS divergente;
- resumo global do XML inconsistente;
- recurso não localizado;
- retenção repetida auditada.

---

## 26. XML inconsistente

Quando os totais gerais do XML conflitam com os grupos detalhados:

1. preservar ambos;
2. usar os grupos/protocolos como fonte operacional quando eles são detalhados e coerentes;
3. manter o total geral como evidência documental;
4. emitir alerta de inconsistência;
5. nunca gerar valor negativo por usar cegamente um resumo geral incorreto.

---

## 27. Auditoria

Toda decisão automática relevante deve registrar:

- evento;
- horário;
- ator/serviço;
- documento origem;
- algoritmo/regra usada;
- critério de vínculo;
- valores antes/depois;
- alertas;
- IDs relacionados.

Eventos recomendados:

- XML recebido;
- vínculo localizado;
- vínculo ambíguo;
- análise aplicada;
- guia criada/atualizada;
- glosa criada;
- pagamento aplicado;
- recurso criado;
- retorno de recurso aplicado;
- retenção normalizada;
- vínculo bancário sugerido;
- vínculo bancário confirmado/rejeitado;
- fechamento solicitado/aprovado/devolvido;
- reprocessamento.

Auditoria financeira importante deve ser append-only.

---

## 28. Idempotência

Idempotência deve existir em várias camadas.

### 28.1 Arquivo

Hash do documento impede reprocessamento literal.

### 28.2 Movimento

Chave semântica impede reemissão tecnicamente diferente de duplicar o mesmo evento financeiro.

### 28.3 Guia

Upsert por identidade de guia.

### 28.4 Glosa

Chave semântica por protocolo/guia/item/valor.

### 28.5 Recurso

Protocolo + guia + item.

### 28.6 Notificação

Mensagem + fingerprint do estado real do lote.

---

## 29. Notificações

Uma notificação automática deve ocorrer somente quando um retorno automático processado **mudar de fato** o estado operacional/financeiro.

Se a operadora enviar outro demonstrativo técnico, mas o lote continuar com:

- mesmos valores;
- mesmo status;
- mesmas guias;
- mesmos recursos;

não enviar nova notificação operacional.

O fingerprint deve ignorar campos técnicos como:

- número do novo demonstrativo;
- updated_at;
- ID da mensagem.

Falha de e-mail nunca deve desfazer uma conciliação.

---

## 30. Multiempresa e segurança

Todas as entidades operacionais devem possuir tenant/organização.

Regras mínimas:

- toda query filtra tenant;
- RLS/policy no banco;
- unidade e convênio precisam pertencer ao tenant;
- anexos privados;
- exclusão de documentos restrita;
- APIs de usuário autenticadas;
- funções internas usam credencial própria;
- nunca confiar em tenant enviado pelo cliente sem validar identidade;
- segredos fora do repositório;
- logs sem credenciais/certificados/XML sensível.

---

## 31. Permissões e funcionalidades

Papéis e entitlements devem ser separados.

Um papel define **quem pode executar** uma operação; uma feature define **se o módulo está contratado/habilitado**.

Módulos mínimos reutilizáveis:

- dashboard;
- unidades;
- convênios;
- conciliações;
- guias;
- glosas;
- recursos;
- recebimento de recurso;
- importador de demonstrativo;
- retornos TISS;
- integração;
- relatórios;
- conciliação bancária;
- conferência;
- fechamento;
- notificações;
- auditoria.

---

## 32. UX recomendada

### 32.1 Estados vazios

Quando não existe dado real, mostrar:

- aguardando;
- não informado;
- sem movimento;
- sem correspondência.

Nunca usar mock em produção para preencher tela.

### 32.2 Divergência

Toda normalização precisa mostrar:

- dado original;
- dado considerado;
- motivo;
- referência.

### 32.3 SweetAlert/modal

Usar alertas amigáveis para:

- erro operacional;
- aviso;
- sucesso;
- confirmação de ação destrutiva.

Detalhe técnico pode aparecer em área secundária, sem substituir a mensagem de negócio.

---

## 33. Cenários de regressão obrigatórios

O novo sistema deve possuir testes automatizados para, no mínimo:

1. análise com valor liberado não vira pagamento;
2. previsão de pagamento não vira recebido;
3. valor_pago isolado não prova pagamento;
4. reemissão de análise não duplica glosa;
5. reemissão de pagamento não duplica movimento;
6. XML agregado com vários lotes distribui por grupo;
7. lote `AMB/87` e `87` são relacionados somente quando não houver ambiguidade;
8. protocolo + lote prevalece sobre divergência cadastral de código do prestador, gerando alerta;
9. recurso fora do convênio só vincula com protocolo + lote + guia únicos;
10. retorno de recurso sem detalhe suficiente não é rateado;
11. valor deferido de recurso não altera pago;
12. banco não altera pagamento;
13. retenção interna `PorData` + total demonstrativo é contada uma vez;
14. retenção igual em convênios diferentes não é deduplicada automaticamente;
15. normalização auditada entre convênios continua sendo respeitada;
16. agregado legado só é removido se os detalhes fecharem exatamente;
17. XML com resumo geral inconsistente usa protocolos detalhados e gera alerta;
18. fechamento bloqueia recurso aberto;
19. fechamento bloqueia diferença > 1 centavo;
20. notificação não repete quando só muda número técnico do demonstrativo.

A matriz detalhada está em `TESTES_ACEITACAO_MOTOR_CONCILIACAO.md`.

---

## 34. Arquitetura recomendada para outro sistema

Separar em camadas:

```text
Adapters / Integrações
  ├─ TISS SOAP
  ├─ Upload XML
  ├─ Banco / OFX / CNAB / CSV
  └─ Documentos

Normalização
  ├─ parser TISS por versão
  ├─ normalizador de identificadores
  ├─ normalizador financeiro
  └─ assinaturas/idempotência

Domínio
  ├─ localizador de conciliação
  ├─ análise
  ├─ pagamento
  ├─ tributos
  ├─ glosa
  ├─ recurso
  ├─ banco
  └─ fechamento

Persistência
  ├─ entidades atuais
  ├─ documentos originais
  ├─ histórico imutável
  └─ auditoria

Aplicação
  ├─ casos de uso
  ├─ filas
  ├─ relatórios
  └─ notificações

Interface
  ├─ operação
  ├─ revisão
  ├─ administração
  └─ diagnóstico
```

Não colocar a regra crítica somente dentro de componentes de tela.

---

## 35. Contratos recomendados entre módulos

Cada processador deve retornar resultado explícito:

```json
{
  "status": "aplicado",
  "entidade_id": "...",
  "alteracoes": [],
  "alertas": [],
  "erros": [],
  "criterio_vinculo": "...",
  "evidencias": []
}
```

Isso simplifica:

- testes;
- auditoria;
- reprocessamento;
- UI;
- integrações futuras.

---

## 36. Estratégia para construir outro sistema

Ordem recomendada:

### Fase 1 — núcleo

- tenant;
- unidade;
- convênio;
- conciliação;
- guia;
- glosa;
- recurso;
- documentos;
- auditoria.

### Fase 2 — normalização TISS

- identificadores;
- lotes;
- protocolos;
- parser;
- localizador;
- deduplicação.

### Fase 3 — financeiro

- análise;
- pagamento;
- evidência;
- tributos;
- pagamentos por data;
- saldo.

### Fase 4 — recursos

- decisão de glosa;
- recurso;
- retorno;
- pagamento de recurso.

### Fase 5 — banco

- importação;
- matching;
- decisão;
- auditoria.

### Fase 6 — conferência e fechamento

- filas;
- diferenças;
- aprovação;
- fechamento mensal.

### Fase 7 — automação

- webservices;
- worker;
- fila técnica;
- retry;
- notificações.

### Fase 8 — relatórios e gestão

- pagamentos reais;
- guias;
- glosas;
- recursos;
- fechamento;
- dashboard.

---

## 37. Critérios para considerar a implementação equivalente

Outro sistema só deve ser considerado funcionalmente equivalente quando:

- preserva documentos originais;
- não confunde análise com pagamento;
- possui evidência explícita de recebimento;
- não aplica vínculo ambíguo;
- é idempotente em reprocessamentos;
- trata múltiplos lotes por XML;
- diferencia produção de recurso;
- preserva tributos XML e normalização financeira separadamente;
- não deduplica retenção apenas por valor;
- mantém banco separado de pagamento TISS;
- impede fechamento com diferença/recurso aberto;
- possui auditoria suficiente para explicar todo valor;
- testes de regressão cobrem os casos históricos conhecidos.

---

## 38. Mapeamento para a implementação atual

Este documento é independente de tecnologia. Para auditoria da origem das regras, a implementação atual está distribuída principalmente em:

- `src/utils/tissPagamentoBase.js` — normalização e fórmulas de pagamento;
- `src/utils/tissPagamentoLocator.js` — matching de conciliações;
- `src/utils/tissPagamentoMovimento.js` — movimentos;
- `src/utils/tissPagamentoRecurso.js` — pagamentos de recurso;
- `src/utils/demonstrativoFinanceiro.js` — identidade e deduplicação;
- `src/utils/pagamentoPorData.js` — pagamentos reais por data;
- `src/utils/tissTributos.js` — tributos/rateio;
- `src/utils/retencaoOperadora.js` — normalização de retenções;
- `src/utils/paymentEvidenceGuard.js` — proteção de mutações;
- `src/utils/conciliacaoFechamento.js` — conferência e fechamento;
- `src/utils/conferenciaFinanceira.js` — filas de conferência;
- `src/lib/operacao/motorConciliacaoFinanceira.js` — motor financeiro;
- `src/lib/operacao/conciliacaoBancaria.js` — matching bancário;
- `src/lib/operacao/centralGlosas.js` — estados de glosas/recursos;
- `src/lib/operacao/fechamentoMensal.js` — fechamento;
- `src/lib/operacao/dashboardExecutivo.js` — indicadores;
- `src/pages/app/ImportarDemonstrativo.jsx` — importação manual;
- `supabase/functions/processar-tiss-retorno` e `_shared` — pipeline automático.

O novo sistema pode usar Java, .NET, Python, Node, Go ou outra stack; o importante é preservar os contratos e invariantes acima.

---

## 39. Regra final

A regra central de todo o motor é:

> **Preservar o que a fonte informou, separar documento de interpretação, exigir evidência para movimentar dinheiro e preferir revisão humana a uma decisão automática ambígua.**

Essa regra deve prevalecer sobre atalhos de implementação.


## Complemento de revisão — 16/12/2026

A atomicidade de importação deve ser por lote, não necessariamente por conjunto de arquivos. A atualização de recurso cujo pagamento já consta no histórico deve reconciliar o item sem novo incremento do recebido. Preservar a identidade da operadora e bloquear ambiguidades.
