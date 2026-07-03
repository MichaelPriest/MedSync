// =============================================
// ARQUIVO: components/PrintPDFButton.tsx
// =============================================
import React from 'react'
import { Printer } from 'lucide-react'

interface PrintPDFButtonProps {
  template: string
  data: any[]
  periodo: { inicio: string; fim: string }
  tenant: any
  unidade: any
  title: string
}

export const PrintPDFButton: React.FC<PrintPDFButtonProps> = ({ 
  template, 
  data, 
  periodo, 
  tenant, 
  unidade,
  title 
}) => {
  const handlePrint = () => {
    const printWindow = window.open('', '_blank', 'width=1200,height=800')
    if (!printWindow) {
      alert('Por favor, permita pop-ups para imprimir o relatório.')
      return
    }

    // Usar importação dinâmica para carregar os templates
    import('./PDFTemplates').then(module => {
      let htmlContent = ''
      
      switch (template) {
        case 'glosas':
          htmlContent = module.TemplateGlosasPDF({ data, periodo, tenant, unidade })
          break
        case 'pagamentos':
          htmlContent = module.TemplatePagamentosPDF({ data, periodo, tenant, unidade })
          break
        case 'recursos':
          htmlContent = module.TemplateRecursosPDF({ data, periodo, tenant, unidade })
          break
        case 'notas':
          htmlContent = module.TemplateNotasFiscaisPDF({ data, periodo, tenant, unidade })
          break
        case 'protocolos':
          htmlContent = module.TemplateProtocolosPDF({ data, periodo, tenant, unidade })
          break
        default:
          alert('Template não encontrado')
          return
      }
      
      renderPrint(printWindow, htmlContent)
    }).catch(error => {
      console.error('Erro ao carregar template:', error)
      alert('Erro ao gerar o relatório. Tente novamente.')
    })
  }

  const renderPrint = (win: Window, content: string) => {
    win.document.write(content)
    win.document.close()
    
    win.onload = () => {
      setTimeout(() => {
        win.print()
        win.close()
      }, 500)
    }
  }

  return (
    <button
      onClick={handlePrint}
      className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition text-gray-700 text-sm shadow-sm"
      title="Imprimir / Gerar PDF"
    >
      <Printer className="w-4 h-4" />
      Imprimir PDF
    </button>
  )
}
