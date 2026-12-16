# SulAmérica — TISS Faturamento 4.03.00

> **Estado documental — 30/10/2026:** Resumo técnico fundamentado no material fornecido da SulAmérica 4.03.00. A disponibilidade de endpoint ou documentação de faturamento **não** demonstra que Conciliação/Clínica já está homologada para envio ou retorno; validar cada operação de forma controlada. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/_shared/tissTransport.ts`, configurações por convênio e testes reais de homologação.

Baseado no arquivo fornecido **Documentação Técnica_ TISS - Faturamento 4.03.00-210526-175941.pdf**.

## Operações documentadas

| Ambiente | Envio de lote | Status de protocolo |
| --- | --- | --- |
| Homologação | `https://faturamento-tiss-develop.executivoslab.com.br/tissws/tissLoteGuiasV4_03_00` | `https://faturamento-tiss-develop.executivoslab.com.br/tissws/tissSolicitacaoStatusProtocoloV4_03_00` |
| Produção | `https://faturamento-tiss.paas.sulamerica.com.br/tissws/tissLoteGuiasV4_03_00` | `https://faturamento-tiss.paas.sulamerica.com.br/tissws/tissSolicitacaoStatusProtocoloV4_03_00` |

- Método: POST SOAP.
- TISS: 4.03.00.
- Autenticação documentada: `loginPrestador` e `senhaPrestador` em `loginSenhaPrestador` no cabeçalho TISS.
- Lote: até 100 guias.
- Sucesso de envio: `protocoloRecebimentoWS` com lote/protocolo/valor.
- Status: `situacaoProtocoloWS` com status, lote, valores processado/glosa/liberado, guias e motivos de glosa.
- Falha exemplificada: SOAP Fault, incluindo `Hash inválido`.

## Integração MedSync

### Clínica
1. Gera o XML TISS 4.03.00 pelo motor clínico.
2. Transmite pelo endpoint de lote.
3. Persiste o protocolo no lote e nas guias.
4. O botão **Consultar status na operadora** envia a solicitação por protocolo.
5. A resposta completa é preservada na fila TISS e encaminhada ao motor da Conciliação.

### Conciliação
A resposta de status é armazenada em `tiss_mensagens_recebidas` e processada pelo pipeline já existente de retorno TISS. O parser de `STATUS_PROTOCOLO` materializa detalhes por guia e glosas nas tabelas oficiais.

## Limites da documentação

O arquivo recebido não documenta endpoints para demonstrativo de análise de conta, demonstrativo de pagamento ou recurso de glosa. O provider não inventa esses endpoints: eles permanecem indisponíveis até documentação adicional.

## Ativação

A migration cria a configuração SulAmérica como **inativa** em homologação. Antes de ativar:
- informar login do prestador;
- informar senha do prestador;
- informar código do prestador na operadora para cada unidade/escopo necessário;
- testar um protocolo real em homologação;
- somente depois promover para produção.


## Complemento documental — 16/12/2026

O fluxo de transmissão descrito é condicionado à liberação e homologação. HTTP 200 não comprova aceite; validar recibo, lote e guias. Após timeout de transmissão, recuperar evidência antes de repetir. Não houve novo teste real nesta revisão.
