# Levantamento inicial — 21/12/2026

Pesquisa documental inicial, não parecer jurídico ou certificação. Verificar textos consolidados, alterações posteriores, requisitos locais, licenciamento, escopo de dispositivo médico e conselhos aplicáveis antes da implantação.

| Fonte consultada | Implicação para requisitos |
|---|---|
| [Anvisa: RDC 978/2025 e alterações RDC 986](https://www.gov.br/anvisa/pt-br/assuntos/noticias-anvisa/2025/anvisa-esclarece-duvidas-sobre-servicos-que-realizam-exames-de-analises-clinicas-eac/) | Substitui RDC 786/2023; mapear fases pré/analítica/pós, qualidade, rastreabilidade, requisitos de resultado e categorias de serviço; revisão pelo RT |
| [RDC 611/2022 – texto DOU](https://cvs.saude.sp.gov.br/zip/RDC%20611%202022.pdf) | Organização da radiologia e controle de exposição; mapear modalidades e instruções normativas específicas |
| [Anvisa: SaMD RDC 657/2022](https://www.gov.br/anvisa/pt-br/centraisdeconteudo/publicacoes/produtos-para-a-saude/manuais/software-como-dispositivo-medico-perguntas-e-respostas/@@download/file) | Avaliar finalidade pretendida, classe e regularização (incluindo RDC 751/2022) antes de oferecer visualização diagnóstica ou interpretação |
| [CFM: telerradiologia](https://portal.cfm.org.br/noticias/cfm-publica-novas-regras-para-o-exercicio-da-telerradiologia-no-brasil/) | Levantar texto vigente e relação com telemedicina; habilitação, responsabilidade, segurança, assinatura e qualidade de imagem |
| [LGPD, Lei 13.709](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) | Dados de saúde sensíveis; documentar base legal por finalidade, acesso mínimo, retenção, direitos do titular e incidentes |
| [ANS TISS](https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss) | A página indica Novembro/2026; confirmar vigência de componentes/versões antes da implementação, reutilizar motor existente |
| [DATASUS SIGTAP – instrumentos](https://wiki.datasus.gov.br/sigtap/index.php/Gerais) | BPA-C, BPA-I e APAC distintos; regras por procedimento e competência, autorização de BPA-I conforme gestor |
| [DICOM MWL](https://dicom.nema.org/medical/dicom/2026c/output/chtml/part04/sect_K.6.html) | Worklist por etapa agendada, identificação e associação segura ao estudo |
| [HL7 FHIR Diagnostics](https://hl7.org/fhir/R5/diagnostics-module.html) | Recursos de pedido, imagem, espécime e resultado; não impor R5 à RNDS ou parceiros sem conferir perfil exigido |

## Decisão arquitetural preliminar (ADR-DIAG-001)

- [Orthanc DICOMweb](https://www.orthanc-server.com/static.php?menu=resources&page=dicomweb): candidato PACS local/híbrido; verificar licença do core e plugins (DICOMweb AGPL), isolamento e armazenamento. Não instalar sem revisão de licença/segurança.
- [OHIF DICOMweb](https://docs.ohif.org/configuration/datasources/dicom-web/): candidato visualizador dedicado, interoperável com Orthanc; [licenças OHIF MIT e plugin Orthanc GPL](https://github.com/orthanc-mirrors/orthanc-ohif/blob/master/README).
- [Cornerstone3D](https://github.com/cornerstonejs/cornerstone3D): biblioteca MIT, opção de extensões específicas; evitar manter visualizador próprio quando OHIF bastar.
- Próxima prova de conceito: estudos sintéticos e sem PHI, testar transferência, codecs, medidas, identidade, ACL por estudo, disponibilidade e armazenamento. Não presumir aptidão para diagnóstico, monitor/calibração ou conformidade por ser open source.
- HL7 v2 e ASTM: confirmar versão, enquadramento/framing, códigos, ACK, transportes e direitos de acesso aos manuais por modelo de analisador; nenhuma homologação realizada.
- FHIR: mapear recursos e perfis RNDS/terceiros; validar schemas e terminologias, não transmitir dados sem autorização.
- Custos: licenças livres não eliminam custo de disco, backup, tráfego, computação, regularização e suporte.

Pendentes: requisitos de laudo por conselho e especialidade, Lei 13.787 e assinatura eletrônica, retenção, normas de anatomia patológica/endoscopia/medicina nuclear, layouts SIA/BPA/APAC vigentes, CNES, RNDS, classificação SaMD, requisitos estaduais e municipais; documentar matriz de evidências e aceite por responsável técnico. PALC, DICQ e ISO 15189 avaliar conforme escopo/acreditação.
