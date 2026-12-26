# Status de implementação, homologação e validação

## Evidências — 21/12/2026

A main consultada está no merge #243; #244 aberto. Veja o [checkpoint de standby](STANDBY_20261221.md) com escopo das PRs #228–243. A fundação Diagnósticos é experimental e local, sem banco, emissão clínica ou integração real. [Roadmap e gates](diagnosticos/README.md). Não foi confirmado deploy, estado atual do Supabase, suíte global nem acesso autenticado.

## Evidências adicionais — 16/12/2026

PRs #220 e #221 integradas à main com quatro workflows aprovados em cada PR. Índice clínico validado no banco de produção (26,875 s para 3,115 ms na consulta medida). Deploy Vercel e teste autenticado da interface não confirmados. Ver [registro detalhado](ATUALIZACOES_20261216.md). A matriz histórica abaixo mantém sua data original.


Revisão documental e correções CI: **30/10/2026**. Fonte: arquivos da `main` e GitHub Actions da PR #204. **Não** houve leitura do banco de produção, teste real com operadoras nem comprovação de deploy da Vercel nesta revisão.

## Como interpretar a documentação

- **Presente no código:** há rota, componente, serviço, migration ou função no repositório. Não é evidência de acesso ou funcionamento em produção.
- **Protegido por acesso/feature:** a rota exige sessão, tenant, papel, entitlement ou plano; o usuário pode não visualizá-la.
- **Em homologação:** depende de tests com dados representativos, migrações corretas, credenciais, retorno de operadora e aprovação.
- **Em produção:** somente quando execução/versão e liberação no ambiente de produção forem verificadas.
- **Histórico:** retrato de uma data/PR. Não deve sobrescrever resultados mais recentes.

## Matriz de evidências no repositório

| Área | Evidência de código | O que não foi confirmado |
| --- | --- | --- |
| Conciliação pós-faturamento | Rotas `/dashboard`, `/conciliacao`, `/relatorios` e páginas relacionadas em `src/App.jsx` | Dados reais, políticas por tenant e release atual |
| Financeiro V2 | Rotas de pendências, bancária, glosas/recursos, fechamento e dashboard executivo em `src/App.jsx` | Flag de liberação, migrations bancárias e validação operacional |
| Clínica ambulatorial | Rotas `/clinica/*` e serviços `src/services/clinica*` | Aplicação completa das migrations e homologação TISS de cada operadora |
| SaaS/backoffice | Rotas `/saas/*`, `/tenants`, `/dashboard-saas` e contextos de entitlement | Cobrança real habilitada em cada tenant |
| Integração TISS | `supabase/functions`, `supabase/config.toml`, documentação por operadora | Credenciais ativas, aceitação de payload e sync homologada |
| E-mail TISS | `api/tiss-email-send.js`, funções de notificação e fila documentada | Estado atual da fila e segredo SMTP configurado em produção |
| Testes | PR #204 aprovada em cinco workflows GitHub Actions (MedSync CI, Quality Gate, Frontend Build e duas validações TISS) | Resultado do deploy Vercel e testes manuais no ambiente final |

## Clínica — atualização de 24/11/2026

| Fluxo | Evidência disponível | Verificação ainda necessária |
|---|---|---|
| Central do Paciente, agenda e PIC | Componentes e migrations na main; testes SQL de rascunho, proteção de edição e vínculos conforme fluxo | Navegação real e validação/execução PIC por profissional habilitado |
| Baixa sequencial | Teste SQL controlado de lançamento pendente, repetição sem duplicidade, ativação antecipada, consumo parcial e saldo restante | Grade unificada e seleção de múltiplos grupos no navegador |
| Vinculação | Teste SQL de reserva sem baixa e bloqueio de sessão duplicada | Operação em interface com autorizações reais e saldo |
| Cobertura | Teste SQL de seleção, baixa e vínculo dentro/fora do intervalo, transferência ao TISS e histórico | Cadastro e edição no navegador; validação por operadora |
| Materialização | Teste de correção de permissão e reprocessamento sem duplicidade | Monitoramento operacional e revisão de pendências |

