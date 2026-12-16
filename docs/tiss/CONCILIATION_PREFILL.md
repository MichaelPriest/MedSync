# Nova Conciliação — consulta assistida por WebService

> **Estado documental — 30/10/2026:** Guia da consulta assistida antes do cadastro. A opção deve respeitar identidade de prestador/unidade/convênio e correspondência exata de lote/protocolo. Retorno ambíguo ou incompleto não autoriza criação automática nem aplicação financeira. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/tiss-conciliation-prefill/`, `src/pages/app/NovaConciliacao.jsx` e `src/components/tiss/ConciliacaoWebserviceAssist.jsx`.

## Objetivo

Permitir que o usuário confirme um lote/protocolo diretamente no WebService antes de criar a conciliação, inclusive quando o lote existe no portal da operadora mas ainda não existe no MedSync.

O recurso é genérico para convênios com integração TISS ativa. Ele não tenta enumerar todos os lotes da operadora: parte de quatro dados informados pelo usuário — unidade, convênio, pré-nota/lote e protocolo — e consulta o protocolo informado.

## Fluxo

1. O usuário seleciona a unidade e o convênio.
2. Informa pré-nota/lote e protocolo.
3. O MedSync resolve a identidade do prestador pelo vínculo unidade/convênio e pela configuração da integração.
4. O backend escolhe o canal técnico configurado: `DIRECT` ou `ORIZON`.
5. É enviada a consulta `SOLIC_STATUS_PROTOCOLO`.
6. Quando o protocolo não diverge do solicitado, o MedSync tenta também `SOLIC_DEMONSTRATIVO_RETORNO` do tipo **ANÁLISE DE CONTA**, usando exatamente o protocolo informado.
7. Se o demonstrativo de análise estiver disponível, lote, guias e valores de análise são resumidos na tela. Nenhum XML bruto é persistido por esse fluxo.
8. **Usar dados do WebService** só fica disponível quando o retorno confirma explicitamente o mesmo protocolo e o mesmo lote/pré-nota.
9. O usuário revisa o formulário e salva a conciliação pelo fluxo normal.

A consulta do demonstrativo é complementar. Se a operadora responder apenas o status do protocolo ou ainda não disponibilizar o demonstrativo de análise, o resultado de status continua sendo mostrado e o cadastro manual permanece disponível.

## Regras de identidade

- Nunca escolher código de prestador por aproximação.
- O código vinculado à unidade tem prioridade quando representa uma identidade configurada para aquele convênio.
- Diferenças apenas de zeros à esquerda são canonicalizadas para o código persistido na configuração do convênio.
- Se houver múltiplos códigos possíveis e a unidade não resolver o contexto, a consulta é bloqueada.
- O provider Orizon reutiliza o adapter Orizon; integrações diretas usam o transporte TISS configurado para o convênio.
- Se o status devolver explicitamente outro protocolo, o MedSync não solicita o demonstrativo de análise para evitar cruzar dados de outra cobrança.

## Dados trazidos pelo demonstrativo de análise

Quando a operadora disponibiliza o demonstrativo de análise de conta, o MedSync pode exibir:

- número do demonstrativo;
- lote/pré-nota;
- quantidade de guias;
- número da guia do prestador e da operadora;
- valor informado;
- valor processado;
- valor liberado **na análise**;
- valor de glosa **na análise**.

Os totais são lidos dos campos explícitos do demonstrativo. Se o total agregado não vier, o sistema pode somar os valores explícitos das guias retornadas. Não é calculada glosa por diferença e não é criado valor financeiro ausente.

## Integridade financeira

A consulta de pré-cadastro é somente leitura.

- não cria nem atualiza `conciliacoes`;
- não persiste o XML retornado;
- não cria glosa;
- não materializa pagamento;
- status `Pagamento efetuado` continua sendo apenas estado técnico do protocolo;
- valor liberado em demonstrativo de **análise de conta** não significa valor recebido;
- `valor_pago` somente pode ser materializado por demonstrativo de pagamento válido processado pelo fluxo financeiro TISS.

O valor informado/apresentado do demonstrativo de análise pode auxiliar o preenchimento do formulário, mas não comprova recebimento.

## Retorno incompleto ou divergente

Se a operadora não devolver lote/protocolo suficientes para confirmar a identidade, o MedSync mostra o resultado, mas bloqueia o preenchimento automático. O mesmo ocorre quando o protocolo ou lote retornado divergem do informado.

Se o status do protocolo funcionar mas o demonstrativo de análise não estiver disponível, a tela informa que os detalhes de guias/valores não vieram naquela chamada, sem transformar a indisponibilidade em erro financeiro.

O cadastro manual permanece disponível para que indisponibilidade ou limitação do WebService não interrompa o trabalho do usuário.

## Segurança

A Edge Function `tiss-conciliation-prefill` exige JWT de usuário autenticado, valida tenant, unidade e convênio, usa apenas credenciais já armazenadas no backend e nunca devolve senha, chave, hash ou XML bruto ao navegador.


## Complemento de revisão — 16/12/2026

A consulta assistida não substitui a validação individual da importação multi-XML. Conferir lote, protocolo, unidade e convênio antes da persistência; falha de um arquivo não deve induzir repetição dos lotes já gravados.
