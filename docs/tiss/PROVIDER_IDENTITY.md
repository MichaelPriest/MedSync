# Identificação do prestador no WebService TISS

> **Estado documental — 30/10/2026:** Regra crítica: no `choice` TISS, CNPJ, CPF e código da operadora são identificadores alternativos. Múltiplos códigos válidos exigem escopo determinado ou revisão; não adotar primeiro código por aproximação. Confirmar contratos e vigências em cada operação. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/_shared/tissCredentials.ts`, `supabase/functions/_shared/tissTransport.ts` e adapter do provedor.

## Regra da ANS

No Componente de Comunicação TISS 4.03.00, a identificação do prestador não é um campo único que sempre represente o código cadastrado na operadora.

No cabeçalho, `cabecalho/origem/identificacaoPrestador` usa o tipo `ct_prestadorIdentificacao`, definido como `choice` entre:

- `CNPJ`;
- `CPF`;
- `codigoPrestadorNaOperadora`.

No corpo das mensagens TISS 4.x que usam `ct_contratadoDados`, a identificação também é um `choice` entre:

- `cnpjContratado`;
- `cpfContratado`;
- `codigoPrestadorNaOperadora`.

Portanto, CNPJ e código na operadora são alternativas de identificação. O CNPJ não deve ser escrito dentro de `codigoPrestadorNaOperadora` apenas porque ambos podem ter até 14 posições.

## Regra do MedSync

A seleção da identidade do prestador para o WebService segue estas regras determinísticas:

1. Se existe `codigo_prestador_operadora` global e ele é diferente do `cnpj_prestador`, o código da operadora é usado como identidade global.
2. Se `codigo_prestador_operadora` contém exatamente o mesmo identificador do CNPJ cadastrado, o valor é tratado como CNPJ para compatibilidade com cadastros legados.
3. Se existe CNPJ e não existe código global distinto, o cabeçalho envia `CNPJ`, mesmo que o convênio possua vários códigos assistenciais em `prestador_codigos`.
4. Um código selecionado explicitamente por guia, conciliação ou escopo pode ser usado em `dadosPrestador` no corpo da mensagem sem substituir a identidade global do remetente no cabeçalho.
5. Sem CNPJ, código global ou contexto suficiente para resolver múltiplos códigos, a mensagem não é gerada automaticamente; o sistema exige contexto em vez de escolher por aproximação.

## Cadastro Orizon/Fature confirmado em setembro/2026

| Operadora | ANS | Identificação no WebService | Identificador |
| --- | --- | --- | --- |
| BRADESCO SAÚDE OPERADORA DE PLANOS | `421715` | Código na operadora | `975249` ou `56509` |
| BRADESCO SAÚDE S/A | `005711` | Código na operadora | `975249` ou `56509` |
| MEDISERVICE ADMINISTRADORA/OPERADORA DE PLANOS DE SAÚDE | `333689` | CNPJ | `20384928000124` |
| OMINT SERVIÇOS DE SAÚDE LTDA | `359661` | CNPJ | `20384928000124` |

### Regras específicas da Orizon

- Nos Bradesco, o MedSync não grava um dos dois códigos como identidade global porque existem duas identificações válidas. A operação deve usar o código determinado pela guia, procedimento, conciliação ou seleção explícita. Se o contexto não determinar qual código usar, a chamada é bloqueada para revisão em vez de escolher automaticamente.
- No Mediservice e no Omint, `20384928000124` é tratado como **CNPJ do prestador**, portanto o cabeçalho envia `<tiss:CNPJ>20384928000124</tiss:CNPJ>` e nunca `<tiss:codigoPrestadorNaOperadora>20384928000124</tiss:codigoPrestadorNaOperadora>`.
- O cadastro da identidade não ativa sincronização automática nem altera credenciais, conciliações ou valores financeiros.

### Unidade, contrato, procedimento e vigência

Os códigos de prestador não devem ser inferidos apenas pelo nome da unidade. O contrato e o escopo efetivamente usados no atendimento fazem parte da identidade TISS.

- A regra pode ser específica por `unidade_id` e por período de vigência.
- Regra específica da unidade prevalece sobre a regra fallback do convênio.
- Regra sem `unidade_id` funciona como fallback/default e preserva compatibilidade com contratos compartilhados.
- A data do atendimento é usada para manter a identidade histórica correta quando um contrato muda.
- Se houver mais de uma regra igualmente aplicável com códigos diferentes, o MedSync interrompe a resolução automática e exige revisão.

A evidência operacional revisada em 11/09/2026 mostra que **Santana e Tatuapé usam os dois códigos conforme o escopo**, portanto a unidade, sozinha, não distingue `56509` de `975249`. Nos XMLs de consulta revisados, os procedimentos `10101012`, `10101020` e `10101028` usam `56509` em origem, solicitante e executante. Nos XMLs de terapia já mapeados, os procedimentos `84250267`, `84250917`, `84250925`, `84250933` e `84250950` usam `975249` em origem/executante e `56509` como solicitante. Regras por unidade/vigência permanecem disponíveis para futura divergência contratual, mas não devem substituir a evidência por procedimento.

## Exemplos

### Operadora identifica o remetente por CNPJ

Configuração:

- CNPJ: `20384928000124`
- Código na operadora: vazio ou igual ao próprio CNPJ

Cabeçalho TISS:

```xml
<tiss:identificacaoPrestador>
  <tiss:CNPJ>20384928000124</tiss:CNPJ>
</tiss:identificacaoPrestador>
```

Corpo TISS 4.x:

```xml
<tiss:dadosPrestador>
  <tiss:cnpjContratado>20384928000124</tiss:cnpjContratado>
</tiss:dadosPrestador>
```

### Operadora possui código próprio do prestador

Configuração:

- CNPJ: `20384928000124`
- Código na operadora: `09888000108027`

A identidade enviada é:

```xml
<tiss:codigoPrestadorNaOperadora>09888000108027</tiss:codigoPrestadorNaOperadora>
```

### CNPJ global com códigos por escopo

Um convênio pode reconhecer o remetente pelo CNPJ e, ao mesmo tempo, ter códigos diferentes para consulta, terapia ou outro escopo assistencial. Nesse cenário:

- o cabeçalho continua identificando o remetente pelo CNPJ;
- o código do escopo pode ser usado no corpo quando a operação tiver contexto determinístico;
- o MedSync nunca escolhe automaticamente entre dois códigos assistenciais sem esse contexto.

## Segurança operacional

Esta regra altera somente a construção da identidade XML enviada ao WebService. Ela não lança pagamentos, glosas ou recursos e não altera conciliações por inferência. O retorno continua passando pelo mesmo pipeline auditável e pelas regras de vínculo por tenant, convênio, unidade, prestador, lote e protocolo.

Referência normativa: Padrão TISS da ANS, Componente de Comunicação 04.03.00 e respectivos schemas XML vigentes em 2026.


## Complemento documental — 16/12/2026

Para os contratos Bradesco discutidos em dezembro, a classificação de consulta inclui os procedimentos 84250895, 84250909 e 84005793; demais procedimentos seguem a regra contratual de terapia. A classificação é aplicada na montagem XML, não exige transformar o agendamento em consulta. Conferir configuração e vigência por operadora/unidade; não generalizar para outros contratos.
