# Web Services TISS da Clínica

O catálogo compartilhado expõe os 12 serviços oficiais. A presença no catálogo não significa disponibilidade na operadora nem autorização para transmissão. O laboratório da Central de Anexos usa as ações autenticadas `capacidades`, `validar_xml_webservice_clinica` e `simular_webservice_clinica`, sem consultar endpoints de operadoras, credenciais ou gravar dados de produção.

- 4.01.00, 4.02.00 e 4.03.00: XSD e WSDL oficiais empacotados; sem fallback entre versões. A presença dos arquivos não comprova deploy nem homologação.
- WSDL: nomes de referência e estado de empacotamento oficial; não equivale à homologação de bindings/SOAPAction por operadora.
- Cancelamento, documento Base64 e solicitação SP/SADT: construtores com validação, simulador com dados fictícios; sem transmissão e sem atualização de estados clínicos. O fluxo operacional exige vínculo por tenant/unidade, aprovação, tratamento de retorno, idempotência e auditoria antes de ativação.
- Anexo clínico estruturado (loteAnexo) não equivale a documento binário (envioDocumento).

Testes: `npm test` para o catálogo; `deno test --no-check supabase/functions/_shared/tissClinicalServicePreview.test.ts` para os XMLs sintéticos (sem permissões de rede durante os testes).

O processo de sincronização dos schemas utiliza exclusivamente os pacotes públicos ANS, preserva os XSDs por versão, verifica os 12 WSDLs e só publica os artefatos de 4.02.00 após a regressão. Nenhuma configuração de operadora é lida.

## Retornos clínicos

Elegibilidade e status de autorização clínicos são validados no XSD exato, com conferência dos identificadores do retorno e domínio ANS (status 1–7 e S/N). Uma consulta de autorização é somente informativa até existir aplicação transacional com conferência dos itens autorizados: não cria novo registro nem substitui autorização compartilhada. O cadastro manual existente permanece disponível. Erros de negócio ou respostas inconclusivas não alteram elegibilidade.

A consulta validada guarda a última observação em `clinica_guias_tiss.resposta_tiss.consulta_autorizacao`, sem substituir autorização, alterar status da guia ou aplicar saldo. O painel mostra códigos e quantidades do retorno; uma nova autorização pode ser preenchida para conferência manual. Atualizações concorrentes da guia não são sobrescritas (controle por `updated_at`).

## Preparação de documentos e cancelamentos reais (sem transmissão)

A Central de Anexos permite selecionar arquivo privado existente e guia clínica do mesmo paciente, inclusive atendimentos de origem de uma consolidação validada. O servidor recupera o binário existente, identifica PDF/JPEG/PNG/TIFF pela assinatura dos bytes, resolve a versão e código do prestador por convênio/unidade, gera Base64 e valida a mensagem oficial. Na Central de Autorizações há também preparação do cancelamento eletrônico. Ambas as ações exigem administrador e devolvem somente metadados e hash; nenhum XML com credenciais é exposto, nenhum status é alterado e nenhum endpoint da operadora é chamado. A transmissão efetiva e aplicação do recibo continuam bloqueadas até finalizar o fluxo de autorização e idempotência.

## Segurança de envio e recebimento

Consulta de protocolo da Clínica exige correspondência exata de ANS, lote e protocolo, valida o XSD da resposta e é estritamente informativa; não gera glosa, pagamento ou receita. O envio de lote existente exige XML registrado e não substituído no clique. Uma marca de tentativa no lote (compare-and-set por `updated_at`) bloqueia novo envio quando o resultado estiver incerto; não repetir automaticamente após falha/timeout. Recibo precisa corresponder ao lote e a todas as guias antes de atribuir protocolo. Preparação/regeneração ficam bloqueadas enquanto houver tentativa incerta. A correção ainda depende de fluxo de recuperação administrativa e finalização transacional lote/guias em SQL; não liberar produção antes disso. Parsers de recibo de documentos e cancelamento disponíveis e cobertos por fixtures, ainda não ligados a transmissão efetiva.

