# TISS Comunicação 4.03.00 — XSD

Schemas preservados diretamente do pacote oficial do Componente de Comunicação do Padrão TISS publicado pela ANS.

Fonte normativa:
- Agência Nacional de Saúde Suplementar — Padrão TISS, Componente de Comunicação `04.03.00`;
- pacote oficial `PadroTISSComunicao_202511.zip`.

Arquivos-base versionados:
- `tissV4_03_00.xsd` — schema principal das mensagens TISS;
- `tissSimpleTypesV4_03_00.xsd` — tipos simples e domínios;
- `tissComplexTypesV4_03_00.xsd` — tipos complexos;
- `tissGuiasV4_03_00.xsd` — estruturas das guias;
- `tissWebServicesV4_03_00.xsd` — estruturas dos webservices;
- `tissAssinaturaDigital_v1.01.xsd` — assinatura digital;
- `xmldsig-core-schema.xsd` — XML Digital Signature.

Os XSDs são mantidos nos bytes fornecidos pela ANS. Não devem ser reformatados ou convertidos.
`SHA256SUMS` registra a integridade do conjunto versionado.


## Operational review (2026-12-16)

Validate the exact message and version against the packaged schema and verify checksum manifests. WSDL availability does not certify operator-specific SOAPAction, authentication, endpoint or production acceptance. No new external homologation was performed.
