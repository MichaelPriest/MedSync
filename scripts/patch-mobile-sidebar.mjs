import fs from 'node:fs'

const path = 'src/components/layout/AppSidebar.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (source.includes(to)) return
  if (!source.includes(from)) throw new Error(`Patch mobile não encontrou: ${label}`)
  source = source.replace(from, to)
}

replaceOnce(
  `      if (window.innerWidth < 768) {\n        setCollapsed(true)\n        setMobileOpen(false)\n      }`,
  `      if (window.innerWidth < 768) {\n        setCollapsed(false)\n        setMobileOpen(false)\n      }`,
  'estado expandido no mobile'
)

replaceOnce(
  `  }, [])\n\n  // Carregar estado do colapso`,
  `  }, [])\n\n  // A barra de navegação inferior abre o menu completo sem depender de botão flutuante.\n  useEffect(() => {\n    const openMobileSidebar = () => {\n      if (window.innerWidth >= 768) return\n      setIsMobile(true)\n      setCollapsed(false)\n      setMobileOpen(true)\n    }\n\n    window.addEventListener('medsync:open-mobile-sidebar', openMobileSidebar)\n    return () => window.removeEventListener('medsync:open-mobile-sidebar', openMobileSidebar)\n  }, [])\n\n  // Carregar estado do colapso`,
  'listener da barra inferior'
)

replaceOnce(
  `    const width = collapsed ? 'w-20' : 'w-64'`,
  `    const width = isMobile ? 'w-[min(86vw,20rem)]' : collapsed ? 'w-20' : 'w-64'`,
  'largura mobile'
)

replaceOnce(
  `            className="fixed bottom-4 left-4 z-40 p-3 bg-white rounded-full shadow-lg border border-gray-200 hover:shadow-xl transition"`,
  `            className="hidden"`,
  'ocultar botão flutuante legado'
)

fs.writeFileSync(path, source)
console.log('Sidebar mobile atualizado com sucesso')
