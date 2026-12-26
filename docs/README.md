# Documentação MedSync

## Checkpoint de 21/12/2026

- [Standby de Clínica e Conciliação](STANDBY_20261221.md) — baseline e fila de retomada.
- [MedSync Diagnósticos](diagnosticos/README.md) — novo produto experimental e roadmap.
- [Requisitos regulatórios e interoperabilidade](diagnosticos/REGULATORIO_E_INTEROPERABILIDADE.md) — pesquisa inicial e ADR.

Os guias históricos mantêm as datas de suas revisões; não representam homologação atual.

## Atualização de 16/12/2026

- [Notas técnicas, operação e evidências de dezembro](ATUALIZACOES_20261216.md): importação em massa, retornos de pagamento e desempenho clínico.


**Revisão do índice:** 24/11/2026. **Referência:** código da branch `main` consultado nesta revisão.  
A existência de uma rota, migration ou Edge Function no repositório **não confirma deploy, homologação com operadora nem liberação para o tenant**.

## Comece por aqui

- [Visão geral do projeto](../README.md) — produtos, arquitetura e comandos principais.
- [Arquitetura atual](ARQUITETURA_ATUAL.md) — componentes, fontes de verdade e limites entre Clínica e Conciliação.
- [Guia de desenvolvimento](GUIA_DESENVOLVIMENTO.md) — ambiente, testes, revisão e implantação.
- [Guia operacional](GUIA_OPERACIONAL.md) — uso seguro do ciclo financeiro e dos módulos ambulatoriais.
- **Manual interativo do aplicativo:** [capítulos da Central de Ajuda](../src/data/manualUsuario.js), incluindo 9 capítulos da Clínica. Consulte a rota `/ajuda` conforme as permissões do tenant.
- [Status e evidências](STATUS_E_VALIDACAO.md) — como interpretar implementação, homologação e ativação.
- [Histórico da documentação](CHANGELOG_DOCUMENTACAO.md) — escopo da atualização e pendências de verificação.

## Conciliação, TISS e operadoras

- [Integração TISS — visão geral](tiss/README.md)
- [Aplicação de retornos na conciliação](tiss/CONCILIATION_APPLICATION.md)
- [Consulta assistida na nova conciliação](tiss/CONCILIATION_PREFILL.md)
- [Central de atualização manual](tiss/MANUAL_REFRESH_CENTER.md)
- [Notificações por e-mail](tiss/EMAIL_NOTIFICATIONS.md)
- [Credenciais por unidade](tiss/CREDENCIAIS_POR_UNIDADE.md)
- [Identificação do prestador](tiss/PROVIDER_IDENTITY.md)
- [Catálogo de erros de WebService](tiss/WEBSERVICE_ERRORS.md)
- [Operadoras e canais](tiss/OPERADORAS.md)
- [Porto Seguro / Itaú Saúde / PortoMed](tiss/PORTO.md)
- [SulAmérica 4.03.00](tiss/SULAMERICA_TISS_40300.md)
- [Orizon/Fature 4.02.00](tiss/orizon-wsdl-v40200-notes.md)
- [Teste seguro Orizon](tiss/ORIZON_SMOKE_TEST.md)
- [Snapshot do runtime Supabase](tiss/SUPABASE_RUNTIME.md) — histórico, não painel de produção.
- [XSD TISS 4.01.00](../schemas/tiss/4.01.00/README.md)

## Financeiro e operações

- [Ciclo Operacional/Financeiro V2](operacao/FINANCEIRO_V2.md) — requisitos e checklist de liberação.
- [Recurso de glosa, réplica e tréplica](operacao/RECURSO_GLOSA_INSTANCIAS.md) — especificação das três instâncias, regras TISS, saldos, elegibilidade e testes; **ainda não implementado**.
- [Upload de nota fiscal V2](UPLOAD_NOTA_FISCAL_V2.md)
- [Correção de abertura de anexos privados](FIX_ANEXOS_PRIVADOS_POPUP.md)

## Clínica ambulatorial

- [Manual operacional da Clínica](clinica/MANUAL_OPERACIONAL_CLINICA.md) — cadastros, Central do Paciente, agenda, PIC, atendimento, prontuário e faturamento.
- [Autorizações e baixa sequencial](clinica/BAIXA_SEQUENCIAL_AUTORIZACOES.md) — cadastro antecipado, cobertura, grade unificada por paciente, reservas e consumo.

