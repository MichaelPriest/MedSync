-- O relay Gmail passou a autorizar cada entrega por uma Edge Function interna com token de capacidade.
-- A RPC pública temporária da PR 61 deixa de ser necessária e é removida.

drop function if exists public.authorize_tiss_email_delivery(uuid, text, text);
