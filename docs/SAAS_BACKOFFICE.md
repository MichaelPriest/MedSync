# Backoffice SaaS MedSync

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
