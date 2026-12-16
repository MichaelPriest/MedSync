# Supabase runtime — TISS

> **Estado documental — 30/10/2026:** **Snapshot de runtime de 10/09/2026**; não constitui inventário atual das versões publicadas. Antes de comparar ambientes, consultar o Supabase do alvo e confrontar SHA, configuração JWT, migrations e logs reais. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/config.toml`, `.github/workflows/deploy-tiss-runtime.yml` e runtime efetivamente implantado.

Snapshot operacional atualizado em **2026-09-10** para o projeto Supabase `ocgewfyozlfrelrfpcer` (`SysConciliação`).

> Este documento não contém segredos. Credenciais, chaves, certificados e tokens não devem ser versionados.

## Evidência adicional — 16/12/2026

`processar-tiss-retorno`: revisão 68, versão interna 2026-12-16.5, JWT ativo, observada após deploy corretivo. Dois demonstrativos foram processados; a auditoria dos agregados não comprova aplicação individual dos recursos. As demais funções não foram reinventariadas nesta revisão. [Registro de dezembro](../ATUALIZACOES_20261216.md).

## Edge Functions observadas antes do deploy da PR 51

| Função | Versão observada | verify_jwt | Papel |
| --- | ---: | :---: | --- |
| `integracao-convenio` | 1 | sim | Integração genérica/legada de convênio |
| `processar-tiss-retorno` | 4 | sim | Processa XML TISS recebido e aplica efeitos na conciliação/glosa/recurso; aceita fluxo manual autenticado e chamada interna protegida pelo sync key |
| `integracao-tiss` | 15 | sim | API principal para configuração e operações TISS |
| `tiss-sync-worker` | 9 | não | Worker interno: consulta operadora, cria/encontra conciliação e chama automaticamente o mesmo processador financeiro; protegido por `x-medsync-sync-key` validada no banco |
| `integracao-orizon` | 4 | sim | Adapter/configuração operacional Orizon/Fature |
| `orizon-diagnostico` | 19 | sim | Diagnóstico temporário; não usar como API funcional de produção |
| `unimed-status-diagnostico` | 3 | sim | Diagnóstico temporário; não usar como API funcional de produção |

As versões acima são apenas uma fotografia anterior ao deploy desta PR. Cada publicação cria uma nova versão, portanto o estado definitivo deve ser conferido no Supabase depois de cada merge.

## Drift identificado em 2026-09-10

A PR 50 foi mergeada em `main` com mudanças em `integracao-tiss`, `processar-tiss-retorno` e arquivos `_shared`, porém o runtime das funções TISS ainda refletia deploys de 2026-09-06. O código da `main` estava mais novo que o runtime.

Também foi identificado que `supabase/config.toml` possuía `verify_jwt=false` global. Esse padrão era incompatível com a política de segurança do projeto: um deploy amplo poderia publicar APIs TISS de usuário sem a camada JWT esperada.

A PR 51 corrige os dois pontos:

- remove o default global de `verify_jwt=false`;
- declara explicitamente JWT nas APIs TISS protegidas;
- mantém `verify_jwt=false` somente no `tiss-sync-worker` dentro do núcleo TISS;
- adiciona teste de regressão para a configuração de autenticação;
- adiciona o workflow `.github/workflows/deploy-tiss-runtime.yml` para sincronizar o runtime depois de mudanças do núcleo TISS chegarem à `main`.

## Pipeline automático publicado

A cadeia operacional é:

1. `tiss-sync-worker` seleciona somente integrações `ativo=true` e `sincronizacao_automatica=true`;
2. consulta os demonstrativos/status configurados;
3. persiste o XML recebido em Storage privado e em `tiss_mensagens_recebidas`;
4. tenta localizar a conciliação por identificadores determinísticos;
5. quando necessário e seguro, cria a conciliação automaticamente a partir do retorno TISS;
6. se houver ambiguidade de unidade/prestador/protocolo/lote, não adivinha o vínculo e deixa a mensagem para revisão;
7. quando o vínculo é seguro, chama `processar-tiss-retorno` automaticamente;
8. o mesmo processador usado pelo fluxo manual aplica análise, pagamento, glosa e retorno de recurso;
9. a Conferência e Fechamento só pode concluir a conciliação quando não há diferença financeira nem recurso aberto.

O fluxo manual continua disponível e não depende do worker.

## Evidência real do WebService em 2026-09-10

### Unimed Seguradora ANS 000701

- integração DIRECT / PRODUCTION / TISS 4.03.00;
- `sincronizacao_automatica=true`;
- ciclo automático executado com status de sincronização `sucesso`;
- demonstrativo de análise recebido por WebService;
- protocolo/lote localizaram uma conciliação existente de forma determinística;
- mensagem ficou `processado` e o processador financeiro foi chamado;
- retorno observado sem glosa, portanto nenhum valor de glosa foi criado indevidamente.

Essa evidência confirma que o WebService já consegue **atualizar uma conciliação existente** quando o vínculo é seguro.

### Porto Seguro Seguro Saúde ANS 000582

- integração DIRECT / PRODUCTION / TISS 4.01.00;
- `sincronizacao_automatica=true`;
- ciclo automático executado com status de sincronização `sucesso`;
- respostas HTTP 200 de análise/pagamento chegaram sem protocolo/lote financeiro reconhecível no conteúdo observado;
- as mensagens ficaram sem vínculo financeiro automático e não alteraram conciliações.

Esse comportamento é intencional: HTTP 200 não é suficiente para autorizar mutação financeira. O retorno precisa conter identidade compatível com o tipo financeiro solicitado.

## Política de deploy das Edge Functions

1. O código-fonte versionado no GitHub é a referência de implementação.
2. Toda PR que altere o núcleo TISS passa pelo Quality Gate antes do merge.
3. Mudança em arquivo `_shared` exige redeploy de todas as Edge Functions TISS que podem importar esse código; não assumir que redeploy de uma única função atualiza as demais.
4. Após merge em `main`, o workflow `Deploy TISS Edge Runtime` publica sequencialmente:
   - `integracao-convenio`;
   - `integracao-tiss`;
   - `integracao-orizon`;
   - `processar-tiss-retorno`;
   - `tiss-sync-worker`.
5. `integracao-convenio`, `integracao-tiss`, `integracao-orizon` e `processar-tiss-retorno` devem permanecer com `verify_jwt=true`.
6. `tiss-sync-worker` é exceção intencional: `verify_jwt=false` porque usa autenticação interna `x-medsync-sync-key` validada no banco.
7. `processar-tiss-retorno` permanece `verify_jwt=true`; o worker o chama com credencial interna do Supabase mais a mesma sync key validada no banco. O fluxo manual continua exigindo usuário/perfil autorizado.
8. O workflow interrompe no primeiro erro e não deve ser considerado concluído parcialmente.
9. Depois de cada deploy, conferir a versão/data ativa no Supabase e observar ao menos um ciclo seguro de leitura antes de ampliar a sincronização automática.
10. Funções temporárias de diagnóstico devem ficar neutralizadas/desativadas após o uso e nunca conservar segredos hardcoded.

A implementação do workflow usa Supabase CLI com `--use-api`; somente o worker recebe `--no-verify-jwt` de forma explícita.

## Migrations TISS aplicadas

Migrations relacionadas ao pacote TISS atualmente registradas no projeto:

| Versão | Migration |
| --- | --- |
| `20260905014238` | `tiss_integration_multiversion_automation_fields` |
| `20260905014527` | `tiss_received_messages_queue` |
| `20260905014716` | `tiss_integration_provider_identity` |
| `20260905033255` | `tiss_webservice_core` |
| `20260905110652` | `finalize_tiss_integration` |
| `20260905175706` | `tiss_orizon_provider_foundation` |
| `20260905193624` | `tiss_multi_provider_identity` |
| `20260905200236` | `tiss_provider_roles_and_scope` |
| `20260905200409` | `tiss_provider_procedure_rules` |
| `20260905200702` | `tiss_bradesco_operadora_provider_rules` |
| `20260905200842` | `tiss_backfill_conciliacao_provider_from_guides` |
| `20260905204137` | `enforce_orizon_v402_homolog_wsdl_endpoints` |
| `20260905232357` | `tiss_direct_extended_endpoints` |
| `20260905232552` | `unimed_direct_endpoints_seed` |
| `20260906010825` | `conciliacao_manual_review_release` |
| `20260906013714` | `tiss_porto_direct_endpoints_seed` |

A migration Porto corresponde ao arquivo versionado `20260906013000_tiss_porto_direct_endpoints_seed.sql`; o Supabase atribuiu o timestamp operacional `20260906013714` ao aplicá-la.

As migrations de Storage privado/isolamento de anexos que dão suporte ao XML TISS também estão aplicadas:

- `20260905013841 private_anexos_storage_tenant_isolation`
- `20260905014820 private_anexos_allow_storage_path_only`
- `20260905023707 finalize_private_anexos`

## Estruturas relevantes

### `convenios_integracao`

Armazena, entre outros:

- provider/canal de integração (`DIRECT`, `ORIZON`);
- ambiente;
- versão TISS preferencial e versões aceitas;
- endpoints específicos;
- modo de autenticação;
- identificação do prestador e códigos por escopo;
- configuração de sincronização automática;
- tipos de retorno/demonstrativo habilitados.

Segredos podem existir nesta estrutura em colunas próprias, mas nunca devem ser selecionados em respostas sanitizadas nem documentados no GitHub.

### `tiss_mensagens_recebidas`

Fila idempotente por `tenant_id + hash_sha256` para XML recebido. Registra:

- origem;
- tipo de mensagem;
- versão TISS;
- protocolo/demonstrativo;
- caminho privado no Storage;
- estado de processamento;
- metadata técnica sanitizada;
- resultado do vínculo/criação automática e motivo de revisão quando aplicável.

### `conciliacoes`

Além do domínio financeiro, possui os campos legados `divergencia_*` e `liberacao_*`, agora usados pela tela `Conferência e Fechamento`. Os nomes físicos foram preservados por compatibilidade; os estados são internos do MedSync e não substituem os domínios de situação do TISS.

### Storage `anexos`

Os XMLs recebidos automaticamente são preservados em caminho privado por tenant. O banco guarda `storage_path`; URLs públicas não são usadas para estes arquivos.

## Estado operacional atual — snapshot 2026-09-10

- **Unimed Seguradora ANS 000701:** ativa, sincronização automática ligada, última sincronização observada com sucesso.
- **Porto Seguro Seguro Saúde ANS 000582:** ativa, sincronização automática ligada, última sincronização observada com sucesso; retornos sem identidade financeira continuam bloqueados para vínculo.
- **Bradesco Saúde Operadora ANS 421715:** integração ORIZON/HOMOLOG ativa, sincronização automática desligada.
- **Bradesco Saúde ANS 005711:** integração ORIZON/HOMOLOG inativa, sincronização automática desligada.
- **Mediservice ANS 333689:** inativa, sincronização automática desligada.
- **Omint ANS 359661:** inativa, sincronização automática desligada; último snapshot registrava erro antigo de sincronização.
- **Porto Seguros Itaú Saúde ANS 312126:** inativa, sincronização automática desligada.
- **PortoMed ANS 417491:** inativa, sincronização automática desligada.
- **Alice ANS 421928:** inativa, sincronização automática desligada.

Orizon/Fature mantém a particularidade observada de gzip no status de protocolo; o fallback deve continuar extremamente restrito ao fault `0x1F` e não ser generalizado para operações mutáveis.

Envio de documentos/imagens com requisitos de XMLDSIG/XAdES deve permanecer bloqueado até validação do assinador/certificado correspondente.

## Checklist antes de colocar cada convênio em operação automática

- [ ] Canal/versão/endpoints homologados para a operadora.
- [ ] Código do prestador resolvido por unidade/escopo quando houver múltiplas identidades.
- [ ] Credencial/autenticação configurada sem exposição de segredo.
- [ ] Consulta somente leitura validada com protocolo real.
- [ ] Demonstrativo de retorno validado.
- [ ] Tipo de demonstrativo de pagamento configurado quando aplicável.
- [ ] Fluxo de Conferência e Fechamento revisado pelos usuários responsáveis.
- [ ] Só então habilitar `sincronizacao_automatica` naquele convênio.

## Checklist da PR 51

- [x] Identificado drift entre `main` e runtime TISS.
- [x] Removido `verify_jwt=false` global de `supabase/config.toml`.
- [x] APIs TISS de usuário declaradas explicitamente com JWT.
- [x] Worker TISS mantido como exceção explícita com autenticação interna.
- [x] Adicionado teste de regressão da configuração de autenticação.
- [x] Adicionado workflow de deploy TISS pós-merge em `main`.
- [x] Documentado o estado real observado da sincronização automática.
- [ ] Quality Gate da PR 51 verde.
- [ ] Preview validado quando houver build disponível.
- [ ] Após merge, confirmar novas versões das Edge Functions no Supabase e observar o primeiro ciclo automático.