# Dicionário físico — núcleo Conciliação e TISS

Snapshot de 16/12/2026, obtido por consulta somente leitura ao catálogo PostgreSQL. Escopo: oito tabelas centrais do schema public. Não contém registros, CNPJs, identificadores de pacientes ou credenciais. RLS habilitada não comprova adequação das políticas. Defaults foram inventariados abaixo; as demais tabelas constam no [inventário geral](INVENTARIO_TABELAS.md), sem detalhamento individual de colunas.

## clinica_lote_guias

8 colunas; RLS habilitada.

```text
id uuid NOT NULL
tenant_id uuid NOT NULL
lote_id uuid NOT NULL
guia_id uuid NOT NULL
valor_guia numeric(14,2) NOT NULL
versao_tiss text NOT NULL
tipo_guia text NOT NULL
created_at timestamp with time zone NOT NULL
```

## clinica_lotes_tiss

26 colunas; RLS habilitada.

```text
id uuid NOT NULL
tenant_id uuid NOT NULL
unidade_id uuid
convenio_id uuid NOT NULL
numero_lote text NOT NULL
competencia character varying(7) NOT NULL
versao_tiss text NOT NULL
status text NOT NULL
quantidade_guias integer NOT NULL
valor_total numeric(14,2) NOT NULL
protocolo text
data_envio timestamp with time zone
xml_enviado text
resposta_tiss jsonb NOT NULL
metadata jsonb NOT NULL
created_by uuid
created_at timestamp with time zone NOT NULL
updated_at timestamp with time zone NOT NULL
modo_envio text
xml_gerado_em timestamp with time zone
portal_enviado_em timestamp with time zone
portal_protocolo_registrado_em timestamp with time zone
cancelado_em timestamp with time zone
cancelado_por uuid
motivo_cancelamento text
descricao text
```

## conciliacoes

53 colunas; RLS habilitada.

```text
id uuid NOT NULL
tenant_id uuid NOT NULL
unidade_id uuid NOT NULL
convenio_id uuid
numero_lote character varying(100)
data_competencia date NOT NULL
data_processamento date
data_pagamento date
valor_cobrado numeric(15,2)
valor_pago numeric(15,2)
valor_glosa numeric(15,2)
valor_recurso numeric(15,2)
status character varying(50)
observacoes text
arquivo_xml_url text
metadata jsonb
created_by uuid
created_at timestamp with time zone
updated_at timestamp with time zone
protocolo character varying(100)
notificado_previsao boolean
notificado_atraso boolean
notificado_sem_recebimento boolean
data_ultima_notificacao timestamp with time zone
ultimo_alerta_atraso timestamp with time zone
valor_tributos numeric(12,2)
data_pagamento_realizada text
historico_pagamentos jsonb
codigo_prestador_operadora character varying(50)
data_protocolo date
valor_recurso_deferido numeric(15,2) NOT NULL
valor_recurso_indeferido numeric(15,2) NOT NULL
valor_glosa_aceito numeric(15,2) NOT NULL
valor_pago_sem_recurso numeric(15,2) NOT NULL
valor_glosa_original numeric(15,2) NOT NULL
valor_recurso_em_aberto numeric(15,2) NOT NULL
divergencia_status text NOT NULL
divergencia_tipo text
divergencia_observacao text
divergencia_atualizada_em timestamp with time zone
divergencia_atualizada_por uuid
liberacao_status text NOT NULL
liberacao_solicitada_em timestamp with time zone
liberacao_solicitada_por uuid
liberacao_decidida_em timestamp with time zone
liberacao_decidida_por uuid
liberacao_observacao text
valor_irrf numeric
valor_iss numeric
valor_inss numeric
valor_pis numeric
valor_cofins numeric
valor_csll numeric
```

## demonstrativos_importados

16 colunas; RLS habilitada.

```text
id uuid NOT NULL
tenant_id uuid NOT NULL
conciliacao_id uuid
numero_demonstrativo character varying(50) NOT NULL
operadora character varying(255)
cnpj_operadora character varying(20)
data_emissao date
data_pagamento date
total_lotes integer
total_guias integer
valor_total numeric(15,2)
xml_original text
metadata jsonb
created_by uuid
created_at timestamp with time zone
updated_at timestamp with time zone
```

## glosas

21 colunas; RLS habilitada.

```text
id uuid NOT NULL
tenant_id uuid NOT NULL
conciliacao_id uuid NOT NULL
unidade_id uuid NOT NULL
convenio_id uuid
codigo_glosa character varying(50)
descricao text
motivo text
valor numeric(15,2) NOT NULL
status character varying(50)
data_identificacao date
data_resolucao date
possui_recurso boolean
recurso_id uuid
created_at timestamp with time zone
updated_at timestamp with time zone
metadata jsonb
guia_tiss_id uuid
data_aceite date
observacao_aceite text
valor_aceito text
```

