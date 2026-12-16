# Gestão de autorizações na Central do Paciente

## Escopo

Na Central do Paciente > Financeiro > Autorizações, a gestão é dividida em autorizações TISS e autorizações antecipadas.

- TISS: permite atualizar número da guia, senha, validade, período de cobertura e dados permitidos dos itens. Cancelamento exige justificativa e é bloqueado quando existem procedimentos consumidos, reservas de agenda, guias ou vínculo prévio.
- Exclusão TISS: somente para registro sem itens e sem vínculos assistenciais/financeiros; a operação é auditada.
- Autorizações antecipadas: continuam usando versionamento para edição e cancelamento. Exclusão definitiva é limitada a rascunho sem versões descendentes, renovação ou vínculo.
- Auditoria: registra tipo de operação, justificativa, responsável, data e snapshots antes/depois; consulta limitada ao administrador ativo do tenant.

## Segurança e integridade

As operações críticas são executadas por RPCs SECURITY DEFINER, com validação explícita de tenant e perfil. As alterações de período continuam sujeitas ao trigger de proteção de cobertura; alterações de itens continuam sujeitas ao trigger de saldo reservado. Nenhuma operação remove histórico de consumo, sessão, guia ou faturamento.

## Validação

A suíte tests/clinicaGestaoAutorizacoesPaciente.test.mjs verifica os contratos de segurança e a presença das ações na interface. A execução de migration e homologação visual dependem do pipeline e do ambiente conectado.


## Complemento de revisão — 16/12/2026

Consulta eletrônica de autorização e concessão efetiva são etapas distintas. A resposta consultada não deve sobrescrever automaticamente autorização compartilhada ou saldo. Cancelamento eletrônico confirmado não equivale a cancelamento local; conferir vínculos e consumo antes de aplicar. Ver ../tiss/CLINICA_WEBSERVICES.md.
