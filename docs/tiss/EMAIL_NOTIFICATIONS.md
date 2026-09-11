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
- `aguardando_configuracao`: estado legado mantido para compatibilidade;
- `enviado`: todos os destinatários receberam;
- `sem_destinatarios`: não havia perfil elegível.

Claims `enviando` abandonados por mais de 15 minutos são liberados automaticamente para nova tentativa.

## Segurança e idempotência

`tiss-email-notifier` roda no Supabase e continua sendo o responsável por montar o resumo a partir dos dados persistidos. Ele recebe apenas `evento_id` e um `dispatch_token` aleatório de 192 bits gerado para aquele evento, valida ambos no banco e reconstrói destinatários/conteúdo sem aceitar tenant arbitrário do chamador.

O envio SMTP não ocorre dentro do Supabase. O notifier chama o relay Node da Vercel em `/api/tiss-email-send`, enviando evento, token, destinatário e o conteúdo já sanitizado. Antes de abrir uma conexão com o Gmail, o relay chama `authorize_tiss_email_delivery`: a entrega só é autorizada quando o evento está em `enviando`, o token confere por hash e o e-mail pertence a um perfil ativo do mesmo tenant que não optou por sair das notificações.

O mapa `provider_message_ids` permanece na fila e permite retomar envios parciais sem repetir destinatários já confirmados pelo provider.

## Gmail SMTP na Vercel

As credenciais ficam exclusivamente nas Environment Variables do projeto `med-sync` na Vercel:

- `GMAIL_SMTP_USER` — endereço Gmail completo usado para autenticação;
- `GMAIL_SMTP_APP_PASSWORD` — senha de app do Google; espaços são removidos antes da autenticação;
- `MEDSYNC_EMAIL_FROM` — remetente do e-mail. O endereço deve ser o mesmo de `GMAIL_SMTP_USER`; pode ser informado como `MedSync <conta@gmail.com>`.

O relay usa `smtp.gmail.com`, porta `587`, `STARTTLS` e `AUTH LOGIN`. A senha normal da conta Google não deve ser usada nem versionada.

A função da Vercel também usa `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` somente para chamar a RPC de autorização. Esses valores já são públicos no frontend; nenhum `service_role` é armazenado na Vercel para o relay.

O endereço do sistema nos links usa `MEDSYNC_APP_URL` no Supabase quando definido e, como fallback de produção, `https://medsyncconciliacao.vercel.app`.
