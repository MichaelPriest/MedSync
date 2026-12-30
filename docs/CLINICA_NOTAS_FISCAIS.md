# Notas fiscais na Clínica — proposta de integração

A fonte única continua sendo `conciliacoes.metadata.nota_fiscal` e
`conciliacoes.metadata.notas_fiscais`. A Clínica consulta pelo identificador
estável `metadata.clinica_lote_id`, tenant, unidade e convênio; não usa o número
do lote, que pode mudar. Lotes enviados/protocolados/processados sem integração
inequívoca aparecem como pendentes, mas não podem criar vínculos por aproximação.

- Lotes TISS: coluna NF, filtro, acesso pelo resumo e indicador da dashboard.
- Rota clínica reutiliza UploadNotaFiscalV2, OCR, campos, tributos e Storage privado.
- Aba Vínculos permite selecionar outros lotes integrados da mesma unidade/convênio.
- Associação existente referencia o PDF original (registros de anexo compartilhado
  como no fluxo existente, sem upload adicional).
- Desvinculação arquiva os metadados fiscais no próprio registro de conciliação;
  mantém os anexos, não exclui o PDF. Não altera valores TISS.
- A leitura nos dois módulos usa os mesmos metadados. Atualize a listagem para
  refletir alterações realizadas em outra aba.

## Critérios antes de liberar
- Testar em ambiente isolado com usuários de duas unidades e dois tenants.
- RLS atual observada no Primary protege por tenant, não comprovadamente por
  unidade. O fluxo chama a RPC existente `usuario_tem_acesso_unidade` antes da leitura de NF e gravação, mas filtros e validações do cliente não constituem uma barreira de
  autorização de banco. Revisar permissões por unidade e implementar/verificar
  controle servidor antes de liberar a rota.
- Testar escrita concorrente, vínculo duplicado e atomicidade do lote múltiplo:
  fluxo existente executa escritas sequenciais, portanto uma falha intermediária
  pode deixar uma associação parcial. A reexecução precisa consultar o estado.
  Uma RPC transacional com autorização e controle de unicidade é recomendada
  antes da liberação. A estrutura fiscal atual não tem cadastro canônico separado.
- Conferir se anexos históricos desvinculados não são considerados NF ativa pelos
  relatórios antigos; validar restauração, visualização e download.
- Rodar npm run check e testes integrados em homologação com documentos fictícios.
  Não realizar transmissões reais nem alterar a produção.

Validação inicial: node --test tests/clinicaNotasFiscais.test.mjs (5 testes).
