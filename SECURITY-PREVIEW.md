# Pacote de hardening — Preview

Branch: `preview/system-hardening-2026-09`

Este branch concentra correções de segurança, integridade financeira, TISS, relatórios e governança de deploy antes de qualquer PR para `main`.

## Regras do pacote

- não promover para produção antes de validação funcional;
- não abrir PR até o pacote estar suficientemente consolidado;
- toda Edge Function com `service_role` deve autenticar o chamador e validar o tenant;
- credenciais de operadoras não devem retornar ao navegador;
- tributos da operadora e tributos estimados de NF devem permanecer conceitos separados;
- processamento de demonstrativos deve ser idempotente e preservar múltiplos demonstrativos legítimos;
- `npm run check` é o gate mínimo: lint + testes + build.
