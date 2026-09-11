# Notificações por e-mail das atualizações TISS

## Objetivo

Quando um retorno coletado automaticamente pelo WebService TISS é processado com sucesso, o MedSync gera uma notificação por e-mail para os usuários ativos da mesma organização. O e-mail é um resumo operacional da atualização e não participa do cálculo financeiro.

Uma falha no provedor de e-mail **nunca desfaz, bloqueia ou altera** a conciliação. O evento fica em uma fila durável e é reenviado automaticamente.

## Quando um e-mail é criado

O evento nasce somente quando `tiss_mensagens_recebidas.status_processamento` muda para `processado` e a mensagem possui `metadata.coleta_automatica = true`. Retornos importados manualmente não entram nesse gatilho.

A chave de idempotência de negócio é `tiss_mensagem_id`: reprocessar ou redisparar o mesmo XML não cria um novo evento de e-mail.

Quando um mesmo XML atualiza vários protocolos/lotes, os IDs presentes em `metadata.aplicacao.conciliacoes` são mantidos no mesmo evento. Assim, cada usuário recebe um único e-mail com todos os lotes afetados por aquele retorno.

## Destinatários

Recebem por padrão todos os registros de `profiles` que:

- pertencem ao mesmo `tenant_id` da mensagem TISS;
- estão com `status = ativo`;
- possuem e-mail válido;
- não definiram `preferencias.notificacoes_tiss_email = false`.

O opt-out é individual e não interfere nos demais usuários da organização.

## Conteúdo do e-mail

Para cada conciliação afetada o e-mail informa:

- lote e protocolo;
- convênio e unidade;
- competência e status final;
- valor cobrado e base para pagamento;
- valor pago bruto;
- glosa e glosa aceita;
- tributos retidos e valor líquido;
- data efetiva de pagamento;
- quantidade de guias e quantidade de guias com glosa;
- recurso solicitado, deferido, indeferido e em aberto;
- resumo do que o retorno atual acrescentou, quando disponível;
- link para a tela de detalhes da conciliação.

O e-mail não inclui nome de beneficiário, carteira, CNS, XML bruto, credenciais, certificados ou dados bancários.

## Fila e retry

A tabela interna `tiss_email_notificacoes` guarda um evento por mensagem TISS. O disparo inicial ocorre assim que o processamento automático termina. Um job `pg_cron` chamado `medsync-tiss-email-retry` revisita a fila a cada 5 minutos.

Estados possíveis:

- `pendente`: aguardando tentativa;
- `enviando`: claim temporário do worker;
- `parcial`: alguns destinatários receberam e outros ainda não;
- `erro`: falha transitória;
- `aguardando_configuracao`: provedor ainda sem credenciais;
- `enviado`: todos os destinatários receberam;
- `sem_destinatarios`: não havia perfil elegível.

Claims `enviando` abandonados por mais de 15 minutos são liberados automaticamente para nova tentativa.

## Segurança e idempotência

`tiss-email-notifier` não aceita tenant, destinatário ou conteúdo de e-mail fornecido pelo chamador. Ele recebe apenas `evento_id` e um `dispatch_token` aleatório de 192 bits gerado para aquele evento, valida ambos no banco e reconstrói destinatários/conteúdo exclusivamente a partir dos dados persistidos.

Cada envio ao provedor usa uma chave de idempotência `tiss/{mensagem_id}/{profile_id}`. O mapa de mensagens já entregues também é persistido, permitindo retomar um envio parcial sem reenviar aos usuários concluídos.

## Provedor transacional

O adapter inicial usa a API HTTP do Resend. O runtime espera dois secrets:

- `RESEND_API_KEY`;
- `MEDSYNC_EMAIL_FROM` — remetente verificado, por exemplo `MedSync <notificacoes@dominio-verificado>`.

O workflow de deploy sincroniza esses valores para os secrets das Edge Functions quando os secrets de mesmo nome estão configurados no GitHub Actions. Se ainda não estiverem configurados, os eventos ficam em `aguardando_configuracao` e o processamento TISS continua normalmente.

O endereço do sistema nos links usa `MEDSYNC_APP_URL` quando definido e, como fallback de produção, `https://medsyncconciliacao.vercel.app`.
