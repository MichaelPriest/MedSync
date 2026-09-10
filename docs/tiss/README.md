# MedSync — Integração TISS pós-faturamento

Este diretório documenta a camada TISS do MedSync. O MedSync **não executa o faturamento assistencial**: o ciclo começa depois que o faturamento externo gerou/apresentou lote e protocolo.

## Fluxos suportados

### Manual

O fluxo manual permanece disponível para criação/importação de conciliação, registro de recebimentos, glosas, recursos, anexos, conferência e fechamento.

### Automático por WebService TISS

Quando habilitado por convênio, o pipeline operacional é:

`faturamento externo → lote/protocolo → webservice da operadora → retorno TISS → localizar/criar conciliação → análise de conta → pagamento → glosa → recurso → retorno do recurso → conciliação final`

O mesmo processador financeiro é usado pelo caminho manual e pelo automático. A automação não mantém uma segunda regra de cálculo.

## Ordem obrigatória de atualização do lote

1. **Lote apresentado:** o lote nasce no faturamento externo e entra no MedSync com sua identidade tipada (por exemplo, PS, AMB, INT, EXA ou SADT).
2. **Protocolo:** a situação do protocolo é consultada sem alterar o financeiro.
3. **Análise de conta:** o demonstrativo atualiza guias analisadas, valores aprovados e glosas.
4. **Pagamento:** o demonstrativo de pagamento registra recebimentos, retenções e data efetiva.
5. **Glosa e recurso:** recursos só avançam depois da glosa correspondente e seus retornos atualizam o histórico vinculado.
6. **Conferência e fechamento:** ocorre apenas depois do recebimento, sem diferença financeira pendente e sem recurso aberto.

Cada estágio é idempotente. Um retorno repetido não duplica movimentos e um retorno posterior não pode apagar evidências válidas de um estágio anterior. A identidade do crédito de recurso tolera a reemissão do mesmo lote em formato legado (`250`) ou tipado (`AMB/250`) quando guia e data confirmam o mesmo movimento. Respostas vazias ou ambíguas permanecem na Caixa de Retornos TISS sem mutação financeira.

## Regra de segurança para criação automática

A conciliação só é criada ou vinculada automaticamente quando o MedSync consegue determinar de forma segura:

- tenant;
- convênio;
- unidade;
- código/identidade do prestador quando necessário;
- protocolo e/ou lote;
- competência ou data segura para inferi-la.

Se houver duas conciliações possíveis, mais de uma unidade possível, ausência de identidade do prestador ou outro conflito de vínculo, o sistema **não escolhe por aproximação**. A mensagem fica na fila de Retornos TISS para revisão.

## Conferência e Fechamento

`Conferência e Fechamento` é o controle interno de encerramento da conciliação. Uma conta sem recebimento ainda não é divergência; depois do recebimento, o MedSync confere pagamento, retenções e glosa, direciona diferenças para ajuste e bloqueia o fechamento enquanto houver recurso em aberto. Usuários autorizados podem concluir diretamente; os demais enviam para aprovação.

Esses estados **não são códigos TISS da ANS**.

Já `Retornos TISS` é a caixa técnica/auditável de mensagens recebidas da operadora, incluindo erros de processamento, XML sem vínculo e ambiguidades de integração.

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

### Entrada

Um retorno pode chegar por:

- solicitação manual feita pelo usuário;
- sincronização automática do `tiss-sync-worker`;
- upload/reprocessamento controlado quando aplicável.

### Persistência

1. O XML é identificado e recebe SHA-256.
2. A fila `tiss_mensagens_recebidas` impede duplicidade por tenant/hash.
3. O XML original é preservado no Storage privado `anexos`.
4. O banco guarda referência, hash e metadata sanitizada; não publica URL do XML.

### Vínculo/criação

`tissAutoConciliation.ts` tenta localizar uma conciliação existente por identificadores determinísticos. Se não houver uma e o vínculo de unidade/prestador for seguro, cria uma nova conciliação com metadata de origem `webservice_tiss`.

### Aplicação financeira

`processar-tiss-retorno` é o processador único para:

- análise de conta e criação de glosas;
- pagamento e pagamento odontológico;
- histórico de pagamentos e idempotência semântica;
- situação de demonstrativo sem mutação financeira indevida;
- retorno/status de recurso e atualização dos totais de recurso.

No fluxo automático o worker chama esse mesmo processador depois da persistência. Respostas de situação do demonstrativo passam pelo processador para registrar o histórico técnico antes de serem arquivadas. No fluxo manual, um retorno financeiro pendente permanece na visão **Ação necessária** até ser processado. Se o vínculo automático tiver pendência de revisão, a chamada financeira não é executada.

## Segurança

- Segredos nunca são gravados em GitHub, documentação, logs sanitizados ou metadata funcional.
- APIs de usuário/admin permanecem com `verify_jwt=true`.
- `tiss-sync-worker` usa `verify_jwt=false` somente porque exige `x-medsync-sync-key`, validada por RPC no banco.
- `processar-tiss-retorno` permanece `verify_jwt=true`; a chamada interna do worker usa credencial de serviço e a sync key validada.
- Endpoints SOAP operacionais não devem usar `?wsdl` ou páginas `?op=...`.
- Fallback sem gzip da Orizon é restrito ao fault específico observado no status de protocolo; não é regra geral.
- XMLDSIG/XAdES continua obrigatório onde a operadora/versão exigir assinatura digital; não liberar operação mutável sem assinador validado.

## Operadoras documentadas neste pacote

- Unimed Seguradora — canal DIRECT, TISS 4.03.00, com consulta real de status validada;
- Bradesco/Orizon e demais canais Orizon configurados — adapter 4.02/4.03;
- Porto Seguro Saúde / Porto Seguros Itaú Saúde / PortoMed — canal DIRECT, endpoints TISS 4.01.00 pré-configurados e ainda bloqueados para ativação até homologação de identidade/autenticação.

Consulte:

- `OPERADORAS.md`
- `PORTO.md`
- `SUPABASE_RUNTIME.md`
- `orizon-wsdl-v40200-notes.md`

## Estado do runtime

O motor automático está publicado no Supabase com:

- `integracao-tiss` v9 / `verify_jwt=true`;
- `processar-tiss-retorno` v3 / `verify_jwt=true`;
- `tiss-sync-worker` v5 / `verify_jwt=false`, protegido por chave interna validada no banco.

A publicação do motor **não o ativa automaticamente**. No snapshot operacional atual, todas as integrações permanecem com `sincronizacao_automatica=false`.

## Rollout

A ativação é **por convênio** e depende de `sincronizacao_automatica=true` somente depois de validar identidade, credencial, endpoint e uma operação segura de leitura.

Durante a validação da PR atual, todas as integrações permanecem com sincronização automática desligada e a `main` não deve ser atualizada sem autorização explícita após o Preview. Para preservar a cota da Vercel, correções, testes e documentação são consolidados em um único pacote antes de cada Preview.
