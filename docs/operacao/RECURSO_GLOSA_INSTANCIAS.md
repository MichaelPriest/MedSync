# Recurso de glosa, réplica e tréplica — especificação funcional e técnica

**Data:** 30/10/2026  
**Situação:** implementação inicial em branch `feature/recurso-replica-treplica-mvp` (PR #206), **sem implantação no banco nem liberação de envio eletrônico**. A especificação completa continua parcialmente pendente.  
**Escopo:** Conciliação pós-faturamento e Clínica ambulatorial, compartilhando a origem oficial de dados (`glosas`, `recursos`, `guias_tiss` e `conciliacoes`).

## Princípio

Tratar a contestação da mesma glosa como **um único caso administrativo** com até três instâncias configuráveis, sem duplicar a glosa, o recurso original ou a receita:

1. **Recurso de glosa (1ª instância):** contestação da glosa original.
2. **Réplica (2ª instância):** contestação do valor total/parcialmente indeferido na 1ª instância.
3. **Tréplica (3ª instância):** contestação do valor total/parcialmente indeferido na 2ª instância.

Não abrir automaticamente a 4ª instância. Réplica/tréplica são **classificações internas**, não novos tipos de transação definidos pelo XSD. Não adicionar elementos `replica`, `treplica` ou `numeroInstancia` ao XML TISS.

## TISS e autorização de envio

- Referência ANS: Padrão TISS setembro/2026 (componente organizacional 202609, conteúdo e estrutura 202511 e componente de comunicação conforme versão e operação acordadas): https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss/padrao-tiss-setembro-2026
- O intercâmbio eletrônico de **recurso de glosa** deve usar as mensagens, estruturas e validação XSD da versão efetivamente suportada por cada integração (por exemplo, `RECURSO_GLOSA` quando cabível), **não presumir** que a aceitação dessa mensagem autorize uma reapresentação de recurso indeferido.
- A existência de segunda/terceira instância, prazo, identificação do protocolo anterior e canal (WebService, portal, e-mail autorizado, formalização manual) dependem de contrato, regulamento e validação individual da operadora.
- Quando não houver canal eletrônico homologado para réplica/tréplica, permitir **dossiê de contestação e registro de protocolo externo**, sem marcar como enviado por TISS.
- A referência ao protocolo anterior e a relação entre instâncias são obrigatórias no banco; no XML usar **somente** os campos previstos no XSD e semanticamente aceitos para aquela mensagem. Não sobrescrever o protocolo da cobrança original com o protocolo da contestação anterior sem confirmação da operadora.
- Reaproveitar `supabase/functions/_shared/tissResourceRequest.ts`, `tissResourceData.ts`, `tissResourceReturn.ts` e `tissResourceApplication.ts` mediante adaptação específica para instâncias; **não** reenviar a linha original de `recursos` marcada como indeferida/protocolada. A proteção de `src/utils/recursoEnvioTiss.js` permanece válida.

## Elegibilidade e controles

- Réplica: recurso original com resposta registrada e saldo indeferido **maior que zero**, sem aceitação definitiva da glosa e sem outra réplica ativa para o mesmo item/valor.
- Tréplica: réplica com resposta registrada e saldo indeferido **maior que zero**, sem aceitação definitiva e sem outra tréplica ativa para o mesmo item/valor.
- Cada etapa exige aprovação do canal e prazo aplicável configurados **por convênio, unidade/prestador e instância**; não presumir um número universal de dias.
- Se falta data de ciência, protocolo originário, associação inequívoca de guia/procedimento/código de glosa ou prova de resposta, classificar como **pendente de conferência** e impedir envio.
- Recurso de mesmo valor ou mesma linha não pode gerar envios concorrentes nem ser protocolado duas vezes por retry. Usar chave de idempotência por tenant, instância, item e operação.
- Se já houver pagamento, acordo, glosa aceita ou perda administrativa final que limite o saldo recuperável, ajustar/bloquear a elegibilidade respeitando a trilha de auditoria.
- Importar respostas por protocolo específico daquela instância; retorno ambíguo bloqueia aplicação financeira até revisão humana. Preservar XML original, hash, origem, horário, usuário, anexos e vínculo de tenant.
- Não alterar estados/valores de uma instância anterior ao registrar a seguinte, exceto projeções derivadas e auditáveis.

## Dados propostos (novas tabelas, após validação do schema existente)

**`recurso_instancias`**: `id`, `tenant_id`, `conciliacao_id`, `glosa_id`, `recurso_original_id`, `instancia` (1/2/3), `instancia_anterior_id`, `convenio_id`, `unidade_id`, `protocolo_cobranca_origem`, `protocolo_instancia_anterior`, `protocolo_instancia_atual`, `canal`, `status`, `data_ciencia`, `prazo_limite`, `data_protocolo`, `data_resposta`, `xml_hash`, `metadata`, timestamps e autor das mudanças. A instância 1 pode ser vinculada aos registros legados sem regravar valores históricos.

**`recurso_instancia_itens`**: `id`, `tenant_id`, `instancia_id`, `item_origem_id`, `guia_tiss_id`, `sequencial_item`, `codigo_procedimento`, `codigo_glosa`, `valor_indeferido_anterior`, `valor_contestado`, `valor_deferido`, `valor_indeferido`, `justificativa`, `parecer_operadora` e vínculo a evidências.

**`recurso_instancia_eventos`**: eventos append-only para criação, edição, envio, erro, protocolo, resposta, revisão de prazo e cancelamento, com identidade do usuário e origem automática/manual.

**Anexos** em Storage privado com controle por tenant, vinculados por relacionamento; não gravar PDF/imagens em coluna pública, não expor URLs permanentes.

Os nomes definitivos das colunas, FKs e migração devem ser conciliados com o schema real e com as permissões já existentes. Ativar RLS com regras de tenant/papel, não confiar somente no cliente.

## Situações de cada instância

`rascunho`, `pendente_validacao`, `apto_envio`, `enviado`, `protocolado`, `em_analise`, `deferido`, `parcialmente_deferido`, `indeferido`, `cancelado`, `encerrado`, `falha_envio`. Decisões têm origem, data e evidência. Recusa de protocolo não equivale a indeferimento de mérito.

## Interface

- Central de Glosas e Recursos: filtros **1ª instância / Réplica / Tréplica**, elegíveis, fora do prazo e resposta pendente.
- Ação **Recorrer do indeferimento** no recurso original (habilita réplica quando elegível).
- Ação **Apresentar tréplica** na réplica indeferida (habilita somente quando elegível).
- Página única do caso com timeline das três instâncias, saldos por item, protocolos, prazos, justificativas, documentos, prévia XML, validação XSD, envio/geração de dossiê e retorno.
- Mostrar motivo de bloqueio: prazo vencido, saldo zero, item ambíguo, protocolo ausente, terceira instância não permitida, etc.
- Reutilizar módulo tanto na Conciliação quanto na Clínica; sem cópias divergentes de dados financeiros.

## Regra financeira (exemplo apenas)

Glosa/recurso original = R$ 1.000,00.  
1ª instância: R$ 300 deferidos e R$ 700 indeferidos.  
Réplica: questiona R$ 700; R$ 400 deferidos e R$ 300 indeferidos.  
Tréplica: questiona R$ 300; R$ 200 deferidos e R$ 100 indeferidos.

**Resultado administrativo consolidado da glosa:** R$ 900 deferidos nas três instâncias; R$ 100 indeferidos remanescentes. **Não** somar os valores reapresentados como novas glosas ou novos recursos originais. Deferimento administrativo não é pagamento: manter o indicador de caixa vinculado ao recebimento financeiro efetivamente identificado.

No agregado por item usar a **última decisão aplicável ao saldo residual** sem somar as decisões de indeferimento transitórias como perdas definitivas. Valores originalmente deferidos não voltam à base da réplica/tréplica. Valores requeridos em cada instância nunca podem exceder o indeferimento elegível da anterior, já descontados ajustes ou recebimentos.

## Critérios de aceitação mínimos

1. Recurso original indeferido permite iniciar réplica apenas se operadora, prazo e saldo permitirem.
2. Réplica indeferida permite iniciar tréplica sob as mesmas verificações.
3. Réplica deferida integralmente não permite tréplica.
4. Duas réplicas/tréplicas para o mesmo item e saldo são bloqueadas (incluindo dupla submissão concorrente).
5. Mudança de tenant/unidade/prestador sem vínculo autorizado não expõe dados nem permite envio.
6. Erro de validação XSD bloqueia transmissão eletrônica; protocolo do recurso anterior nunca é enviado em campo semanticamente incorreto.
7. Retorno de operadora de uma instância não sobrescreve a decisão histórica da outra; retorno sem correspondência inequívoca fica em pendência.
8. Totais financeiros distinguem glosa original, valor reapresentado, deferimentos sucessivos, saldo administrativo e recebimentos efetivos.
9. Testes automatizados exercitam indeferimento total, parcial, zero, prazo vencido, canais diferentes, retry, duplicidade, resposta fora de ordem e arquivo original.
10. Antes de liberar produção: migração, RLS, testes com contas fictícias e homologação da operadora/canal por versão.

## Estado de implementação

**PR #206 — MVP ampliado em revisão:** cria `recurso_instancias` (uma contestação por recurso original e etapa), `recurso_instancia_eventos` (auditoria), elegibilidade/consolidação, tela e rotas protegidas. Permite rascunho e lançamento **manual** de protocolo e resposta apenas para administradores. A alteração só entra em operação após revisão, migração, testes de segurança, configuração de operador e validação operacional. **Ainda faltam:** importação de retorno TISS por instância, automação de WebService, prazos por operadora, armazenamento de anexos e dossiê, conciliação integrada de deferimentos sucessivos nos relatórios existentes e homologação com as operadoras. A migração não foi aplicada; os dados históricos de recursos e glosas não foram alterados.


### Iteração adicional: regras contratuais e dossiê privado

- `recurso_instancia_regras`: configuração específica por organização, convênio, unidade (ou regra geral) e instância 2/3. Regra por unidade prevalece mesmo quando **bloqueada**; sem autorização expressa, o banco rejeita registrar novo protocolo.
- O administrador deve cadastrar prazo (atualmente **dias corridos**, sem regras de dias úteis/feriados), canal (`portal`/`manual`), status de permissão e cláusula/observações no menu **Regras por operadora**.
- Na protocolização informa-se a **data da ciência** do indeferimento anterior e o protocolo externo com data. O banco fixa `regra_id` e `prazo_limite` (snapshot) e bloqueia prazo vencido, ciência anterior à decisão existente, canal incompatível e datas futuras.
- `recurso-instancias`: bucket privado exclusivo no Supabase Storage para PDFs/JPEGs/PNGs (10 MB cada); prefixo `<tenant_id>/<instancia_id>/<uuid>.<ext>`; sem nome do paciente no caminho. Acesso de leitura exige usuário ativo do tenant; upload somente administrador enquanto `rascunho`; sem UPDATE/DELETE pelo cliente. Visualização por URL assinada por 180 segundos.
- Telas e links: `/conciliacao/recursos/instancias`, `/clinica/recursos/instancias`, `/conciliacao/recursos/regras`, `/clinica/recursos/regras`.
- Extensões na PR: `tests/prazoRecursoInstancias.test.mjs`, `tests/recursoInstanciasSql.test.mjs`. As verificações SQL nesses arquivos são **estáticas**; não substituem aplicar migração e exercitar RLS, Storage e prazos em homologação.
- Limites que permanecem: sem envio automático de réplica/tréplica via TISS; sem importação automática do retorno desta instância; sem prazos em dias úteis; sem dedução automática de recebimentos; sem revisão de exceções contratuais; não há confirmação de que qualquer operadora tenha autorizado 2ª ou 3ª instância.

**Aviso de produção:** migrações **não executadas** no Supabase, bucket não criado, nenhum envio realizado; alterações disponíveis somente no código da branch da PR.

### Dossiê administrativo em PDF (PR #206)

- A tela de Réplica/Tréplica permite **Exportar dossiê PDF** por recurso com instâncias cadastradas.
- O relatório é produzido no navegador com `jspdf`, sem subir dados sensíveis a um serviço externo. Inclui: identificação do recurso original, glosa, guia, sequência de protocolos, datas, ciência e prazo contratual, valores da instância, justificativas, pareceres, deferimento administrativo acumulado e saldo indeferido residual.
- Os arquivos de evidência não são incorporados ao PDF; o relatório apresenta o **índice** das evidências no Storage privado. Deve-se anexar os PDFs/JPGs/PNGs separadamente no canal autorizado, com conferência do responsável.
- Dossiê contém aviso expresso: não é recibo, XML TISS, aceitação ou prova de envio. A emissão local não altera o banco e não registra um envio.
- `tests/recursoInstanciaDossie.test.mjs` verifica protocolos de cada instância, o índice de comprovantes e a consolidação sem dupla contagem.

### Pré-checagem dos dados TISS (sem transmissão)

- Em cada réplica/tréplica há o botão **Pré-checagem TISS** que verifica presença dos identificadores essenciais: protocolo original da cobrança/glosa, protocolo anterior da instância, guia prestador, guia operadora, lote, data do procedimento, tabela/procedimento, código de glosa, justificativa e valor.
- O sistema recupera metadados da glosa/recurso e guia oficial `guias_tiss`. Campos sem origem confiável são marcados como **ausentes**, em vez de inventar valores ou misturar protocolos.
- O relatório aponta explicitamente que é **checagem documental**; ainda falta validar XSD, versão, prestador, operadora e autorização contratual. Não envia, não importa e não registra XML.
- Testes novos: `tests/recursoInstanciaTissPreflight.test.mjs`, além do dossiê PDF.

### Trava de glosas aceitas

- A consulta de status vigente de `glosas` inclui o estado `aceito`; qualquer glosa nesse estado, ou com `data_aceite` preenchida, **bloqueia criação de réplica/tréplica** e a passagem de rascunho para protocolo, mesmo que um recurso anterior permaneça com status `indeferido`.
- A trava existe tanto na interface quanto no trigger PostgreSQL, para evitar que um cliente ignore as validações do navegador.
