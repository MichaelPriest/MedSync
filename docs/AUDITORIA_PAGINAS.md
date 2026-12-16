# Auditoria completa de páginas — MedSync

Este documento registra os achados e pacotes da auditoria funcional, de segurança, integridade de dados, UX, performance e consistência das páginas do MedSync. **É um histórico de auditoria:** findings e contagens refletem a época do levantamento e devem ser reavaliados no código/ambiente atual antes de qualquer correção.

## Regras da auditoria

Prioridade: bugs → segurança → integridade de dados → experiência do usuário → performance → melhorias visuais.

Regras financeiras permanecem invariáveis durante a auditoria:

- nunca inferir pagamento a partir de status, análise ou total agregado;
- `valor_pago` só pode ser atualizado a partir de demonstrativo de pagamento;
- ambiguidades de protocolo, lote, convênio, unidade ou prestador devem permanecer para revisão humana;
- nenhuma correção visual deve alterar regras financeiras ou vínculos TISS por aproximação.

## Grupos

1. Estrutura global — App, layouts, sidebar, header, contexts, autenticação, tenant, entitlements e notificações.
2. Conciliação — Dashboard, conciliações, detalhes, guias e conferência/fechamento.
3. Financeiro/TISS — recebimentos, glosas, recursos, demonstrativos, retornos e integração.
4. Cadastros/configurações — unidades, convênios e configurações de conta/sistema.
5. SaaS/backoffice — tenants, planos, assinaturas, faturamento, funcionalidades, uso, billing, leads e administradores.
6. Público/autenticação — landing, login, registro, recuperação, termos, privacidade e LGPD.

## Grupo 1 — estrutura global