O registro manual e o envio do XML devem conferir número do lote, ANS de destino e conjunto exato das guias antes do transporte. Recibos de lotes aceitos são guardados na Caixa TISS como retorno técnico. A interface mostra a última consulta validada e bloqueia ações de envio/edição enquanto houver resultado incerto. O processamento legado de pagamento diretamente no frontend foi removido (caminho não utilizado); o motor central de retornos permanece como fonte de aplicação financeira.

### Confirmação transacional e recuperação

A migração `20261215193000_clinica_tiss_transmissao_atomica.sql` introduz RPCs exclusivos de `service_role` e travas de lote, composição e guia durante tentativa incerta. A tentativa verifica status `em_lote`, composição, versão, XML registrado, escopo e simulação. O recibo arquivado confirma lote e guias na mesma transação; erro em uma guia desfaz toda a confirmação. Administrador pode recuperar uma tentativa por recibo XML autêntico da operadora, validado contra lote/guias/ANS, sem retransmitir. Não existe botão de desbloqueio por simples declaração de não recebimento. A migração requer validação e aplicação coordenada com a Edge antes de liberar produção.

### Documentos e cancelamento eletrônico (opt-in)

O novo fluxo permite preparar e confirmar separadamente envio de documentos binários e pedido de cancelamento, com liberação administrativa por organização/convênio/unidade/ambiente. Por padrão não há serviço liberado. O XML é reconstruído no servidor com os vínculos e versão registrados na guia; a confirmação vincula a referência, conteúdo, prestador e ambiente. Uma chave persistente bloqueia retransmissões, inclusive após falha incerta. Recibos validados são arquivados na Caixa TISS e no histórico eletrônico da guia. Cancelamento confirmado pela operadora é evidência operacional: não cancela automaticamente o atendimento/guia, não devolve sessões e não altera valores. Recuperação de recibo incerto e aplicação local auditada ainda pendentes; documentos de recurso continuam restritos ao fluxo específico. A migração requer teste isolado e deploy coordenado, sem habilitação automática em produção.

A liberação também fixa o hash do endpoint: mudança de endereço exige nova homologação/liberação. Chave do documento considera o conteúdo binário, não apenas ID do arquivo, evitando reenvio do mesmo conteúdo após novo upload. Retorno não compatível permanece como tentativa incerta e não entra na fila financeira. Nenhuma repetição automática ou redirecionamento HTTP é permitida para esses envios.

### Recuperação de operações eletrônicas

O administrador pode importar o recibo original de documento/cancelamento a partir do histórico, mesmo após desativação da integração. A validação usa a versão e referências da tentativa original; o ambiente precisa ser confirmado explicitamente. O RPC exclusivo de service_role vincula o XML arquivado e a operação na mesma transação, guarda cada recibo e impede que uma operação terminal seja reaberta. Um cancelamento pendente pode receber confirmação posterior; nenhum envio, baixa, saldo, ou cancelamento local é executado nessa recuperação. Um XML anteriormente arquivado sem vínculo com a operação não é apropriado automaticamente: requer revisão do vínculo. A origem do XML importado deve ser conferida pelo administrador; XSD e identidade não provam autenticidade criptográfica.

Consulta de protocolo clínico passa a usar a versão histórica do lote, verificar vínculos de conciliação antes da chamada e rejeitar retornos arquivados em contexto divergente. A coleta automática permanece pendente de configuração e controle de concorrência por lote.

### Solicitação prévia eletrônica SP/SADT

Fluxo separado de guias de faturamento e atendimentos: utiliza rascunho versionado, carteira e procedimentos cadastrados, profissional solicitante habilitado e indicação real informada pelo responsável. O endpoint deve ser informado conforme manual da operadora, no domínio HTTPS da integração e por unidade/ambiente/versão; nenhuma liberação padrão. A operação persiste tentativa única por solicitação/ambiente antes do transporte. Retorno validado contra guia, carteira, ANS, procedimentos e quantidades é armazenado no histórico eletrônico, sem criar saldo, atendimento ou autorização consumível. Timeout permite recuperar XML original. Ainda requer homologação dos endpoints e acompanhamento eletrônico dos retornos pendentes. Não se presume que o endpoint esteja disponível em todas as operadoras.

