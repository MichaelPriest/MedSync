# Nova Conciliação — consulta assistida por WebService

## Objetivo

Permitir que o usuário confirme um lote/protocolo diretamente no WebService antes de criar a conciliação, inclusive quando o lote existe no portal da operadora mas ainda não existe no MedSync.

O recurso é genérico para convênios com integração TISS ativa. Ele não tenta enumerar todos os lotes da operadora: parte de quatro dados informados pelo usuário — unidade, convênio, pré-nota/lote e protocolo — e faz uma consulta de situação do protocolo.

## Fluxo

1. O usuário seleciona a unidade e o convênio.
2. Informa pré-nota/lote e protocolo.
3. O MedSync resolve a identidade do prestador pelo vínculo unidade/convênio e pela configuração da integração.
4. O backend escolhe o canal técnico configurado: `DIRECT` ou `ORIZON`.
5. É enviada apenas a consulta `SOLIC_STATUS_PROTOCOLO`.
6. O retorno é resumido na tela sem persistir XML nem alterar conciliações.
7. **Usar dados do WebService** só fica disponível quando o retorno confirma explicitamente o mesmo protocolo e o mesmo lote/pré-nota.
8. O usuário revisa o formulário e salva a conciliação pelo fluxo normal.

## Regras de identidade

- Nunca escolher código de prestador por aproximação.
- O código vinculado à unidade tem prioridade quando representa uma identidade configurada para aquele convênio.
- Diferenças apenas de zeros à esquerda são canonicalizadas para o código persistido na configuração do convênio.
- Se houver múltiplos códigos possíveis e a unidade não resolver o contexto, a consulta é bloqueada.
- O provider Orizon reutiliza o adapter Orizon; integrações diretas usam o transporte TISS configurado para o convênio.

## Integridade financeira

A consulta de pré-cadastro é somente leitura.

- não cria nem atualiza `conciliacoes`;
- não persiste o XML retornado;
- não cria glosa;
- não materializa pagamento;
- status `Pagamento efetuado` continua sendo apenas estado técnico do protocolo;
- `valor_pago` somente pode ser materializado por demonstrativo de pagamento válido processado pelo fluxo financeiro TISS.

O valor informado/apresentado retornado pelo status pode auxiliar o preenchimento do formulário, mas não comprova recebimento.

## Retorno incompleto ou divergente

Se a operadora não devolver lote/protocolo suficientes para confirmar a identidade, o MedSync mostra o resultado, mas bloqueia o preenchimento automático. O mesmo ocorre quando o protocolo ou lote retornado divergem do informado.

O cadastro manual permanece disponível para que indisponibilidade ou limitação do WebService não interrompa o trabalho do usuário.

## Segurança

A Edge Function `tiss-conciliation-prefill` exige JWT de usuário autenticado, valida tenant, unidade e convênio, usa apenas credenciais já armazenadas no backend e nunca devolve senha, chave, hash ou XML bruto ao navegador.
