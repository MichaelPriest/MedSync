-- Campos para armazenar dados de demonstrativo de pagamento TISS e tributos/retencoes.

alter table if exists public.guias_tiss
  add column if not exists data_pagamento date,
  add column if not exists demonstrativo_pagamento jsonb default '{}'::jsonb,
  add column if not exists valor_tributos numeric(12,2) default 0,
  add column if not exists total_debitos_pagamento numeric(12,2) default 0,
  add column if not exists total_creditos_pagamento numeric(12,2) default 0,
  add column if not exists valor_liquido_pagamento numeric(12,2) default 0;

alter table if exists public.conciliacoes
  add column if not exists valor_tributos numeric(12,2) default 0;
