# Arquitetura atual do MedSync

## Evolução planejada — Diagnósticos (21/12/2026)

O terceiro produto está isolado em branch, com núcleo de domínio e sandbox de desenvolvimento; os dois produtos existentes permanecem inalterados. LIS, RIS/PACS e especialidades compartilharão infra existente mediante autorização por tenant/unidade e produto; detalhes e fronteiras em [Diagnósticos](diagnosticos/README.md). Não há alteração no schema, entitlements ou runtime TISS nesta fase.

## Complemento arquitetural — 16/12/2026

A Nova Conciliação utiliza RPC `medsync_import_xml_tiss_conciliacao` para persistência atômica por lote. O serviço `clinicaTissRuntimeService.js` filtra guias prontas antes da paginação e pesquisa o histórico por `metadata->>clinica_lote_id`; a página Lotes TISS usa `Promise.allSettled`. O índice parcial correspondente foi aplicado diretamente no banco; migration de rastreabilidade ainda pendente. [Evidências](ATUALIZACOES_20261216.md).


Revisão: 30/10/2026. Este documento descreve a **estrutura identificada no código**, não o estado de uma implantação específica.

## Produtos e fronteiras

O repositório contém dois domínios funcionais distintos, compartilhando autenticação, tenant, unidade, configuração e infraestrutura:

1. **Conciliação hospitalar pós-faturamento:** recebe lotes/protocolos apresentados, importa ou consulta retornos TISS, trata análise, pagamentos evidenciados, glosas, recursos, conferência e fechamento. Não deve gerar um pagamento a partir de uma previsão, análise ou status técnico.
2. **Clínica ambulatorial:** pacientes, profissionais, agenda, recepção, atendimentos, prontuário, autorizações, faturamento ambulatorial TISS, lotes, glosas, financeiro, compras, estoque, contratos e relatórios. O escopo não é HIS de internação; não inferir suporte a leitos, UTI, centro cirúrgico ou diárias de internação.

O backoffice **SaaS** administra tenants, planos, entitlements, assinaturas, faturamento de plataforma, billing, uso e administradores. A autorização global da plataforma não equivale ao papel administrativo de um tenant.

## Componentes observáveis

| Camada | Referências no repositório | Responsabilidade |
| --- | --- | --- |
| Interface | `src/App.jsx`, `src/pages`, `src/components` | Rotas, experiências operacionais, formulários e apresentação |
| Sessão e autorização | `src/contexts/AuthContext.jsx`, `TenantContext`, `EntitlementsContext` | Sessão autenticada, tenant ativo, permissões e produtos habilitados |
| Serviços/negócio | `src/services`, `src/utils` | Orquestração, cálculos, documentos e validações |
| Banco e autorização | `supabase/migrations` | Tabelas, RLS, RPCs, triggers e auditoria |
| Integração TISS | `supabase/functions`, `supabase/config.toml` | Transporte, normalização, processamento, segurança e jobs |
| Frontend/relay | `vercel.json`, `api/tiss-email-send.js` | Publicação SPA e relay de e-mail |
| Testes e CI | `tests`, `.github/workflows/quality.yml` | Regressões; conferir os comandos realmente executados |
| Guia no aplicativo | `src/data/manualUsuario.js` | Capítulos navegáveis e passos por rota |

Stack declarada no `package.json`: Node.js **24.x**, React 18, Vite 5, Tailwind CSS 3, Supabase JS 2, Recharts 3 e SweetAlert2.

## Organização de rotas

- Conciliação: `/dashboard`, `/conciliacao`, `/conciliacao/nova`, `/conciliacao/pendencias`, `/conciliacao/bancaria`, `/conciliacao/glosas-recursos`, `/conciliacao/fechamento-mensal`, `/conciliacao/dashboard-executivo`, `/relatorios`.
- Retornos: `/integracoes/tiss/retornos`, `/integracoes/tiss/atualizacao`, `/integracoes/tiss/automacao` e `/configuracoes/integracao`.
- Clínica: `/clinica` e páginas de pacientes, profissionais, agenda, atendimentos, autorizações, prontuário, faturamento TISS, lotes, glosas/recursos, financeiro, compras/estoque, catálogo, unidades, convênios, tabelas, contratos e relatórios.
- SaaS: `/dashboard-saas`, `/tenants`, `/assinaturas`, `/faturamento`, `/saas/billing`, `/saas/funcionalidades`, `/saas/uso`, `/saas/administradores`.

