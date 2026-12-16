# Operadoras e canais TISS

> **Estado documental — 30/10/2026:** Matriz histórica/operacional de canais TISS. Flags como integração ativa e sincronização automática devem ser confrontadas com a configuração vigente no tenant/unidade e com retorno real; endpoints documentados não certificam homologação. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/_shared/tissProviders/`, `supabase/migrations/` e `supabase/functions/integracao-convenio/`.

Registro operacional sem segredos. Login, senha, chave de transmissão e certificados não são documentados aqui; apenas a existência da configuração pode ser indicada.

## Unimed Seguradora S.A. — ANS 000701

### Canal

- provider: `DIRECT`
- ambiente: `PRODUCTION`
- TISS: `4.03.00`
- autenticação: `BASIC / HTTP_BASIC`
- integração ativa: sim
- sincronização automática: não
- credenciais: configuradas no Supabase (valores não versionados)

### Endpoints confirmados

Os WSDLs fornecidos responderam HTTP 200. O endpoint de execução usa HTTPS e não inclui `?wsdl`.

- Lote de guias: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissLoteGuias_PortType.asmx`
- Status do protocolo: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissSolicitacaoStatusProtocolo_PortType.asmx`
- Status da autorização: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissSolicitacaoStatusAutorizacao_PortType.asmx`
- Elegibilidade: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissVerificaElegibilidade_PortType.asmx`
- Recurso de glosa: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissRecursoGlosa_PortType.asmx`
- Demonstrativo de retorno: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissSolicitacaoDemonstrativoRetorno_PortType.asmx`
- Cancelamento: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissCancelaGuia_PortType.asmx`
- Envio de documentos: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissEnvioDocumentos_PortType.asmx`
- Solicitação de procedimento: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissSolicitacaoProcedimento_PortType.asmx`
- Comunicação ao beneficiário: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissComunicacaoBeneficiario_PortType.asmx`
- Lote de anexo: `https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissLoteAnexo_PortType.asmx`

### Status de recurso de glosa

A lista de WSDLs fornecida não apresentou um serviço separado `tissSolicitacaoStatusRecurso`. O MedSync não deve reutilizar `tissSolicitacaoStatusProtocolo` como substituto sem evidência do contrato. A operação/status deve ser confirmada dentro do WSDL de recurso de glosa ou em documentação específica antes de ativação automática.

### Evidência real

Teste de produção realizado pelo próprio fluxo `integracao-tiss`:

- protocolo: `1148441958`
- HTTP: `200`
- situação TISS: `6`
- descrição pelo domínio ANS: `Pagamento efetuado`
- prestador: resolvido no servidor

Essa evidência valida transporte HTTPS, autenticação HTTP Basic, geração do SOAP TISS 4.03.00 e parsing da resposta de status de protocolo.

## Porto Seguro Saúde / Porto Seguros Itaú Saúde / PortoMed

### Registros ANS

- Porto Seguro Saúde — `000582`
- Fundação Saúde Itaú / Porto Seguros Itaú Saúde — `312126`
- PortoMed — `417491`

### Canal

- provider: `DIRECT`
- TISS documentado pela operadora: `4.01.00`
- produção: `https://www.saudeportomed.com.br/tiss3/services/4.01.00/`
- homologação/teste prestador: `https://hml.portoseguro.com.br/tiss3/services/4.01.00/`
- sincronização automática: **não**
- integração: pré-configurada, porém mantida inativa até identidade/credencial serem homologadas

### Serviços documentados pela operadora

- Elegibilidade: `TissVerificaElegibilidade.asmx`
- Solicitação de procedimento: `TissSolicitacaoProcedimento.asmx`
- Status da autorização: `TissSolicitacaoStatusAutorizacao.asmx`
- Lote de anexo: `TissLoteAnexo.asmx`
- Lote de guias: `tissLoteGuias.asmx`
- Status do protocolo: `TissSolicitacaoStatusProtocolo.asmx`
- Cancelamento de guia: `TissCancelaGuia.asmx`
- Demonstrativo de retorno: `TissSolicitacaoDemonstrativoRetorno.asmx`
- Recurso de glosa: `TissRecursoGlosa.asmx`
- Status do recurso de glosa: `TissSolicitacaoStatusRecursoGlosa.asmx`

