# Supabase runtime — TISS

Snapshot operacional registrado em 2026-09-05 para o projeto Supabase `ocgewfyozlfrelrfpcer` (`SysConciliação`).

> Este documento não contém segredos. Credenciais, chaves, certificados e tokens não devem ser versionados.

## Edge Functions ativas

| Função | Versão | verify_jwt | Papel |
| --- | ---: | :---: | --- |
| `integracao-convenio` | 1 | sim | Integração genérica/legada de convênio |
| `processar-tiss-retorno` | 1 | sim | Processa XML TISS recebido e aplica efeitos na conciliação/glosa/recurso |
| `integracao-tiss` | 8 | sim | API principal para configuração e operações TISS |
| `tiss-sync-worker` | 3 | não | Worker interno de sincronização automática; autenticação é feita por chave interna própria |
| `integracao-orizon` | 2 | sim | Adapter/configuração operacional Orizon/Fature |
| `orizon-diagnostico` | 19 | sim | Diagnóstico temporário atualmente neutralizado/desativado logicamente; não usar como API de produção |
| `unimed-status-diagnostico` | 3 | sim | Diagnóstico temporário atualmente neutralizado/desativado logicamente; não usar como API de produção |

Outras funções do projeto, como billing/checkout e gestão de usuários, são fora do escopo do pacote TISS e não devem ser alteradas durante este trabalho.

## Política de deploy das Edge Functions

1. O código-fonte versionado no GitHub é a referência de implementação.
2. Um deploy no Supabase cria uma nova versão da função; a versão ativa precisa ser registrada neste arquivo ou no changelog da PR.
3. Mudança em arquivo `_shared` exige revisar todas as Edge Functions que o importam; não assumir que um redeploy de uma única função atualiza as demais.
4. `verify_jwt` deve permanecer `true` para APIs de usuário/admin.
5. `tiss-sync-worker` é exceção intencional: `verify_jwt=false` porque usa autenticação interna `x-medsync-sync-key` validada no banco.
6. Funções temporárias de diagnóstico devem retornar `410`/desativado após o uso e nunca conservar segredos hardcoded.
7. Antes de merge para `main`, conferir que runtime e branch não divergiram em regras críticas de transporte/autenticação.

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
- metadata técnica sanitizada.

### Storage `anexos`

Os XMLs recebidos automaticamente são preservados em caminho privado por tenant. O banco guarda `storage_path`; URLs públicas não são usadas para estes arquivos.

## Estado operacional atual

- Sincronização automática deve permanecer desativada durante validações manuais iniciais, salvo liberação explícita por convênio.
- Unimed Seguradora ANS 000701 está validada no canal DIRECT/produção/TISS 4.03.00 para consulta de status de protocolo.
- Orizon/Fature possui particularidade observada de gzip no status de protocolo; o fallback deve continuar extremamente restrito ao fault `0x1F` e não ser generalizado para operações mutáveis.
- Envio de documentos/imagens com requisitos de XMLDSIG/XAdES deve permanecer bloqueado até validação do assinador/certificado correspondente.

## Checklist antes de merge

- [ ] Branch e migrations do GitHub correspondem ao schema aplicado.
- [ ] Edge Functions ativas correspondem ao código versionado ou divergências estão documentadas.
- [ ] Nenhum segredo foi adicionado ao repositório/logs.
- [ ] CI/Quality Gate do HEAD está verde.
- [ ] Preview validado pelo usuário.
- [ ] `main` não recebe promoção sem autorização explícita.
