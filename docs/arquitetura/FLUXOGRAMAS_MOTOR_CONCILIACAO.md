# Fluxogramas do Motor de Conciliação Reutilizável

> **Estado documental — 30/10/2026:** Diagramas de **regras de negócio reutilizáveis**, não um espelho exato do código implantado. Conferir os invariantes de análise, pagamento, retenção, glosa, recurso, idempotência e ambiguidade antes de adaptar; a notação Mermaid não executa validações. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `docs/tiss/CONCILIATION_APPLICATION.md`, `src/utils/` e processadores TISS.

> Diagramas em Mermaid para apoiar a implementação das lógicas atuais em outro sistema de conciliação.
>
> Estes fluxos representam regras de negócio, não dependências do MedSync. Eles podem ser implementados em qualquer stack.

---

## 1. Fluxo macro da conciliação

```mermaid
flowchart TD
    A[Início: lote faturado externamente] --> B[Criar ou localizar conciliação]
    B --> C[Registrar lote, protocolo, unidade, convênio e competência]
    C --> D{Há retorno TISS de análise?}
    D -- Não --> E[Aguardar/consultar operadora]
    E --> D
    D -- Sim --> F[Processar análise]
    F --> G[Materializar/atualizar guias]
    G --> H[Registrar glosas]
    H --> I{Há glosa?}
    I -- Sim --> J[Decidir glosa]
    J --> K{Recursar?}
    K -- Sim --> L[Criar recurso]
    L --> M[Aguardar retorno do recurso]
    M --> N[Atualizar deferido/indeferido]
    K -- Não --> O[Glosa aceita]
    I -- Não --> P[Aguardar pagamento]
    N --> P
    O --> P
    P --> Q{Há demonstrativo de pagamento?}
    Q -- Não --> R[Continuar pendente]
    R --> Q
    Q -- Sim --> S[Processar pagamento]
    S --> T[Calcular tributos e líquido]
    T --> U[Aplicar normalizações auditadas]
    U --> V{Há crédito bancário?}
    V -- Não --> W[Aguardar banco ou política de fechamento]
    V -- Sim --> X[Comparar líquido esperado x crédito]
    W --> Y[Conferência financeira]
    X --> Y
    Y --> Z{Diferença <= tolerância e sem recurso aberto?}
    Z -- Não --> AA[Enviar para pendência/revisão]
    AA --> Y
    Z -- Sim --> AB[Solicitar/aprovar fechamento]
    AB --> AC[Conciliação fechada]
```

---

## 2. Fluxo de entrada de XML TISS

```mermaid
flowchart TD
    A[Receber XML] --> B[Calcular SHA-256]
    B --> C{Documento já existe no tenant?}
    C -- Sim --> D[Registrar duplicidade/reprocessamento]
    D --> E[Não duplicar efeitos financeiros]
    C -- Não --> F[Salvar XML original em storage privado]
    F --> G[Detectar versão TISS]
    G --> H[Detectar tipo de mensagem]
    H --> I[Normalizar XML para modelo canônico]
    I --> J[Separar grupos por protocolo/lote/data]
    J --> K[Localizar conciliação]
    K --> L{Vínculo determinístico?}
    L -- Não --> M[Guardar retorno para revisão]
    M --> N[Registrar motivo/alerta]
    L -- Sim --> O{Tipo da mensagem}
    O -- Análise --> P[Aplicar análise/guias/glosas]
    O -- Pagamento --> Q[Aplicar movimentos/tributos]
    O -- Recurso --> R[Aplicar retorno de recurso]
    O -- Status --> S[Atualizar somente estado técnico]
    P --> T[Auditar]
    Q --> T
    R --> T
    S --> T
```

---

## 3. Fluxo de localização da conciliação

```mermaid
flowchart TD
    A[Entrada: protocolo, lote, convênio, prestador, guias] --> B[Normalizar identificadores]
    B --> C[Buscar protocolo + lote no convênio]
    C --> D{Encontrou exatamente 1?}
    D -- Sim --> E[Vincular]
    E --> F{Código prestador diverge?}
    F -- Sim --> G[Vincular com alerta]
    F -- Não --> H[Vínculo normal]
    D -- Não --> I{É recurso de glosa?}
    I -- Sim --> J[Buscar protocolo histórico + lote + guia global]
    J --> K{Convergem para 1 conciliação?}
    K -- Sim --> L[Vincular com alertas de ANS/convênio se houver]
    K -- Não --> M[Não vincular automaticamente]
    I -- Não --> N[Buscar protocolo + guia]
    N --> O{Único?}
    O -- Sim --> H
    O -- Não --> P[Buscar lote + prestador]
    P --> Q{Único?}
    Q -- Sim --> H
    Q -- Não --> R[Buscar lote + guia]
    R --> S{Único?}
    S -- Sim --> H
    S -- Não --> M
    M --> T[Revisão humana]
```

