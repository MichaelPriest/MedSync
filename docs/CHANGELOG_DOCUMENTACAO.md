# Histórico das documentações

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