- [Gap analysis HIS-MEDSYNC × MedSync Clínica](clinica/GAP_HIS_MEDSYNC_AMBULATORIAL.md) — recorte histórico do levantamento de setembro.
- [Fluxo de compras e estoque](clinica/FLUXO_COMPRAS_ESTOQUE.md)
- [Plano técnico financeiro/compras/estoque](PLANO_FINANCEIRO_COMPRAS_ESTOQUE_CLINICA.md)
- [Bridge DLNA local](../tools/dlna-bridge/README.md)

## Interface e navegação

- [Pacote de ícones da sidebar](ICONE_SIDEBAR.md) — catálogo vetorial, paleta e manutenção dos atalhos.

## SaaS e segurança

- [Backoffice SaaS](SAAS_BACKOFFICE.md)
- [Pacote de hardening Preview](../SECURITY-PREVIEW.md) — registro histórico da branch de revisão.

## Auditorias e notas históricas

Esses documentos registram findings e decisões na data em que foram escritos; um item listado como pendente **não comprova** que ainda esteja pendente hoje.

- [Auditoria de páginas](AUDITORIA_PAGINAS.md)
- [Grupo 2 — Dashboard](audit/GRUPO2_DASHBOARD.md)
- [Grupo 3 — autenticação Orizon](audit/GRUPO3_ORIZON_AUTH_MANUAL.md)
- [Grupo 3 — UX TISS/SweetAlert](audit/GRUPO3_TISS_UX_SWEETALERT.md)
- [Grupo 3 — orquestração worker](audit/GRUPO3_TISS_WORKER_ORQUESTRACAO.md)
- [Correções de integridade 14/09/2026](notes/conciliacoes-integridade-20260914.md)

## Especificação reutilizável independente de stack

Os documentos abaixo são **contratos de domínio e material de referência**, não uma certificação de que todos os componentes estão implantados:

- [Motor de conciliação](arquitetura/MOTOR_CONCILIACAO_REUTILIZAVEL.md)
- [Modelo de dados e contratos](arquitetura/MODELO_DADOS_CONCILIACAO_REUTILIZAVEL.md)
- [Catálogo funcional](arquitetura/CATALOGO_FUNCIONAL_CONCILIACAO_REUTILIZAVEL.md)
- [Fluxogramas](arquitetura/FLUXOGRAMAS_MOTOR_CONCILIACAO.md)
- [Testes de aceitação](arquitetura/TESTES_ACEITACAO_MOTOR_CONCILIACAO.md)
- [Guia de implementação em outro sistema](arquitetura/GUIA_IMPLEMENTACAO_OUTRO_SISTEMA.md)

## Fontes de verdade e manutenção

1. **Rotas/módulos disponíveis no código:** `src/App.jsx`, menus e páginas em `src/pages`.
2. **Experiência guiada do usuário:** `src/data/manualUsuario.js` e `src/pages/app/CentralAjuda.jsx`.
3. **Dados e regras:** `supabase/migrations`, `src/services`, `src/utils` e Edge Functions.
4. **Deploy e segurança de runtime:** `supabase/config.toml`, `.github/workflows`, `vercel.json`.
5. **Homologação real:** confirmação registrada em execução controlada, com operadora, unidade, prestador, ambiente e versão — nunca somente o WSDL.
6. **Validação:** `npm run check` e evidências da CI; documentação não substitui esses testes.

Ao editar um comportamento, atualizar o documento da área, este índice quando a estrutura mudar e a Central de Ajuda quando o fluxo do usuário mudar. Evitar segredos, CPF, dados clínicos reais e payloads de pacientes na documentação.


## Política de anonimização documental

Não publicar CNPJ ou CPF reais de terceiros, dados de pacientes, carteiras, códigos de prestador reais, credenciais, tokens ou certificados. Usar placeholders como `CNPJ_EXEMPLO` e `PRESTADOR_EXEMPLO`. Preservar códigos técnicos públicos ANS, TUSS e CBO. Revisar exemplos, logs, imagens e anexos antes de publicar. A remoção do conteúdo atual não elimina versões históricas do Git.


## Catálogo físico do banco

- [Inventário de tabelas públicas](arquitetura/INVENTARIO_TABELAS.md)
- [Dicionário físico do núcleo TISS](arquitetura/DICIONARIO_FISICO_TISS.md)

Snapshots estruturais, sem dados de terceiros.
