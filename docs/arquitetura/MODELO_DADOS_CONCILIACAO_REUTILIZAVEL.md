# Modelo de Dados e Contratos do Motor de Conciliação Reutilizável

> **Estado documental — 30/10/2026:** Modelo **canônico e independente de stack**, não descrição literal de todas as colunas do banco Supabase atual. Ao implementá-lo, comparar com migrations vigentes, definir precisão monetária, chaves, índices, RLS, transações e idempotência por tenant. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/migrations/`, `src/services/` e `MOTOR_CONCILIACAO_REUTILIZAVEL.md`.

> Complemento da especificação principal em `MOTOR_CONCILIACAO_REUTILIZAVEL.md`.
>
> O objetivo aqui é fornecer um modelo canônico, independente de banco, framework ou linguagem, para que outro sistema consiga implementar as mesmas lógicas atuais sem depender das tabelas ou nomes internos do MedSync.

## 1. Convenções gerais

### 1.1 Dinheiro

Internamente, cálculos críticos devem usar:

- inteiro em centavos; ou
- decimal de precisão fixa.

Evitar `float/double` em fechamento.

Exemplo recomendado:

```text
R$ 549,80 → 54980 centavos
```

### 1.2 Datas

Separar:

- competência;
- previsão de pagamento;
- data real de pagamento;
- data de emissão documental;
- data de processamento;
- created_at/updated_at.

Nunca reaproveitar previsão como data real.

### 1.3 Documento original

Toda entidade criada por arquivo externo deve conseguir apontar de volta para:

- documento original;
- hash;
- origem;
- momento da recepção.

---

## 2. Organização / Tenant

Campos mínimos:

```json
{
  "id": "uuid",
  "nome": "Organização",
  "status": "ativo",
  "created_at": "timestamp"
}
```

Toda entidade operacional abaixo deve possuir `tenant_id`.

---

## 3. Usuário / Perfil

Campos:

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "email": "...",
  "role": "financeiro",
  "status": "ativo",
  "preferencias": {
    "notificacoes_tiss_email": true
  }
}
```

Papéis sugeridos:

- administrador;
- financeiro;
- faturamento;
- auditor;
- consulta.

Permissões devem ser independentes de módulos habilitados.

---

## 4. Unidade

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "nome": "Unidade X",
  "cnpj": "somente numeros",
  "status": "ativo"
}
```

---

## 5. Convênio / Operadora

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "nome": "Operadora",
  "registro_ans": "005711",
  "status": "ativo"
}
```

Não usar somente nome como identidade.

---

## 6. Identidade do Prestador na Operadora

Necessária porque uma mesma organização pode ter códigos distintos por unidade e operadora.

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "unidade_id": "uuid",
  "convenio_id": "uuid",
  "modo_identificacao": "codigo_prestador",
  "codigo_prestador": ["975249", "56509"],
  "cnpj": null,
  "escopo": "terapia",
  "ativo": true
}
```

`modo_identificacao`:

- `codigo_prestador`;
- `cnpj`.

Se houver mais de um código possível e nenhum escopo resolver, bloquear automação.

---

## 7. Conciliação

É o agregado principal do lote/protocolo.

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "unidade_id": "uuid",
  "convenio_id": "uuid",

  "numero_lote": "AMB/102",
  "lote_canonico": "AMB:102",
  "protocolo": "740114433142",
  "competencia": "2026-03",

  "valor_apresentado": 144000,
  "valor_glosa": 32000,
  "valor_tributos": 66666,
  "valor_pago_bruto": 0,
  "valor_pago_liquido": 0,

  "previsao_pagamento": "2026-03-20",
  "data_pagamento_realizada": null,

  "status_operacional": "processada",
  "status_financeiro": "aguardando_pagamento",
  "status_fechamento": "aguardando_recebimento",

  "liberacao_status": "nao_solicitada",
  "liberacao_decidida_em": null,

  "metadata": {},
  "created_at": "timestamp",
  "updated_at": "timestamp"
}
```

