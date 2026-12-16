# Care Plus — WebService TISS 4.03.00

## Situação da implantação (23/11/2026)

Cadastro de endpoints realizado no MedSync para o convênio CARE PLUS MEDICINA ASSISTENCIAL LTDA (ANS 379956).
**Integração inativa**: ainda não há login do prestador nem autenticação SOAP validada.
A configuração clínica permanece em **portal_xml**, sem habilitar transmissão ou sincronização automática.
A operadora não forneceu neste contexto endpoints de homologação.

## URLs disponibilizadas pelo responsável pelo faturamento

| Função | Endpoint |
| --- | --- |
| Lote de anexos | `https://ws.careplus.com.br/tiss3/tissLoteAnexoV4_03_00.svc` |
| Lote de guias | `https://ws.careplus.com.br/tiss3/tissLoteGuiasV4_03_00.svc` |
| Status de protocolo | `https://ws.careplus.com.br/tiss3/tissSolicitacaoStatusProtocoloV4_03_00.svc` |
| Cancelamento de guia | `https://ws.careplus.com.br/tiss3/tissCancelaGuiaV4_03_00.svc` |
| Demonstrativo de retorno | `https://ws.careplus.com.br/tiss3/tissSolicitacaoDemonstrativoRetornoV4_03_00.svc` |
| Recurso de glosa | `https://ws.careplus.com.br/tiss3/tissRecursoGlosaV4_03_00.svc` |
| Status do recurso | `https://ws.careplus.com.br/tiss3/tissSolicitacaoStatusRecursoGlosaV4_03_00.svc` |

Os endereços são **dados informados pelo usuário**, não WSDL homologado nesta implantação.
A implementação de chamada SOAP para cada tipo de mensagem exige conferir o contrato WSDL
(soapAction, namespace, elementos e autenticação) antes de ativar as operações.
Os endpoints cadastrados não significam que todas as operações foram testadas com a operadora.

## Credenciais / segurança

A Care Plus apresentou em sua tela a regra de definição de senha: ao menos **2 letras,
6 números e 1 letra maiúscula entre as letras**. A tela devolveu um valor identificado
como **Senha Criptografada** de 32 caracteres hexadecimais, que aparenta ser um resumo
criptográfico no formato MD5. Não é uma senha reversível e o formato esperado pelo WS
deve ser confirmado com a operadora. **O valor não é reproduzido no código nem neste manual.**

Antes do primeiro teste autenticado, no MedSync:
1. Escolher a Care Plus em **Configurações > Integração TISS**.
2. Confirmar o login do prestador WebService e a forma de enviar a senha criptografada
   no campo `loginSenhaPrestador.senhaPrestador`. Inserir credenciais somente na área
   autenticada de configuração do sistema, nunca em tickets, GitHub ou logs.
3. Conferir código do prestador da unidade, CNPJ e registro ANS.
4. Conferir versão 4.03.00 e WSDL SOAP para o serviço de status de protocolo,
   sem transmitir guias reais em testes.
5. Habilitar a integração somente depois de uma resposta autenticada válida
   e de validação XML/XSD apropriada para a versão.

## Comportamento técnico atual

- `integration_provider=CAREPLUS`, `integration_environment=PRODUCTION`.
- O roteador do Edge Function aceita somente os sete tipos de endpoint informados e
  recusa operações não documentadas. A URL deve ser do host HTTPS da Care Plus.
- Autenticação configurada inicialmente como `BASIC` + `TISS_HEADER` (hipótese de
  integração a confirmar com o contrato WSDL); **sem login/senha salvos**.
- `ativo=false`, `sincronizacao_automatica=false`.
- O lote protocolado `000000000003` e protocolo `4904068` não devem ser reenviados
  automaticamente. Qualquer correção deve seguir os procedimentos da operadora.

## Pendências de homologação

- Confirmar login e representação de `senhaPrestador` com a Care Plus.
- Conferir WSDL das operações e possível SOAPAction obrigatório em `.svc`.
- Testar disponibilidade, autenticação e tratamento de SOAP Fault em ambiente autorizado.
- Implementar/validar corpo de mensagens de lote de anexos, cancelamento e retornos
  antes de disponibilizar ações específicas na interface.
- Validar assinatura, hash, timezone e esquema XSD da versão 4.03.00 antes de transmitir guias.


## Complemento documental — 16/12/2026

A geração de lote XML e o envio eletrônico são capacidades distintas. O estado de integração descrito acima é histórico de 23/11; não houve nova validação de credenciais ou endpoint nesta revisão.
