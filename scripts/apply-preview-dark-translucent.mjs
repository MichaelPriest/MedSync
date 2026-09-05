import fs from 'node:fs'

const path = 'src/index.css'
let css = fs.readFileSync(path, 'utf8')
const marker = `/* SweetAlert2 é usado em fluxos críticos e precisa acompanhar o tema. */`
if (!css.includes(marker)) throw new Error('âncora SweetAlert2 não encontrada')
if (css.includes('SUPERFÍCIES TRANSLÚCIDAS NO MODO ESCURO')) {
  console.log('Compatibilidade translúcida já aplicada.')
  process.exit(0)
}

const block = `/* =============================================\n   SUPERFÍCIES TRANSLÚCIDAS NO MODO ESCURO\n   Cards e headers usam bg-white/xx em diversas páginas.\n   Mantemos a sensação de vidro sem voltar para fundo claro.\n   ============================================= */\nhtml[data-theme-mode='dark'] .bg-white\\/50 {\n  background-color: color-mix(in srgb, var(--surface) 70%, transparent) !important;\n}\nhtml[data-theme-mode='dark'] .bg-white\\/60 {\n  background-color: color-mix(in srgb, var(--surface) 76%, transparent) !important;\n}\nhtml[data-theme-mode='dark'] .bg-white\\/70 {\n  background-color: color-mix(in srgb, var(--surface) 82%, transparent) !important;\n}\nhtml[data-theme-mode='dark'] .bg-white\\/80 {\n  background-color: color-mix(in srgb, var(--surface) 88%, transparent) !important;\n}\nhtml[data-theme-mode='dark'] .bg-white\\/90 {\n  background-color: color-mix(in srgb, var(--surface) 93%, transparent) !important;\n}\nhtml[data-theme-mode='dark'] .bg-white\\/95 {\n  background-color: color-mix(in srgb, var(--surface) 96%, transparent) !important;\n}\n\nhtml[data-theme-mode='dark'] .bg-gray-50\\/50,\nhtml[data-theme-mode='dark'] .bg-gray-50\\/60,\nhtml[data-theme-mode='dark'] .bg-gray-50\\/70,\nhtml[data-theme-mode='dark'] .bg-gray-50\\/80,\nhtml[data-theme-mode='dark'] .bg-gray-50\\/90,\nhtml[data-theme-mode='dark'] .bg-gray-50\\/95,\nhtml[data-theme-mode='dark'] .bg-slate-50\\/50,\nhtml[data-theme-mode='dark'] .bg-slate-50\\/80 {\n  background-color: color-mix(in srgb, var(--surface-muted) 88%, transparent) !important;\n}\n\n`

css = css.replace(marker, `${block}${marker}`)
fs.writeFileSync(path, css)
console.log('Compatibilidade de superfícies translúcidas aplicada.')
