alter table public.convenios add column if not exists prazo_pagamento_recurso_dias integer check (prazo_pagamento_recurso_dias between 1 and 3650);
comment on column public.convenios.prazo_pagamento_recurso_dias is 'Prazo em dias corridos para pagamento de recurso de glosa, distinto do pagamento inicial.';
