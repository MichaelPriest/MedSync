alter table public.conciliacoes
  add column if not exists data_pagamento_realizada date;

comment on column public.conciliacoes.data_pagamento_realizada is
  'Data em que o pagamento da conciliação foi efetivamente realizado.';
