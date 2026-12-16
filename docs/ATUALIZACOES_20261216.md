# Atualizações MedSync — 16/12/2026

## Escopo e evidências
Registro incremental, não homologação integral do sistema. Não contém dados identificáveis de pacientes, credenciais ou XMLs reais.

| Entrega | Evidência | Limite |
|---|---|---|
| Nova Conciliação multi-XML | [PR #220](https://github.com/MichaelPriest/MedSync/pull/220), merge 67c2d4ea, quatro workflows aprovados | Interface autenticada e deploy não confirmados |
| Lotes TISS | [PR #221](https://github.com/MichaelPriest/MedSync/pull/221), merge 2d3b14f7, quatro workflows aprovados | Deploy e teste de tela pendentes |
| Processador de retornos | revisão 68, versão 2026-12-16.5 implantada e dois retornos processados | Não comprova todos os tipos de mensagem ou operadoras |

## Nova Conciliação
Selecionar múltiplos XMLs, revisar identificação, valores e resultados individuais. A RPC medsync_import_xml_tiss_conciliacao valida escopo, identidade e totais, com persistência atômica por lote. Não pressupor atomicidade de todos os arquivos juntos. Conferir duplicidades e reimportar apenas falhas.

## Retornos e recursos
O runtime reutiliza arquivo existente após conferir hash, evitando conflito de armazenamento em reimportações. O processamento de pagamento distingue produção e recurso no caso Bradesco auditado. Nove lotes apresentaram um movimento cada, total de créditos R$ 9.060,00, sem duplicidade no total pago; a aplicação dos créditos aos recursos individuais permanece pendente. Não reprocessar somando novamente os créditos. A correspondência alternativa por lote e guias deve ter seu escopo de operadora revisado. A substituição de protocolos internos pelo protocolo externo foi implementada para o caso auditado, mas exige revisão de atomicidade e generalização. Não confundir ANS 005711 e 421715.

## Desempenho de Lotes TISS
Arquivos: src/services/clinicaTissRuntimeService.js e src/pages/app/clinica/LotesClinicaTiss.jsx. Filtragem de guias prontas antes da paginação; preservação da exclusão de vínculos ativos; Promise.allSettled para separar falhas; consulta de histórico por metadata->>clinica_lote_id.

Medição SQL: 26.875,179 ms em Sequential Scan contra 3,115 ms em Index Scan, quatro resultados em ambos. Medição pontual, não latência total da interface nem teste sob RLS autenticada.

Índice funcional aplicado no banco:
```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tiss_recebidas_clinica_lote_lookup
ON public.tiss_mensagens_recebidas
(tenant_id, (metadata->>'clinica_lote_id'), created_at DESC)
WHERE metadata->>'clinica_lote_id' IS NOT NULL;
```
O índice anterior idx_tiss_recebidas_clinica_lote, com predicado adicional de storage_path, não foi utilizado no teste. Avaliar redundância antes de remover. Registrar o índice funcional em migration compatível com o executor (CONCURRENTLY não pode executar dentro de transação). Não elevar timeout global nem desativar RLS.

## Checklist de continuidade
- Confirmar deploy Vercel e versão efetivamente publicada.
- Validar listagem, elaboração e histórico com usuário autenticado e escopo de unidade.
- Registrar migration do índice e avaliar carregamento de XML sob demanda.
- Corrigir e testar integração financeira de pagamentos de recurso sem duplicar créditos.
- Validar XSD/WSDL 4.01.00, 4.02.00 e 4.03.00 por operação e homologar cada operadora separadamente.
- Revisar demais documentos históricos e Central de Ajuda conforme código vigente.
