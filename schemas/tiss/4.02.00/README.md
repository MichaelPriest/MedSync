# TISS Comunicação 4.02.00 — XSD

> **Origem:** espelho de terceiro [Voa-Health/tiss](https://github.com/Voa-Health/tiss), diretório `src/tiss/_data/schemas/4.02.00`.
>
> **Rastreabilidade declarada pelo espelho:** o arquivo `provenance.json` identifica como fonte o pacote `PadroTISSComunicao202505.zip` publicado pela ANS e informa o SHA-256 do arquivo ZIP e dos XSDs individuais. Os hashes são preservados sem reinterpretação.
>
> **Ressalva:** alguns comentários XML dentro dos arquivos `tissComplexTypesV4_02_00.xsd` e `tissGuiasV4_02_00.xsd` ainda dizem “4.01.00”. Os nomes, namespace e estruturas são de 4.02.00; os comentários não foram alterados para não modificar os arquivos-fonte. A cópia não equivale a homologação oficial independente.

Arquivos:
- `tissV4_02_00.xsd` — schema principal de mensagens;
- `tissSimpleTypesV4_02_00.xsd` — tipos simples e domínios;
- `tissComplexTypesV4_02_00.xsd` — tipos complexos;
- `tissGuiasV4_02_00.xsd` — estruturas de guias;
- `tissWebServicesV4_02_00.xsd` — wrappers de webservices;
- `tissAssinaturaDigital_v1.01.xsd` e `xmldsig-core-schema.xsd` — assinatura digital.

O runtime do MedSync usa estes arquivos locais, sem baixar schemas em tempo de execução. A validação deve passar pelo workflow de XSD antes do merge.