Rota registrada não significa que o usuário tenha acesso: o `ProtectedRoute` usa autenticação, perfil, tenant, entitlements, plano e, para áreas globais, autorização de platform admin.

## Contrato financeiro obrigatório

`lote/protocolo → análise da operadora → demonstrativo de pagamento → glosa/recurso → conferência/fechamento`.

- Análise e valores liberados **não comprovam recebimento**.
- Previsão `data_pagamento` não é data real.
- `valor_pago` isolado não deve provar que o pagamento ocorreu.
- Crédito bancário não é, por si, comprovante TISS do recebimento.
- Reemissão com outro identificador técnico não pode duplicar valores.
- Sem identidade determinística de tenant, convênio, unidade, prestador e lote/protocolo, bloquear aplicação automática e encaminhar à revisão.
- Documento TISS original deve ser protegido contra publicação pública e contra reprocessamento duplicado.
- Fluxo de caixa e fechamento devem tratar explicitamente tributos, pagamento parcial, glosa e recurso pendente.

Detalhamento: [aplicação TISS](tiss/CONCILIATION_APPLICATION.md), [V2 financeiro](operacao/FINANCEIRO_V2.md) e [modelo reutilizável](arquitetura/MOTOR_CONCILIACAO_REUTILIZAVEL.md).

## Clínica e interoperabilidade

O atendimento clínico e a guia ambulatorial pertencem ao produto Clínica. O processamento do retorno pós-faturamento e a conciliação financeira pertencem ao domínio Conciliação. Compartilhar vínculos e resultados, sem duplicar o motor de glosas/pagamentos. A existência de um serviço, builder ou schema TISS não garante conformidade XSD para toda combinação de versão/operadora, nem que envio real esteja homologado.

### Integração clínica — atualização de 24/11/2026

| Domínio | Fonte e responsabilidades |
|---|---|
| Paciente | Central contextual: `ClinicPatientSections.jsx`, `ClinicPatientLinks.jsx`; registros complementares versionados |
| PIC | `clinica_pic_versoes`, `clinica_pic_execucoes`; validação e execução por episódio, sem consumo financeiro |
| Agenda | `clinica_agenda`: especialidade/CBO e procedimento previsto, vínculo com item de autorização, execução assistencial |
| Autorização antecipada | `clinica_autorizacoes_previas`: revisões imutáveis, retorno real, itens, cobertura; ativação operacional a partir da primeira sessão real |
| Autorização TISS | `clinica_autorizacoes_tiss`, `clinica_autorizacao_itens`: saldo, validade e período de cobertura; reserva de sessões e consumo por item |
| Baixa | `clinicaBaixaSequencialService.js`, RPCs `clinica_baixa_sequencial_integrada`, `clinica_baixa_sequencial_previa` e `clinica_vincular_autorizacoes_baixa`; revalidação no servidor |
| Faturamento | `clinica_procedimentos_executados`, `clinica_guias_tiss`, `clinica_guia_itens`; materialização, precificação contratual e trilha de origem |

A grade unificada por paciente não altera os limites de compatibilidade de cada grupo. O vínculo sem baixa é atômico; a baixa é atômica por grupo, não para toda a seleção de grupos. A cobertura explícita não substitui validade, data de concessão nem saldo. Os campos opcionais de registros anteriores não são preenchidos por inferência. RLS e validações no servidor não devem ser substituídas por ocultação de controles na interface. Não inferir isolamento por unidade exclusivamente a partir dos filtros da UI.

Referências: [manual operacional](clinica/MANUAL_OPERACIONAL_CLINICA.md) e [autorizações/baixa sequencial](clinica/BAIXA_SEQUENCIAL_AUTORIZACOES.md).

## Segurança

As chaves do frontend são somente `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (não são service role). A autorização dos dados é responsabilidade do banco/RLS e do backend. O bucket `anexos` é privado; usar URL assinada de duração limitada. Funções com `verify_jwt=false` exigem autorização própria de servidor, verificada por função/caso de uso. Não divulgar credenciais, dados pessoais sensíveis ou payloads TISS reais.

Para distinguir código de release consulte [Status e validação](STATUS_E_VALIDACAO.md).