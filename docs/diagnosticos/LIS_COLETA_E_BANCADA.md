# LIS — central de coleta, amostras e bancada (experimental)

A simulação de Diagnósticos agora contém um fluxo de amostras dentro do próprio pedido, separado da evolução do exame. Aplica-se a LIS, patologia e fluxos configurados como amostra; imagem e demais procedimentos mantêm o fluxo anterior.

| Etapa | Papel simulado | Evidência exigida |
|---|---|---|
| Coleta | COLETA | Material/recipiente fictício e identidade conferida |
| Expedição | COLETA | Identificador da amostra e referência de transporte |
| Recebimento | TRIAGEM | Identidade conferida e identificador exato |
| Aceite / rejeição | TRIAGEM | Integridade confirmada ou motivo de rejeição |
| Recoleta | COLETA | Nova tentativa, novo identificador, preservação das anteriores |
| Distribuição | TECNICO | Amostra aceita e referência de bancada |
| Controle | QUALIDADE | Ator distinto do responsável pela bancada, identificador do controle e decisão |
| Correção | QUALIDADE | Novo controle após reprovação, ação corretiva obrigatória para aprovar |
| Execução e resultados | TECNICO | Controle aprovado e referência de execução |
| Revisão | REVISOR | Ator distinto do autor do rascunho |

O domínio deriva evidências de aceite e CQ a partir da cadeia de custódia registrada, sem aceitar simples flags de aprovação fornecidas pela interface de avanço. Controle reprovado impede execução. Cada comando de amostra usa a revisão otimista do pedido, escopo tenant/unidade e papel explícito. A evolução não altera itens de imagem ou outros exames. Os dados são armazenados apenas em memória; não há emissão, assinatura ou ingestão de exames reais.

## Teste manual no sandbox DEV

1. Criar pedido de exame laboratorial demonstrativo, agendar e abrir a central de coleta no item.
2. Confirmar identidade fictícia, coletar, visualizar etiqueta textual, expedir, receber e realizar triagem.
3. Rejeitar com motivo, registrar nova coleta e repetir expedição/recebimento; verificar tentativa anterior no histórico.
4. Aceitar amostra, avançar recepção/triagem, selecionar bancada.
5. Reprovar CQ; verificar bloqueio de execução. Registrar correção fictícia, aprovar novo CQ, avançar execução.
6. Preencher formulário, revisar e verificar bloqueio de liberação clínica.

A prévia de etiqueta não é código de barras nem integração de impressora. Nenhuma regra de tubo, transporte, analito, estabilidade, valores críticos ou critério de aceitação real é definida; deve ser configurada e aprovada pelo responsável técnico.

## Persistência futura

Estender a proposta privada com papéis COLETA/QUALIDADE e entidades de espécimes/tentativas, eventos de custódia e controles de qualidade versionados, referências compostas ao item e tenant/unidade. Exigir geração transacional de accession único, imutabilidade de eventos, validação de sequência, locks/controle de versão, idempotência, autorização real server-side e segregação de papéis. A proposta SQL anterior ainda não contempla essas tabelas; não aplicar antes de atualizá-la e testar em ambiente isolado.

Próximos gates: etiqueta efetivamente escaneável, seleção de amostras compartilhadas e alíquotas, integração com leitores/impressoras, transporte entre unidades, controle interno/externo de qualidade configurável, calibração, estoque e reagentes, equipamento e resultado real. Testes de domínio não homologam nenhum desses fluxos.