### Acompanhamento de solicitações pendentes por importação

A solicitação em análise ou aguardando documentação/justificativa aceita retorno posterior no mesmo ambiente. O administrador confirma a origem e a cronologia do XML; o motor valida a versão e os identificadores históricos, inclusive a guia da operadora já conhecida. O estado e o identificador do último recibo integram a atualização condicional, protegendo contra sobrescrita concorrente. A mesma mensagem corrente é tratada como repetição sem nova alteração; retornos conclusivos permanecem fechados. Cada XML fica na Caixa TISS como evidência informativa. Nenhuma solicitação é retransmitida e nenhum saldo é criado. A consulta ativa ao serviço de status e a aplicação local de concessões permanecem pendentes de implementação e homologação.

### Consulta ativa de status da solicitação prévia

O histórico de solicitação pendente ou incerta permite consultar a operadora mediante confirmação administrativa. Usa exclusivamente o serviço solicitacaoStatusAutorizacaoWS, sem repetir a solicitação SP/SADT. O servidor exige endpoint de status explicitamente configurado, compatível com a regra da operadora e o domínio HTTPS; ambiente, versão, registro ANS, código de prestador e carteira da tentativa histórica são conferidos. O XML de consulta é validado no XSD exato, sem redirecionamentos, e a resposta passa pela mesma validação e controle concorrente do histórico eletrônico. Não há alteração financeira ou de saldo. Se ambiente, versão ou prestador históricos não estiverem disponíveis na configuração atual, a alternativa é importar o XML original. A consulta é manual nesta etapa; agendamento automático, controle de frequência por operadora, homologação e aplicação do saldo seguem pendentes.

### Monitoramento automático de solicitações prévias

A migration 20261215213000 adiciona liberação independente por tenant, operadora, unidade, ambiente e versão, com intervalo de 15 a 1440 minutos. O padrão é desabilitado. A interface exige confirmação e fixa o endpoint de consulta de status explicitamente configurado; alterações do endpoint de envio revogam a liberação, e alterações do endpoint de status exigem revalidação.

O worker TISS existente, após validar a chave interna, seleciona até três solicitações pendentes e vencidas por ciclo regular não escopado. O RPC é exclusivo do service_role e faz a junção com configurações liberadas. A atualização condicional reserva a próxima consulta antes da chamada, preservando o último recibo e evitando consultas automáticas concorrentes. O timeout de transporte é limitado a 15 segundos por consulta e a falha aplica backoff de até 24 horas. Retornos conclusivos saem da fila; tentativas de envio incertas continuam em recuperação manual. O monitoramento registra última tentativa, resultado, falhas e próxima data elegível, sem gerar atendimentos, saldos, retransmissões ou efeitos financeiros. Erro no estágio clínico não bloqueia a sincronização financeira existente. A execução depende do agendamento efetivamente configurado no ambiente; não cria cron novo. A migração e a homologação isolada são pré-requisitos do deploy. Monitoramento de protocolos de lotes clínicos e aplicação auditada de saldos permanecem pendentes.

### Identidade histórica dos protocolos de faturamento

Novos recibos de lote enviados por WebService armazenam o ambiente e o SHA-256 da identidade técnica de remetente/contratado. A consulta manual confere o vínculo do recibo arquivado com tenant, convênio, lote, protocolo e versão, compara os metadados históricos disponíveis com a configuração efetiva e valida o XML de consulta antes do transporte. O envio de lote não segue redirecionamentos HTTP. Lotes anteriores e recuperações manuais sem evidência de ambiente/identidade não são considerados automaticamente homologados: o monitoramento automático de protocolos requer uma liberação específica e a confirmação do contexto histórico. O status é informativo; somente os demonstrativos financeiros adequados devem alimentar o motor da Conciliação.

## Verificação offline dos contratos

