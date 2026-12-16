# Credenciais TISS por unidade

> **Estado documental — 30/10/2026:** Contrato de resolução de identidade/credenciais: a configuração padrão do convênio não pode encobrir credenciais específicas da unidade; ausência de vínculo determinístico exige revisão. Não registrar segredos nem valores reais neste guia. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/_shared/tissCredentials.ts`, `src/pages/app/ConfiguracoesIntegracao.jsx` e tabelas de integração.

## Objetivo

O MedSync mantém uma configuração WebService TISS **padrão por operadora/convênio** e permite que cada unidade tenha credenciais, identidade de prestador e parâmetros específicos quando necessário.

A configuração padrão continua armazenada em `convenios_integracao`, preservando a compatibilidade dos conectores existentes. Os overrides ficam em `convenios_integracao_unidades`, uma tabela backend-only sem acesso direto de `anon` ou `authenticated`.

## Regra de resolução

Para uma operação vinculada a uma unidade, o runtime resolve a configuração nesta ordem:

1. valida que a `unidade_id` pertence ao tenant e está vinculada ao convênio em `convenios_unidades`;
2. carrega a configuração padrão do convênio em `convenios_integracao`;
3. carrega, se existir, o override `(tenant_id, convenio_id, unidade_id)`;
4. aplica somente os campos definidos no override sobre o padrão;
5. mantém o canal técnico (`DIRECT` ou `ORIZON`) definido no padrão da operadora;
6. nunca devolve senha, API key, certificado ou client secret ao navegador.

Sem override, a unidade herda integralmente o padrão. Ao remover o override, a unidade volta imediatamente a usar o padrão sem alterar outras unidades.

## Determinação da unidade operacional

Operações ligadas a uma conciliação usam `conciliacoes.unidade_id`. Consultas de guia usam a unidade da guia ou exigem unidade explícita quando o mesmo número aparece em mais de uma unidade. Consultas por protocolo bloqueiam ambiguidades quando o protocolo está associado a unidades diferentes.

O worker automático executa análise de conta, pagamento e recurso separadamente por unidade. Uma resposta TISS que gere conciliação automática recebe explicitamente a unidade que originou a consulta; o runtime não tenta redirecioná-la para outra unidade pelo código do prestador.

## Evidência financeira

A separação por unidade não altera as regras de integridade financeira:

- `data_pagamento` é previsão;
- `data_pagamento_realizada` é evidência direta;
- `historico_pagamentos` e demonstrativos TISS persistidos podem fornecer evidência documental;
- `valor_pago` isolado não prova recebimento;
- valor deferido em recurso não significa dinheiro recebido;
- o worker só deixa de buscar um pagamento integral quando o valor está acompanhado de evidência de pagamento.

## OAuth e certificados

O cache de token OAuth inclui o escopo de credencial da unidade, o token endpoint e o Client ID. Assim, duas unidades com credenciais OAuth diferentes não reutilizam o mesmo token em memória.

Certificados, senhas, chaves e client secrets permanecem somente no backend. A tela recebe apenas indicadores como `senha_configurada`, `certificado_configurado` e o escopo efetivo (`DEFAULT` ou `UNIT`).

## Tela de configuração

Em **Configurações > WebService TISS**:

- selecione a operadora;
- deixe **Padrão da operadora** para editar a configuração global;
- selecione uma unidade para visualizar a configuração efetiva;
- se a unidade ainda não tiver override, a tela informa que ela está herdando o padrão;
- ao salvar alterações com uma unidade selecionada, é criado o override dessa unidade;
- **Usar padrão da operadora** remove somente o override selecionado.

O painel Orizon continua sendo configurado no escopo padrão da operadora. Unidades podem ter credenciais e identidade próprias, mas não trocar silenciosamente o canal técnico da operadora.

## Implantação

A ordem segura de implantação é:

1. Quality Gate verde na PR;
2. aplicar a migration `20260914110000_tiss_integracao_por_unidade.sql`;
3. publicar as Edge Functions que dependem da nova tabela (`integracao-tiss`, `tiss-sync-worker`, `tiss-conciliation-prefill` e compartilhados);
4. validar primeiro uma unidade herdando o padrão;
5. criar um override de teste e validar que somente essa unidade o utiliza;
6. validar protocolo, demonstrativo e sincronização automática por unidade antes de cadastrar demais credenciais.

Não deve ser implantado somente o código das funções sem a migration correspondente, pois os runtimes passam a consultar `convenios_integracao_unidades`.


## Complemento documental — 16/12/2026

A liberação de serviços clínicos eletrônicos deve considerar também operação, ambiente e endpoint homologado; uma credencial válida não libera todos os serviços. Mudança de endpoint requer nova conferência. Em tentativa de transmissão incerta, preservar o contexto original para recuperação do recibo.
