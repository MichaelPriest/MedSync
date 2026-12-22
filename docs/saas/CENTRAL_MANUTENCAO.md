# Central de manutenção da plataforma

A rota `/saas/manutencao` está disponível exclusivamente a administradores da plataforma (não a administradores de tenants). As funções públicas são invoker, com implementações privilegiadas em `private` que verificam `private.is_platform_admin()`. Os dados exibidos são agregados e não incluem XMLs, nomes de pacientes, IDs de mensagens, credenciais ou payloads de operadoras.

## Monitoramento e limites

- Medição física do PostgreSQL via `pg_database_size`, em bytes decimais, e tamanho das dez maiores tabelas, incluindo índices e TOAST.
- Limiares operacionais: 350 MB (observação), 400 MB (atenção), 450 MB (crítico), 500 MB (acima da meta). Não substituem o medidor de faturamento do Supabase, nem medem ingestão de logs ou quota do Storage.
- Job `medsync-platform-maintenance-daily` às 06h30 UTC (03h30 em São Paulo), uma medição por dia, 90 dias de retenção. A página atualiza a leitura enquanto há janela ativa e permite atualização manual.
- Exibe arquivos verificados, originais arquivados, restaurados, movimentações incompletas, volume bruto e comprimido, e progresso da última janela.

## Arquivamento controlado

A opção de novas janelas começa desabilitada até autorização operacional. Quando habilitada, o job diário pode iniciar até 400 demonstrativos de pagamento automaticamente recebidos, vazios, ignorados, com mais de 30 dias e sem referências ou aplicação financeira, usando o protocolo de cópia, hash e movimentação já existente. Só inicia acima de 400 MB e quando **todas** as janelas anteriores estão concluídas, sem claims ativos. Uma interrupção impede novas janelas e exige revisão. Não arquiva status processados, documentos clínicos ou registros financeiros. Desabilitar impede novas janelas; não cancela as já iniciadas.

Uma única nova tentativa por lote é autorizada exclusivamente para uma falha `db_timeout` confirmada, dentro da janela original, com manifesto íntegro, todos os índices copiados, originais presentes e nenhum claim ativo. A função usa locks, registra a tentativa e revalida o estado; o handler existente revalida conteúdo/hash e referências antes de qualquer movimentação. A repetição nunca autoriza movimentação se o estado estiver ambíguo.

VACUUM FULL permanece uma operação técnica separada com autorização e janela de indisponibilidade. O painel não executa SQL arbitrário, VACUUM FULL, exclusão de logs da plataforma ou transmissões às operadoras.
