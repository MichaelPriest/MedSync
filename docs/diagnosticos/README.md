# MedSync Diagnósticos — roadmap e arquitetura (21/12/2026)

**Estado: fundação experimental, bloqueada em produção.** Base da main: merge #243. Produto independente com LIS, RIS/PACS, anatomia patológica, cardiologia, métodos gráficos, endoscopia e exames especializados. Não é um dispositivo médico homologado; não processa dados reais.

## Domínio compartilhado e fronteiras

Reusar AuthContext, TenantContext, EntitlementsContext, layouts, cadastros de unidades, profissionais, pacientes (avaliar escopo atual antes de referenciar), convênios, contratos, anexos privados, estoque, auditoria e motor pós-faturamento. Não criar novo cadastro de pessoas sem avaliar o existente. Criar produto `diagnosticos` e permissões granulares antes de qualquer operação persistente: recepção, coleta, técnico, laudo, revisão, qualidade, cobrança, administração; tenant e unidade verificados no servidor, nunca presumidos a partir da UI.

Modelo alvo: catálogo versionado (exame, modalidade, técnica, preparo, materiais, prazo, recursos e setores), tabelas de vínculo de códigos e preços por vigência/contrato/competência, pedido e itens independentes por pagador, reserva de agenda, accession, amostra/aliquota/bloco/lâmina, estudo DICOM, execução, resultado estruturado, versão de formulário e snapshot de laudo, revisão/assinatura, evento de rastreabilidade, controle de qualidade, cobrança e retorno. Identidades compostas por tenant, unidade e ID; FKs compostas impedindo cross-tenant, RLS, transações, trilha append-only, idempotência por origem. [Proposta de persistência, acesso e DDL](PERSISTENCIA_E_ACESSO.md) pronta para revisão; sem migration criada/aplicada. Exige ambiente isolado, inventário de FKs/RLS e testes de dois tenants.

## Fluxos e cobertura

- LIS: recepção, coleta por recipiente, etiquetas, transporte, cadeia de custódia, triagem/rejeição/recoleta, bancada, equipamento, CQI/CEQ, resultados, revisão, laudo e entrega.
- RIS: agenda por sala/equipamento/profissional, triagem e segurança, contraste e dose quando aplicável, worklist, execução, estudos, fila de laudo, achados críticos e retificação.
- PACS: repositório de objetos DICOM dedicado; gateway autenticado, autorização por estudo, auditoria, TLS, backups e recuperação, segregação por tenant. Não expor Orthanc diretamente ao público.
- Anatomia patológica: accession, macroscopia, blocos, processamento, lâminas, colorações, microscopia, diagnóstico e revisão, patologia digital.
- Cardiologia/métodos gráficos: agenda, captura de traçados e medidas, anexos, interpretação e revisão.
- Endoscopia: preparo, avaliação pré-procedimento, sedação quando pertinente, imagens, amostras, recuperação e laudo.
- Outros: fluxos configuráveis e vínculo de documentos/medidas; campos e checklists por especialidade.

## Pagadores simultâneos

Particular: orçamento, tabela, descontos com alçada, pagamento, estorno, caixa e NFS-e conforme município. Convênio: elegibilidade/autorização, TUSS/tabela contratual, SP/SADT e regras de honorário, filme, contraste, materiais e taxas, TISS/XSD, conciliação e glosas. SUS: catálogo SIGTAP por competência, CNES/CNS/CBO/município, regulação, instrumento de registro definido pelo procedimento vigente, BPA-I/BPA-C/APAC quando aplicável, validação e exportação oficial SIA/SUS, retorno e críticas. Não inferir cobrança particular de item coberto pelo SUS; política de cobertura e autorização precisa ser validada. Produção valorizada não é recebimento. Não converter rotas SUS em TISS.

## Formulários

Separar formulário técnico de leiaute de impressão. Versão publicada imutável; resultado associa versão e método; sem valores de referência/defaults clínicos não aprovados. Tipos alvo: texto, número, unidade UCUM, escolha, booleano, tabela/repetição, imagem, medidas, campos condicionais, fórmulas de DSL segura (sem eval), referência estratificada, observações, narrativas e anexos. O [editor visual experimental](CATALOGO_E_MODELOS.md) implementa seis tipos de campo, prévia e versões de catálogo com revisão simulada. Cada template real precisa de aprovação responsável, histórico, validação e teste do PDF. Retificação conserva versão anterior; autenticação, autorização e assinatura verificadas no servidor. Valores críticos demandam processo de comunicação e confirmação; não liberar por IA.

## Integrações

MedSync Connect local Windows/Linux, fila durável, identidade e autenticação do dispositivo, TLS, ACK/NACK, idempotência, quarentena e reconciliação humana; não confundir identificação de equipamento com paciente. DICOM C-STORE/MWL/MPPS e DICOMweb QIDO/WADO/STOW segundo conformance statement; HL7 v2 (mensagens/configurações por fabricante), ASTM legados conforme manual e FHIR com perfil/versão acordados (ServiceRequest, Specimen, Observation, DiagnosticReport, ImagingStudy). Sem endpoint real na fase inicial.

