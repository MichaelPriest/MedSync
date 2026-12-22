# Central de cobertura, autorizações e orçamentos — etapa 15

## Escopo demonstrativo
A sidebar independente contém **Autorizações e orçamentos** em Controle, com busca por paciente/exame/atendimento, filtros de pagador e situação, indicadores, documentos, valor de tabela e orçamento. A mesma análise aparece no detalhe do exame de todas as especialidades. Agenda e filas destacam a situação de cobertura. Dados sintéticos, em memória, protegidos pelo gate já existente de preview Git/administrador.

| Pagador | Fluxo demonstrativo |
|---|---|
| Particular | Orçamento por item baseado no preço congelado do catálogo, desconto de 0/5/10/15/20%, vigência, aceite ou recusa pela recepção; reabertura pelo faturamento. |
| Convênio | Conferência de elegibilidade, solicitação SP/SADT fictícia, resultado administrativo e vigência; reabertura pelo perfil autorização. |
| SUS | Instrumento do mapeamento: BPA-C (registro, sem autorização prévia), BPA-I (registro ou regulação conforme configuração demonstrativa do gestor), APAC (regulação prévia); conferência/decisão e vigência. |

Os limites de 90 dias de intervalo e opções de desconto são exclusivamente parâmetros artificiais de teste, não regras oficiais universais. Nenhum orçamento é uma cobrança, nenhuma decisão é autorização oficial de operadora ou gestor SUS, nenhum código ou protocolo é real. O total líquido de orçamentos aceitos aparece separado da estimativa bruta dos pedidos; não há recebimento, nota fiscal, conta, glosa ou produção oficial.

## Controles
- Cobertura e conferência documental são independentes por item, inclusive em pedidos mistos. A reserva pode preceder a análise. Coleta, preparo de estudo de imagem e recepção/triagem exigem cobertura demonstrativa válida para a data do exame (não confundir com validade clínica).
- A remarcação reabre conferência documental. Se a data nova cair fora da vigência do aceite/decisão, a situação calculada é fora da validade e o item deve passar por nova análise. Cancelamento exclui os valores do total ativo.
- Abertura, recusa, aceite e reabertura exigem papel simulado, tenant/unidade, revisão concorrente, confirmação, cronologia e motivo enumerado quando aplicável. Eventos conservam ante/depois. Uma vez iniciado o trabalho técnico, não há reabertura administrativa pela interface.
- RBAC cliente é apenas modelo de referência; servidor, transação, idempotência, auditoria append-only persistente, validação clínica e regras de exceção ainda precisam ser implementados/homologados. A política simulada não deve impedir assistência necessária no mundo real.

## Referências oficiais e pendências para uso real
- [Ministério da Saúde — SIGTAP: instrumentos de registro](https://wiki.datasus.gov.br/sigtap/index.php/Gerais): BPA-C, BPA-I e APAC possuem regras próprias; BPA-I pode depender de autorização conforme definição do gestor. Conferir procedimento, complexidade, competência, atributos e CNES no catálogo oficial e contratos locais antes de qualquer implantação.
- [ANS — Padrão TISS, componente organizacional (documento março/2025)](https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss/PadraoTISS_ComponenteOrganizacional_202503.pdf): referência do modelo de autorização e SP/SADT. A versão citada não é declaração de vigência em dezembro/2026; usar catálogo, XSD, WSDL, regras por operadora e vigência oficiais no futuro.
- Verificar versões oficiais contemporâneas de TUSS/TISS, SIGTAP/SIA-SUS e regras locais antes de homologação; implementar múltiplas guias, quantidades, procedimentos complementares, regras de autorização facultativa, exceções, autorização retroativa, recursos, lote, retornos, repasses, custos e trilha segura. Não enviar dados reais.

## Aceitação
Criar atendimento com três pagadores e marcar os exames. Emitir orçamento e registrar aceite para Particular; confirmar elegibilidade, solicitação e retorno para Convênio; selecionar fluxo demonstrativo e conferir/decidir para SUS. Conferir que nenhum item pendente avança à etapa técnica, independentemente dos demais. Remarcar para data fora da vigência, constatar bloqueio, reconferir documentação e renovar análise. Cancelar item ainda não executado e observar exclusão da estimativa ativa. Consultar histórico, central e faturamento. Os testes de domínio cobrem os fluxos e a proteção da base experimental.
