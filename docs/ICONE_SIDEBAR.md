# Pacote de ícones da sidebar MedSync

Revisão: 24/11/2026. O catálogo vetorial é implementado em [MedSyncSidebarIcons.jsx](../src/components/layout/MedSyncSidebarIcons.jsx), usando Lucide React já instalado no projeto. Não requer downloads, fontes de ícones ou bibliotecas adicionais.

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

## Uso e manutenção

- Adicione a nova rota ao mapa `routes` do catálogo e escolha símbolo e família cromática.
- Para novo grupo, registre seu rótulo em `sections`.
- Use `<MedSyncSidebarIcon href={item.href} fallback={Icon} active={active} />` em atalhos e `section` + `compact` em cabeçalhos.
- Use `onDark` em superfícies escuras fixas, independentemente do tema global.
- Preserve os rótulos e o nome acessível do link; o SVG é decorativo.
- Não altere entitlements, papéis ou destinos para aplicar ícones.

O teste [sidebarIconPack.test.mjs](../tests/sidebarIconPack.test.mjs) verifica cobertura do catálogo e uso nos componentes. Rode `node --test tests/sidebarIconPack.test.mjs` e `npm run build` antes da liberação. A inspeção visual em tema claro, escuro, menu recolhido e dispositivo móvel é complementar.
