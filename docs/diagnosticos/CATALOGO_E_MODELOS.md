# Catálogo e formulários versionados — sandbox Diagnósticos

O catálogo agora tem um editor visual no sandbox DEV existente. A partir da aba Catálogo e modelos, o administrador simulado pode criar ou selecionar exame, informar especialidade e tipo de fluxo, editar campos, definir obrigatoriedade, reorganizar/remover campos, configurar unidades **demonstrativas** e opções; ajustar estimativas fictícias em centavos nas três modalidades.

## Ciclo de versão

- A versão anterior aprovada continua disponível enquanto a nova estiver em rascunho.
- Salvar utiliza revisão otimista do catálogo e preserva a autoria do rascunho; outro ator não pode assumir rascunho.
- Um papel revisor simulado distinto do autor aprova a versão salva; isso não é validação clínica.
- O pedido copia a versão de exame/formulário e a estimativa do pagador. Alterações futuras não alteram o pedido.
- O catálogo inicial possui sete exames sintéticos (LIS, RIS, patologia, cardiologia, métodos gráficos, endoscopia e especializados). Novos exames configurados entram na recepção somente depois da revisão demonstrativa.
- Códigos numéricos sintéticos existem apenas para os testes de formato; não são de/para TUSS/SIGTAP válidos. Não há integração oficial de código nem cobrança.
- Tipos de campo: texto curto, texto longo, número, escolha exclusiva, escolha múltipla e Sim/Não. Número pode ter unidade demonstrativa; sem intervalos de referência, cálculo clínico, valores críticos ou regras clínicas. Validação rejeita opção inválida, duplicidade, campo obrigatório não preenchido e números não finitos. Zero e falso são valores válidos.

## Como verificar localmente

Acessar `/diagnosticos/sandbox` em Vite DEV com administrador da plataforma, abrir Catálogo e modelos, criar exame com identificador único, acrescentar campos, salvar e revisar versão salva. Retornar à Recepção, selecionar exame recém-aprovado, escolher modalidade, incluir no pedido e executar fluxo simulado até formulário de resultado. A edição fica em memória e é perdida ao recarregar. Sem pacientes reais, assinatura, PDF clínico, transmissão ou banco ativado.

Executar `node --test tests/diagnosticos*.test.mjs`. A UI requer teste visual autenticado independente; testes de domínio não homologam o software nem os laudos.

## Próximas entregas

Persistência em banco isolado e validação real de permissões e revisão. Catálogo oficial TUSS/SIGTAP por competência, contratos e cobertura, versionamento imutável no servidor; regras técnicas de coleta e equipamento, unidades UCUM e valores de referência aprovados pelo responsável, tabelas repetíveis, anexos, layout de impressão e comunicação de achados críticos. Não habilitar em produção sem gates do roadmap.