## guias_tiss

126 colunas; RLS habilitada.

```text
id uuid NOT NULL
tenant_id uuid
conciliacao_id uuid
unidade_id uuid
convenio_id uuid
numero_demonstrativo character varying(100)
registro_ans character varying(20)
nome_operadora character varying(255)
cnpj_operadora character varying(18)
data_emissao date
numero_protocolo character varying(100)
data_protocolo date
situacao_protocolo character varying(50)
numero_guia_prestador character varying(50)
numero_guia_operadora character varying(50)
senha character varying(50)
numero_carteira character varying(50)
data_inicio_fat date
situacao_guia character varying(50)
valor_informado_guia numeric(15,2)
valor_processado_guia numeric(15,2)
valor_liberado_guia numeric(15,2)
valor_glosa_guia numeric(15,2)
codigo_glosa character varying(20)
descricao_glosa text
motivo_glosa text
procedimentos jsonb
valor_informado_protocolo numeric(15,2)
valor_processado_protocolo numeric(15,2)
valor_liberado_protocolo numeric(15,2)
valor_glosa_protocolo numeric(15,2)
valor_informado_geral numeric(15,2)
valor_processado_geral numeric(15,2)
valor_liberado_geral numeric(15,2)
valor_glosa_geral numeric(15,2)
status_conciliacao character varying(50)
glosa_id uuid
xml_original text
created_at timestamp with time zone
updated_at timestamp with time zone
numero_lote character varying(50)
guia_principal character varying(50)
atendimento_rn character varying(1)
data_autorizacao date
data_solicitacao date
data_final_fat date
hora_inicio_fat time without time zone
hora_final_fat time without time zone
tipo_internacao character varying(2)
regime_internacao character varying(2)
tipo_faturamento character varying(2)
diagnostico character varying(10)
motivo_encerramento character varying(2)
tipo_atendimento character varying(2)
indicacao_acidente character varying(1)
tipo_consulta character varying(1)
regime_atendimento character varying(2)
carater_atendimento character varying(1)
cnpj_executante character varying(20)
cnpj_solicitante character varying(20)
nome_solicitante character varying(200)
codigo_prestador character varying(50)
profissional_solicitante jsonb
valor_procedimentos numeric(15,2)
valor_diarias numeric(15,2)
valor_taxas_alugueis numeric(15,2)
valor_materiais numeric(15,2)
valor_medicamentos numeric(15,2)
valor_opme numeric(15,2)
valor_gases_medicinais numeric(15,2)
outras_despesas jsonb
data_processamento timestamp without time zone
protocolo character varying(100)
numero_guia_solicitacao character varying(50)
cns character varying(50)
nome_beneficiario character varying(200)
notificado_pendencia boolean
data_ultima_notificacao timestamp with time zone
valor_pago_guia numeric(15,2)
data_pagamento date
status_utilizacao character varying(20)
data_utilizacao timestamp without time zone
recurso_utilizado boolean
valor_glosa_original numeric(15,2)
valor_recurso_deferido numeric(15,2)
data_decisao_recurso date
status_recurso character varying(50)
itens text
demonstrativo_pagamento jsonb
valor_tributos numeric(12,2)
total_debitos_pagamento numeric(12,2)
total_creditos_pagamento numeric(12,2)
valor_liquido_pagamento numeric(12,2)
data_pagamento_realizada text
historico_pagamentos jsonb
observacoes text
metadata jsonb
protocolo_recebimento text
data_protocolo_recebimento date
tipo_protocolo_recebimento text
data_conciliacao date
conciliado_por text
data_fim_fat date
hora_fim_fat time without time zone
numero_lote_prestador character varying(50)
itens_processados jsonb
todas_glosas jsonb
versao_padrao character varying(20)
tipo_transacao character varying(50)
hash_xml character varying(100)
cnpj_prestador character varying(20)
cnes character varying(20)
codigo_prestador_operadora character varying(50)
valor_recurso_indeferido numeric(15,2) NOT NULL
valor_glosa_aceito numeric(15,2) NOT NULL
valor_pago_sem_recurso numeric(15,2) NOT NULL
valor_recurso_em_aberto numeric(15,2) NOT NULL
codigo_prestador_solicitante character varying(40)
codigo_prestador_executante character varying(40)
escopo_prestador character varying(40)
valor_irrf numeric
valor_iss numeric
valor_inss numeric
valor_pis numeric
valor_cofins numeric
valor_csll numeric
```