### Regra

Nunca usar apenas:

- valor;
- nome da operadora;
- lote isolado ambíguo;

como prova suficiente de vínculo financeiro.

---

## 4. Fluxo do demonstrativo de análise

```mermaid
flowchart TD
    A[Demonstrativo de análise] --> B[Separar dados por protocolo/lote]
    B --> C[Para cada grupo]
    C --> D[Localizar conciliação]
    D --> E{Vínculo único?}
    E -- Não --> F[Revisão]
    E -- Sim --> G[Atualizar resumo de análise]
    G --> H[Para cada guia]
    H --> I{Guia prestador/operadora já existe?}
    I -- Sim --> J[Atualizar guia]
    I -- Não --> K[Criar guia]
    J --> L[Processar glosas da guia]
    K --> L
    L --> M[Gerar chave semântica da glosa]
    M --> N{Glosa já existe?}
    N -- Sim --> O[Não duplicar]
    N -- Não --> P[Criar glosa]
    O --> Q[Auditar]
    P --> Q
    Q --> R[Não alterar pagamento]
```

---

## 5. Fluxo do demonstrativo de pagamento

```mermaid
flowchart TD
    A[Demonstrativo de pagamento] --> B[Separar pagamentos por data/protocolo/lote]
    B --> C[Para cada movimento]
    C --> D[Localizar conciliação]
    D --> E{Vínculo determinístico?}
    E -- Não --> F[Alerta/revisão]
    E -- Sim --> G[Gerar chave semântica do movimento]
    G --> H{Movimento já existe?}
    H -- Sim --> I[Tratar como reemissão/idempotência]
    H -- Não --> J[Classificar tipo de pagamento]
    J --> K{Produção ou recurso?}
    K -- Produção --> L[Registrar pagamento de produção]
    K -- Recurso --> M[Registrar recuperação financeira do recurso]
    L --> N[Calcular tributos XML]
    M --> N
    N --> O[Calcular valor bruto do lote]
    O --> P[Aplicar normalização de retenções]
    P --> Q[Calcular líquido consolidado]
    Q --> R[Registrar data real e histórico]
    R --> S[Atualizar agregado da conciliação]
    S --> T[Auditar]
```

---

## 6. Fluxo de retenções e tributos

```mermaid
flowchart TD
    A[Débitos/créditos do XML] --> B[Selecionar apenas débitos tributários]
    B --> C{Existem tributos por data?}
    C -- Sim --> D[Usar nível por data para o movimento]
    C -- Não --> E[Usar total do demonstrativo como fallback]
    D --> F[Montar assinatura tributária]
    E --> F
    F --> G[Guardar Tributos XML]
    G --> H{Há normalização auditada persistida?}
    H -- Sim --> I[Usar Tributos Considerados da normalização]
    H -- Não --> J[Comparar com outros demonstrativos no mesmo escopo]
    J --> K{Mesma data + unidade + convênio + ANS + assinatura?}
    K -- Não --> L[Tributo considerado = tributo XML]
    K -- Sim --> M{Há evidência forte de retenção repetida?}
    M -- Não --> L
    M -- Sim --> N[Marcar divergência/retenção repetida]
    N --> O[Preservar tributo XML]
    O --> P[Tributo considerado pode ser zero ou valor ajustado]
    P --> Q[Registrar referência e impacto]
    L --> R[Calcular líquido]
    Q --> R
```

### Regra especial

Convênios distintos não são deduplicados automaticamente apenas porque possuem a mesma assinatura tributária.

---

## 7. Fluxo de glosa e recurso

```mermaid
flowchart TD
    A[Glosa registrada] --> B{Já foi decidida?}
    B -- Não --> C[Exibir em glosas para decisão]
    B -- Sim --> D{Decisão}
    D -- Aceitar --> E[Encerrar administrativamente a glosa]
    D -- Recursar --> F[Criar recurso]
    F --> G[Enviar/registrar protocolo real da operadora]
    G --> H[Aguardar retorno]
    H --> I[Receber retorno de recurso]
    I --> J[Localizar por protocolo + guia + item]
    J --> K{Detalhe suficiente?}
    K -- Não --> L[Revisão manual]
    K -- Sim --> M[Atualizar solicitado/deferido/indeferido]
    M --> N[Recalcular totais da conciliação]
    N --> O{Valor deferido?}
    O -- Sim --> P[Registrar recuperação administrativa]
    O -- Não --> Q[Manter indeferimento]
    P --> R[Aguardar demonstrativo de pagamento do recurso]
    Q --> S[Fluxo administrativo encerrado]
    R --> T{Pagamento do recurso chegou?}
    T -- Não --> R
    T -- Sim --> U[Registrar recuperação financeira]
```

### Regra

Deferimento administrativo não altera caixa.

---

