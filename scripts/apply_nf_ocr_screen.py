from pathlib import Path
import re

path = Path('src/pages/app/UploadNotaFiscalV2.jsx')
src = path.read_text(encoding='utf-8')

marker = "import { uploadAnexoPrivado } from '../../services/anexosService'\n"
imports = marker + "import { extractNotaFiscalFields, notaFiscalConfidence, pdfItemsToLayoutText } from '../../lib/notaFiscalOcr'\nimport { consultarNfseFiscal, deveUsarFallbackDocumento } from '../../services/nfseFiscalService'\n"
if "from '../../lib/notaFiscalOcr'" not in src:
    if marker not in src:
        raise SystemExit('Import de anexos não encontrado')
    src = src.replace(marker, imports, 1)

helper_marker = "  const reconhecer = async (image, progressBase = 0, progressSpan = 100) => {"
helpers = r'''  const detectarConsultaFiscal = (texto, campos = {}) => {
    const identificador = String(texto || '').match(/Identificador\s+Nacional\s*:?\s*(\d{40,60})/i)?.[1] || ''
    const saoPaulo = /PREFEITURA DO MUNIC[IÍ]PIO DE S[ÃA]O PAULO/i.test(String(texto || ''))
    return {
      chaveAcesso: identificador.length === 50 ? identificador : '',
      identificadorNacional: identificador,
      municipioIbge: saoPaulo ? '3550308' : '',
      numero: campos.nota_fiscal || '',
      codigoVerificacao: campos.codigo_verificacao || '',
      cnpjPrestador: campos.cnpj_emitente || '',
    }
  }

  const tentarConsultaFiscal = async (texto, campos) => {
    const lookup = detectarConsultaFiscal(texto, campos)
    if (!lookup.chaveAcesso && !lookup.identificadorNacional && !lookup.numero && !lookup.codigoVerificacao) return null
    try {
      const resultado = await consultarNfseFiscal(lookup)
      if (deveUsarFallbackDocumento(resultado)) return null
      if (resultado?.fields && typeof resultado.fields === 'object') return resultado.fields
      if (typeof resultado?.raw === 'string') return extractNotaFiscalFields(resultado.raw)
      if (resultado?.raw && typeof resultado.raw === 'object') return extractNotaFiscalFields(JSON.stringify(resultado.raw))
      return null
    } catch (error) {
      console.warn('Consulta fiscal indisponível; seguindo com leitura do documento:', error)
      return null
    }
  }

'''
if 'const detectarConsultaFiscal' not in src:
    if helper_marker not in src:
        raise SystemExit('Ponto de inserção do helper não encontrado')
    src = src.replace(helper_marker, helpers + helper_marker, 1)

new_process = r'''  const processarArquivo = async (file) => {
    setProcessing(true)
    setOcrProgress(0)
    try {
      let textoEstruturado = ''
      let textoOcr = ''
      let camposEstruturados = {}
      let camposOficiais = {}

      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const pdf = await pdfjsLib.getDocument({ data: bytes }).promise
        const pages = Math.min(pdf.numPages, 3)

        for (let i = 1; i <= pages; i += 1) {
          const page = await pdf.getPage(i)
          const textContent = await page.getTextContent()
          textoEstruturado += `\n--- página ${i} texto PDF estruturado ---\n${pdfItemsToLayoutText(textContent.items)}\n`
        }

        camposEstruturados = extractNotaFiscalFields(textoEstruturado)
        camposOficiais = await tentarConsultaFiscal(textoEstruturado, camposEstruturados) || {}
        const baseConfiavel = { ...camposEstruturados, ...camposOficiais }
        const confianca = notaFiscalConfidence(baseConfiavel)
        const essenciaisOk = Boolean(baseConfiavel.nota_fiscal && baseConfiavel.valor_total && baseConfiavel.cnpj_emitente)

        if (confianca >= 7 && essenciaisOk) {
          setOcrProgress(100)
        } else {
          for (let i = 1; i <= pages; i += 1) {
            const page = await pdf.getPage(i)
            const viewport = page.getViewport({ scale: 3 })
            const canvas = document.createElement('canvas')
            canvas.width = Math.ceil(viewport.width)
            canvas.height = Math.ceil(viewport.height)
            await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
            preprocessarCanvas(canvas)
            textoOcr += `\n--- página ${i} OCR ---\n${await reconhecer(canvas, ((i - 1) / pages) * 100, 100 / pages)}\n`
            canvas.width = 0
            canvas.height = 0
          }
        }
      } else {
        const imageUrl = URL.createObjectURL(file)
        try {
          const img = document.createElement('img')
          img.src = imageUrl
          await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject })
          const scale = 2.5
          const canvas = document.createElement('canvas')
          canvas.width = Math.ceil(img.naturalWidth * scale)
          canvas.height = Math.ceil(img.naturalHeight * scale)
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
          preprocessarCanvas(canvas)
          textoOcr = await reconhecer(canvas)
          canvas.width = 0
          canvas.height = 0
        } finally { URL.revokeObjectURL(imageUrl) }
      }

      const camposOcr = textoOcr ? extractNotaFiscalFields(textoOcr) : {}
      const extracted = { ...camposOcr, ...camposEstruturados, ...camposOficiais }
      setOcrData(extracted)
      if (!Object.keys(extracted).length) void swalInfo('Aviso', 'Não foi possível identificar dados úteis na nota. Você pode preencher manualmente.')
      else setShowOcr(true)
    } catch (error) {
      console.error('Erro OCR NF:', error)
      void swalInfo('Aviso', `Não foi possível ler a nota fiscal: ${error.message}`)
    } finally {
      setProcessing(false)
      setOcrProgress(0)
    }
  }
'''
pattern = re.compile(r"  const processarArquivo = async \(file\) => \{.*?\n  \}\n\n  const handleFile = async", re.S)
if not pattern.search(src):
    raise SystemExit('Bloco processarArquivo não encontrado')
src = pattern.sub(lambda _: new_process + "\n  const handleFile = async", src, count=1)
src = src.replace('Primeiro tentamos ler o texto do PDF; OCR é usado quando necessário.', 'Consulta fiscal oficial quando disponível; depois texto estruturado do PDF e OCR como fallback.')
path.write_text(src, encoding='utf-8')
