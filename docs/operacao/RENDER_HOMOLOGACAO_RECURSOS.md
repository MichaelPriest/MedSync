# Publicar MedSync de homologação no Render

**Escopo:** testar a branch `feature/recurso-replica-treplica-mvp` sem alterar o serviço de produção na Vercel nem mesclar a PR #206.

## Opção 1 — Blueprint preparado

1. Acessar https://dashboard.render.com/ e escolher **New > Blueprint**.
2. Autorizar o GitHub (inclusive acesso ao repositório privado `MichaelPriest/MedSync`, se necessário).
3. Selecionar o repositório e a branch `feature/recurso-replica-treplica-mvp`. O arquivo padrão `render.yaml` já está na raiz.
4. Conferir o serviço estático `medsync-recursos-homologacao` e preencher **VITE_SUPABASE_URL** e **VITE_SUPABASE_ANON_KEY** com os valores do projeto Supabase **de homologação**.
5. Criar o Blueprint e conferir o primeiro deploy. O Render fornecerá a URL `https://<nome-real>.onrender.com` — não presumir o endereço antes de o serviço existir.
6. O `render.yaml` deixa o auto-deploy **desativado** para evitar publicações involuntárias. Para enviar atualizações, usar Render > serviço > Manual Deploy > Deploy latest commit.

O Render é gratuito para sites estáticos sujeito a quotas de banda e minutos. O serviço é frontend e NÃO substitui o Supabase.

## Opção 2 — Static Site manual

- New > **Static Site**, conectar `MichaelPriest/MedSync`.
- Branch: `feature/recurso-replica-treplica-mvp`; Root Directory: vazio.
- Build Command: `npm ci && npm run build`.
- Publish Directory: `dist`.
- Variáveis de build: `NODE_VERSION=24`, `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
- Redirects/Rewrites: **Rewrite** `/*` para `/index.html`.
- Para reduzir riscos, desabilitar auto-deploy até homologação.

## Supabase e autenticação

A conexão depende das variáveis de build do Vite (`VITE_*` são incluídas no bundle e **não são segredos**). Nunca fornecer chaves `service_role`, `SUPABASE_SERVICE_ROLE_KEY`, senhas ou tokens privados ao frontend.

Preferir **projeto Supabase separado de homologação**, com esquema e migrations previamente verificados e dados fictícios. **Um novo site Render usando as credenciais do Supabase de produção continua gravando no banco de produção**, apesar da URL de testes. Evitar essa configuração para criar, protocolar ou decidir recursos.

As migrations `20261030180000_recurso_instancias_replica_treplica.sql` e `20261030190000_recurso_instancias_documentos_privados.sql` ainda precisam ser testadas e aplicadas **no projeto de homologação**, não em produção. Sem elas as telas de instâncias mostrarão erro, mesmo que o site publique com sucesso.

Adicionar a URL efetiva da hospedagem Render nas configurações de Auth do Supabase de homologação (URL Configuration / Redirect URLs) para os fluxos de confirmação, redefinição de senha e redirecionamento do login, se usados. Confirmar a rota `/login` e login válido de usuário de teste.

## URLs de navegação (após criação)

- `https://<host-render>/conciliacao/recursos/instancias`
- `https://<host-render>/conciliacao/recursos/regras`
- `https://<host-render>/clinica/recursos/instancias`
- `https://<host-render>/clinica/recursos/regras`

Acesso depende de login, tenant, licença/features e permissões de administrador para regras e decisões.

## Limites importantes

A PR #206 está em revisão; o envio automático XML TISS de réplica/tréplica permanece bloqueado. Os testes de infraestrutura e RLS no banco de homologação ainda são pendentes; publicação do frontend **não significa liberação operacional**.

Fontes oficiais:
- https://render.com/docs/static-sites
- https://render.com/docs/infrastructure-as-code
- https://render.com/docs/blueprint-spec
- https://render.com/docs/deploy-create-react-app
- https://render.com/docs/node-version
