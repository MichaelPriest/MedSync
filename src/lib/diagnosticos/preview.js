// Build-time gate: never trust a user-provided VITE_DIAGNOSTICOS_PREVIEW value.
export function isDiagnosticsPreview(env) {
  return env?.VERCEL === '1' && env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'feat/diagnosticos-foundation'
}