## recursos

24 colunas; RLS habilitada.

```text
id uuid NOT NULL
tenant_id uuid NOT NULL
glosa_id uuid
unidade_id uuid NOT NULL
numero_protocolo character varying(100)
data_abertura date
data_resposta date
valor_solicitado numeric(15,2) NOT NULL
valor_deferido numeric(15,2)
status character varying(50)
justificativa text
parecer text
documentos text[]
created_at timestamp with time zone
updated_at timestamp with time zone
conciliacao_id uuid
metadata jsonb
guia_tiss_id uuid
data_envio date
codigo_prestador_operadora character varying(50)
data_protocolo date
observacao_protocolo text
valor_indeferido numeric(15,2) NOT NULL
numero_protocolo_origem character varying
```

## tiss_mensagens_recebidas

19 colunas; RLS habilitada.

```text
id uuid NOT NULL
tenant_id uuid NOT NULL
convenio_id uuid NOT NULL
conciliacao_id uuid
origem text NOT NULL
tipo_mensagem text NOT NULL
versao_tiss text
numero_protocolo text
numero_demonstrativo text
hash_sha256 text NOT NULL
storage_path text NOT NULL
status_processamento text NOT NULL
tentativas integer NOT NULL
recebido_em timestamp with time zone NOT NULL
processado_em timestamp with time zone
erro_processamento text
metadata jsonb NOT NULL
created_at timestamp with time zone NOT NULL
updated_at timestamp with time zone NOT NULL
```

## Chaves e relacionamentos físicos

Inventário de PK, FK e UNIQUE declaradas no catálogo, sem valores de registros.

