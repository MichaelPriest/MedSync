# RIS — agenda, preparação, aquisição e fila de laudos

**Implementação experimental somente em memória.** Não se trata de PACS, worklist DICOM em rede, dispositivo médico ou avaliação de segurança real.

## Fluxo disponível

- Agenda local para seis recursos demonstrativos: radiografia, tomografia, ressonância, ultrassonografia, mamografia e densitometria/outros. O recurso determina modalidade e sala; campos da interface não podem substituir seu vínculo.
- Os pedidos mantidos no sandbox podem ser reabertos e compõem a fila RIS. Verificação de conflito por paciente, equipamento e sala compara intervalos entre pedidos da unidade fornecidos ao domínio. Os intervalos não se sobrepõem; extremidades contíguas são permitidas. Não é lock transacional: o servidor deve verificar todos os pedidos e recursos reais.
- O responsável de triagem simula conferência de identidade, preparo e segurança. Qualquer pendência bloqueia a recepção/aquisição e a elegibilidade para lista local; registro de motivo e nova avaliação preservam histórico.
- O técnico registra estudo demonstrativo, conferindo identificador do pedido e equipamento reservado. Uma verificação técnica independente deve ser aprovada antes do fluxo de resultados. Reprovação exige registro corretivo antes de aprovar.
- Agenda e fila RIS mostram estudo preparado para lista local (sem DICOM), aquisição e laudos em rascunho/revisão. O resultado continua usando o formulário versionado configurável. Não há assinatura, laudo clínico, transmissão ou interpretação.

Identificadores `DEMO-IMG:...` e `DEMO-STUDY:...` não são accession clínico ou UID DICOM. Os rótulos dos recursos são fictícios, não constituem correspondência oficial a tags/modalidades DICOM. Não usar em equipamentos. Os controles do checklist são apenas flags simuladas: não são protocolos de contraste, sedação, contraindicação, dose ou preparo individual.

## Teste manual DEV

1. Criar pedido de estudo de imagem e selecionar equipamento/sala e horário; agendar.
2. Criar outro pedido simultâneo e tentar reservar o mesmo equipamento (deve bloquear). Os pedidos do sandbox podem ser reabertos.
3. Abrir Agenda e fila RIS. Registrar preparo pendente, depois conferência fictícia concluída; verificar entrada na lista local.
4. Avançar para recepção/triagem, registrar aquisição simulada e verificar retirada da lista.
5. Vincular manifesto PACS fictício (uma série, duas instâncias, sem pixels). Reprovar verificação técnica e verificar bloqueio de resultados; registrar correção e nova verificação aprovada.
6. Avançar para formulário e revisão; ao acessar a agenda conferir fila de laudos e histórico.

## Manifesto PACS local

O técnico vincula uma fixture determinística após aquisição; validação exige accession, referência, modalidade, uma série e duas instâncias distintas esperadas. Metadados extras não são persistidos. Divergência é rejeitada sem alterar o pedido; revisão concorrente e escopo são verificados no agregado. Vínculo duplicado é bloqueado. A qualidade técnica requer manifesto associado. Não há fila de quarentena persistente, visualização de pixels, ingestão de arquivos ou integração real.

## Contrato futuro com PACS

Após aprovação de segurança/licenças e ambiente isolado, prova de conceito com conjuntos DICOM sintéticos e serviço Orthanc segregado. O gateway deverá resolver o pedido por accession e identidade do paciente/estabelecimento, conferir tenant e unidade antes de associar estudo, validar StudyInstanceUID/SeriesInstanceUID/SOPInstanceUID conforme documentação e conformance statement, quarentenar divergências, e deduplicar eventos/importações. Worklist deve refletir o estado de agendamento e preparo; oferecer interface DICOM MWL compatível e DICOMweb apenas quando homologado com equipamentos e conectores. Usar OHIF/Cornerstone3D conforme decisão arquitetural inicial; validação de acesso por estudo, TLS, auditabilidade, licenças, codecs, backup/restauração, disponibilidade e requisitos de uso diagnóstico são pré-condições.

Não há dependência instalada, serviço Orthanc, visualizador, endpoint DICOMweb, servidor MWL, parser DICOM, UID real ou transferência nesta entrega. Prever persistência privada de recursos, reservas, estudos, preparos e eventos, com constraints, idempotência, revisão de permissões e autenticação real. Atualizar proposta SQL e testar em banco descartável antes de qualquer migração.

## Integração com agenda universal
O RIS projeta a última reserva ativa; remarcação pré-preparo substitui o recurso/modalidade em worklist demonstrativa, preservando o evento anterior. Cancelamento antes de preparo encerra a reserva e não pode gerar worklist. Após qualquer preparo ou atividade técnica, alterações administrativas são bloqueadas. Não há DICOM ou serviço real. Veja [agenda universal](PACIENTES_E_AGENDA.md).
