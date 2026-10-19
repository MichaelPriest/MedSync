// =============================================
// ARQUIVO: components/PrintPDFButton.jsx
// =============================================
import React from 'react'
import { Printer } from 'lucide-react'
import { swalError, swalInfo } from '../lib/swal'

export const PrintPDFButton = ({ 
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
      void swalInfo('Pop-up bloqueado', 'Permita pop-ups para o MedSync para imprimir ou gerar o relatório em PDF.')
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
          printWindow.close()
          void swalError('Relatório indisponível', 'O modelo solicitado não foi encontrado.')
          return
      }
      
      renderPrint(printWindow, htmlContent)
    }).catch(error => {
      console.error('Erro ao carregar template:', error)
      if (!printWindow.closed) printWindow.close()
      void swalError('Erro ao gerar relatório', error?.message || 'Não foi possível preparar o relatório. Tente novamente.')
    })
  }

  const renderPrint = (win, content) => {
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
      title={title ? `Imprimir ${title}` : 'Imprimir / Gerar PDF'}
    >
      <Printer className="w-4 h-4" />
      Imprimir PDF
    </button>
  )
}