Status: concluído no primeiro pacote da auditoria (PR #63).

### Corrigidos no primeiro pacote

- **Médio — rotas inexistentes no menu do usuário:** `/perfil` e `/documentacao` não existiam no `App.jsx` e caíam no wildcard. `Meu Perfil` passou a apontar para `/configuracoes/conta` e Ajuda/Documentação foi consolidada na rota existente `/ajuda`.
- **Médio — ação sem autorização visual:** o atalho de Configurações do Sistema aparecia para usuários sem `admin_grupo`, apesar de a rota exigir esse papel. Sidebar e header agora aplicam o mesmo requisito de papel; o header também respeita o entitlement `configuracoes_sistema`.
- **Médio — loading incorreto do seletor de unidade:** `AppHeader` tentava ler `loadingUnidades`, propriedade que não existia no `TenantContext`. O header agora usa `loading` do contexto com alias explícito.
- **Melhoria — identificação do usuário:** o sidebar usava `profile.nome`, enquanto o perfil atual usa `nome_completo`. Foi adicionado fallback compatível para os dois campos.
- **Médio — atalho de notificações:** o header passa a respeitar o entitlement `notificacoes`, em linha com a rota protegida.

### Em investigação / não alterar cegamente

- **Alto — arquivos de ambiente rastreados:** existem arquivos `.env*` versionados no repositório apesar das regras do `.gitignore`. O conteúdo não deve ser exposto nem removido sem validar se o build atual depende desses arquivos e se os valores necessários já estão configurados nos ambientes de deploy.
- **Alto — granularidade de Configurações da Conta:** `/configuracoes/conta` é acessível a usuário autenticado e a tela reúne preferências pessoais e áreas administrativas do tenant. A auditoria do Grupo 4 deve separar claramente o que é perfil pessoal do que exige privilégio administrativo, validando também RLS antes de mudar o comportamento.
- **Médio — Central de Ajuda:** há links para áreas administrativas dentro do conteúdo operacional. O Grupo 4 deve alinhar a exibição desses atalhos aos papéis/entitlements sem reduzir o conteúdo de ajuda disponível ao usuário comum.

## Grupo 2 — conciliação

Status: em andamento.

### Críticos encontrados

- `Conciliacao.jsx` finalizava a conciliação gravando `data_pagamento_realizada` com a data atual, criando uma evidência de pagamento que não veio de demonstrativo.
- `conciliacaoFechamento.js` tratava `data_pagamento` — que representa previsão — como evidência de recebimento.
- `EditarConciliacao.jsx` permite editar diretamente `valor_pago` e a data real de pagamento.
- `DetalhesGuia.jsx`, `GuiasConciliacao.jsx` e `ListarConciliacoes.jsx` possuem fluxos legados que gravam `valor_pago_guia` e data de pagamento manualmente; alguns recalculam `conciliacoes.valor_pago` a partir dessas gravações.
- `GuiasConciliacao.jsx` também possui ações que inferem pagamento a partir de `valor_informado - glosa` ao conciliar guias/status.
- `UploadXML.jsx` pode receber `valorLiberadoGuia` em XML e criar a guia já com `valor_pago_guia`, embora valor liberado/analisado não seja evidência de recebimento financeiro.

### Proteções do pacote de integridade financeira

- `temRecebimentoRegistrado()` deixou de considerar `data_pagamento` como recebimento; somente valor pago, data real ou histórico de pagamento persistido podem indicar recebimento.
- foi adicionada regressão garantindo que uma previsão de pagamento isolada permaneça em `aguardando_recebimento`.
- foi adicionada proteção de banco para impedir alterações futuras de `conciliacoes.valor_pago`, `conciliacoes.data_pagamento_realizada`, `guias_tiss.valor_pago_guia` e datas reais da guia sem evidência persistida de demonstrativo TISS.
- a proteção aceita os marcadores usados pelos fluxos válidos atuais: histórico de pagamentos, demonstrativo persistido e marcadores do WebService TISS.
- para compatibilidade temporária, o fechamento legado pode continuar alterando o status, mas qualquer tentativa de preencher automaticamente a data real sem demonstrativo é descartada e a data anterior é preservada.
- nenhum valor financeiro existente foi reescrito pelo primeiro guard; ele protege atualizações futuras.

### Defesa complementar de mutações financeiras

- o cliente Supabase passa a aplicar o mesmo gate antes de `insert`, `update` e `upsert` em `conciliacoes` e `guias_tiss`;
- updates manuais exclusivos de pagamento/status financeiro terminal são bloqueados no navegador com orientação para `Financeiro > Importar Demonstrativo`;
- formulários administrativos amplos podem continuar salvando campos não financeiros, mas `valor_pago` e data real são removidos do payload quando não há evidência TISS;
- status `conciliada` de guia sem demonstrativo é neutralizado; fechamento de conciliação só preserva status terminal quando passou pelo gate de liberação;
- inserts/upserts que tragam valor liberado como se fosse pagamento são sanitizados conservadoramente: o valor liberado permanece, porém pagamento/data real são zerados/nulados e o status financeiro volta ao estado não conciliado;
- a camada PostgreSQL também passa a cobrir `INSERT OR UPDATE`, impedindo que criação direta ou upsert contorne a regra aplicada aos updates.

### Anexos privados e notificações visuais

- o bucket `anexos` permanece privado no Supabase; `logos` permanece público para os usos visuais esperados;
- o cliente passa a neutralizar chamadas legadas a `getPublicUrl()` somente no bucket `anexos`, persistindo um localizador `medsync-private://` em vez de uma falsa URL pública;
- acessos legados por `window.open()` e por links `<a href>` são convertidos em URL assinada com TTL curto no momento do clique;
- o mecanismo reconhece também URLs públicas/assinadas/autenticadas antigas do bucket para manter compatibilidade sem tornar o bucket público;
- auditoria de produção confirmou que os 857 registros atuais de `public.anexos` já possuem `storage_path` e localizador privado; não havia URL pública persistida a corrigir;
- `PrintPDFButton` deixou de usar `alert()` nativo para pop-up bloqueado/template ausente/erro e passou a usar o padrão SweetAlert2 compartilhado.

### Próximas correções do Grupo 2

- retirar visualmente das telas os controles manuais de pagamento/baixa já neutralizados, substituindo-os por navegação para o fluxo correto de demonstrativo;
- revisar ações em massa restantes para que a interface deixe explícito quando um status depende do gate de fechamento;
- corrigir o botão de exportação do Dashboard que hoje anuncia sucesso sem gerar arquivo;
- revisar as telas de guia/conciliação que ainda renderizam ações legadas de anexos e pagamento, agora apoiadas pelo guard central;
- continuar a padronização de `alert()`/`confirm()` relevantes com SweetAlert2 sem transformar mensagens leves em modal.

## Inventário de alertas nativos

A busca global encontrou usos de `alert()`/`confirm()` em componentes e páginas de conciliação, financeiro/TISS, cadastros, notificações e backoffice SaaS. A substituição será feita por grupo, usando SweetAlert2 apenas para confirmações, ações irreversíveis e erros/sucessos relevantes; mensagens pequenas continuarão não bloqueantes.

## Advisors Supabase — snapshot 10/09/2026

Os advisors foram executados novamente após a PR #62. A RPC temporária de autorização de e-mail não aparece mais nos findings.

### Segurança

- `rls_enabled_no_policy`: 22 findings (INFO), incluindo tabelas de backup e algumas tabelas internas/operacionais;
- `function_search_path_mutable`: 10 findings (WARN);
- `authenticated_security_definer_function_executable`: 13 findings (WARN);
- proteção contra senhas vazadas: desabilitada (WARN).

Nenhum finding será corrigido em massa. Cada função/policy será cruzada com seus chamadores e fluxo de autorização antes de migration.

### Performance

- foreign keys sem índice de cobertura: 32;
- RLS com reavaliação de `auth.*` por linha: 86;
- tabelas sem primary key: 14, predominantemente backups;
- índices não utilizados: 38;
- permissive policies duplicadas: 6;
- índices duplicados: 10.

Esses itens serão tratados somente quando houver ganho claro e baixo risco de regressão.

## Quality Gate

Cada pacote da auditoria deve executar `npm run check` (lint + testes + build) no CI antes do merge e validar o Vercel Preview quando houver alteração no frontend.


## Complemento de revisão — 16/12/2026

Evidências incrementais de dezembro: PR #220 (multi-XML) e #221 (Lotes TISS) integradas com CI aprovado; desempenho SQL do histórico medido. Não encerrar achados históricos sem revalidação específica. Ver ATUALIZACOES_20261216.md.
