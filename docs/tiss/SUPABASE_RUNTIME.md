# Supabase runtime — TISS

Snapshot operacional atualizado em 2026-09-05 para o projeto Supabase `ocgewfyozlfrelrfpcer` (`SysConciliação`).

> Este documento não contém segredos. Credenciais, chaves, certificados e tokens não devem ser versionados.

## Edge Functions ativas

| Função | Versão | verify_jwt | Papel |
| --- | ---: | :---: | --- |
| `integracao-convenio` | 1 | sim | Integração genérica/legada de convênio |
| `processar-tiss-retorno` | 3 | sim | Processa XML TISS recebido e aplica efeitos na conciliação/glosa/recurso; aceita fluxo manual autenticado e chamada interna protegida pelo sync key |
| `integracao-tiss` | 9 | sim | API principal para configuração e operações TISS |
| `tiss-sync-worker` | 5 | não | Worker interno: consulta operadora, cria/encontra conciliação e chama automaticamente o mesmo processador financeiro; protegido por `x-medsync-sync-key` validada no banco |
| `integracao-orizon` | 2 | sim | Adapter/configuração operacional Orizon/Fature |
| `orizon-diagnostico` | 19 | sim | Diagnóstico temporário neutralizado/desativado logicamente; não usar como API de produção |
| `unimed-status-diagnostico` | 3 | sim | Diagnóstico temporário neutralizado/desativado logicamente; não usar como API de produção |

Outras funções do projeto, como billing/checkout e gestão de usuários, são fora do escopo do pacote TISS e não devem ser alteradas durante este trabalho.

## Pipeline automático atualmente publicado

O runtime já contém a cadeia completa, ainda controlada por opt-in por convênio:

1. `tiss-sync-worker` seleciona somente integrações `ativo=true` e `sincronizacao_automatica=true`;
2. consulta os demonstrativos/status configurados;
3. persiste o XML recebido em Storage privado e em `tiss_mensagens_recebidas`;
4. tenta localizar a conciliação por identificadores determinísticos;
5. quando necessário e seguro, cria a conciliação automaticamente a partir do retorno TISS;
6. se houver ambiguidade de unidade/prestador/protocolo/lote, não adivinha o vínculo e deixa a mensagem para revisão;
7. quando o vínculo é seguro, chama `processar-tiss-retorno` automaticamente;
8. o mesmo processador usado pelo fluxo manual aplica análise, pagamento, glosa e retorno de recurso.

O fluxo manual continua disponível e não depende do worker.

## Política de deploy das Edge Functions

1. O código-fonte versionado no GitHub é a referência de implementação.
2. Um deploy no Supabase cria uma nova versão da função; a versão ativa precisa ser registrada neste arquivo ou no changelog da PR.
3. Mudança em arquivo `_shared` exige revisar todas as Edge Functions que o importam; não assumir que um redeploy de uma única função atualiza as demais.
4. `verify_jwt` deve permanecer `true` para APIs de usuário/admin.
5. `tiss-sync-worker` é exceção intencional: `verify_jwt=false` porque usa autenticação interna `x-medsync-sync-key` validada no banco.
6. `processar-tiss-retorno` permanece `verify_jwt=true`; o worker o chama com credencial interna do Supabase mais a mesma sync key validada no banco. O fluxo manual continua exigindo usuário/perfil autorizado.
7. Funções temporárias de diagnóstico devem retornar `410`/desativado após o uso e nunca conservar segredos hardcoded.
8. Antes de merge para `main`, conferir que runtime e branch não divergiram em regras críticas de transporte/autenticação.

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

## Estado operacional atual

- O runtime do motor automático está publicado: `processar-tiss-retorno` v3 + `tiss-sync-worker` v5.
- **Todas as integrações atualmente cadastradas permanecem com `sincronizacao_automatica=false`.** Portanto, publicar o runtime não iniciou consultas automáticas às operadoras.
- Porto Seguro Saúde ANS `000582`, Porto Seguros Itaú Saúde ANS `312126` e PortoMed ANS `417491` estão pré-configuradas como `DIRECT / PRODUCTION / TISS 4.01.00`, porém `ativo=false` e `sincronizacao_automatica=false` até homologação de identidade/credencial.
- Os três convênios Porto possuem múltiplas unidades e ainda não têm código do prestador por unidade no snapshot atual; a criação automática deve continuar bloqueando vínculo ambíguo.
- Unimed Seguradora ANS `000701` está validada no canal DIRECT/produção/TISS 4.03.00 para consulta real de status de protocolo.
- Orizon/Fature possui particularidade observada de gzip no status de protocolo; o fallback deve continuar extremamente restrito ao fault `0x1F` e não ser generalizado para operações mutáveis.
- Envio de documentos/imagens com requisitos de XMLDSIG/XAdES deve permanecer bloqueado até validação do assinador/certificado correspondente.

## Checklist antes de colocar cada convênio em operação automática

- [ ] Canal/versão/endpoints homologados para a operadora.
- [ ] Código do prestador resolvido por unidade/escopo quando houver múltiplas identidades.
- [ ] Credencial/autenticação configurada sem exposição de segredo.
- [ ] Consulta somente leitura validada com protocolo real.
- [ ] Demonstrativo de retorno validado.
- [ ] Tipo de demonstrativo de pagamento configurado quando aplicável.
- [ ] Fluxo de divergência/liberação revisado pelos usuários responsáveis.
- [ ] Só então habilitar `sincronizacao_automatica` naquele convênio.

## Checklist antes de merge

- [x] Branch e migrations do GitHub correspondem ao schema aplicado para o pacote atual.
- [x] Runtime das Edge Functions críticas atualizado/documentado (`integracao-tiss` v9, `processar-tiss-retorno` v3, `tiss-sync-worker` v5).
- [x] Nenhum segredo foi adicionado ao repositório/logs.
- [x] Quality Gate #260 do HEAD funcional do motor automático ficou verde.
- [ ] Preview do HEAD final validado pelo usuário.
- [ ] `main` não recebe promoção sem autorização explícita.
