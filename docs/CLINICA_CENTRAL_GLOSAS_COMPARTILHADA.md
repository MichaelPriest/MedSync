# Clínica — Central de Glosas e Recursos compartilhada

A tela Clínica / Glosas e Recursos passa a carregar as mesmas tabelas e usar o
mesmo serviço paginado da Central da Conciliação, sem copiar registros nem
alterar o banco. A origem inicial é **Todas as conciliações**. Use o filtro
**Originadas na Clínica** para preservar a visão clínica anterior ou
**Demais conciliações** para as demais origens.

A tela clínica verifica as unidades do tenant com a RPC existente
`usuario_tem_acesso_unidade`. A consulta filtra tenant e unidades autorizadas;
vínculos inconsistentes ou sem conciliação autorizada não aparecem na Clínica.
Por isso os totais podem diferir da Central de Conciliação quando existirem
registros órfãos/inconsistentes ou unidades não autorizadas. A tela de
Conciliação mantém sua consulta e apresentação existentes.

Indicadores respondem aos filtros de origem, competência, convênio, situação
e busca. Deferimento é resultado administrativo, não crédito recebido. Os
links continuam abrindo as páginas clínicas existentes de Glosas e Recursos.
O campo guia não presume a primeira guia de um lote; quando a glosa não
informa o número, aparece um traço.

Nenhuma migration, alteração de valores ou transmissão TISS. A autorização
prévia no cliente e nas consultas não substitui políticas RLS nos endpoints
legados; validar usuários de diferentes unidades na homologação.


## Consolidação por lote na Clínica

A grade exibe uma linha por ID da conciliação, preservando lotes de mesmo
número em unidades/convênios/protocolos diferentes. Glosas e recursos têm
contagem por identificador, valores são somados em centavos e o saldo
administrativo segue o cálculo existente por glosa. Os indicadores de
pendência e recurso aberto contam **lotes**, não itens. Busca por guia,
código de glosa e situação seleciona o lote inteiro; os totais continuam
integrais. A Conciliação mantém sua grade detalhada por glosa. Testes em
`tests/clinicaCentralGlosasPorLote.test.mjs`.

A coluna Glosa aceita lê `conciliacoes.valor_glosa_aceito` uma vez por lote;
não altera o saldo administrativo existente. Protocolo de faturamento usa
`conciliacoes.protocolo`; protocolos de recurso usam `recursos.numero_protocolo`
(distintos, sem inferir números ausentes). Ambos são pesquisáveis. Detalhes
abrem painel somente leitura com glosas e recursos já autorizados da lista.
