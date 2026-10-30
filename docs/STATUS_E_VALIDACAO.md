# Status de implementação, homologação e validação

Revisão documental: **30/10/2026**. Fonte: inspeção de arquivos na `main`; **não** houve leitura de banco de produção, testes com operadoras nem verificação de deploy nessa revisão.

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
| Testes | `package.json` contém `lint`, `test`, `build` e `check` | Execução do Quality Gate para esta revisão documental |

## Pontos que exigem atenção

1. [Financeiro V2](operacao/FINANCEIRO_V2.md) registra uma PR histórica e condições de liberação. **As rotas já aparecem no código da main**, mas não se pode concluir que todos os fluxos estejam disponíveis ao usuário nem que as migrations tenham sido aplicadas.
2. [Supabase runtime](tiss/SUPABASE_RUNTIME.md), [auditoria](AUDITORIA_PAGINAS.md), [gap analysis](clinica/GAP_HIS_MEDSYNC_AMBULATORIAL.md) e notas de setembro são **snapshots históricos**. Versões de Edge Functions, findings e status de integração devem ser conferidos novamente no ambiente-alvo.
3. Um schema/XSD ou endpoint descrito não prova homologação. Cada operadora exige validação de **ANS, canal, ambiente, prestador, versão, certificado quando aplicável e operação real**.
4. A documentação reutilizável é o contrato desejado do domínio, não um inventário de funcionalidades comprovadamente implantadas.

## Evidência mínima para mudar uma classificação

Registrar data, branch/SHA, ambiente, migrations presentes, CI/testes, cenário funcional validado, operador/tenant/unidade sem dados pessoais desnecessários, resultado e aprovação. Para TISS incluir resposta mascarada e consistência dos totais sem segredos. Para financeiro verificar que análise, previsão e crédito bancário não são convertidos automaticamente em pagamento.

Mudanças só documentais **não executam testes, migrations ou deploy**. Consulte o [guia de desenvolvimento](GUIA_DESENVOLVIMENTO.md).