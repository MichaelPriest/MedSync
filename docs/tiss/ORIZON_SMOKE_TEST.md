# Teste seguro do WebService Orizon

> **Estado documental — 30/10/2026:** Procedimento de teste **somente leitura**. Sucesso técnico não é aprovação de sincronização financeira automática; registrar versão, ambiente e identidade de prestador com dados mascarados, evitando mutações, pagamentos e glosas. [Índice de documentação](../README.md).
>
> **Rastreabilidade:** `supabase/functions/tiss-orizon-smoke/`, `supabase/functions/_shared/tissProviders/orizon.ts` e `supabase/config.toml`.

## Objetivo

Validar conectividade, credencial, identidade do prestador e resposta TISS do endpoint de **status de protocolo** sem gerar retorno financeiro, criar conciliação ou alterar pagamento/glosa/recurso.

## Dois caminhos de teste

1. **Tela Configurações > Integração**: o painel Orizon oferece `Testar Orizon` para usuário autenticado. O teste usa `integracao-orizon` e a ação `consultar_status_protocolo`.
2. **Diagnóstico interno de runtime**: `tiss-orizon-smoke` é uma Edge Function interna, sem JWT por desenho, mas obrigatoriamente protegida por `x-medsync-sync-key` validada no banco. Ela existe para smoke test operacional do ambiente publicado.

Nos dois caminhos a operação é somente leitura.

## Overrides diagnósticos

O `tiss-orizon-smoke` aceita, exclusivamente para diagnóstico interno, `versao_tiss` e `ambiente` (`HOMOLOG` ou `PRODUCTION`). Esses campos alteram somente o payload/endpoint da execução corrente. A configuração de `convenios_integracao` não é persistida nem modificada.

Isso permite comparar o mesmo protocolo/código em homologação e produção sem trocar o cadastro da integração.

## Regras de segurança

- nunca devolver login, chave, certificado ou XML bruto ao cliente;
- nunca chamar demonstrativo de pagamento como smoke test de conectividade;
- nunca persistir o retorno do `tiss-orizon-smoke` em `tiss_mensagens_recebidas`;
- nunca chamar o processador financeiro;
- se houver múltiplos códigos de prestador, exigir escolha explícita;
- utilizar protocolo real da própria operadora/contrato;
- distinguir homologação de produção no resultado e na tela.

## Critério de homologação

HTTP 200 isoladamente não é suficiente. O teste precisa receber XML TISS/SOAP reconhecível e, quando disponível, situação de protocolo normalizada. Fault de autenticação, remetente, destinatário ou schema mantém a integração sem liberação automática.

## Estado observado em 2026-09-11

- Bradesco Saúde ANS `005711` possui dois códigos operacionais conhecidos: `56509` e `975249`.
- Protocolos finalizados e já existentes no MedSync foram testados com o código correspondente em **HOMOLOG** e **PRODUCTION**. Ambos os códigos continuaram retornando `RemetenteInvalido` no serviço Fature/status; portanto o erro não decorre de troca de código nem de ambiente.
- Um XML funcional fornecido para o Bradesco `005711` comprova que o mesmo Login Web Services, a mesma Chave de Transmissão em MD5 e o código `975249` no cabeçalho são aceitos pela Orizon em outro serviço de autorização. Isso impede classificar automaticamente `RemetenteInvalido` do Fature como credencial incorreta.
- O WSDL oficial 4.03 do status respondeu HTTP 200 e declara `soapAction=""`, igual ao transporte usado pelo MedSync.
- O hash do XML funcional reproduz exatamente o MD5 calculado pelo MedSync quando os valores TISS são concatenados, incluindo login e chave. Um lote real com conteúdo acentuado também confirma o uso de ISO-8859-1 na cadeia do hash.
- Quatro XMLs reais de lotes (`56509` e `975249`, Santana e Tatuapé) foram fornecidos somente como referência estrutural. Esses lotes ainda não foram finalizados no portal Orizon e não foram incluídos no MedSync; por isso não podem ser usados como prova de `status_protocolo`, demonstrativo ou pagamento neste momento.
- O diagnóstico remanescente é de **elegibilidade específica do prestador/login no módulo Fature/status ou vínculo do protocolo ao remetente**, e deve ser tratado separadamente de falha de login/chave.
- Bradesco Saúde ANS `421715`: também possui múltiplos códigos; não escolher um deles por aproximação.
- Omint ANS `359661`: Orizon/PRODUCTION/TISS 4.03.00 com identidade única configurada.
- Mediservice ANS `333689`: configuração ainda incompleta no snapshot auditado.

## Interpretação de `RemetenteInvalido`

Na Orizon, `RemetenteInvalido` significa que o Fature não conseguiu validar a elegibilidade do remetente para aquela chamada. Quando login/chave já foram comprovados em outro serviço, a próxima ação não é trocar a credencial por tentativa: deve-se confirmar no Fature se o **Login Web Services** está habilitado para o prestador, se o protocolo pertence ao mesmo código de prestador usado no cabeçalho e se o serviço de status está liberado para aquele vínculo.
