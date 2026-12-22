# MedSync — Conciliação Hospitalar e Clínica Ambulatorial

## Checkpoint — 21/12/2026

Clínica e Conciliação entram em standby de novas evoluções após a integração do PR #243. O PR #244 permanece aberto. Consulte [checkpoint e fila de retomada](docs/STANDBY_20261221.md). O novo produto **MedSync Diagnósticos** (LIS, RIS/PACS e exames especializados, Particular/Convênio/SUS) está em fundação experimental; não está liberado em produção. [Arquitetura e roadmap](docs/diagnosticos/README.md) · [Levantamento regulatório e interoperabilidade](docs/diagnosticos/REGULATORIO_E_INTEROPERABILIDADE.md). As descrições históricas abaixo preservam o estado documentado de cada período.

## Atualizações de 16/12/2026

Importação de múltiplos XMLs na Nova Conciliação e otimização de Lotes TISS integradas à main nas PRs #220 e #221. Consulte [notas técnicas e evidências](docs/ATUALIZACOES_20261216.md).


O MedSync reúne dois produtos no mesmo repositório: **Conciliação Hospitalar pós-faturamento**, que acompanha lotes, protocolos, retornos TISS, pagamentos, glosas, recursos e fechamento; e **Clínica Ambulatorial**, com pacientes, profissionais, agenda, atendimento, prontuário, autorizações, faturamento TISS, compras e estoque. O projeto também contém um backoffice SaaS multi-tenant.

> Revisão documental: 30/10/2026. A presença de rotas ou funções no código não confirma deploy, homologação ou disponibilidade em produção. Consulte [status e evidências](docs/STATUS_E_VALIDACAO.md).

## Produtos e escopo

- **Conciliação:** não substitui o faturamento assistencial externo; recebe/localiza lotes já apresentados e integra retornos TISS ao ciclo manual e automático.
- **Clínica:** suporta processos **ambulatoriais**, incluindo emissão/organização de guias e lotes TISS próprios, sem pressupor funcionalidades de internação hospitalar.
- **SaaS:** controla tenants, acesso, planos, funcionalidades e billing sob autorização própria da plataforma.

Para a separação técnica e funcional, consulte [Arquitetura Atual](docs/ARQUITETURA_ATUAL.md).

## Fluxo operacional obrigatório

1. O faturamento externo apresenta o lote e registra o protocolo.
2. O MedSync consulta a situação do protocolo.
3. O demonstrativo de análise materializa/atualiza as guias TISS, valores analisados/liberados e glosas vinculadas às respectivas guias.
4. O demonstrativo de pagamento atualiza valor recebido/pago, retenções e data efetiva. **Análise de conta nunca é convertida em pagamento por inferência.**
5. Havendo glosa, o recurso e seu retorno permanecem vinculados à conciliação.
6. A Conferência e Fechamento só libera o encerramento sem diferença financeira e sem recurso aberto.

A associação automática exige tenant, convênio, unidade, identidade do prestador e lote/protocolo determinísticos. Identificadores ambíguos seguem para revisão humana e não alteram valores financeiros.

## Segurança e consistência

- XML recebido é deduplicado por SHA-256 e preservado em Storage privado.
- Reprocessamento não pode duplicar pagamento, glosa ou recurso, mesmo quando a operadora alterna o lote entre formato legado (`250`) e tipado (`AMB/250`).
- Reemissões do mesmo demonstrativo de análise são deduplicadas semanticamente por protocolo e totais financeiros; a troca do número técnico do demonstrativo não soma glosa novamente.
- Guias vindas da análise são atualizadas de forma idempotente pelos números da guia do prestador/operadora.
- Situações de demonstrativo atualizam primeiro o histórico técnico e depois saem da fila operacional.
- Resposta vazia ou com erro permanece na auditoria sem atualizar o financeiro.
- Retorno financeiro solicitado manualmente permanece visível até ser processado.
- Testes de WebService usam operações somente leitura ou retornos marcados como teste, sem aplicar valores financeiros.
- A Nova Conciliação pode consultar qualquer convênio com integração TISS ativa antes do cadastro; unidade + convênio resolvem a identidade do prestador e o preenchimento automático só é liberado quando protocolo e lote retornados correspondem exatamente ao informado.
- O worker de pagamento deriva a competência das conciliações ainda pendentes de recebimento, priorizando `data_pagamento`; não consulta somente o mês corrente.
- Atualizações automáticas TISS processadas geram uma notificação de e-mail durável e idempotente para os usuários ativos do tenant; o mesmo lote só entra novamente no e-mail quando seu estado operacional/financeiro realmente muda.
- Falha no provedor de e-mail nunca desfaz a conciliação.
- O fluxo manual continua disponível.
- Segredos e credenciais não são versionados.
- A sincronização automática é ativada por convênio somente após homologação.