## 8. Fluxo de conciliação bancária

```mermaid
flowchart TD
    A[Importar CSV/OFX/CNAB] --> B[Persistir arquivo + movimentos atomicamente]
    B --> C[Selecionar créditos positivos]
    C --> D[Para cada movimento]
    D --> E[Comparar valor exato]
    E --> F[Comparar proximidade de data]
    F --> G[Comparar texto: convênio/protocolo/lote]
    G --> H[Calcular score]
    H --> I{Score forte e sem concorrente próximo?}
    I -- Sim --> J[Sugestão forte]
    I -- Não --> K{Há candidatos?}
    K -- Sim --> L[Revisão manual]
    K -- Não --> M[Sem correspondência]
    J --> N[Usuário confirma/rejeita]
    L --> N
    N --> O[Registrar decisão em auditoria append-only]
    O --> P[Não alterar valor pago automaticamente]
```

---

## 9. Fluxo de conferência e fechamento

```mermaid
flowchart TD
    A[Conciliação] --> B{Há pagamento evidenciado?}
    B -- Não --> C[Aguardando recebimento]
    B -- Sim --> D{Há recurso aberto?}
    D -- Sim --> E[Em recurso]
    D -- Não --> F[Calcular conferência financeira]
    F --> G[Comparar cobrado, glosa, tributos e pago]
    G --> H{Diferença <= R$ 0,01?}
    H -- Não --> I[Com diferença]
    H -- Sim --> J{Há política de aprovação?}
    J -- Não --> K[Pronta para fechar]
    J -- Sim --> L{Status da liberação}
    L -- Aguardando --> M[Aguardando aprovação]
    L -- Devolvida --> N[Devolvida para ajuste]
    L -- Liberada --> O[Fechar]
    K --> O
    O --> P{Existe glosa?}
    P -- Sim --> Q[Status final: conciliada_com_glosa]
    P -- Não --> R[Status final: conciliada]
```

---

## 10. Fluxo de pendências operacionais

```mermaid
flowchart TD
    A[Recalcular pendências] --> B{Protocolo ausente?}
    B -- Sim --> C[Pendência: protocolo]
    B -- Não --> D{Previsão vencida sem pagamento?}
    D -- Sim --> E[Pendência: recebimento]
    D -- Não --> F{Glosa sem decisão?}
    F -- Sim --> G[Pendência: glosa]
    F -- Não --> H{Recurso aberto?}
    H -- Sim --> I[Pendência: recurso]
    H -- Não --> J{Nota fiscal exigida e ausente?}
    J -- Sim --> K[Pendência: nota fiscal]
    J -- Não --> L{Diferença financeira?}
    L -- Sim --> M[Pendência: conferência]
    L -- Não --> N[Sem pendência operacional]
```

---

## 11. Fluxo da automação TISS

```mermaid
flowchart TD
    A[Worker automático] --> B[Buscar conciliações pendentes]
    B --> C[Agrupar por operadora/unidade/prestador]
    C --> D[Determinar competência relevante]
    D --> E[Consultar status/protocolo]
    E --> F{Há análise nova?}
    F -- Sim --> G[Receber e processar análise]
    F -- Não --> H[Continuar]
    G --> H
    H --> I{Há pagamento novo?}
    I -- Sim --> J[Receber e processar pagamento]
    I -- Não --> K[Continuar]
    J --> K
    K --> L{Há recurso/status de recurso pendente?}
    L -- Sim --> M[Consultar/processar recurso]
    L -- Não --> N[Finalizar ciclo]
    M --> N
    N --> O{Estado de negócio mudou?}
    O -- Sim --> P[Criar notificação idempotente]
    O -- Não --> Q[Não notificar novamente]
    P --> R[Agendar próximo ciclo]
    Q --> R
```

---

## 12. Fluxo de reprocessamento seguro

```mermaid
flowchart TD
    A[Selecionar retorno/documento histórico] --> B[Carregar documento original preservado]
    B --> C[Executar parser/regra atual em dry-run]
    C --> D[Gerar diff: antes x depois]
    D --> E{Há ambiguidade?}
    E -- Sim --> F[Não aplicar automaticamente]
    F --> G[Enviar para revisão]
    E -- Não --> H{Impacto financeiro esperado?}
    H -- Sim --> I[Mostrar impacto e regra]
    H -- Não --> J[Mostrar alterações não financeiras]
    I --> K[Autorizar aplicação]
    J --> K
    K --> L[Aplicar transacionalmente]
    L --> M[Registrar auditoria completa]
```

---

## 13. Fluxo de arquitetura do novo sistema