### 7.1 Recomendação para um sistema novo

Não usar um único campo `valor_pago` com significado ambíguo.

Separar explicitamente:

- `valor_pago_bruto`;
- `valor_tributos_considerados`;
- `valor_pago_liquido`.

Também separar:

- status técnico;
- status operacional;
- status financeiro;
- status de fechamento.

---

## 8. Protocolo Histórico

Protocolos podem mudar ou existir em contextos distintos.

```json
{
  "id": "uuid",
  "conciliacao_id": "uuid",
  "numero": "740114433142",
  "tipo": "pagamento",
  "origem": "demonstrativo",
  "documento_id": "uuid",
  "created_at": "timestamp"
}
```

O localizador deve consultar protocolo atual + históricos.

---

## 9. Guia TISS

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "conciliacao_id": "uuid",
  "unidade_id": "uuid",
  "convenio_id": "uuid",

  "numero_guia_prestador": "1607061460",
  "numero_guia_operadora": "...",
  "numero_carteira": "...",

  "valor_informado": 16000,
  "valor_processado": 16000,
  "valor_liberado": 0,
  "valor_glosa": 16000,

  "valor_pago_bruto": 0,
  "valor_pago_liquido": 0,
  "data_pagamento_realizada": null,

  "status": "pendente",
  "metadata": {}
}
```

Identidade preferencial:

1. guia do prestador;
2. guia da operadora.

---

## 10. Glosa

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "conciliacao_id": "uuid",
  "guia_id": "uuid",

  "codigo": "motivo",
  "descricao": "...",
  "sequencial_item": "1",
  "codigo_procedimento": "...",
  "valor": 16000,

  "status": "pendente",
  "possui_recurso": false,

  "chave_semantica": "hash-logico",
  "metadata": {}
}
```

### 10.1 Chave semântica

Pode ser hash de:

```text
protocolo
| guia
| sequencial_item
| codigo_procedimento
| valor
```

Não incluir ID técnico da mensagem.

---

## 11. Recurso de Glosa

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "conciliacao_id": "uuid",
  "glosa_id": "uuid",
  "guia_id": "uuid",

  "numero_protocolo": "740114433142",
  "valor_solicitado": 16000,
  "valor_deferido": 0,
  "valor_indeferido": 16000,

  "status": "indeferido",
  "data_resposta": "2026-09-17",
  "parecer": "...",

  "metadata": {
    "retornos": []
  }
}
```

### 11.1 Agregados na conciliação

Podem existir por performance, mas devem ser recalculáveis:

- `valor_recurso_solicitado`;
- `valor_recurso_deferido`;
- `valor_recurso_indeferido`;
- `valor_recurso_em_aberto`.

A tabela de recursos é a fonte primária.

---

## 12. Documento Original

Entidade comum para:

- XML TISS;
- protocolo;
- nota fiscal;
- extrato;
- OFX;
- CNAB;
- CSV;
- outros anexos.

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "tipo": "xml_tiss",
  "nome_arquivo": "005711_521351966.xml",
  "storage_key": "...",
  "sha256": "...",
  "mime_type": "application/xml",
  "metadata": {},
  "created_at": "timestamp"
}
```

Storage deve ser privado.

---

## 13. Mensagem TISS Recebida

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "convenio_id": "uuid",
  "unidade_id": "uuid",
  "documento_id": "uuid",

  "tipo_mensagem": "DEMONSTRATIVO_PAGAMENTO",
  "versao_tiss": "4.03.00",

  "numero_protocolo": "...",
  "numero_lote": "...",
  "numero_demonstrativo": "...",

  "status_processamento": "processado",
  "motivo_pendencia": null,

  "conciliacao_id": "uuid",
  "metadata": {
    "coleta_automatica": true
  }
}
```

Unique recomendado:

```text
tenant_id + sha256_documento
```

---

## 14. Demonstrativo de Análise

Mesmo que parte fique em metadata, um sistema novo ganha clareza com entidade própria.

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "conciliacao_id": "uuid",
  "documento_id": "uuid",

  "numero_demonstrativo": "...",
  "numero_protocolo": "...",
  "numero_lote": "...",

  "valor_informado": 100000,
  "valor_processado": 100000,
  "valor_liberado": 95000,
  "valor_glosa": 5000,

  "chave_semantica": "...",
  "created_at": "timestamp"
}
```

