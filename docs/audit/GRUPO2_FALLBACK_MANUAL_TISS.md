# Grupo 2 — fallback manual TISS

## Princípio

WebService é uma automação, não um pré-requisito para operar o MedSync.

Operadoras sem WebService, sem homologação ativa ou com integração temporariamente indisponível devem continuar suportadas por fluxo manual auditável.

## O que permanece permitido manualmente

- importar Demonstrativo de Análise de Conta;
- importar Demonstrativo de Pagamento;
- importar/registrar retorno de recurso quando houver documento correspondente;
- anexar protocolo, nota fiscal, XML, PDF e demais evidências;
- registrar glosa/análise baseada em documento recebido;
- corrigir cadastro operacional e vínculos quando a identificação for inequívoca;
- encaminhar divergências para revisão e fechamento humano.

## O que não pode ser inferido manualmente

- status de protocolo não prova pagamento;
- valor liberado/analisado não é `valor_pago`;
- previsão de pagamento não é data real de pagamento;
- total agregado de um demonstrativo não pode ser aplicado a uma conciliação individual;
- `valor_pago` e `valor_pago_guia` somente podem ser materializados quando houver Demonstrativo de Pagamento TISS persistido como evidência.

## UX esperada

Atalhos legados como **Registrar Pagamento** ou **Baixa Parcial** não devem simplesmente desaparecer nem deixar o usuário sem alternativa. Eles devem direcionar ao fluxo **Importar Demonstrativo**, preservando quando possível o contexto da conciliação/guia.

Para convênios com WebService, o mesmo demonstrativo pode chegar automaticamente. Para convênios sem WebService, o usuário fornece o arquivo manualmente. O processador financeiro e as regras de integridade devem ser os mesmos nos dois caminhos.

## Auditoria

O fluxo manual deve manter:

- usuário responsável;
- data/hora;
- arquivo/evidência privada;
- protocolo/lote/guia identificados;
- resultado do processamento;
- motivo de revisão quando houver ambiguidade.

Nenhum vínculo ambíguo deve ser resolvido por tentativa.
