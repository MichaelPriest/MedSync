# Histórico das documentações

## 21/12/2026 — Checkpoint e MedSync Diagnósticos

- Registrada a baseline #243 e o PR #244 aberto, com fila de retomada em [standby](STANDBY_20261221.md).
- Atualizados índice, status e guias centrais sem sobrescrever evidências históricas.
- Registrados arquitetura, fases, requisitos regulatórios iniciais, avaliação de PACS e limites do sandbox em [Diagnósticos](diagnosticos/README.md).

## 16/12/2026 — Importação em massa e desempenho TISS

- PR #220: importação de vários XMLs com persistência atômica por lote e validação de totais; CI aprovado.
- PR #221: filtragem de guias prontas, carregamento independente e pesquisa indexável do histórico; CI aprovado.
- Índice de histórico validado em produção por EXPLAIN ANALYZE. Ver [evidências e pendências](ATUALIZACOES_20261216.md).


## 10/12/2026 — Gestão de autorizações na Central do Paciente

- Implementada gestão de autorizações TISS com atualização de dados e itens, cancelamento com justificativa e exclusão estritamente condicionada à ausência de vínculos.
- Implementada exclusão controlada de rascunhos de autorizações antecipadas; edição e cancelamento preservam o versionamento.
- Criada trilha de auditoria com snapshots, responsável, data e justificativa, protegida por tenant e perfil administrativo.
- Documentadas as regras em [gestão de autorizações na Central do Paciente](clinica/GESTAO_AUTORIZACOES_CENTRAL_PACIENTE.md).
- Incluídos testes estáticos de regressão. A aplicação da migration, CI e homologação visual permanecem etapas de validação separadas.


## 24/11/2026 — Clínica integrada

- Criado [manual operacional da Clínica](clinica/MANUAL_OPERACIONAL_CLINICA.md) e [manual de autorizações e baixa sequencial](clinica/BAIXA_SEQUENCIAL_AUTORIZACOES.md).
- Atualizados os capítulos existentes da Central de Ajuda; incluídos PIC e baixa sequencial, totalizando nove capítulos clínicos.
- Documentados período de cobertura, autorizações antecipadas, saldo reservado/utilizado, grade por paciente, materialização de sessões, navegação contextual, mapa de horas e limites da baixa.
- Atualizados índice, guia operacional, arquitetura e matriz de evidências; preservados snapshots históricos e documentação de outros produtos.
- Testes SQL já executados são distinguidos de validação visual, build e homologação de operadoras. Nenhum dado de paciente foi incluído nos manuais.

## 30/10/2026 — revisão abrangente do repositório

- Criado [índice central](README.md) com documentação de Conciliação, TISS, Clínica, SaaS, auditoria e especificações reutilizáveis.
- Criados [arquitetura atual](ARQUITETURA_ATUAL.md), [guia de desenvolvimento](GUIA_DESENVOLVIMENTO.md), [guia operacional](GUIA_OPERACIONAL.md) e [matriz de status](STATUS_E_VALIDACAO.md).
- Corrigido o enquadramento do projeto: **Conciliação pós-faturamento** e **Clínica ambulatorial com faturamento TISS** são produtos/domínios distintos no mesmo repositório.
- Estabelecida a diferença entre rotas presentes no código, migrations no repositório, deploy efetivo, permissão por tenant e homologação com operadora.
- Acrescentadas referências de rastreabilidade e estado documental aos guias existentes, preservando seu conteúdo técnico e a data dos registros históricos.
- Atualizado `src/data/manualUsuario.js`: sete novos capítulos na Central de Ajuda cobrindo painel da Clínica, pacientes/profissionais, agenda/recepção, prontuário, autorizações/elegibilidade, guias/lotes e financeiro/estoque.
- Referências utilizadas: `package.json`, `src/App.jsx`, `src/data/manualUsuario.js`, `src/lib/supabase/client.js`, `supabase/config.toml`, `vercel.json`, `.github/workflows/quality.yml` e `.github/workflows/deploy-tiss-runtime.yml`.

## Correções complementares de CI — PR #204

Após a revisão dos documentos, a PR recebeu ajustes de lint, declarações/expressões em arquivos JavaScript, teste de modo escuro e execução portátil do esbuild nos testes TISS. A validação do head da PR concluiu com sucesso: **MedSync CI, Quality Gate, Frontend Build, Validate TISS Schemas e Validate TISS 4.01 Runtime**. O merge na `main` foi registrado no commit `4bcdf058724e0e4243a20de156d3886147e82880`.

O lint global segue reportando 66 avisos legados, sem erros; sua revisão está acompanhada em [issue #205](https://github.com/MichaelPriest/MedSync/issues/205).

## Limites da revisão

A entrega inclui documentação e correções pontuais de código/testes para recuperar a CI. Não executa migrations, não altera dados do banco, não confirma homologação com operadoras e não comprova que o deploy da Vercel esteja concluído. A validação automática de build e testes não substitui testes funcionais com ambiente e tenant reais.

## Convenções futuras

1. Atualizar o guia específico junto da mudança funcional.
2. Não declarar homologação a partir de WSDL ou simples presença do código.
3. Evitar segredos, payload real TISS, CPF e dados de saúde nos exemplos.
4. Preservar trilha de alterações e rotular snapshots históricos.
5. Revisar rotas, links e manual do usuário a cada release que altere UX.