Os testes simulados foram revertidos; não equivalem a homologação TISS ou aceitação de lotes. A validação visual e o estado do deploy devem ser consultados separadamente. [Manual da Clínica](clinica/MANUAL_OPERACIONAL_CLINICA.md).

## Pontos que exigem atenção

1. [Financeiro V2](operacao/FINANCEIRO_V2.md) registra uma PR histórica e condições de liberação. **As rotas já aparecem no código da main**, mas não se pode concluir que todos os fluxos estejam disponíveis ao usuário nem que as migrations tenham sido aplicadas.
2. [Supabase runtime](tiss/SUPABASE_RUNTIME.md), [auditoria](AUDITORIA_PAGINAS.md), [gap analysis](clinica/GAP_HIS_MEDSYNC_AMBULATORIAL.md) e notas de setembro são **snapshots históricos**. Versões de Edge Functions, findings e status de integração devem ser conferidos novamente no ambiente-alvo.
3. Um schema/XSD ou endpoint descrito não prova homologação. Cada operadora exige validação de **ANS, canal, ambiente, prestador, versão, certificado quando aplicável e operação real**.
4. A documentação reutilizável é o contrato desejado do domínio, não um inventário de funcionalidades comprovadamente implantadas.

## Evidência mínima para mudar uma classificação

Registrar data, branch/SHA, ambiente, migrations presentes, CI/testes, cenário funcional validado, operador/tenant/unidade sem dados pessoais desnecessários, resultado e aprovação. Para TISS incluir resposta mascarada e consistência dos totais sem segredos. Para financeiro verificar que análise, previsão e crédito bancário não são convertidos automaticamente em pagamento.

Mudanças só documentais **não executam testes, migrations ou deploy**. Consulte o [guia de desenvolvimento](GUIA_DESENVOLVIMENTO.md).

## Auditoria corretiva — 24/11/2026

### Alterações registradas

- Segurança clínica: funções de assinatura de evolução, prescrição e anamnese exigem profissional autor ativo, vinculado ao usuário autenticado e ao tenant. Migration `20261124235134_clinica_assinatura_exige_profissional_autor.sql` aplicada e versionada. As três rejeições por não autor foram verificadas em SQL com contexto de autenticação simulado, sem alterações persistidas em registros clínicos. Falta homologar assinatura autorizada e demais tipos de documento.
- Dashboard: moeda com duas casas decimais, comparação da eficiência com competência anterior em pontos percentuais, ordenação de registros recentes, normalização numérica e paginação das consultas principais e pendências gerais. Erro de consulta principal não é apresentado como zero.
- Central de Glosas e Fechamento Mensal: uso de `data_competencia`, paginação, filtro da unidade e tratamento explícito de erro. Deferimento administrativo limitado ao valor da glosa, sem criar evidência de recebimento; regressão adicionada, ainda não executada na suíte.
- Autenticação: proteção contra respostas antigas no contexto de tenant e entitlements, isolamento por login e bloqueio explícito de funcionalidades não disponíveis.
- Desempenho: quatro índices de apoio por tenant, competência/status e entrada assistencial, confirmados no catálogo PostgreSQL. Migration `20261124235419_indices_dashboard_fila_auditoria.sql` aplicada. Não foram removidos índices existentes nem medidas reduções de latência.

### Pendências

A revisão de 79 apontamentos de segurança e 548 de desempenho permanece em andamento; as contagens incluem objetos privados, backups, funções privilegiadas intencionais e novos índices ainda sem uso registrado. Não aplicar revogações, mudanças de RLS, exclusões de backups ou remoções de índices em massa. Priorizar validação de RPCs e permissões por unidade, planos de execução, fluxo TISS e regressão financeira/assistencial. A publicação da versão corretiva, a suíte automatizada e o teste de navegação ainda precisam ser confirmados. Não há evidência de homologação integral.