- `clinica_lote_guias.clinica_lote_guias_guia_id_fkey`: `FOREIGN KEY (guia_id) REFERENCES clinica_guias_tiss(id) ON DELETE RESTRICT`
- `clinica_lote_guias.clinica_lote_guias_lote_id_fkey`: `FOREIGN KEY (lote_id) REFERENCES clinica_lotes_tiss(id) ON DELETE CASCADE`
- `clinica_lote_guias.clinica_lote_guias_pkey`: `PRIMARY KEY (id)`
- `clinica_lote_guias.clinica_lote_guias_tenant_id_fkey`: `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- `clinica_lote_guias.clinica_lote_guias_unique`: `UNIQUE (lote_id, guia_id)`
- `clinica_lotes_tiss.clinica_lotes_tiss_cancelado_por_fkey`: `FOREIGN KEY (cancelado_por) REFERENCES auth.users(id)`
- `clinica_lotes_tiss.clinica_lotes_tiss_convenio_id_fkey`: `FOREIGN KEY (convenio_id) REFERENCES convenios(id) ON DELETE RESTRICT`
- `clinica_lotes_tiss.clinica_lotes_tiss_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `clinica_lotes_tiss.clinica_lotes_tiss_numero_unique`: `UNIQUE (tenant_id, convenio_id, numero_lote)`
- `clinica_lotes_tiss.clinica_lotes_tiss_pkey`: `PRIMARY KEY (id)`
- `clinica_lotes_tiss.clinica_lotes_tiss_tenant_id_fkey`: `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- `clinica_lotes_tiss.clinica_lotes_tiss_unidade_id_fkey`: `FOREIGN KEY (unidade_id) REFERENCES unidades(id) ON DELETE SET NULL`
- `conciliacoes.conciliacoes_convenio_id_fkey`: `FOREIGN KEY (convenio_id) REFERENCES convenios(id) ON DELETE SET NULL`
- `conciliacoes.conciliacoes_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id)`
- `conciliacoes.conciliacoes_pkey`: `PRIMARY KEY (id)`
- `conciliacoes.conciliacoes_tenant_id_fkey`: `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- `conciliacoes.conciliacoes_unidade_id_fkey`: `FOREIGN KEY (unidade_id) REFERENCES unidades(id) ON DELETE CASCADE`
- `demonstrativos_importados.demonstrativos_importados_conciliacao_id_fkey`: `FOREIGN KEY (conciliacao_id) REFERENCES conciliacoes(id)`
- `demonstrativos_importados.demonstrativos_importados_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES profiles(id)`
- `demonstrativos_importados.demonstrativos_importados_pkey`: `PRIMARY KEY (id)`
- `demonstrativos_importados.demonstrativos_importados_tenant_id_fkey`: `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- `glosas.glosas_conciliacao_id_fkey`: `FOREIGN KEY (conciliacao_id) REFERENCES conciliacoes(id) ON DELETE CASCADE`
- `glosas.glosas_convenio_id_fkey`: `FOREIGN KEY (convenio_id) REFERENCES convenios(id) ON DELETE SET NULL`
- `glosas.glosas_guia_tiss_id_fkey`: `FOREIGN KEY (guia_tiss_id) REFERENCES guias_tiss(id) ON DELETE SET NULL`
- `glosas.glosas_pkey`: `PRIMARY KEY (id)`
- `glosas.glosas_tenant_id_fkey`: `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- `glosas.glosas_unidade_id_fkey`: `FOREIGN KEY (unidade_id) REFERENCES unidades(id) ON DELETE CASCADE`
- `guias_tiss.guias_tiss_conciliacao_id_fkey`: `FOREIGN KEY (conciliacao_id) REFERENCES conciliacoes(id) ON DELETE CASCADE`
- `guias_tiss.guias_tiss_convenio_id_fkey`: `FOREIGN KEY (convenio_id) REFERENCES convenios(id) ON DELETE SET NULL`
- `guias_tiss.guias_tiss_glosa_id_fkey`: `FOREIGN KEY (glosa_id) REFERENCES glosas(id) ON DELETE SET NULL`
- `guias_tiss.guias_tiss_pkey`: `PRIMARY KEY (id)`
- `guias_tiss.guias_tiss_tenant_id_fkey`: `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- `guias_tiss.guias_tiss_unidade_id_fkey`: `FOREIGN KEY (unidade_id) REFERENCES unidades(id) ON DELETE SET NULL`
- `recursos.recursos_conciliacao_id_fkey`: `FOREIGN KEY (conciliacao_id) REFERENCES conciliacoes(id) ON DELETE CASCADE`
- `recursos.recursos_glosa_id_fkey`: `FOREIGN KEY (glosa_id) REFERENCES glosas(id) ON DELETE CASCADE`
- `recursos.recursos_guia_tiss_id_fkey`: `FOREIGN KEY (guia_tiss_id) REFERENCES guias_tiss(id) ON DELETE SET NULL`
- `recursos.recursos_pkey`: `PRIMARY KEY (id)`
- `recursos.recursos_tenant_id_fkey`: `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- `recursos.recursos_unidade_id_fkey`: `FOREIGN KEY (unidade_id) REFERENCES unidades(id) ON DELETE CASCADE`
- `tiss_mensagens_recebidas.tiss_mensagens_recebidas_conciliacao_id_fkey`: `FOREIGN KEY (conciliacao_id) REFERENCES conciliacoes(id) ON DELETE SET NULL`
- `tiss_mensagens_recebidas.tiss_mensagens_recebidas_convenio_id_fkey`: `FOREIGN KEY (convenio_id) REFERENCES convenios(id) ON DELETE CASCADE`
- `tiss_mensagens_recebidas.tiss_mensagens_recebidas_hash_unique`: `UNIQUE (tenant_id, hash_sha256)`
- `tiss_mensagens_recebidas.tiss_mensagens_recebidas_pkey`: `PRIMARY KEY (id)`
- `tiss_mensagens_recebidas.tiss_mensagens_recebidas_tenant_id_fkey`: `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`

## Índices físicos

Inventário do catálogo, incluindo índices aplicados diretamente no ambiente. A presença de um índice não comprova sua utilização pelo planejador nem sua inclusão nas migrations.

