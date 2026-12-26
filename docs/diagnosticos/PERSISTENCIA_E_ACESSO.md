# Diagnósticos — recepção multi-itens e controle de acesso

## Entrega e limites
- `reception.js` executa em memória pedido multi-itens com snapshot de catálogo/formulário/cobrança, pagador separado por exame, totais por modalidade sem reconhecimento de receita, revisão otimista, trilha por ator e validação do intervalo de agenda do mesmo paciente dentro do pedido.
- RBAC simulado: recepção cria e agenda; triagem recebe; técnico executa e redige; revisor distinto do autor revisa; faturamento consulta estimativa; administração configura (sem liberação clínica). Permissões por tenant, unidade, usuário ativo e habilitação explícita. Nenhuma confiança em papéis da UI na futura API.
- Sandbox DEV protegido pelo acesso da plataforma; nenhuma leitura ou escrita de dados reais.
- `SCHEMA_PROPOSTO.sql` é proposta de DDL para dez tabelas privadas, sem exposição, sem dados, sem GRANT e com RLS deny-by-default. Não é uma migration, não foi executado, não ativa Diagnósticos e não é seguro tratar como API pronta. O ambiente atual não possui Supabase CLI/PostgreSQL local; não testar no banco de produção.

## Integração com infraestrutura existente
A revisão do código confirmou `profiles(id,tenant_id,status,role)`, `tenants(id)`, `unidades(id,tenant_id,status)`, `clinica_pacientes`, `clinica_profissionais`, `saas_features`, `saas_produto_features` e contextos Auth/Tenant/Entitlements. Antes da migration, validar tipos, constraints, RLS e funções reais no ambiente isolado. Não duplicar identidade clínica; a referência paciente/solicitante precisa ser autenticada, vinculada a tenant e unidade de acordo com regras assistenciais. A tabela de escopo não prova que unidade pertence ao tenant: verificar em provisionamento e toda operação, com vínculo composto ao cadastro existente quando confirmado.

## Contrato do futuro servidor
1. Autenticar JWT e consultar perfil ativo da sessão, tenant, unidade ativa, entitlement independente `diagnosticos` e papel concedido naquela unidade. Não autorizar por metadata editável pelo usuário ou por seleção de unidade no browser.
2. Manter esquema privado fora do Data API; projetar API mínima com autorização no servidor. Não conceder bypass/service role ao navegador.
3. Criar pedido e itens em transação atômica; resolver mapeamento válido único por contrato/competência, ausência/ambiguidade impede cobrança. Snapshot imutável, vínculo composto com modelo e exame. Não considerar preços SUS como pagamento.
4. Publicar catálogo/formulário somente após aprovação técnica; imutabilidade de versão e revisão histórica precisam de enforcement adicional antes da persistência.
5. Agendar com controle concorrente por paciente e recurso entre pedidos, não apenas dentro do pedido; conferir unidades e fuso. Implementar restrições de exclusão/locks no banco e garantir cancelamento/reagendamento com histórico.
6. Alterar estado com bloqueio/revisão otimista no banco, validar condição anterior e inserir evento idempotente na mesma transação. Resultados provisórios versionados; revisão independente, CQ e comunicação crítica. Bloquear estado de liberação, assinatura, faturamento e transmissão nesta fase.
7. Revalidar autor/profissional e direito de acesso por ação, limitar campos e auditar consultas sem conteúdo clínico em logs.
8. Testar em ambiente descartável com fixtures sintéticas de dois tenants e duas unidades: cross-tenant, revogação, usuário sem produto, papel inadequado, concorrência, referência inválida, versões e recuperação.

Políticas de leitura e escrita reais, transações, integridade de cadastro compartilhado e teste SQL/RLS são gates pendentes. RLS sem políticas protege contra acesso direto normal, não contra backend privilegiado; manter bloqueio independente de ambiente.
