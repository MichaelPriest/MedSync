# Descoberta de lotes ausentes no MedSync

## Objetivo

A sincronização TISS não pode assumir que todos os lotes existentes no portal da operadora já foram cadastrados no MedSync. O fluxo precisa distinguir duas tarefas:

1. **atualização de lotes conhecidos**, quando o MedSync já possui protocolo/lote;
2. **descoberta de lotes desconhecidos**, quando o lote existe na operadora mas ainda não existe no banco local.

Nenhuma dessas tarefas autoriza materializar pagamento por inferência. Valor pago continua dependendo exclusivamente de demonstrativo de pagamento válido.

## Limite do TISS padrão

Os WebServices padrão TISS oferecem envio de lote, consulta de status por protocolo e solicitação de demonstrativos. Eles não oferecem uma operação genérica para enumerar todos os lotes abertos do portal de uma operadora.

Consequências:

- análise de conta depende de protocolo conhecido;
- status de protocolo depende de protocolo conhecido;
- demonstrativo de pagamento por competência pode revelar lotes que já chegaram à etapa de pagamento;
- lote aberto/ainda não pago pode continuar invisível ao TISS padrão e exigir API ou integração específica do portal da operadora.

## Diagnóstico seguro

A Edge Function `tiss-lot-discovery` executa uma sondagem de **demonstrativo de pagamento por competência** e compara somente os identificadores retornados (protocolo/lote) com `conciliacoes`.

Garantias:

- `verify_jwt=true`;
- acesso restrito ao tenant e papel administrativo;
- não persiste XML de retorno;
- não chama o processador financeiro;
- não cria conciliação;
- não atualiza pagamento/glosa/recurso;
- não devolve XML bruto nem credenciais;
- retorna apenas metadados técnicos e identificadores de lote/protocolo necessários ao diagnóstico.

O Laboratório TISS em **Configurações > Integração** expõe esse teste por operadora e competência.

## Unimed Seguradora — ANS 000701

Evidência observada em produção em 11/09/2026, sem alteração financeira:

- sincronização automática estava ativa;
- o worker já sondou a competência `2026-09` via demonstrativo de pagamento;
- a chamada retornou HTTP `500` e não apresentou protocolo/lote financeiro reconhecível;
- nenhuma conciliação nova foi criada a partir dessa sondagem;
- a etapa de análise de conta continuou processando o protocolo já conhecido `1148441958` / lote `68733`;
- portanto, o lote de competência 09 existente no portal mas ainda ausente no MedSync **não estava sendo descoberto automaticamente pelo fluxo atual**.

Essa evidência não prova que o lote do portal esteja pago ou disponível em demonstrativo. O próximo nível de integração, caso o diagnóstico por competência continue sem expor o lote, é identificar uma API/serviço específico do Top Saúde que enumere lotes do prestador. Não devem ser adivinhados endpoints nem reutilizadas credenciais de portal sem comprovação do contrato.
