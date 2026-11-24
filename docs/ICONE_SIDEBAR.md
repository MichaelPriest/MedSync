# Pacote de ícones da sidebar MedSync

Revisão: 24/11/2026. O catálogo vetorial é implementado em [MedSyncSidebarIcons.jsx](../src/components/layout/MedSyncSidebarIcons.jsx), com pictogramas SVG próprios para todas as rotas e cabeçalhos cadastrados. Não requer downloads, fontes de ícones ou bibliotecas adicionais.

## Paleta e organização

| Família | Cor | Aplicação |
|---|---|---|
| Início e operação | Azul | Visão geral, recepção, agenda e relatórios |
| Assistência | Ciano | Pacientes, profissionais, atendimento, prontuário |
| TISS | Violeta | Autorizações, guias, lotes, integrações |
| Financeiro | Verde | Conciliação bancária, recebimentos, fechamento |
| Suprimentos | Âmbar | Compras, estoque, catálogo |
| Alertas | Rosa | Glosas, pendências, notificações |
| Administração | Cinza azulado | Cadastros, estrutura, contratos, configurações |

O pacote contempla 54 rotas únicas das sidebars da Clínica, Conciliação e SaaS, além dos cabeçalhos de seção, seletor de produtos e ações auxiliares. Ícones de atualização, automação, importação e fechamento possuem símbolos diferenciados. O atalho ativo fica azul (ou branco sobre o fundo ativo SaaS). Os ícones são vetoriais, com fundo de categoria e contraste adaptado ao modo escuro; rótulos e permissões permanecem definidos nos menus existentes.

## Refinamento de Convênios e TISS — versão 2

Os pictogramas próprios estão em [MedSyncTissIcons.jsx](../src/components/layout/MedSyncTissIcons.jsx), em SVG de 24 × 24, com traço de 1,9 e cor herdada do tema.

| Atalho | Pictograma | Família |
|---|---|---|
| Convênios | Carteirinha com beneficiário e cruz médica | Lilás |
| Autorizações | Guia com confirmação | Verde-azulado |
| Faturamento TISS | Guia médica com cobrança | Violeta |
| Lotes TISS | Pilha de guias médicas | Índigo |
| Glosas e recursos | Guia com alerta | Rosa |
| Retornos TISS | Guia com seta de retorno | Azul |
| Atualização TISS | Sincronização | Azul |
| Automação TISS | Fluxo conectado | Azul |
| Contratos e tabelas | Documento com acordo | Lilás |
| Tabelas TISS | Grade tabular | Índigo |

As rotas, permissões e rótulos permanecem inalterados. Os ícones são decorativos; a situação real de uma autorização não é indicada pelo símbolo de navegação.

## Versão 3 — extensão para todos os atalhos

O módulo [MedSyncCoreIcons.jsx](../src/components/layout/MedSyncCoreIcons.jsx) adiciona 47 pictogramas vetoriais próprios aos 9 símbolos de Convênios e TISS da versão 2. O catálogo contém 56 desenhos distintos, 54 rotas e 74 associações (incluindo seções e ações auxiliares). Atalhos equivalentes podem compartilhar o mesmo símbolo.

| Área | Exemplos de metáforas visuais |
|---|---|
| Recepção e agenda | Balcão de recepção, calendário de sessão, fila de pessoas, monitor de chamada |
| Assistência | Ficha de paciente, profissional com estetoscópio, coração com sinal clínico, pasta de prontuário |
| Administração da clínica | Planta de salas, unidade de saúde, ajustes operacionais |
| Financeiro e estoque | Extrato de cobrança, prateleira de estoque, catálogo de itens |
| Conciliação | Comparação de registros, demonstrativo importado, conferência, banco, calendário de fechamento |
| SaaS | Painel de módulos, empresas, assinatura, infraestrutura de billing, planos, medidor de limites |

Todos os desenhos usam a grade de 24 × 24, traço uniforme e herdam a cor da categoria. As rotas, entitlements e permissões permanecem os mesmos. A verificação estática confirmou 54 rotas cobertas, 74 associações válidas e 56 símbolos exportados. O teste automatizado verifica regressões de cobertura e exportação. A inspeção visual e o build devem ser confirmados separadamente.

## Versão 4 — páginas internas e ícones ausentes

O catálogo passou a incluir 73 desenhos próprios (56 existentes e 17 novos para as páginas internas). Foram reutilizados os símbolos em cabeçalhos, indicadores, navegação interna e ações dos módulos Clínica, Conciliação e SaaS. Os desenhos novos incluem baixa sequencial, vínculo/desvínculo de autorização, PIC, anamneses, responsáveis, escola, documentos, consentimentos, evolução, faltas, NPS, conteúdo, feed, nota fiscal, envio e histórico TISS.

O [MedSyncContextIcon](../src/components/layout/MedSyncContextIcon.jsx) preenche ícones ausentes nos cabeçalhos dos drawers e modais, painéis e seções de formulário, abas e outros componentes compartilhados da Clínica. A Central do Paciente usa um mapa explícito de seção/subseção. Para títulos não mapeados, a alternativa é um documento neutro. Ícones universais de controles (fechar, salvar, editar, excluir, filtrar, busca e indicadores de estado) podem continuar sendo Lucide por clareza e acessibilidade. Os símbolos SVG aceitam tamanho, cor e espessura de traço.

A revisão é visual e preserva as permissões, rotas e operações. A inspeção estática e a compilação/validação no navegador são evidências distintas.

## Uso e manutenção

- Adicione a nova rota ao mapa `routes` do catálogo e escolha símbolo e família cromática.
- Para novo grupo, registre seu rótulo em `sections`.
- Use `<MedSyncSidebarIcon href={item.href} fallback={Icon} active={active} />` em atalhos e `section` + `compact` em cabeçalhos.
- Use `onDark` em superfícies escuras fixas, independentemente do tema global.
- Preserve os rótulos e o nome acessível do link; o SVG é decorativo.
- Não altere entitlements, papéis ou destinos para aplicar ícones.

O teste [sidebarIconPack.test.mjs](../tests/sidebarIconPack.test.mjs) verifica cobertura do catálogo e uso nos componentes. Rode `node --test tests/sidebarIconPack.test.mjs` e `npm run build` antes da liberação. A inspeção visual em tema claro, escuro, menu recolhido e dispositivo móvel é complementar.
