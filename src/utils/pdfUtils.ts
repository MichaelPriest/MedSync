// =============================================
// NOVO ARQUIVO: utils/pdfUtils.ts
// =============================================

export const getPeriodoData = (mesSelecionado: number, anoSelecionado: number) => {
  const inicio = new Date(anoSelecionado, mesSelecionado, 1)
  const fim = new Date(anoSelecionado, mesSelecionado + 1, 0)
  return {
    inicio: inicio.toISOString().split('T')[0],
    fim: fim.toISOString().split('T')[0],
    mes: `${String(mesSelecionado + 1).padStart(2, '0')}/${anoSelecionado}`
  }
}

export const gerarNomeArquivo = (tipo: string, periodo: string, unidade: string) => {
  const data = new Date().toISOString().split('T')[0]
  return `relatorio_${tipo}_${periodo}_${unidade}_${data}.pdf`
}

export const baixarPDF = (htmlContent: string, nomeArquivo: string) => {
  // Criar um blob com o HTML
  const blob = new Blob([htmlContent], { type: 'text/html' })
  const url = URL.createObjectURL(blob)
  
  // Abrir em uma nova janela para impressão
  const win = window.open(url, '_blank')
  if (win) {
    win.onload = () => {
      setTimeout(() => {
        win.print()
        win.close()
      }, 1000)
    }
  }
}