```mermaid
flowchart LR
    subgraph SRC[Fontes externas]
      X1[XML TISS]
      X2[WebService SOAP]
      X3[CSV / OFX / CNAB]
      X4[Nota fiscal / Protocolo]
    end

    subgraph ADP[Adapters]
      A1[Adapter TISS]
      A2[Adapter Bancário]
      A3[Adapter de Documentos]
    end

    subgraph NOR[Normalização]
      N1[Parser por versão]
      N2[Identificadores canônicos]
      N3[Assinaturas / Idempotência]
    end

    subgraph DOM[Motor de domínio]
      D1[Identity / Matching]
      D2[Análise]
      D3[Pagamento]
      D4[Tributos]
      D5[Glosas / Recursos]
      D6[Banco]
      D7[Conferência / Fechamento]
    end

    subgraph INF[Persistência e controle]
      P1[Banco transacional]
      P2[Storage privado]
      P3[Auditoria append-only]
      P4[Filas / Pendências]
    end

    subgraph APP[Aplicação]
      U1[Casos de uso]
      U2[Relatórios]
      U3[Notificações]
      U4[Interface Operacional]
    end

    X1 --> A1
    X2 --> A1
    X3 --> A2
    X4 --> A3

    A1 --> N1
    A2 --> N2
    A3 --> N2
    N1 --> N2
    N2 --> N3

    N3 --> D1
    D1 --> D2
    D1 --> D3
    D1 --> D5
    D2 --> D4
    D3 --> D4
    D5 --> D3
    D4 --> D7
    D6 --> D7
    A2 --> D6

    D2 --> P1
    D3 --> P1
    D4 --> P1
    D5 --> P1
    D6 --> P1
    D7 --> P1
    A3 --> P2
    DOM --> P3
    DOM --> P4

    P1 --> U1
    P1 --> U2
    P3 --> U4
    P4 --> U4
    U1 --> U4
    U1 --> U3
```

---

## 14. Fluxo de decisão de evidência financeira

```mermaid
flowchart TD
    A[Existe valor pago?] --> B{Existe evidência associada?}
    B -- Não --> C[Não considerar recebido]
    B -- Sim --> D{Qual evidência?}
    D -- Demonstrativo TISS --> E[Pagamento evidenciado]
    D -- Histórico derivado do TISS --> E
    D -- Data realizada + documento --> E
    D -- Crédito bancário apenas --> F[Evidência bancária, não pagamento]
    D -- Previsão/status técnico --> G[Não é evidência financeira]
    E --> H[Pode entrar no motor financeiro]
    F --> I[Usar só na comparação bancária]
    G --> C
```

---

## 15. Fluxo resumido para apresentação executiva

```mermaid
flowchart LR
    A[Faturamento] --> B[Protocolo]
    B --> C[Análise]
    C --> D[Guias e Glosas]
    D --> E[Recurso]
    C --> F[Pagamento]
    E --> F
    F --> G[Tributos]
    G --> H[Banco]
    H --> I[Conferência]
    I --> J[Fechamento]
    J --> K[Relatórios e Auditoria]
```

---

## 16. Como usar estes fluxogramas no desenvolvimento

Cada bloco deve virar um ou mais casos de uso no novo sistema.

Exemplo:

```text
Fluxo: Demonstrativo de pagamento

Casos de uso:
- ParsePaymentStatement
- LocateConciliation
- DeduplicatePaymentMovement
- CalculateOperatorTaxes
- NormalizeRepeatedRetention
- RegisterPaymentEvidence
- UpdateConciliationFinancialSnapshot
- AppendAuditEvent
```

A equipe pode usar os diagramas como:

- desenho de arquitetura;
- backlog técnico;
- roteiro de testes;
- documentação para homologação;
- referência para troubleshooting.

---

## 17. Regra de leitura dos diagramas

Sempre que um losango representar decisão e a evidência for insuficiente, a saída segura é:

```text
não aplicar automaticamente
→ preservar a fonte
→ registrar alerta
→ enviar para revisão humana
```

Essa regra deve prevalecer em todo o sistema.


## Complemento de revisão — 16/12/2026

### Importação em massa (contrato)

```mermaid
flowchart TD
 A[Selecionar XMLs] --> B[Validar cada arquivo]
 B --> C{Identidade e totais válidos?}
 C -- Não --> D[Registrar falha individual]
 C -- Sim --> E[Persistir lote atomicamente]
 E --> F[Resultado individual]
 D --> G[Conferir antes de reimportar]
 F --> G
```

### Pagamento de recurso (controle requerido)

```mermaid
flowchart TD
 A[Demonstrativo de pagamento] --> B{Natureza do pagamento}
 B -- Produção --> C[Aplicar movimento idempotente]
 B -- Recurso --> D[Conferir protocolo e guias]
 D --> E{Crédito já registrado?}
 E -- Sim --> F[Não somar novamente]
 E -- Não --> C
 F --> G[Conciliar recurso individual]
 C --> G
```

O segundo diagrama representa o controle requerido; a aplicação individual do recurso ainda não está homologada.