- `clinica_lote_guias.clinica_lote_guias_guia_idx`: `CREATE INDEX clinica_lote_guias_guia_idx ON public.clinica_lote_guias USING btree (tenant_id, guia_id)`
- `clinica_lote_guias.clinica_lote_guias_pkey`: `CREATE UNIQUE INDEX clinica_lote_guias_pkey ON public.clinica_lote_guias USING btree (id)`
- `clinica_lote_guias.clinica_lote_guias_unique`: `CREATE UNIQUE INDEX clinica_lote_guias_unique ON public.clinica_lote_guias USING btree (lote_id, guia_id)`
- `clinica_lotes_tiss.clinica_lotes_tiss_fila_idx`: `CREATE INDEX clinica_lotes_tiss_fila_idx ON public.clinica_lotes_tiss USING btree (tenant_id, unidade_id, convenio_id, status, created_at DESC)`
- `clinica_lotes_tiss.clinica_lotes_tiss_numero_unique`: `CREATE UNIQUE INDEX clinica_lotes_tiss_numero_unique ON public.clinica_lotes_tiss USING btree (tenant_id, convenio_id, numero_lote)`
- `clinica_lotes_tiss.clinica_lotes_tiss_pkey`: `CREATE UNIQUE INDEX clinica_lotes_tiss_pkey ON public.clinica_lotes_tiss USING btree (id)`
- `conciliacoes.conciliacoes_pkey`: `CREATE UNIQUE INDEX conciliacoes_pkey ON public.conciliacoes USING btree (id)`
- `conciliacoes.idx_conciliacoes_codigo_prestador`: `CREATE INDEX idx_conciliacoes_codigo_prestador ON public.conciliacoes USING btree (codigo_prestador_operadora)`
- `conciliacoes.idx_conciliacoes_data_pagamento_realizada`: `CREATE INDEX idx_conciliacoes_data_pagamento_realizada ON public.conciliacoes USING btree (data_pagamento_realizada) WHERE (data_pagamento_realizada IS NOT NULL)`
- `conciliacoes.idx_conciliacoes_fluxo_manual`: `CREATE INDEX idx_conciliacoes_fluxo_manual ON public.conciliacoes USING btree (tenant_id, liberacao_status, divergencia_status, updated_at DESC)`
- `conciliacoes.idx_conciliacoes_historico_pagamentos`: `CREATE INDEX idx_conciliacoes_historico_pagamentos ON public.conciliacoes USING gin (historico_pagamentos)`
- `conciliacoes.idx_conciliacoes_metadata_demonstrativos`: `CREATE INDEX idx_conciliacoes_metadata_demonstrativos ON public.conciliacoes USING gin (((metadata -> 'VALOR_MASCARADO'::text)))`
- `conciliacoes.idx_conciliacoes_numero_lote`: `CREATE INDEX idx_conciliacoes_numero_lote ON public.conciliacoes USING btree (numero_lote)`
- `conciliacoes.idx_conciliacoes_protocolo_operadora`: `CREATE INDEX idx_conciliacoes_protocolo_operadora ON public.conciliacoes USING btree (tenant_id, convenio_id, protocolo) WHERE (NULLIF(TRIM(BOTH FROM protocolo), 'VALOR_MASCARADO'::text) IS NOT NULL)`
- `conciliacoes.idx_conciliacoes_status`: `CREATE INDEX idx_conciliacoes_status ON public.conciliacoes USING btree (status)`
- `conciliacoes.idx_conciliacoes_tenant_competencia`: `CREATE INDEX idx_conciliacoes_tenant_competencia ON public.conciliacoes USING btree (tenant_id, data_competencia)`
- `conciliacoes.idx_conciliacoes_tenant_id`: `CREATE INDEX idx_conciliacoes_tenant_id ON public.conciliacoes USING btree (tenant_id)`
- `conciliacoes.idx_conciliacoes_unidade`: `CREATE INDEX idx_conciliacoes_unidade ON public.conciliacoes USING btree (unidade_id)`
- `conciliacoes.uq_conciliacoes_lote_identidade`: `CREATE UNIQUE INDEX uq_conciliacoes_lote_identidade ON public.conciliacoes USING btree (tenant_id, convenio_id, unidade_id, medsync_normalize_conciliacao_lote((numero_lote)::text)) WHERE (NULLIF(TRIM(BOTH FROM numero_lote), 'VALOR_MASCARADO'::text) IS NOT NULL)`
- `demonstrativos_importados.demonstrativos_importados_pkey`: `CREATE UNIQUE INDEX demonstrativos_importados_pkey ON public.demonstrativos_importados USING btree (id)`
- `demonstrativos_importados.idx_demonstrativos_conciliacao`: `CREATE INDEX idx_demonstrativos_conciliacao ON public.demonstrativos_importados USING btree (conciliacao_id)`
- `demonstrativos_importados.idx_demonstrativos_numero`: `CREATE INDEX idx_demonstrativos_numero ON public.demonstrativos_importados USING btree (numero_demonstrativo)`
- `demonstrativos_importados.idx_demonstrativos_tenant`: `CREATE INDEX idx_demonstrativos_tenant ON public.demonstrativos_importados USING btree (tenant_id)`
- `glosas.glosas_pkey`: `CREATE UNIQUE INDEX glosas_pkey ON public.glosas USING btree (id)`
- `glosas.idx_glosas_conciliacao`: `CREATE INDEX idx_glosas_conciliacao ON public.glosas USING btree (conciliacao_id)`
- `glosas.idx_glosas_conciliacao_possui`: `CREATE INDEX idx_glosas_conciliacao_possui ON public.glosas USING btree (conciliacao_id, possui_recurso)`
- `glosas.idx_glosas_convenio`: `CREATE INDEX idx_glosas_convenio ON public.glosas USING btree (convenio_id)`
- `glosas.idx_glosas_guia_tiss`: `CREATE INDEX idx_glosas_guia_tiss ON public.glosas USING btree (guia_tiss_id)`
- `glosas.idx_glosas_possui_recurso`: `CREATE INDEX idx_glosas_possui_recurso ON public.glosas USING btree (possui_recurso)`
- `glosas.idx_glosas_status`: `CREATE INDEX idx_glosas_status ON public.glosas USING btree (status)`
- `glosas.idx_glosas_tenant_id`: `CREATE INDEX idx_glosas_tenant_id ON public.glosas USING btree (tenant_id)`
- `glosas.idx_glosas_tenant_status`: `CREATE INDEX idx_glosas_tenant_status ON public.glosas USING btree (tenant_id, status)`
- `guias_tiss.guias_tiss_pkey`: `CREATE UNIQUE INDEX guias_tiss_pkey ON public.guias_tiss USING btree (id)`
- `guias_tiss.idx_guias_data_decisao_recurso`: `CREATE INDEX idx_guias_data_decisao_recurso ON public.guias_tiss USING btree (data_decisao_recurso)`
- `guias_tiss.idx_guias_data_pagamento_realizada`: `CREATE INDEX idx_guias_data_pagamento_realizada ON public.guias_tiss USING btree (data_pagamento_realizada)`
- `guias_tiss.idx_guias_historico_pagamentos`: `CREATE INDEX idx_guias_historico_pagamentos ON public.guias_tiss USING gin (historico_pagamentos)`
- `guias_tiss.idx_guias_status_recurso`: `CREATE INDEX idx_guias_status_recurso ON public.guias_tiss USING btree (status_recurso)`
- `guias_tiss.idx_guias_status_utilizacao`: `CREATE INDEX idx_guias_status_utilizacao ON public.guias_tiss USING btree (status_utilizacao)`
- `guias_tiss.idx_guias_tiss_codigo_prestador`: `CREATE INDEX idx_guias_tiss_codigo_prestador ON public.guias_tiss USING btree (codigo_prestador)`
- `guias_tiss.idx_guias_tiss_codigo_prestador_operadora`: `CREATE INDEX idx_guias_tiss_codigo_prestador_operadora ON public.guias_tiss USING btree (codigo_prestador_operadora)`
- `guias_tiss.idx_guias_tiss_conciliacao`: `CREATE INDEX idx_guias_tiss_conciliacao ON public.guias_tiss USING btree (conciliacao_id)`
- `guias_tiss.idx_guias_tiss_conciliacao_numero_guia_prestador`: `CREATE INDEX idx_guias_tiss_conciliacao_numero_guia_prestador ON public.guias_tiss USING btree (conciliacao_id, numero_guia_prestador)`
- `guias_tiss.idx_guias_tiss_data_autorizacao`: `CREATE INDEX idx_guias_tiss_data_autorizacao ON public.guias_tiss USING btree (data_autorizacao)`
- `guias_tiss.idx_guias_tiss_data_inicio_fat`: `CREATE INDEX idx_guias_tiss_data_inicio_fat ON public.guias_tiss USING btree (data_inicio_fat)`
- `guias_tiss.idx_guias_tiss_diagnostico`: `CREATE INDEX idx_guias_tiss_diagnostico ON public.guias_tiss USING btree (diagnostico)`
- `guias_tiss.idx_guias_tiss_numero_lote`: `CREATE INDEX idx_guias_tiss_numero_lote ON public.guias_tiss USING btree (numero_lote)`
- `guias_tiss.idx_guias_tiss_status`: `CREATE INDEX idx_guias_tiss_status ON public.guias_tiss USING btree (status_conciliacao)`
- `guias_tiss.idx_guias_tiss_tenant_id`: `CREATE INDEX idx_guias_tiss_tenant_id ON public.guias_tiss USING btree (tenant_id)`
- `guias_tiss.idx_guias_tiss_tenant_numero_guia_operadora`: `CREATE INDEX idx_guias_tiss_tenant_numero_guia_operadora ON public.guias_tiss USING btree (tenant_id, numero_guia_operadora)`
- `guias_tiss.idx_guias_tiss_tenant_numero_guia_prestador`: `CREATE INDEX idx_guias_tiss_tenant_numero_guia_prestador ON public.guias_tiss USING btree (tenant_id, numero_guia_prestador)`
- `recursos.idx_recursos_conciliacao`: `CREATE INDEX idx_recursos_conciliacao ON public.recursos USING btree (conciliacao_id)`
- `recursos.idx_recursos_glosa`: `CREATE INDEX idx_recursos_glosa ON public.recursos USING btree (glosa_id)`
- `recursos.idx_recursos_guia_tiss_id`: `CREATE INDEX idx_recursos_guia_tiss_id ON public.recursos USING btree (guia_tiss_id)`
- `recursos.idx_recursos_status`: `CREATE INDEX idx_recursos_status ON public.recursos USING btree (status)`
- `recursos.idx_recursos_tenant_id`: `CREATE INDEX idx_recursos_tenant_id ON public.recursos USING btree (tenant_id)`
- `recursos.idx_recursos_tenant_status`: `CREATE INDEX idx_recursos_tenant_status ON public.recursos USING btree (tenant_id, status)`
- `recursos.recursos_pkey`: `CREATE UNIQUE INDEX recursos_pkey ON public.recursos USING btree (id)`
- `tiss_mensagens_recebidas.idx_tiss_recebidas_clinica_lote`: `CREATE INDEX idx_tiss_recebidas_clinica_lote ON public.tiss_mensagens_recebidas USING btree (tenant_id, ((metadata ->> 'VALOR_MASCARADO'::text)), created_at DESC) WHERE ((storage_path IS NOT NULL) AND ((metadata ->> 'VALOR_MASCARADO'::text) IS NOT NULL))`
- `tiss_mensagens_recebidas.idx_tiss_recebidas_clinica_lote_lookup`: `CREATE INDEX idx_tiss_recebidas_clinica_lote_lookup ON public.tiss_mensagens_recebidas USING btree (tenant_id, ((metadata ->> 'VALOR_MASCARADO'::text)), created_at DESC) WHERE ((metadata ->> 'VALOR_MASCARADO'::text) IS NOT NULL)`
- `tiss_mensagens_recebidas.tiss_mensagens_recebidas_convenio_idx`: `CREATE INDEX tiss_mensagens_recebidas_convenio_idx ON public.tiss_mensagens_recebidas USING btree (tenant_id, convenio_id, recebido_em DESC)`
- `tiss_mensagens_recebidas.tiss_mensagens_recebidas_hash_unique`: `CREATE UNIQUE INDEX tiss_mensagens_recebidas_hash_unique ON public.tiss_mensagens_recebidas USING btree (tenant_id, hash_sha256)`
- `tiss_mensagens_recebidas.tiss_mensagens_recebidas_pendentes_idx`: `CREATE INDEX tiss_mensagens_recebidas_pendentes_idx ON public.tiss_mensagens_recebidas USING btree (tenant_id, status_processamento, recebido_em) WHERE (status_processamento = ANY (ARRAY['VALOR_MASCARADO'::text, 'VALOR_MASCARADO'::text]))`
- `tiss_mensagens_recebidas.tiss_mensagens_recebidas_pkey`: `CREATE UNIQUE INDEX tiss_mensagens_recebidas_pkey ON public.tiss_mensagens_recebidas USING btree (id)`
- `tiss_mensagens_recebidas.tiss_mensagens_recebidas_tenant_recebido_idx`: `CREATE INDEX tiss_mensagens_recebidas_tenant_recebido_idx ON public.tiss_mensagens_recebidas USING btree (tenant_id, recebido_em DESC, id DESC)`

