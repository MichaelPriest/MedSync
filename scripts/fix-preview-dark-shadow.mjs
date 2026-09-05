import fs from 'node:fs'

const path = 'src/index.css'
let css = fs.readFileSync(path, 'utf8')
const oldValue = "--shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -1 rgba(0, 0, 0, 0.3);"
const newValue = "--shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -1px rgba(0, 0, 0, 0.3);"
const occurrences = css.split(oldValue).length - 1
if (occurrences !== 1) throw new Error(`esperada 1 ocorrência, encontradas ${occurrences}`)
css = css.replace(oldValue, newValue)
fs.writeFileSync(path, css)
console.log('Shadow do modo escuro corrigido.')