## Aplicação Web

As rotas protegidas aguardam a restauração completa de sessão, tenant e entitlements antes de avaliar acesso. Isso preserva a URL atual em recargas/F5 e evita redirecionamento transitório para `/dashboard` durante a inicialização dos contextos.

A auditoria funcional das páginas mantém menus e atalhos alinhados às rotas protegidas, papéis e entitlements, evitando ações visíveis que apenas redirecionem o usuário por falta de permissão.

## Tecnologias

- Node.js 24.x / npm 11
- React 18
- Vite
- Tailwind CSS
- Supabase
- Recharts
- SweetAlert2

## Desenvolvimento

```bash
npm install
npm run dev
npm run check
```

Configure localmente `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Não coloque credenciais server-side no frontend. Consulte [Guia de Desenvolvimento](docs/GUIA_DESENVOLVIMENTO.md) para testes e deploy.

Antes de integrar uma PR, execute os testes e o build definidos no projeto. As mudanças são agrupadas em pacotes para reduzir builds de Preview na Vercel: revisão e testes locais, um único push do pacote, validação do Preview e somente então merge.

### Runtime TISS

O código em `main` é a referência do runtime TISS. Quando uma mudança em `supabase/functions`, `_shared` ou `supabase/config.toml` chega à `main`, o workflow `.github/workflows/deploy-tiss-runtime.yml` publica sequencialmente as Edge Functions TISS no projeto Supabase de produção.

As APIs TISS usadas por usuário/admin mantêm `verify_jwt=true`. As funções internas `tiss-sync-worker` e `tiss-orizon-smoke` usam `verify_jwt=false` somente porque exigem `x-medsync-sync-key`, validada no banco. `tiss-email-notifier` também não usa JWT, mas só aceita um `evento_id` acompanhado do token de capacidade aleatório persistido para aquele evento. O relay Gmail da Vercel valida novamente o evento/token e limita o destinatário a um perfil ativo do mesmo tenant.

A identidade do prestador no WebService respeita o `choice` da ANS: CNPJ e `codigoPrestadorNaOperadora` são alternativas e nunca são serializados como se fossem o mesmo campo. No cadastro Orizon confirmado em 10/09/2026, Bradesco ANS `421715` e `005711` usam código na operadora (`975249` ou `56509`), enquanto Mediservice ANS `333689` e Omint ANS `359661` usam o CNPJ `CNPJ_EXEMPLO`. Quando há mais de um código válido e o contexto não determina qual utilizar, o MedSync bloqueia a chamada em vez de escolher por aproximação.

Porto Seguros Itaú Saúde (ANS `312126`) e PortoMed (ANS `417491`) permanecem fora da sincronização automática enquanto os respectivos WebServices não tiverem retorno real TISS validado. A evidência da Porto Seguro Saúde (ANS `000582`) não deve ser reaproveitada como homologação das outras duas operadoras.

### Notificações por e-mail do WebService

Quando uma mensagem coletada automaticamente muda para `processado`, o MedSync avalia cada conciliação/lote efetivamente afetado. Além da idempotência por `tiss_mensagem_id`, a fila mantém um fingerprint do estado operacional/financeiro de cada lote. Se a operadora devolver outro número técnico de demonstrativo, mas o lote continuar com os mesmos valores, status, guias e recursos, esse lote não entra em um novo e-mail. Se houver mudança real posterior, o fingerprint muda e o lote pode ser notificado novamente.

Quando um XML atualiza vários lotes, somente os lotes cujo estado mudou são agrupados no evento. Cada usuário ativo recebe um único e-mail contendo lote/protocolo, status, cobrado, pago, glosa, retenções, líquido, guias, recursos e link para cada conciliação realmente alterada.

O envio usa **Gmail SMTP na Vercel**. As credenciais ficam somente nas Environment Variables do projeto `med-sync`: `GMAIL_SMTP_USER`, `GMAIL_SMTP_APP_PASSWORD` e `MEDSYNC_EMAIL_FROM`. O Supabase não recebe a senha do Gmail; ele mantém a fila e chama o relay protegido da Vercel. Se houver falha de envio, o evento permanece em `tiss_email_notificacoes` e o retry roda a cada 5 minutos. Usuários podem ser excluídos do recebimento com `preferencias.notificacoes_tiss_email = false`.

### Ciclo operacional/financeiro V2

A evolução da PR #112 adiciona Central de Pendências, Timeline/Auditoria, Conciliação Bancária, motor financeiro, Central de Glosas e Recursos, Fechamento Mensal, diagnóstico da Automação TISS e Dashboard Executivo. Essa camada permanece em desenvolvimento e **não deve ser liberada em produção sem autorização explícita**.

As regras, invariantes financeiras e checklist de release estão documentados em [docs/operacao/FINANCEIRO_V2.md](docs/operacao/FINANCEIRO_V2.md). Em especial, `data_pagamento` continua sendo apenas previsão e `valor_pago` isolado não comprova recebimento.

## Especificação reutilizável para outro sistema de conciliação

As regras atuais de negócio foram consolidadas em documentação independente da stack, para permitir reconstruir o motor em outro sistema sem depender do MedSync:

- [Motor de Conciliação Reutilizável](docs/arquitetura/MOTOR_CONCILIACAO_REUTILIZAVEL.md) — invariantes, fluxo completo, matching, TISS, pagamentos, tributos, glosas, recursos, banco, fechamento, auditoria e automação.
- [Modelo de Dados e Contratos](docs/arquitetura/MODELO_DADOS_CONCILIACAO_REUTILIZAVEL.md) — entidades canônicas, contratos de parser/processadores, eventos, índices, transações e fontes de verdade.
- [Testes de Aceitação](docs/arquitetura/TESTES_ACEITACAO_MOTOR_CONCILIACAO.md) — matriz de regressão para validar equivalência funcional em qualquer tecnologia.
- [Guia de Implementação em Outro Sistema](docs/arquitetura/GUIA_IMPLEMENTACAO_OUTRO_SISTEMA.md) — ordem de construção, módulos, casos de uso, rollout, segurança e Definition of Done.
- [Catálogo Funcional Reutilizável](docs/arquitetura/CATALOGO_FUNCIONAL_CONCILIACAO_REUTILIZAVEL.md) — inventário de módulos, telas/casos de uso, entradas, saídas e limites de responsabilidade.
- [Fluxogramas do Motor de Conciliação](docs/arquitetura/FLUXOGRAMAS_MOTOR_CONCILIACAO.md) — diagramas Mermaid do fluxo macro, TISS, matching, pagamentos, retenções, glosas/recursos, banco, fechamento, automação e reprocessamento.

Esses documentos descrevem **as regras do domínio**, não a interface ou a tecnologia atual. A aplicação MedSync é apenas a implementação de referência.

## Documentação

Para a Clínica, consulte também o [manual operacional](docs/clinica/MANUAL_OPERACIONAL_CLINICA.md) e o [manual de autorizações e baixa sequencial](docs/clinica/BAIXA_SEQUENCIAL_AUTORIZACOES.md).

O [índice completo](docs/README.md) reúne **todos os guias do repositório**, organizados por Conciliação, TISS, Clínica, SaaS, auditoria e especificações reutilizáveis. Comece por [Guia Operacional](docs/GUIA_OPERACIONAL.md), [Arquitetura Atual](docs/ARQUITETURA_ATUAL.md) e [Status e Validação](docs/STATUS_E_VALIDACAO.md).

A arquitetura e o processo TISS ficam em [docs/tiss/README.md](docs/tiss/README.md). A aplicação dos retornos na conciliação está detalhada em [docs/tiss/CONCILIATION_APPLICATION.md](docs/tiss/CONCILIATION_APPLICATION.md). As notificações automáticas por e-mail estão em [docs/tiss/EMAIL_NOTIFICATIONS.md](docs/tiss/EMAIL_NOTIFICATIONS.md). O teste seguro Orizon está documentado em [docs/tiss/ORIZON_SMOKE_TEST.md](docs/tiss/ORIZON_SMOKE_TEST.md). A identificação CNPJ/código do prestador e a matriz Orizon ficam em [docs/tiss/PROVIDER_IDENTITY.md](docs/tiss/PROVIDER_IDENTITY.md). A auditoria completa das páginas e o inventário de findings ficam em [docs/AUDITORIA_PAGINAS.md](docs/AUDITORIA_PAGINAS.md). O processo operacional também é mantido na Central de Ajuda do próprio sistema.
