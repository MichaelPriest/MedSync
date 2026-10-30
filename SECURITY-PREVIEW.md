# Pacote de hardening — Preview

> **Estado documental — 30/10/2026:** Registro de hardening de uma branch de Preview de setembro/2026. As instruções de segurança permanecem relevantes, mas o estado dessa branch não deve ser interpretado como o status atual da `main`. Conferir a CI e a implantação antes de marcar findings como resolvidos. [Índice de documentação](docs/README.md).
>
> **Rastreabilidade:** `.github/workflows/quality.yml`, `supabase/config.toml` e evidências de release.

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
