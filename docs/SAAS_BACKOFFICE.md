# Backoffice SaaS MedSync

> **Estado documental — 30/10/2026:** Guia funcional do backoffice SaaS. A existência de páginas/planos/billing no código não demonstra gateway ativo, receita real ou liberação a todos os usuários. Privilégios de plataforma são separados do `admin_grupo` do tenant. [Índice de documentação](README.md).
>
> **Rastreabilidade:** `src/App.jsx`, `src/contexts/AuthContext.jsx`, `src/contexts/EntitlementsContext.jsx` e funções de billing.

## Áreas administrativas

- Dashboard da Plataforma: indicadores reais de tenants, assinaturas, billing e leads.
- Empresas: cadastro e administração global de tenants.
- Assinaturas: visão provider-aware das assinaturas persistidas.
- Faturamento: visão financeira baseada em faturas e pagamentos reais.
- Billing: status do gateway, assinaturas, faturas, pagamentos e eventos de webhook.
- Planos: catálogo comercial, preços, publicação, visibilidade e checkout.
- Funcionalidades: matriz de entitlements por plano.
- Uso & Limites: consumo agregado por tenant sem abrir dados sensíveis do cliente.
- Leads: funil comercial que será alimentado pela landing pública.
- Administradores: gestão separada de platform admins.
- Relatórios SaaS: indicadores históricos baseados somente em dados persistidos.

## Regras de segurança

- Rotas globais exigem `platformAdminOnly`.
- `admin_grupo` continua restrito ao tenant do cliente.
- RPCs globais verificam `private.is_platform_admin()` antes de retornar dados.
- A página Uso & Limites consome somente agregados de usuários, unidades e guias.
- Eventos de billing são expostos sem payload bruto.

## Regras comerciais atuais

- Preços continuam administráveis no catálogo, mas não foram definidos como oferta final.
- `pricing_status`, `public_visible` e `checkout_enabled` são controles independentes.
- Checkout só pode ser habilitado pela UI quando o preço está publicado e há preço positivo.
- A infraestrutura Asaas não cria cobrança apenas por existir: o plano precisa estar publicado e com checkout habilitado.
- Billing enforcement permanece em modo de transição até ativação explícita por tenant.

## Dados simulados

As rotas SaaS de Dashboard, Assinaturas, Faturamento, Planos e Relatórios não usam mais preços hardcoded nem clientes/receitas mock. Quando não existem registros reais, as telas exibem estado vazio.


## Complemento de revisão — 16/12/2026

Checklist de revalidação: testar acesso negativo de admin_grupo às rotas e RPCs globais, segregação entre tenants, entitlements e eventos de billing idempotentes. Conferir gateway e enforcement no ambiente alvo antes de publicar oferta. Estado comercial e runtime não foram revalidados em dezembro.