---

## 15. Demonstrativo de Pagamento

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "conciliacao_id": "uuid",
  "documento_id": "uuid",

  "numero_demonstrativo": "521351966",
  "numero_protocolo": "...",
  "numero_lote": "AMB/320",
  "registro_ans": "005711",
  "codigo_prestador": "56509",

  "tipo_pagamento_tiss": "1",
  "data_pagamento": "2026-03-09",

  "valor_informado": 208000,
  "valor_glosa": 0,
  "valor_liberado": 208000,

  "tributos_xml": 54980,
  "tributos_considerados": 54980,
  "valor_liquido_xml": 153020,

  "qtd_guias": 9,
  "guias": ["..."],

  "normalizacao_financeira": null,
  "chave_movimento": "...",
  "created_at": "timestamp"
}
```

---

## 16. Débito / Crédito TISS

Para preservar composição:

```json
{
  "id": "uuid",
  "demonstrativo_pagamento_id": "uuid",
  "indicador": "D",
  "tipo": "05",
  "natureza": "COFINS",
  "valor": 26820
}
```

A assinatura de retenção deve usar os componentes normalizados e ordenados.

---

## 17. Normalização Financeira

Sempre separada do documento.

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "demonstrativo_pagamento_id": "uuid",

  "tipo": "retencao_repetida_operadora",
  "valor_original": 54980,
  "valor_considerado": 0,
  "impacto": 54980,

  "referencia_demonstrativo_id": "uuid",
  "regra": "assinatura-retencao-v1",
  "motivo": "retenção repetida já contabilizada",
  "aprovacao": "automatica_auditada",

  "created_at": "timestamp"
}
```

Preferível a alterar o demonstrativo.

---

## 18. Histórico de Pagamento

Uma tabela própria evita ambiguidades de metadata.

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "conciliacao_id": "uuid",
  "demonstrativo_pagamento_id": "uuid",

  "tipo_pagamento_tiss": "1",
  "data_pagamento": "2026-03-09",

  "valor_bruto": 208000,
  "tributos": 54980,
  "valor_liquido": 153020,

  "chave_movimento": "MOV|AMB:337|2026-03-09|1|G:...",
  "origem": "tiss",
  "created_at": "timestamp"
}
```

Unique por:

```text
tenant_id + chave_movimento
```

---

## 19. Nota Fiscal

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "conciliacao_id": "uuid",
  "numero": "144",
  "data_emissao": "2025-09-23",
  "documento_id": "uuid",
  "metadata": {}
}
```

---

## 20. Importação Bancária

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "documento_id": "uuid",
  "formato": "OFX",
  "hash_arquivo": "...",
  "total_movimentos": 100,
  "total_creditos": 5000000,
  "status": "processado",
  "metadata": {}
}
```

Registrar importação + movimentos em transação atômica.

---

## 21. Movimento Bancário

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "importacao_id": "uuid",

  "external_id": "...",
  "data_movimento": "2026-02-11",
  "valor": 120127,
  "descricao": "...",
  "documento": "...",

  "raw_payload": {}
}
```

Movimentos negativos podem ser ignorados no matching de recebimento, mas devem permanecer no arquivo/importação.

---

## 22. Decisão de Vínculo Bancário

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "movimento_id": "uuid",
  "conciliacao_id": "uuid",

  "status": "confirmado_vinculo",
  "score": 92,
  "motivos": [
    "valor_exato",
    "data_proxima",
    "texto_compativel"
  ],
  "observacao": "...",
  "decidido_por": "uuid",
  "decidido_em": "timestamp"
}
```

Não altera pagamento.

---

## 23. Auditoria Bancária

Append-only:

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "movimento_id": "uuid",
  "conciliacao_id": "uuid",
  "decisao": "confirmado_vinculo",
  "score": 92,
  "motivos": [],
  "actor_id": "uuid",
  "created_at": "timestamp"
}
```

