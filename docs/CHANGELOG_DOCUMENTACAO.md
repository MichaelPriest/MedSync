# Histórico das documentações

## 30/10/2026 — revisão abrangente do repositório

- Criado [índice central](README.md) com documentação de Conciliação, TISS, Clínica, SaaS, auditoria e especificações reutilizáveis.
- Criados [arquitetura atual](ARQUITETURA_ATUAL.md), [guia de desenvolvimento](GUIA_DESENVOLVIMENTO.md), [guia operacional](GUIA_OPERACIONAL.md) e [matriz de status](STATUS_E_VALIDACAO.md).
- Corrigido o enquadramento do projeto: **Conciliação pós-faturamento** e **Clínica ambulatorial com faturamento TISS** são produtos/domínios distintos no mesmo repositório.
- Estabelecida a diferença entre rotas presentes no código, migrations no repositório, deploy efetivo, permissão por tenant e homologação com operadora.
- Acrescentadas referências de rastreabilidade e estado documental aos guias existentes, preservando seu conteúdo técnico e a data dos registros históricos.
- Atualizado `src/data/manualUsuario.js`: sete novos capítulos na Central de Ajuda cobrindo painel da Clínica, pacientes/profissionais, agenda/recepção, prontuário, autorizações/elegibilidade, guias/lotes e financeiro/estoque.
- Referências utilizadas: `package.json`, `src/App.jsx`, `src/data/manualUsuario.js`, `src/lib/supabase/client.js`, `supabase/config.toml`, `vercel.json`, `.github/workflows/quality.yml` e `.github/workflows/deploy-tiss-runtime.yml`.

## Limites da revisão

Esta entrega é exclusivamente documental. Não modifica dados, migrações, autenticação, motores financeiros nem configuração de produção. Não certifica execução de `npm run check`, endpoint externo ou release. Toda informação operacional histórica deve ser revalidada com evidência do ambiente correspondente.

## Convenções futuras

1. Atualizar o guia específico junto da mudança funcional.
2. Não declarar homologação a partir de WSDL ou simples presença do código.
3. Evitar segredos, payload real TISS, CPF e dados de saúde nos exemplos.
4. Preservar trilha de alterações e rotular snapshots históricos.
5. Revisar rotas, links e manual do usuário a cada release que altere UX.