O documento da operadora apresenta os endereços com `?op=...`. Esse parâmetro representa a página de documentação da operação ASMX; a configuração operacional do MedSync usa o endpoint `.asmx` para POST SOAP.

### Escopo prioritário no MedSync

Como o MedSync começa **depois do faturamento**, a automação financeira prioriza status do protocolo, demonstrativos de retorno, recurso de glosa e status do recurso. Os serviços de autorização/envio permanecem cadastrados para interoperabilidade, sem transformar o sistema em módulo de faturamento.

### Bloqueio antes da ativação

No snapshot atual os três convênios Porto possuem múltiplas unidades e ainda não possuem código do prestador por unidade. Portanto, a criação automática de conciliação não pode escolher uma unidade de forma determinística. Também é necessário confirmar a autenticação real exigida pelo contrato Porto. Até isso ocorrer, `sincronizacao_automatica=false` e a configuração sem credencial permanece inativa.

Detalhes: `docs/tiss/PORTO.md`.

## Bradesco Saúde S/A — ANS 005711

### Canal

- provider: `ORIZON`
- ambiente observado no snapshot: `HOMOLOG`
- TISS observado no snapshot: `4.03.00`
- autenticação: Login + chave de transmissão no fluxo Orizon (segredos não versionados)
- sincronização automática: não

### Particularidade de transporte observada

Na consulta de status de protocolo, a Orizon retornou fault contendo `0x1F` quando o corpo foi enviado com gzip. O adapter implementa fallback extremamente restrito:

1. tenta o transporte Orizon normal;
2. apenas se o endpoint for status de protocolo e o fault corresponder ao `0x1F` observado, repete uma única vez em XML sem gzip;
3. não reaplica esse retry a operações mutáveis como envio de lote ou recurso.

Após ultrapassar o erro de transporte, a Orizon retornou `RemetenteInvalido` em testes controlados, indicando validação do remetente/credencial no canal em vez de falha de parsing local.

### Códigos de prestador

A integração suporta múltiplos códigos por escopo. No Bradesco 005711 foram trabalhados códigos distintos de consulta/terapia. Os valores são configuração operacional e não devem ser inferidos pela procedure; a guia/conciliação ou escopo resolve o código antes da geração TISS.

## Bradesco Saúde — Operadora de Planos S/A — ANS 421715

### Canal

- provider: `ORIZON`
- ambiente: `HOMOLOG`
- TISS: `4.02.00`
- sincronização automática: não
- credenciais próprias: ainda não configuradas no snapshot atual

Regra: não copiar/reutilizar credenciais de ANS 005711 para ANS 421715 sem comprovação de que a Orizon forneceu a mesma identidade para ambos os contratos.

## Regras gerais de configuração

- `?wsdl` é usado para descobrir/validar contrato; não deve permanecer no endpoint operacional de POST SOAP.
- Parâmetros `?op=...` de páginas ASMX não são armazenados como destino operacional de POST SOAP.
- Preferir HTTPS mesmo quando o `soap:address` legado do WSDL anunciar HTTP, desde que o endpoint HTTPS oficial responda e seja fornecido pela operadora.
- O domínio de status e demonstrativos é ANS/TISS; a operadora não ganha mapa de códigos próprio salvo extensão comprovadamente proprietária.
- Novos endpoints só entram como preset depois de WSDL/manual ou teste confiável; nunca adivinhar URL por semelhança de nome.
- Testes de produção que criem autorização, lote ou recurso precisam de autorização explícita; consultas de status podem ser usadas como validação de leitura quando solicitadas.


## Complemento documental — 16/12/2026

Os estados de ativação e sincronização desta matriz são históricos; divergências com snapshots de setembro não representam a configuração atual. Bradesco Saúde 005711 e Bradesco Operadora 421715 são identidades distintas. Não unificar pelo nome comercial. Conferir contrato, unidade, escopo consulta/terapia e versão antes de transmitir.
