# Dicionário físico — núcleo Conciliação e TISS

Snapshot de 16/12/2026, obtido por consulta somente leitura ao catálogo PostgreSQL. Escopo: oito tabelas centrais do schema public. Não contém registros, CNPJs, identificadores de pacientes ou credenciais. RLS habilitada não comprova adequação das políticas. Defaults, índices e demais tabelas ainda requerem inventário.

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
