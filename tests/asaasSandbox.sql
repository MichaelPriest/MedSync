begin;
do $$
declare a uuid:=gen_random_uuid();b text:=gen_random_uuid()::text;
begin
 insert into public.asaas_testes(gestor,checkout_id,estado) values(a,b,'AGUARDANDO');
 begin
 insert into public.asaas_testes(gestor) values(a);
 raise exception 'duplicação permitida';
 exception when unique_violation then null;end;
 if public.asaas_teste_evento('ausente','CHECKOUT_PAID','ignorar') then raise exception 'checkout inválido';end if;
 perform public.asaas_teste_evento(b,'CHECKOUT_PAID','um');
 perform public.asaas_teste_evento(b,'CHECKOUT_PAID','um');
 perform public.asaas_teste_evento(b,'CHECKOUT_CREATED','dois');
 if (select estado from public.asaas_testes where checkout_id=b) <> 'CHECKOUT_PAID' then raise exception 'regressão';end if;
end $$;
rollback;
