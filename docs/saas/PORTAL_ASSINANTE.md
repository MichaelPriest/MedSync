# Portal do assinante

O portal da empresa tem layout e navegação próprios. O login continua sendo o login integrado do MedSync, com três destinos.

| Entrada | Destino | Autorização |
| --- | --- | --- |
| Sistema | Seleção de empresa e módulos contratados | Perfil ativo |
| Assinante | /assinante | Administrador da empresa selecionada |
| Gestão SaaS | /dashboard-saas | Administrador da plataforma |

O seletor de empresas filtra os vínculos por papel para o acesso de assinante. A rota também exige o papel `admin_grupo`, independentemente do menu e do seletor. As consultas continuam limitadas à empresa ativa e às políticas de segurança do Supabase.

## Navegação

- `/assinante` — visão geral.
- `/assinante/assinaturas` — assinaturas.
- `/assinante/faturas` — faturas recentes.
- `/assinante/pagamentos` — pagamentos recentes.
- `/assinante/solicitacoes` — atendimento da empresa.
- `/configuracoes/conta` — perfil, preferências e configurações da conta conforme o papel.
- `/saas/minha-conta` — configurações pessoais do gestor da plataforma.
- `/saas/atendimento` — fila administrativa de solicitações.

Não há liberação automática de produto, checkout real ou cancelamento de contrato no portal. O Asaas segue em homologação. O teste do gateway é reservado ao gestor e depende de uma conta Sandbox e dos segredos configurados no Supabase. Nunca use credenciais de produção no ambiente de teste.

## Verificação

Execute `node --test tests/subscriberAccess.test.mjs` e o build do projeto. Antes de habilitar comercialmente, teste o login com um gestor da plataforma, um administrador de empresa e um usuário comum. Inclua uma conta com papéis diferentes em duas empresas para verificar a troca de contexto.
