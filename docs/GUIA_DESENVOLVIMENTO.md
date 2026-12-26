# Guia de desenvolvimento, testes e entrega

## Diagnósticos — desenvolvimento em branch (21/12/2026)

Trabalhar em `feat/diagnosticos-foundation`; testes isolados `node --test tests/diagnosticosFoundation.test.mjs`. O sandbox em `/diagnosticos/sandbox` requer Vite em modo desenvolvimento e administrador da plataforma; somente dados sintéticos, sem persistência. Usar projeto de homologação, nunca credenciais de produção. Sem alterações de workflows ou migrations nesta fase. [Roadmap](diagnosticos/README.md).

Revisão: 30/10/2026. Comandos extraídos do `package.json` da branch `main` nesta data.

## Pré-requisitos

- Node.js **24.x**; npm (o projeto declara `npm@11.4.2`).
- Acesso autorizado ao projeto Supabase de desenvolvimento/homologação e às variáveis de ambiente desse ambiente.
- Nenhum segredo, service role, certificado de operadora ou dado real de paciente deve ser salvo no repositório.

## Iniciar a aplicação

```bash
npm install
npm run dev
```

Configure, no ambiente local, sem versionar credenciais:

```dotenv
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_PUBLICA_DO_PROJETO
```

Essas variáveis são lidas em `src/lib/supabase/client.js`. Serviços de backend/TISS e relay de e-mail têm outros segredos próprios, **que não devem usar o prefixo VITE_** nem ser expostos ao navegador.

## Comandos oficiais

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Vite local |
| `npm run lint` | ESLint em todo o projeto |
| `npm test` | Testes Node em `tests/*.test.mjs` |
| `npm run build` | Build de produção |
| `npm run preview` | Pré-visualização do build |
| `npm run check` | Lint + testes + build |
| `npm run dlna:bridge` | Bridge de TV/DLNA na rede local |

O workflow [Quality Gate](../.github/workflows/quality.yml) possui seus próprios passos, que precisam ser conferidos separadamente; não presumir que o workflow equivale integralmente ao comando `npm run check`.

**Situação do lint em 30/10/2026:** os erros foram resolvidos e a CI da PR #204 passou. O comando `npm run lint` continua mostrando **66 avisos** preexistentes, principalmente de hooks React/fast refresh; avisos não são fatais, erros continuam bloqueando. A limpeza das dependências React deve ser feita com revisão funcional (ver [issue #205](https://github.com/MichaelPriest/MedSync/issues/205)), antes de retornar a `--max-warnings 0`.

## Organização de modificações

1. Confirmar a rota em `src/App.jsx` e a exigência de papel/entitlement.
2. Encontrar a página/componente e seus serviços em `src/pages`, `src/services` e `src/utils`.
3. Para tabelas/autorizações, criar migration idempotente com política RLS, testando isolamento entre tenants; não usar mutation direta de produção para prototipar.
4. Para TISS, preservar XML original, deduplicação, identidade do prestador, semântica de análise versus pagamento e trilha de auditoria.
5. Acrescentar testes para uma falha corrigida e executar `npm run check` localmente.
6. Atualizar documentação de domínio, este guia (se os comandos mudarem), [índice](README.md) e manual em `src/data/manualUsuario.js` se houver mudança visível ao usuário.

## Publicação e deploy

- Frontend: `vercel.json` declara Vite, `dist` e rewrite de SPA para `index.html`.
- Supabase: `supabase/config.toml` configura a exigência de JWT por Edge Function; inspecionar individualmente cada exceção sem JWT.
- TISS: o workflow `.github/workflows/deploy-tiss-runtime.yml` é acionado ao publicar em `main` arquivos em caminhos específicos de runtime; **alterar apenas documentação não é um deploy de Edge Function**.
- Banco: migrations versionadas não significam que foram executadas em todos os ambientes. Aplicar somente pelo processo autorizado, preferencialmente em homologação primeiro.
- Integrações: credenciais/endpoints, versão TISS e identidade de prestador são específicos de operadora e unidade. Habilitar automação só após homologação documentada.

## Checklist de revisão

- [ ] Sem segredo, XML real ou dado clínico identificável no diff.
- [ ] Links e rotas da documentação conferidos.
- [ ] Sem regressão de tenant/RLS/permissões.
- [ ] Pagamento não derivado de previsão, análise ou crédito bancário isolado.
- [ ] Reprocessamento idempotente, com tratamento de lote ambiguamente identificado.
- [ ] `npm run check` executado, ou resultado/limitação explicitamente registrado.
- [ ] Preview e fluxos sensíveis validados antes de ativar para usuários.
- [ ] Evidências de operadora/ambiente e aprovação para release registradas.

Veja [Arquitetura](ARQUITETURA_ATUAL.md) e [Status e validação](STATUS_E_VALIDACAO.md).
## Desempenho e rastreabilidade de migrations

Usar EXPLAIN inicialmente sem ANALYZE em consultas potencialmente caras; executar medição real de forma controlada. Registrar plano, cardinalidade, buffers e tempo, com identificadores anonimizados. Índices CONCURRENTLY exigem execução fora de transação. Registrar alterações emergenciais do banco no repositório e verificar drift. [Caso Lotes TISS](ATUALIZACOES_20261216.md).


## Privacidade da documentação

Todo exemplo deve usar dados fictícios ou mascarados. Não publicar CNPJ de terceiros, CPF, carteira, identificadores de paciente ou prestador real. Não incluir segredos nem XML operacional identificável. Conferir também imagens e logs antes do commit.