Proibir UPDATE/DELETE por usuário comum.

---

## 24. Evento de Auditoria Geral

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "entidade_tipo": "conciliacao",
  "entidade_id": "uuid",

  "evento": "pagamento_aplicado",
  "origem": "webservice_tiss",
  "actor_id": null,
  "service_name": "tiss-worker",

  "documento_id": "uuid",
  "mensagem_tiss_id": "uuid",

  "antes": {},
  "depois": {},
  "criterio": "protocolo_lote_producao",
  "alertas": [],

  "created_at": "timestamp"
}
```

---

## 25. Pendência Operacional

Pode ser calculada ou persistida.

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "conciliacao_id": "uuid",
  "tipo": "recurso_aberto",
  "prioridade": "alta",
  "status": "aberta",
  "detalhes": {},
  "created_at": "timestamp",
  "resolved_at": null
}
```

Tipos úteis:

- protocolo ausente;
- previsão vencida;
- pagamento ausente;
- glosa sem decisão;
- glosa sem recurso;
- recurso aberto;
- nota fiscal ausente;
- diferença financeira;
- retorno TISS ambíguo.

---

## 26. Integração TISS

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "convenio_id": "uuid",
  "unidade_id": "uuid",

  "provider": "DIRECT",
  "ambiente": "PRODUCTION",
  "versao_tiss": "4.03.00",

  "endpoints": {
    "status_protocolo": "...",
    "demonstrativo": "...",
    "recurso": "..."
  },

  "auth_mode": "HTTP_BASIC",
  "sync_automatica": false,
  "ativo": true,

  "config_publica": {},
  "secret_reference": "secret-manager-key"
}
```

Nunca guardar senha diretamente em config pública.

---

## 27. Notificação Durável

```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "mensagem_tiss_id": "uuid",

  "status": "pendente",
  "conciliacoes_afetadas": ["uuid"],
  "fingerprints": {
    "uuid": "hash-do-estado"
  },

  "tentativas": 0,
  "proxima_tentativa_em": "timestamp",
  "ultimo_erro": null,

  "created_at": "timestamp"
}
```

Estados:

- pendente;
- enviando;
- parcial;
- erro;
- enviado;
- sem_destinatarios.

---

## 28. Fingerprint de Estado

O fingerprint de notificação deve considerar o estado de negócio, por exemplo:

```text
lote
protocolo
status
valor_apresentado
valor_pago
valor_glosa
tributos
data_pagamento_realizada
qtd_guias
totais_guias
totais_recursos
```

Não incluir:

- updated_at;
- ID da mensagem;
- número técnico de reemissão.

---

## 29. Contrato do Parser TISS

Interface abstrata:

```ts
interface TissParser {
  detectVersion(xml): string
  detectMessageType(xml): string
  normalize(xml): NormalizedTissMessage
}
```

Saída recomendada:

```json
{
  "versao": "4.03.00",
  "tipo": "DEMONSTRATIVO_PAGAMENTO",
  "registro_ans": "005711",
  "prestador": {
    "codigo": "56509",
    "cnpj": null
  },
  "demonstrativo": {
    "numero": "521351966",
    "data_emissao": "2026-03-09"
  },
  "grupos": []
}
```

---

## 30. Grupo de Análise Normalizado

```json
{
  "numero_protocolo": "...",
  "numero_lote": "AMB/102",
  "valores": {
    "informado": 16000,
    "processado": 16000,
    "liberado": 0,
    "glosa": 16000
  },
  "guias": [],
  "glosas": []
}
```

---

## 31. Movimento de Pagamento Normalizado

```json
{
  "numero_protocolo": "...",
  "numero_lote": "AMB/102",
  "tipo_pagamento": "2",
  "data_pagamento": "2026-03-09",

  "valor_informado": 16000,
  "valor_glosa": 16000,
  "valor_liberado": 0,

  "debitos_creditos": [],
  "guias": []
}
```

O total global do XML não deve substituir esses grupos.

---

## 32. Retorno de Recurso Normalizado

```json
{
  "numero_protocolo": "740114433142",
  "numero_protocolo_recursado": "...",
  "numero_lote": "102",
  "data_resposta": "2026-09-17",
  "status": "indeferido",
  "itens": [
    {
      "numero_guia_prestador": "1607061460",
      "codigo_procedimento": null,
      "sequencial_item": null,
      "valor_recursado": 16000,
      "valor_deferido": 0,
      "valor_indeferido": 16000
    }
  ]
}
```

---

## 33. Contrato do Localizador

Entrada:

```json
{
  "tipo_pagamento": "2",
  "numero_protocolo": "740114433142",
  "numero_lote": "102",
  "convenio_id": "...",
  "codigo_prestador": "...",
  "guias": ["1607061460"]
}
```

Saída positiva:

```json
{
  "encontrado": true,
  "conciliacao_id": "...",
  "criterio": "recurso_protocolo_lote_guia_global",
  "alertas": ["convenio_divergente"]
}
```

Saída negativa:

```json
{
  "encontrado": false,
  "criterio": "recurso_nao_localizado",
  "candidatos": []
}
```

---

## 34. Contrato do Motor de Aplicação

Cada processador deve receber:

- mensagem normalizada;
- contexto do tenant;
- entidades candidatas;
- documento original.

E devolver:

```json
{
  "status": "aplicado",
  "conciliacoes_afetadas": ["uuid"],
  "guias_criadas": 0,
  "guias_atualizadas": 1,
  "glosas_criadas": 1,
  "pagamentos_criados": 0,
  "recursos_atualizados": 0,
  "alertas": [],
  "auditoria": []
}
```

Persistência ideal em transação.

---

## 35. Contrato do Motor Financeiro

Entrada:

```json
{
  "apresentado": 820000,
  "glosa": 0,
  "tributos_considerados": 91067,
  "pagamentos": [
    {
      "valor_bruto": 820000,
      "data": "2026-02-11",
      "evidenciado": true
    }
  ],
  "credito_bancario": 728933
}
```

Saída:

```json
{
  "status": "conciliado_banco",
  "liberado": 820000,
  "pago_evidenciado": 820000,
  "liquido_esperado": 728933,
  "credito_bancario": 728933,
  "diferenca_centavos": 0
}
```

---

## 36. Contrato de Normalização de Retenção

Entrada:

```json
{
  "data": "2026-03-09",
  "unidade_id": "...",
  "convenio_id": "...",
  "registro_ans": "005711",
  "demonstrativo": "521352370",
  "tributos_xml": 54980,
  "assinatura": [
    ["D", "01", 13409],
    ["D", "04", 5811],
    ["D", "05", 26820],
    ["D", "06", 8940]
  ]
}
```

Saída sem divergência:

```json
{
  "tributos_considerados": 54980,
  "divergencia": false
}
```

Saída auditada:

```json
{
  "tributos_considerados": 0,
  "divergencia": true,
  "tipo": "retencao_repetida_operadora",
  "referencia": "521351966",
  "impacto": 54980
}
```

---

## 37. API/Casos de Uso Recomendados

Endpoints ou comandos equivalentes:

- criar conciliação;
- importar XML de faturamento;
- importar demonstrativo;
- listar retornos TISS;
- reprocessar retorno;
- consultar status de protocolo;
- sincronizar pendências;
- decidir glosa;
- criar recurso;
- aplicar retorno de recurso;
- importar banco;
- sugerir vínculos;
- decidir vínculo bancário;
- solicitar fechamento;
- aprovar/devolver fechamento;
- gerar relatórios;
- obter timeline/auditoria.

Não é obrigatório usar REST; pode ser RPC, GraphQL ou fila. O importante são os contratos.

---

## 38. Eventos de Domínio Úteis

```text
ConciliacaoCriada
AnaliseRecebida
GuiaMaterializada
GlosaRegistrada
PagamentoEvidenciado
RetencaoNormalizada
RecursoCriado
RecursoRespondido
PagamentoRecursoEvidenciado
CreditoBancarioImportado
VinculoBancarioDecidido
ConciliacaoProntaParaFechamento
ConciliacaoFechada
RetornoTissPendenteRevisao
```

Esses eventos ajudam em:

- notificações;
- auditoria;
- integração;
- relatórios incrementais.

---

## 39. Índices de Banco Recomendados

Pelo menos:

```text
conciliacao(tenant_id, convenio_id, lote_canonico)
conciliacao(tenant_id, protocolo)
protocolo_historico(tenant_id, numero)
guia(tenant_id, numero_guia_prestador)
guia(tenant_id, numero_guia_operadora)
glosa(tenant_id, chave_semantica)
historico_pagamento(tenant_id, chave_movimento) UNIQUE
documento(tenant_id, sha256) UNIQUE
mensagem_tiss(tenant_id, documento_id) UNIQUE
movimento_bancario(tenant_id, importacao_id, external_id)
recurso(tenant_id, numero_protocolo)
```

---

## 40. Restrições que devem existir no banco

Exemplos:

- valores monetários não negativos, salvo campos explicitamente de ajuste;
- documento hash obrigatório para fontes externas;
- tenant obrigatório;
- chave de movimento única;
- auditoria financeira sem UPDATE/DELETE;
- decisões bancárias com status enumerado;
- normalização financeira sempre ligada ao documento original.

---

## 41. Transações importantes

Devem ser atômicas:

1. importação de arquivo bancário + movimentos;
2. aplicação de demonstrativo + histórico + guias;
3. retorno de recurso + recálculo dos totais;
4. decisão de fechamento + auditoria;
5. normalização financeira + auditoria.

---

## 42. Dados que não devem ser “corrigidos” diretamente

Nunca alterar retroativamente o documento fonte para fazer um relatório fechar.

Não sobrescrever:

- tributo XML;
- líquido XML;
- glosa original;
- número de demonstrativo;
- protocolo recebido;
- XML bruto.

Criar:

- normalização;
- interpretação;
- status de revisão;
- ajuste auditado.

---

## 43. Migração de dados legados

Ao migrar um sistema antigo:

1. preservar todos os registros;
2. classificar o grau de evidência;
3. identificar pagamentos sem documento;
4. não transformar automaticamente todo `valor_pago` legado em evidência forte;
5. migrar histórico de demonstrativos;
6. gerar chaves semânticas;
7. deduplicar somente com critérios documentados;
8. marcar exceções para revisão.

---

## 44. Fonte de verdade por assunto

Recomendação de hierarquia:

| Assunto | Fonte primária |
|---|---|
| XML original | Documento armazenado |
| Valor analisado | Grupo de análise TISS |
| Guia | Entidade guia atual + histórico |
| Glosa | Entidade glosa |
| Recurso administrativo | Entidade recurso |
| Pagamento | Histórico de pagamento evidenciado |
| Tributo documental | Demonstrativo + débitos/créditos |
| Tributo consolidado | Normalização financeira |
| Crédito bancário | Movimento bancário |
| Fechamento | Motor financeiro + decisão humana |
| Auditoria | Event log append-only |

---

## 45. Regra de implementação

Nenhuma tabela agregada deve ser a única fonte de verdade se o detalhe necessário para recalculá-la existir.

Agregados são permitidos para performance, mas devem ser:

- deriváveis;
- recalculáveis;
- auditáveis.


## Complemento documental — 16/12/2026

Separar protocolo original de faturamento, protocolo de recurso atribuído pela operadora e identificador interno. Preservar vínculo histórico quando houver substituição. A chave de movimento financeiro deve distinguir natureza do pagamento, documento e identidade inequívoca do lote; não confundir este modelo canônico com o schema físico.
