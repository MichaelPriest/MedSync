# Teste seguro do WebService Orizon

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

- Bradesco Saúde ANS `005711`: existem dois códigos de prestador (`56509` CONSULTA e `975249` TERAPIA); protocolos reais de ambos os escopos foram testados em HOMOLOG e retornaram `RemetenteInvalido`, portanto o erro não decorre de troca artificial entre os dois códigos.
- A próxima comparação operacional é o mesmo protocolo/código contra PRODUCTION via override somente leitura; nenhuma configuração salva será alterada.
- Bradesco Saúde ANS `421715`: também possui múltiplos códigos; não escolher um deles por aproximação.
- Omint ANS `359661`: Orizon/PRODUCTION/TISS 4.03.00 com identidade única configurada.
- Mediservice ANS `333689`: configuração ainda incompleta no snapshot auditado.
