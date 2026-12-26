# Bancadas operacionais e resultados — sandbox

## Filas por setor
Sete setores possuem filas filtráveis por etapa, pagador e nome/identificador do paciente, exame ou atendimento. O filtro textual ignora acentos. A ordenação prioriza a marcação administrativa "Prioritário" e depois a data do atendimento. A marcação é fictícia, não triagem clínica. A linha mostra pendência documental, paciente, estado e pagador. Abrir exame mantém a rota do setor e disponibiliza o painel do item selecionado, com identificação clara e histórico. A agenda RIS continua com fluxo de imagem existente.

## Procedimentos sem amostra/estudo
Cardiologia, métodos gráficos, endoscopia e especializados com workflow procedure compartilham uma bancada simulada de registro técnico. Após a recepção, o técnico confirma identidade e completude do registro fictício e associa exclusivamente referência determinística DEMO-PROC do pedido/item. Qualidade registra avaliação por ator distinto. Reprovação bloqueia execução; nova aprovação exige confirmação de correção fictícia. O comando de execução deriva a evidência do controle registrado; não aceita flag de qualidade enviada pelo formulário como substituto. Mesma revisão concorrente e escopo já utilizados por LIS/RIS.

Não há captura de sinais, sedação, protocolo de preparo, avaliação de segurança clínica, arquivo, dispositivo, integração ou interpretação de saúde. O rótulo por setor descreve apenas a natureza fictícia do registro. Patologia continua com cadeia de custódia de amostras; blocos/lâminas ainda pendentes.

## Central de resultados
A fila de laudos agrupa executados, rascunhos registrados e revisões simuladas. A digitação não registrada é mantida por pedido/item em memória enquanto se navega; obrigatórios e tipos validados bloqueiam avanço. Após registro, resultado associado à versão de modelo é mostrado em leitura durante revisão ou após revisão. Revisor independente permanece obrigatório; não há assinatura, liberação, impressão de laudo real ou transmissão.

## Verificações
- Filtrar por setor, pagador e status; abrir exame, avançar etapa e testar o filtro.
- Criar procedimento fictício, agendar, receber, tentar executar sem controle (bloqueado), capturar, reprovar, corrigir e aprovar. Verificar histórico.
- Abrir dois exames executados, preencher um resultado parcialmente, alternar e retomar. Registrar resultado válido, conferir leitura e revisão.
- Recarregar página descarta toda a sessão. Dev/preview isolado, sem banco, serviços externos ou produção.