## Roadmap de entrega e gates

| Fase | Escopo | Estado |
|---|---|---|
| 0 | Snapshot e standby, índices de docs | iniciado |
| 1 | Pesquisa e arquitetura; ADR de integração | inicial |
| 2 | Núcleo de catálogo versionado, pagador, editor visual de modelo dinâmico, máquina de estados, sandbox sintético | implementado experimentalmente; revisão real pendente |
| 3 | Banco isolado, RLS, entitlements, cadastros compartilhados, persistência, servidor | proposta SQL e RBAC simulado; validação real pendente |
| 4 | Recepção real, agenda, pedidos multi-itens, orçamento, autorização/regulação | [formulário e fila de atendimentos](RECEPCAO_ATENDIMENTO.md), conferência documental, multi-itens e estimativa por pagador; [cadastro de pacientes e agenda universal](PACIENTES_E_AGENDA.md) demonstrativos; agenda visual dia/semana/mês, remarcação e cancelamento demonstrativos; [recursos e disponibilidade](RECURSOS_OPERACIONAIS.md) com horários, equipes, capacidade e bloqueios; [central de cobertura, autorizações, regulação e orçamentos demonstrativos](COBERTURA_E_ORCAMENTOS.md); persistência e homologação pendentes |
| 5 | LIS coleta, triagem, bancada, CQI/CEQ, estoque, laboratório de apoio | [simulação de coleta/triagem/recoleta/bancada/CQ](LIS_COLETA_E_BANCADA.md); CQ real, estoque e apoio pendentes |
| 6 | RIS, salas, segurança, imagem, worklist, PACS local e OHIF em teste | [agenda, fluxo RIS e manifesto PACS simulados](RIS_WORKLIST_E_PACS.md); PACS/OHIF e DICOM real pendentes |
| 7 | Patologia, cardiologia, gráficos, endoscopia e especializados | cadeia histológica e captura/controle técnico demonstrativos; fluxos clínicos completos e integrações pendentes |
| 8 | Editor completo, versões, PDF, assinatura, retificação, críticos, portal | pendente |
| 9 | Particular, TISS, SUS, retorno, conciliação, custos e repasse | cobertura e orçamentos em simulação; contas, lotes, retorno, conciliação, custos e repasse pendentes |
| 10 | Connect, protocolos homologados, segurança, testes ponta a ponta, validação clínica e regulatória | pendente |

Sandbox local: com Vite em modo desenvolvimento ou build Git Vercel Preview da branch exata `feat/diagnosticos-foundation`, e conta de administrador da plataforma, abrir `/diagnosticos/sandbox`. Usa dados em memória; não consulta ou grava a base diagnóstica. Não deve ser usado para homologação clínica. `node --test tests/diagnosticos*.test.mjs` testa o domínio isolado. Gate de ativação: segurança RLS/RBAC, testes integrados, segregação de unidades, backup/restore, aprovação profissional/normativa, CI e deploy controlados. Sem transmissão nem laudo real.

O build verifica VERCEL=1, VERCEL_ENV=preview e VERCEL_GIT_COMMIT_REF=feat/diagnosticos-foundation; qualquer outro build de produção mantém o sandbox desativado. O preview reaproveita autenticação MedSync, mas o módulo não contém consultas, persistência ou transmissões diagnósticas. Não preencher dados reais. Acessar pela URL Preview da branch, observando eventual proteção da Vercel.

### Navegação e identidade do produto
O Diagnósticos é produto separado de Clínica e Conciliação: [layout, sidebar, rotas e filas independentes](NAVEGACAO.md). Compartilha apenas infraestrutura de autenticação/organização e futuramente serviços autorizados. A rota experimental não monta AppLayout.

### Bancadas operacionais e resultados
[Filas e controle técnico demonstrativo](BANCADAS_E_RESULTADOS.md) por setor, com captura fictícia independente para procedimentos não LIS/RIS e central de resultados por etapa. Não substitui fluxos especializados reais.

### Anatomia patológica
[Cadeia histológica experimental](ANATOMIA_PATOLOGICA.md) após aceite da amostra, com macro, blocos, lâminas, controle independente e registro microscópico fictício antes do controle final.

### Pacientes e agenda universal
[Cadastro sintético, histórico, agenda por setor, calendário visual, remarcação/cancelamento revisionados e validação de horário/recursos/conflitos](PACIENTES_E_AGENDA.md). Estado exclusivo da sessão, sem integração real.

### Recursos e disponibilidade
[Cadastros operacionais demonstrativos](RECURSOS_OPERACIONAIS.md): salas, equipamentos, equipes, expediente semanal, capacidade e manutenção/bloqueios, integrados à validação de reservas e à agenda visual. Sem inventário ou dispositivo real.

### Central de cobertura administrativa
[Orçamentos, elegibilidade e autorizações fictícias, regulação SUS e conferência por instrumento](COBERTURA_E_ORCAMENTOS.md), integrados à agenda, às filas e aos bloqueios pré-técnicos. Sem transmissões ou produção financeira.