### Continuação — pacotes 06 e 07

- `14aa33b`: paginação determinística de pacientes, beneficiários, profissionais, agenda, atendimentos, guias e lotes; consulta dos vínculos ativos em lotes de IDs; busca de autorização pelo identificador explícito inclusive quando compartilhada com outro episódio.
- `bd866b7` / `089c1e2`: paginação de retornos TISS baseada na quantidade de registros brutos, não na quantidade após filtro local; proteção contra resposta de página/organização antiga.
- `0f195e8`: paginação na importação de demonstrativo para conciliações, índices de guias e agregação de lote; não consolidar após erro na consulta das guias; alerta de possível processamento parcial. O importador ainda não é uma transação única; não repetir automaticamente após falha.
- `fb3c957`: validação de sessões únicas, elegibilidade e limite de grupos antes da baixa sequencial; rejeição de vínculos duplicados.
- `3149d60`: regressão estática da paginação TISS. A suíte completa ainda não foi executada. O teste legado de baixa sequencial contém expectativas anteriores à migração para RPC atômica e precisa de revisão junto aos testes de integração das RPCs.

Nesta rodada não houve alterações de banco, execução de baixas reais, reimportação financeira ou transmissão às operadoras. Pendente: build, teste funcional com volume superior a 1.000 registros, autorização compartilhada, processamento parcial e idempotência, testes de RPC, padronização visual e compras/estoque/SaaS.


### Continuação — pacotes 08 e 09

- Componentes compartilhados: validação de formulários sem disparar eventos `invalid` durante a contagem de campos, atalhos de submissão com identificação do formulário, tabelas com cabeçalhos acessíveis, ordenação estável e separação das ações de linha dos controles internos.
- Suprimentos: paginação dos registros e dos relacionamentos de compra, agrupamento em memória, filtro de transferências por unidade, validação de todos os itens antes das RPCs, rejeição de recebimentos duplicados.
- Estoque: alertas de mínimo por soma das quantidades do produto na unidade, incluindo saldo zero para mínimos ativos explicitamente cadastrados; datas sem deslocamento de fuso e proteção de CSV. Consultas antigas descartadas na troca de unidade. Testes estáticos de mínimos e alertas atualizados.
- SaaS: confirmação explícita da promoção a administrador global, seleção de candidato elegível, trava de operações simultâneas e erro de consulta visível. Não foram alteradas as permissões de backend nem promovidos usuários.

Pendências: revisão visual em tema claro/escuro e dispositivos reais, testes transacionais e de carga de suprimentos, revisão das demais telas administrativas e das permissões no servidor, build e suíte completa (incluindo teste legado da baixa sequencial). Não houve alteração no banco nesta rodada.


### Continuação — pacote 10 (homologação parcial)

- Baixa sequencial: suíte atualizada para o fluxo RPC atômico, com dados fictícios e cliente simulado; oito cenários executados isoladamente sobre o código da main, todos aprovados. Os contratos SQL de autenticação, confirmação, bloqueio, saldo e materialização foram inspecionados, não executados com sessões reais.
- Fechamento mensal: coluna `historico_pagamentos` confirmada no catálogo PostgreSQL, incluída na consulta e considerada na leitura do histórico. Previsão não é recebimento. Teste de regressão acrescentado.
- Sete verificações isoladas de glosas, fechamento mensal e retornos TISS passaram, usando código atual e dados sintéticos. Total desta rodada: 15 verificações isoladas aprovadas, sem executar a suíte completa.
- GitHub Actions: jobs independentes de lint, teste e build, sem cancelamento entre eles por falha; lockfile e manifesto sem divergências nas dependências declaradas. Workflow acionável manualmente.
- Pendente: confirmação dos jobs da main, compilação completa, homologação visual, teste de integração SQL com fixtures controladas, revisão das permissões remanescentes. O conector de consulta de workflows retorna somente execuções de pull request, não confirma os jobs de push na main. Nenhuma alteração de banco ou transmissão TISS nesta rodada.