Executar `python3 scripts/validate-tiss-contracts.py` na raiz (Node e Python disponíveis). A verificação confere os 21 arquivos XSD e 36 WSDL contra seus manifestos SHA-256, a equivalência dos bundles compactados do runtime, as 72 raízes de solicitação/resposta, imports, operações, bindings document/literal e SOAPAction dos WSDL oficiais. Não acessa operadoras, credenciais ou registros de pacientes. O SOAPAction do WSDL oficial é vazio; adaptações de operadora exigem homologação separada.

A validação central exige um único payload no namespace oficial ANS, considera a versão apenas no cabeçalho TISS e bloqueia divergência de versão, DTD, XML malformado e SOAP Body ambíguo. O conector legado também passa pela validação antes de iniciar transporte e não segue redirecionamentos. O fluxo atual mantém o bloqueio do transporte legado 4.01.00, que deve utilizar o conector principal.

A CI executa regressões de validação e os testes clínicos de solicitações/respostas nas três versões. O resultado não atesta aceitação pela operadora nem autoriza automaticamente serviços catalogados ou ainda incompletos.

O laboratório oferece simulação local de dez serviços por versão (30 combinações), incluindo lote de guias, recurso de glosa, status de recurso e demonstrativos. Lote de anexos estruturados e comunicação ao beneficiário continuam disponíveis apenas para validação de XML existente; sua geração e transmissão dependem de desenvolvimento adicional.

### Matriz de pré-homologação offline

Na Central de Anexos > Laboratório de Web Services TISS, selecione uma versão ou todas e execute a matriz. A interface compara o catálogo de capacidades da Edge publicada com o catálogo do frontend (raízes, nomes WSDL, disponibilidade de XSD/WSDL e geração local). Uma divergência impede a simulação daquela combinação. Executa uma chamada sintética de cada vez e confere versão, serviço, raiz, XSD, hash do manifesto e sinalizadores de teste e não transmissão. As 36 combinações de serviço/versão são listadas, inclusive as seis sem gerador, classificadas como validação de XML existente. Não são marcadas como aprovadas. A comunicação de beneficiário se refere a internação/alta e não constitui fluxo assistencial ambulatorial.

É possível interromper após a chamada em curso e exportar relatório JSON dos resultados concluídos ou pendentes. Não inclui XML, credencial, erro bruto ou dados pessoais; nenhuma chamada consulta operadora, altera configuração ou persiste informação financeira. A matriz verifica a execução técnica na Edge implantada, não o endpoint da operadora, a autenticação ou o binding SOAP efetivo. A homologação por operadora continua separada e requer evidência específica em ambiente autorizado. Sem migration ou Edge nova.

### Pré-requisitos do monitoramento de protocolos de lotes

Em Clínica > Lotes TISS > detalhe do lote > Protocolo, o administrador de grupo pode verificar os pré-requisitos locais de uma futura fila automática. O diagnóstico exige lote protocolado no tenant, convênio e unidade selecionados; tentativa confirmada eletronicamente, recibo técnico original da Caixa TISS com ambiente e identidade do prestador, e ausência de situação terminal já validada. Recibos manuais recuperados ou legados sem contexto não são presumidos homologados.

Confere canal WebService, configuração ativa e versão histórica atual, ambiente, identidade e endpoint de status explicitamente configurado no mesmo domínio HTTPS. Confere composição e eventual vínculo de conciliação, revalida o hash do recibo original privado e o XSD e identidade de lote/protocolo/ANS e conjunto de guias, e gera a consulta somente para validação XSD local. A verificação não consulta endpoint, não devolve XML, URL, hash, credenciais ou dados de pacientes, não grava estado nem habilita agendamento. Mudanças de configuração podem invalidar o resultado; não se trata de aprovação permanente. O diagnóstico limita-se a uma consulta explícita de um lote e não substitui homologação de operadora. Não cria tabelas ou migrações.

A próxima fase deve adicionar liberação persistente independente por escopo, confirmação de endpoint, reserva concorrente com frequência/backoff e observação informativa segregada dos demonstrativos financeiros. Não há ativação do worker de protocolos nesta fase.
