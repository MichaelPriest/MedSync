# MedSync — Integração TISS pós-faturamento

## Checkpoint — 21/12/2026

A matriz offline de pré-homologação clínica (#243) está na main; pré-requisitos de monitoramento (#244) ainda em PR aberta. Consulte [standby](../STANDBY_20261221.md). O novo Diagnósticos deverá reutilizar o motor TISS para convênios; particular e SUS manterão fluxos próprios, sem transmissão nesta fase.

Este diretório documenta a camada TISS da **Conciliação pós-faturamento**. Nesse domínio, o ciclo começa depois que o faturamento externo apresentou lote e protocolo. O mesmo repositório também contém o produto **Clínica Ambulatorial**, que organiza guias e lotes TISS assistenciais próprios. Os dois fluxos não devem ser confundidos nem duplicar efeitos financeiros.

## Fluxos suportados

### Manual

O fluxo manual permanece disponível para criação/importação de conciliação, registro de recebimentos, glosas, recursos, anexos, conferência e fechamento.

### Automático por WebService TISS

Quando habilitado por convênio, o pipeline operacional é:

`faturamento externo → lote/protocolo → webservice da operadora → retorno TISS → localizar/criar conciliação → análise de conta → pagamento → glosa → recurso → retorno do recurso → conciliação final`

O mesmo domínio financeiro é usado pelo caminho manual e pelo automático. A automação não mantém uma segunda regra de cálculo.

## Ordem obrigatória de atualização do lote

1. **Lote apresentado:** nasce no faturamento externo e entra no MedSync com identidade determinística.
2. **Protocolo:** a situação pode ser consultada sem alterar valores financeiros.
3. **Análise de conta:** o demonstrativo materializa ou atualiza `guias_tiss`, registra valores informado/processado/liberado e cria glosas vinculadas à guia quando o retorno fornece essa identidade.
4. **Pagamento:** somente o demonstrativo de pagamento pode aumentar `valor_pago` e registrar a data efetiva do recebimento. Status técnico ou análise nunca viram pagamento por inferência.
5. **Glosa e recurso:** recursos avançam depois da glosa correspondente e seus retornos atualizam o histórico vinculado.
6. **Conferência e fechamento:** ocorre apenas depois do recebimento, sem diferença financeira pendente e sem recurso aberto.

Cada estágio é idempotente. Reemissões do mesmo conteúdo financeiro são deduplicadas semanticamente, mesmo quando a operadora gera outro número técnico de demonstrativo. Respostas vazias ou ambíguas permanecem na Caixa de Retornos TISS sem mutação financeira.

## Regra de segurança para criação/vínculo automático

A conciliação só é criada ou vinculada automaticamente quando o MedSync consegue determinar de forma segura:

- tenant;
- convênio;
- unidade;
- código/identidade do prestador quando necessário;
- protocolo e/ou lote;
- competência ou data segura para inferi-la.

Se houver duas conciliações possíveis, mais de uma unidade possível, ausência de identidade do prestador ou outro conflito de vínculo, o sistema **não escolhe por aproximação**. A mensagem fica na fila de Retornos TISS para revisão.

## Aplicação do demonstrativo de análise

O `processar-tiss-retorno` usa o normalizador compartilhado para extrair o resumo e as guias. Na aplicação:

- a guia é localizada pelos números da guia do prestador e/ou da operadora;
- se já existir na conciliação, seus valores de análise são atualizados;
- se não existir, é criada em `guias_tiss` com vínculo de tenant, unidade, convênio e conciliação;
- glosas por item carregam os números da guia e recebem `guia_tiss_id` quando o vínculo é único;
- `valor_glosa` da conciliação reflete o demonstrativo atual, sem somar reemissões equivalentes;
- `metadata.resumo_analise_tiss` mantém os valores informado, processado, liberado e glosado para auditoria;
- `valor_pago` não é alterado neste estágio.

Consulte `CONCILIATION_APPLICATION.md` para os detalhes do contrato de atualização.

## Sincronização de pagamento

O `tiss-sync-worker` não consulta mais somente o mês corrente. Para cada convênio ele identifica conciliações ainda não integralmente recebidas e deriva a competência de pagamento, priorizando `data_pagamento` e usando `data_competencia` como fallback. A consulta é agrupada por código do prestador e limitada a poucas competências pendentes por ciclo.

Quando não existe conciliação pendente com competência identificável, o comportamento de compatibilidade consulta a competência corrente uma única vez por identidade de prestador.

## Conferência e Fechamento

`Conferência e Fechamento` é o controle interno de encerramento. Uma conta sem recebimento ainda não é divergência; depois do recebimento, o MedSync confere pagamento, retenções e glosa, direciona diferenças para ajuste e bloqueia o fechamento enquanto houver recurso em aberto.

Esses estados **não são códigos TISS da ANS**. Já `Retornos TISS` é a caixa técnica/auditável de mensagens recebidas da operadora, incluindo erros de processamento, XML sem vínculo e ambiguidades de integração.

## Versões TISS tratadas

- `3.05.00`
- `4.00.00`
- `4.00.01`
- `4.01.00`
- `4.02.00`
- `4.03.00`

A versão é configurada por convênio/operadora. Não se presume que toda operadora aceite a versão mais nova suportada pelo MedSync.

## Domínios de demonstrativos

Os tipos seguem a Tabela 53 do padrão TISS:

- `1` — Demonstrativo de pagamento;
- `2` — Demonstrativo de análise de conta;
- `3` — Demonstrativo de pagamento odontológico.

Tipos internos usados na fila:

- `DEMONSTRATIVO_ANALISE_CONTA`
- `DEMONSTRATIVO_PAGAMENTO`
- `DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO`
- `SITUACAO_DEMONSTRATIVO_RETORNO`
- `RETORNO_RECURSO_GLOSA`
- `STATUS_RECURSO_GLOSA`

## Pipeline técnico

### Entrada e persistência

1. O XML é identificado e recebe SHA-256.
2. A fila `tiss_mensagens_recebidas` impede duplicidade por tenant/hash.
3. O XML original é preservado no Storage privado `anexos`.
4. O banco guarda referência, hash e metadata sanitizada; não publica URL do XML.

### Vínculo/criação

`tissAutoConciliation.ts` tenta localizar uma conciliação existente por identificadores determinísticos. Se não houver uma e o vínculo de unidade/prestador for seguro, cria uma nova conciliação com metadata de origem `webservice_tiss`.

### Aplicação financeira

`processar-tiss-retorno` é o processador para:

- análise de conta, materialização das guias e criação de glosas;
- pagamento e pagamento odontológico;
- histórico de pagamentos e idempotência semântica;
- situação de demonstrativo sem mutação financeira indevida;
- retorno/status de recurso e atualização dos totais de recurso.

No fluxo automático o worker chama esse mesmo processador depois da persistência. Se o vínculo automático tiver pendência de revisão, a mutação financeira não é executada.

## Tela Configuração do WebService

`Configurações > Integração` organiza operadora/canal, endpoints, identificação do prestador, autenticação, padrão/sincronização e diagnóstico. Ações de salvar, testar, carregar certificado e falhas operacionais usam SweetAlert2. Alterações não salvas bloqueiam o teste para evitar validar configuração diferente da persistida no backend.

O teste de protocolo é de diagnóstico: ele não lança pagamento. Se o status técnico indicar pagamento efetuado, o valor financeiro só é atualizado quando o demonstrativo de pagamento for recebido e aplicado.

## Orizon/Fature — ambiente, gzip e certificado cliente

Para integrações `ORIZON`, os endpoints oficiais são derivados de **versão TISS + ambiente** em tempo de execução. Um endereço oficial Orizon salvo anteriormente não pode manter o worker em HOMOLOG depois que a integração estiver marcada como PRODUCTION, nem o inverso. Endpoints externos/proxy explicitamente configurados continuam sendo preservados.

Os manuais Orizon 4.02/4.03 exigem `Content-Encoding: gzip` nas mensagens e certificado digital cliente para estabelecer a conexão segura. O certificado deve estar previamente cadastrado na Orizon, incluindo o número de série. Login Web Services e Chave de Transmissão continuam compondo a autenticação TISS; o certificado protege/autentica a camada TLS.

Por segurança operacional, a coleta automática Orizon fica suspensa com status `aguardando_configuracao` enquanto não houver certificado cliente cadastrado no MedSync. Isso evita ciclos repetidos de `connection reset by peer` e deixa explícito que o bloqueio é de configuração TLS, não de conteúdo financeiro.

## Restauração de rota no frontend

As rotas protegidas aguardam sessão, tenant e entitlements antes de avaliar permissão. Existe um intervalo de renderização em que o perfil já pode estar disponível e o `TenantProvider` ainda não iniciou o carregamento; esse estado deve ser tratado como **restauração**, não como acesso negado. Assim, atualizar/F5 preserva a URL atual em vez de redirecionar transitoriamente para `/dashboard`.

## Segurança

- Segredos nunca são gravados em GitHub, documentação, logs sanitizados ou metadata funcional.
- APIs de usuário/admin permanecem com `verify_jwt=true`.
- `tiss-sync-worker` e `tiss-orizon-smoke` usam `verify_jwt=false` somente porque exigem `x-medsync-sync-key`, validada por RPC no banco.
- `processar-tiss-retorno` permanece `verify_jwt=true`; a chamada interna do worker usa credencial de serviço e a sync key validada.
- `supabase/config.toml` não pode definir `verify_jwt=false` globalmente.
- Endpoints SOAP operacionais não devem usar `?wsdl` ou páginas `?op=...`.
- Testes de WebService são somente leitura ou explicitamente marcados como teste; não aplicam financeiro.

## Operadoras documentadas

- Unimed Seguradora — canal DIRECT, TISS 4.03.00, com retorno real de análise para protocolo existente;
- Bradesco/Orizon e demais canais Orizon configurados — adapter 4.02/4.03;
- Porto Seguro Saúde / Porto Seguros Itaú Saúde / PortoMed — canal DIRECT, endpoints TISS 4.01.00; ativação varia por convênio e depende de homologação individual.

Consulte também:

- `CONCILIATION_APPLICATION.md`
- `OPERADORAS.md`
- `PORTO.md`
- `SUPABASE_RUNTIME.md`
- `ORIZON_SMOKE_TEST.md`
- `orizon-wsdl-v40200-notes.md`

## Estado do runtime

O código-fonte em `main` é a referência. Snapshot observado em **2026-09-10 após a PR 53 e antes da PR 54**:

- `integracao-convenio` v3 / `verify_jwt=true`;
- `processar-tiss-retorno` v6 / `verify_jwt=true`;
- `integracao-tiss` v17 / `verify_jwt=true`;
- `tiss-sync-worker` v11 / `verify_jwt=false`;
- `integracao-orizon` v6 / `verify_jwt=true`;
- `tiss-orizon-smoke` v1 / `verify_jwt=false` com autenticação interna própria.

Esses números são apenas fotografia operacional e aumentam a cada deploy.

### Caso de regressão observado — Unimed Seguradora ANS 000701

O protocolo `1148441958` possuía conciliação com `valor_cobrado=275,00`, pagamento previsto em `2026-08-20` e `valor_pago=0`. O WebService retornava demonstrativos de análise TISS 4.03.00 com `valor_liberado=275,00` e uma guia, mas a versão anterior do processador registrava apenas metadata/demonstrativo importado; não materializava `guias_tiss`. Além disso, o worker solicitava pagamento apenas da competência corrente (`2026-09`), deixando de consultar a competência de agosto ainda pendente.

A PR 54 corrige os dois pontos sem transformar análise em pagamento e adiciona regressão automatizada.

## Deploy do runtime TISS

1. Toda mudança do núcleo TISS passa pelo Quality Gate da PR.
2. Após merge em `main`, `Deploy TISS Edge Runtime` publica as funções do núcleo sequencialmente.
3. APIs de usuário/admin permanecem com JWT obrigatório.
4. Funções internas sem JWT precisam autenticação própria documentada.
5. Se qualquer deploy falhar, o job interrompe imediatamente.
6. Depois do deploy, validar a versão/data ativa e executar um ciclo seguro antes de ampliar ativação por convênio.

## Rollout

A ativação é **por convênio** e depende de `sincronizacao_automatica=true` somente depois de validar identidade, credencial, endpoint, **certificado cliente quando exigido pelo canal**, e uma operação segura de leitura.

Para preservar a cota da Vercel, correções, testes e documentação são consolidados em pacotes antes de cada Preview. O deploy das Edge Functions no Supabase ocorre somente depois do merge do pacote aprovado em `main`.


## Matriz de retornos e segurança financeira (revisão 10/12/2026)

O XSD 4.03.00 da ANS define as respostas da operadora em `operadoraPrestador`. O processador classifica o conteúdo pelo elemento efetivamente recebido, e não apenas pelo nome do arquivo ou pelo protocolo:

| Família de mensagem | Elementos TISS | Efeito permitido |
|---|---|---|
| Análise de conta | `demonstrativoAnaliseConta` | Atualiza análise, guias e glosas explícitas quando a situação permite concluir a análise |
| Pagamento médico | `demonstrativoPagamento` | Registra movimentos financeiros e data de pagamento |
| Pagamento odontológico | `demonstrativoPagamentoOdonto` | Registra movimentos odontológicos |
| Situação de demonstrativo | `situacaoDemonstrativoRetorno` | Somente histórico/metadata |
| Situação de protocolo | `situacaoProtocolo` / `situacaoDoProtocolo` | Somente acompanhamento operacional |
| Retorno de recurso | `respostaRecursoGlosa` com `reciboGlosa` ou `reciboGlosaOdonto` | Atualiza decisão de recurso quando o retorno identifica guia/item |
| Status de recurso | `reciboGlosaStatus` | Somente status operacional; não significa deferimento ou indeferimento |
| Recibos operacionais | `recebimentoLote`, `recebimentoAnexo`, `recebimentoRecursoGlosa`, `reciboCancelaGuia`, `reciboComunicacao`, `recebimentoDocumentos`, `respostaElegibilidade`, `autorizacaoServicos`, `situacaoAutorizacao` | Somente protocolo, recibo e auditoria |
| Erro de negócio | `mensagemErro` | Registra código/mensagem; nenhuma mutação financeira |

Uma solicitação enviada pelo prestador, como `recursoGlosa`, não é confundida com a resposta da operadora. Um recibo de recebimento de recurso também não é confundido com o resultado do recurso.

### Regras para glosa

- O domínio de situação do protocolo é preservado por grupo/protocolo e por guia.
- Situações `1` (Recebido), `2` (Em análise), `7` (Não localizado), `8` (Aguardando informação complementar), `9` (Cancelado) e `10` (Bloqueio judicial) não autorizam materialização financeira de glosa.
- Situações finais `3`, `4`, `5` e `6` podem encerrar a análise, mas o código `6` não lança pagamento.
- O valor de glosa não é calculado pela diferença entre informado e liberado. Só é considerado o valor de glosa explicitamente informado no XML.
- A origem do motivo é preservada a partir de `GlosaProtocolo`, `motivoGlosaGuia` ou `detalhesGuia/relacaoGlosa`.
- Sem motivo/código ou vínculo de guia/item suficiente, o total fica sinalizado para revisão e não é criado item genérico de recurso.
- Se os totais do protocolo, das guias, dos itens ou do demonstrativo global divergirem, a aplicação da glosa é bloqueada até revisão; o valor informado pela operadora fica preservado separadamente para auditoria.
- Em XML com vários protocolos, a situação de cada `dadosProtocolo` é aplicada ao próprio grupo; o status do primeiro grupo não é reutilizado nos demais.

### Validação de versão

A entrada financeira passa pelo XSD oficial empacotado no runtime antes de qualquer aplicação. O código atual incorpora XSDs oficiais próprios de TISS `4.01.00`, `4.02.00` e `4.03.00`. As versões `3.05.00`, `4.00.00` e `4.00.01` continuam reconhecidas pelo normalizador de compatibilidade, mas não recebem aplicação financeira automática sem pacote XSD oficial no runtime. Nesses casos, a mensagem fica em erro/revisão, sem alteração financeira.

A versão de comunicação vigente publicada pela ANS em setembro de 2026 é `04.03.00`; o pacote vigente também publica os componentes de conteúdo/estrutura e comunicação separadamente. Antes de habilitar uma nova versão, devem ser atualizados o bundle XSD, os testes de todos os tipos de retorno e o registro de versão.

## Atualização de dezembro

Consulte [evidências de importação, retornos e desempenho](../ATUALIZACOES_20261216.md) e [catálogo clínico](CLINICA_WEBSERVICES.md). O catálogo e os schemas não substituem homologação individual por operadora.