Literais textuais das definições foram mascarados preventivamente; consultar o catálogo autorizado para a definição executável.

## Valores padrão

Expressões simples permitidas são exibidas; demais expressões omitidas preventivamente. Colunas não listadas não possuem default no catálogo consultado.

| Tabela | Coluna | Default |
|---|---|---|
| clinica_lote_guias | id | `gen_random_uuid()` |
| clinica_lote_guias | valor_guia | `0` |
| clinica_lote_guias | created_at | `now()` |
| clinica_lotes_tiss | id | `gen_random_uuid()` |
| clinica_lotes_tiss | status | `[expressao omitida]` |
| clinica_lotes_tiss | quantidade_guias | `0` |
| clinica_lotes_tiss | valor_total | `0` |
| clinica_lotes_tiss | resposta_tiss | `[expressao omitida]` |
| clinica_lotes_tiss | metadata | `[expressao omitida]` |
| clinica_lotes_tiss | created_by | `[expressao omitida]` |
| clinica_lotes_tiss | created_at | `now()` |
| clinica_lotes_tiss | updated_at | `now()` |
| conciliacoes | id | `gen_random_uuid()` |
| conciliacoes | valor_cobrado | `0` |
| conciliacoes | valor_pago | `0` |
| conciliacoes | valor_glosa | `0` |
| conciliacoes | valor_recurso | `0` |
| conciliacoes | status | `[expressao omitida]` |
| conciliacoes | metadata | `[expressao omitida]` |
| conciliacoes | created_at | `now()` |
| conciliacoes | updated_at | `now()` |
| conciliacoes | notificado_previsao | `false` |
| conciliacoes | notificado_atraso | `false` |
| conciliacoes | notificado_sem_recebimento | `false` |
| conciliacoes | historico_pagamentos | `[expressao omitida]` |
| conciliacoes | valor_recurso_deferido | `0` |
| conciliacoes | valor_recurso_indeferido | `0` |
| conciliacoes | valor_glosa_aceito | `0` |
| conciliacoes | valor_pago_sem_recurso | `0` |
| conciliacoes | valor_glosa_original | `0` |
| conciliacoes | valor_recurso_em_aberto | `0` |
| conciliacoes | divergencia_status | `[expressao omitida]` |
| conciliacoes | liberacao_status | `[expressao omitida]` |
| demonstrativos_importados | id | `gen_random_uuid()` |
| demonstrativos_importados | total_lotes | `0` |
| demonstrativos_importados | total_guias | `0` |
| demonstrativos_importados | valor_total | `0` |
| demonstrativos_importados | metadata | `[expressao omitida]` |
| demonstrativos_importados | created_at | `now()` |
| demonstrativos_importados | updated_at | `now()` |
| glosas | id | `gen_random_uuid()` |
| glosas | status | `[expressao omitida]` |
| glosas | data_identificacao | `CURRENT_DATE` |
| glosas | possui_recurso | `false` |
| glosas | created_at | `now()` |
| glosas | updated_at | `now()` |
| glosas | metadata | `[expressao omitida]` |
| guias_tiss | id | `gen_random_uuid()` |
| guias_tiss | valor_informado_guia | `0` |
| guias_tiss | valor_processado_guia | `0` |
| guias_tiss | valor_liberado_guia | `0` |
| guias_tiss | valor_glosa_guia | `0` |
| guias_tiss | procedimentos | `[expressao omitida]` |
| guias_tiss | valor_informado_protocolo | `0` |
| guias_tiss | valor_processado_protocolo | `0` |
| guias_tiss | valor_liberado_protocolo | `0` |
| guias_tiss | valor_glosa_protocolo | `0` |
| guias_tiss | valor_informado_geral | `0` |
| guias_tiss | valor_processado_geral | `0` |
| guias_tiss | valor_liberado_geral | `0` |
| guias_tiss | valor_glosa_geral | `0` |
| guias_tiss | status_conciliacao | `[expressao omitida]` |
| guias_tiss | created_at | `now()` |
| guias_tiss | updated_at | `now()` |
| guias_tiss | notificado_pendencia | `false` |
| guias_tiss | valor_pago_guia | `0` |
| guias_tiss | status_utilizacao | `[expressao omitida]` |
| guias_tiss | recurso_utilizado | `false` |
| guias_tiss | valor_glosa_original | `0` |
| guias_tiss | valor_recurso_deferido | `0` |
| guias_tiss | status_recurso | `[expressao omitida]` |
| guias_tiss | demonstrativo_pagamento | `[expressao omitida]` |
| guias_tiss | total_debitos_pagamento | `0` |
| guias_tiss | total_creditos_pagamento | `0` |
| guias_tiss | valor_liquido_pagamento | `0` |
| guias_tiss | historico_pagamentos | `[expressao omitida]` |
| guias_tiss | metadata | `[expressao omitida]` |
| guias_tiss | valor_recurso_indeferido | `0` |
| guias_tiss | valor_glosa_aceito | `0` |
| guias_tiss | valor_pago_sem_recurso | `0` |
| guias_tiss | valor_recurso_em_aberto | `0` |
| recursos | id | `gen_random_uuid()` |
| recursos | data_abertura | `CURRENT_DATE` |
| recursos | valor_deferido | `0` |
| recursos | status | `[expressao omitida]` |
| recursos | created_at | `now()` |
| recursos | updated_at | `now()` |
| recursos | metadata | `[expressao omitida]` |
| recursos | valor_indeferido | `0` |
| tiss_mensagens_recebidas | id | `gen_random_uuid()` |
| tiss_mensagens_recebidas | origem | `[expressao omitida]` |
| tiss_mensagens_recebidas | status_processamento | `[expressao omitida]` |
| tiss_mensagens_recebidas | tentativas | `0` |
| tiss_mensagens_recebidas | recebido_em | `now()` |
| tiss_mensagens_recebidas | metadata | `[expressao omitida]` |
| tiss_mensagens_recebidas | created_at | `now()` |
| tiss_mensagens_recebidas | updated_at | `now()` |
