# TISS Comunicação 4.01.00 — XSD

> **Estado documental — 30/10/2026:** Inventário de schemas ANS 4.01.00. A presença destes XSDs não ativa a integração, não prova conformidade do XML gerado nem homologa uma operadora; validar com o contrato técnico e o ambiente correto. [Índice de documentação](../../../docs/README.md).
>
> **Rastreabilidade:** `schemas/tiss/4.01.00/` e `supabase/functions/_shared/tissSchemaValidation.ts`.

Schemas preservados diretamente do pacote oficial do Componente de Comunicação do Padrão TISS publicado pela ANS.

Fonte normativa:
- Agência Nacional de Saúde Suplementar — Padrão TISS, Componente de Comunicação `04.01.00`;
- pacote externo `PadroTISSComunicao202301.zip`;
- pacote interno `Padrão TISS Comunicação 040100.zip`.

Arquivos-base versionados:
- `tissV4_01_00.xsd` — schema principal das mensagens TISS;
- `tissSimpleTypesV4_01_00.xsd` — tipos simples e domínios;
- `tissComplexTypesV4_01_00.xsd` — tipos complexos;
- `tissGuiasV4_01_00.xsd` — estruturas das guias;
- `tissWebServicesV4_01_00.xsd` — estruturas dos webservices;
- `xmldsig-core-schema.xsd` — XML Digital Signature referenciada pelo schema principal;
- `tissAssinaturaDigital*.xsd`, quando presente no pacote 040100 da ANS.

Os XSDs são mantidos nos bytes fornecidos pela ANS. Não devem ser reformatados ou convertidos. `SHA256SUMS` registra a integridade do conjunto versionado.

No MedSync, esta pasta é a referência de schema da versão TISS `4.01.00`, inclusive para Porto Seguro Saúde (ANS 000582), Porto Seguros Itaú Saúde (ANS 312126) e PortoMed (ANS 417491). A presença do schema no repositório não ativa a sincronização automática de nenhum convênio.


## Operational review

Operational review (2026-12-16): validate the exact message and version against the packaged schema and verify the checksum manifest before release. WSDL availability does not certify operator-specific SOAPAction, authentication, endpoint or production acceptance. No new external homologation was performed in this documentation review.
