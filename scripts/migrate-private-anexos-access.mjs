import fs from 'node:fs'

const files = [
  'src/pages/app/Recebimento.jsx',
  'src/pages/app/Glosas.jsx',
  'src/pages/app/DetalhesGuia.jsx',
  'src/pages/app/DetalhesConciliacao.jsx',
]

const serviceImport = "import { abrirAnexoPrivado } from '../../services/anexosService'"

const ensureImport = (source) => {
  if (source.includes("from '../../services/anexosService'")) {
    return source.replace(/import \{([^}]*)\} from '\.\.\/\.\.\/services\/anexosService'/, (match, names) => {
      const items = names.split(',').map((item) => item.trim()).filter(Boolean)
      if (!items.includes('abrirAnexoPrivado')) items.push('abrirAnexoPrivado')
      return `import { ${items.join(', ')} } from '../../services/anexosService'`
    })
  }

  const supabaseImport = "import { supabase } from '../../lib/supabase/client'"
  if (!source.includes(supabaseImport)) throw new Error('Import do Supabase não encontrado')
  return source.replace(supabaseImport, `${supabaseImport}\n${serviceImport}`)
}

const openReplacement = `abrirAnexoPrivado(anexo).catch((error) => { console.error('Erro ao abrir anexo:', error); alert('Não foi possível abrir o anexo.') })`

for (const file of files) {
  let source = fs.readFileSync(file, 'utf8')
  source = ensureImport(source)

  const before = source
  source = source.replaceAll("window.open(anexo.url, '_blank')", openReplacement)

  if (file.endsWith('DetalhesConciliacao.jsx')) {
    source = source.replace(
      'href={notaFiscal.url_arquivo}',
      `href="#" onClick={(event) => { event.preventDefault(); abrirAnexoPrivado(notaFiscal.url_arquivo).catch((error) => { console.error('Erro ao abrir nota fiscal:', error); alert('Não foi possível abrir a nota fiscal.') }) }}`
    )
  }

  if (source === before) throw new Error(`Nenhum acesso público substituído em ${file}`)
  source = source.replace(/[ \t]+$/gm, '')
  fs.writeFileSync(file, source)
}

console.log('Acessos públicos de anexos migrados para URLs assinadas.')
// trigger workflow after whitespace guard
