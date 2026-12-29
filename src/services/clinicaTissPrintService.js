import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { composeOfficialPdf, downloadOfficialPdf, officialPdfUrl } from './tiss/officialVectorPdf.js'
import { supabase } from '../lib/supabase/client'
import { renderOfficialConsulta, renderOfficialSadt, renderOfficialOutrasDespesas, renderOfficialHonorario, officialGuideOrientation } from './tiss/officialGuideRenderer.js'

const clean = (value) => String(value ?? '').trim()
const money = (value) => Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dateBr = (value) => {
  if (!value) return ''
  const raw = String(value)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date(raw)
  return Number.isNaN(date.getTime()) ? raw : date.toLocaleDateString('pt-BR')
}
export async function carregarGuiaImpressaoClinica({ tenantId, guiaId }) {
  if (!tenantId || !guiaId) throw new Error('Guia TISS inválida.')

  const { data, error } = await supabase.rpc('clinica_obter_guia_impressao_tiss', {
    p_tenant_id: tenantId,
    p_guia_id: guiaId,
  })
  if (error) throw error
  if (!data?.guia) throw new Error('Guia TISS não localizada para impressão.')

  return {
    guia: data.guia,
    atendimento: data.atendimento || null,
    paciente: data.paciente || null,
    beneficiario: data.beneficiario || null,
    convenio: data.convenio || null,
    profissional: data.profissional || null,
    unidade: data.unidade || null,
    autorizacao: data.autorizacao || null,
    itens: Array.isArray(data.itens) ? data.itens : [],
    profissionaisExecutantes: Array.isArray(data.profissionaisExecutantes) ? data.profissionaisExecutantes : [],
    convenioUnidade: data.convenioUnidade || null,
  }
}

const MARGIN = 8
const pageWidth = (doc) => doc.internal.pageSize.getWidth()
function stampPageNumbers(doc, dados) {
  const total = doc.getNumberOfPages()
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text(
      `Guia ${clean(dados.guia?.numero_guia_prestador)}  |  Página ${page} de ${total}`,
      pageWidth(doc) - MARGIN, doc.internal.pageSize.getHeight() - 5,
      { align: 'right' },
    )
  }
  doc.setPage(total)
}

async function logoPretoBranco(url) {
  if (!clean(url) || typeof window === 'undefined') return null
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const blob = await response.blob()
    const raw = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
    const image = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = raw
    })
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth || image.width
    canvas.height = image.naturalHeight || image.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const gray = Math.round(0.299 * pixels.data[i] + 0.587 * pixels.data[i + 1] + 0.114 * pixels.data[i + 2])
      pixels.data[i] = gray
      pixels.data[i + 1] = gray
      pixels.data[i + 2] = gray
    }
    ctx.putImageData(pixels, 0, 0)
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

// Todos os modelos disponíveis de impressão Clínica utilizam a matriz ANS 2025-11.
const layoutOptions = { loadLogo: logoPretoBranco }
async function renderConsulta(doc, dados) {
  await renderOfficialConsulta(doc, dados, layoutOptions)
}
async function renderSadt(doc, dados) {
  await renderOfficialSadt(doc, dados, layoutOptions)
}
async function renderOutrasDespesas(doc, dados) {
  await renderOfficialOutrasDespesas(doc, dados, layoutOptions)
}
async function renderHonorario(doc, dados) {
  await renderOfficialHonorario(doc, dados, layoutOptions)
}

/**
 * Imprime todas as guias efetivamente vinculadas ao lote em um PDF único.
 * Não altera lote, protocolo, XML ou situação de faturamento.
 * Cada guia preserva seu layout e suas folhas de continuação.
 */
export async function gerarGuiasLoteTissPdfClinica({
  tenantId,
  loteId,
  numeroLote,
  modo = 'imprimir',
  janela = null,
  onProgress = null,
}) {
  if (!tenantId || !loteId) throw new Error('Lote TISS inválido para impressão.')

  const { data: vinculos, error: vinculosError } = await supabase
    .from('clinica_lote_guias')
    .select('guia_id')
    .eq('tenant_id', tenantId)
    .eq('lote_id', loteId)
  if (vinculosError) throw vinculosError

  const ids = [...new Set((vinculos || []).map((row) => row.guia_id).filter(Boolean))]
  if (!ids.length) throw new Error('Este lote não possui guias vinculadas para impressão.')
  if (ids.length > 100) throw new Error('O lote possui mais de 100 guias. Revise a composição do lote.')

  // Limita as requisições simultâneas, mas não omite guias do lote.
  const dadosGuias = []
  for (let inicio = 0; inicio < ids.length; inicio += 5) {
    const grupo = ids.slice(inicio, inicio + 5)
    const resultados = await Promise.all(grupo.map((guiaId) =>
      carregarGuiaImpressaoClinica({ tenantId, guiaId })
    ))
    dadosGuias.push(...resultados)
    onProgress?.({ etapa: 'Carregando guias', atual: dadosGuias.length, total: ids.length })
  }
  if (dadosGuias.length !== ids.length
    || new Set(dadosGuias.map((dados) => dados.guia.id)).size !== ids.length
    || dadosGuias.some((dados) => !ids.includes(dados.guia?.id))) {
    throw new Error('Não foi possível conferir todas as guias vinculadas ao lote.')
  }

  // Ordem natural por número da guia, inclusive com números grandes.
  const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })
  dadosGuias.sort((a, b) =>
    collator.compare(
      clean(a.guia.numero_guia_prestador || a.guia.id),
      clean(b.guia.numero_guia_prestador || b.guia.id),
    )
  )

  const orientacaoInicial = officialGuideOrientation(dadosGuias[0].guia.tipo_guia)
  const doc = new jsPDF({ orientation: orientacaoInicial, unit: 'mm', format: 'a4' })
  doc.setProperties({
    title: `Lote TISS ${clean(numeroLote) || loteId} - Guias para impressão`,
    subject: `${dadosGuias.length} guia(s) TISS do lote ${clean(numeroLote) || loteId}`,
    creator: 'MedSync Clínica',
  })

  const paginasPorGuia = []
  for (let index = 0; index < dadosGuias.length; index += 1) {
    const dados = dadosGuias[index]
    const tipo = dados.guia.tipo_guia
    if (!['SP_SADT', 'CONSULTA', 'HONORARIO_INDIVIDUAL'].includes(tipo)) {
      throw new Error(`Tipo de guia sem layout de impressão: ${tipo || 'não informado'}.`)
    }

    const orientacao = officialGuideOrientation(tipo)
    if (tipo !== 'SP_SADT' && dados.itens.some(item => item.tipo_lancamento === 'outra_despesa')) {
      throw new Error('Anexo de outras despesas exige guia SP/SADT.')
    }
    if (index > 0) doc.addPage('a4', orientacao)
    const primeiraPagina = doc.getNumberOfPages()
    onProgress?.({
      etapa: 'Montando PDF',
      atual: index + 1,
      total: dadosGuias.length,
    })
    if (tipo === 'SP_SADT') {
      await renderSadt(doc, dados)
      await renderOutrasDespesas(doc, dados)
    } else if (tipo === 'CONSULTA') {
      await renderConsulta(doc, dados)
    } else {
      await renderHonorario(doc, dados)
    }
    paginasPorGuia.push({
      primeiraPagina,
      ultimaPagina: doc.getNumberOfPages(),
      numero: clean(dados.guia.numero_guia_prestador) || dados.guia.id,
    })
    doc.setPage(doc.getNumberOfPages())
  }

  const totalPaginas = doc.getNumberOfPages()
  for (const grupo of paginasPorGuia) {
    for (let page = grupo.primeiraPagina; page <= grupo.ultimaPagina; page += 1) {
      doc.setPage(page)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.text(
        `Lote ${clean(numeroLote) || loteId} | Guia ${grupo.numero} | Página ${page - grupo.primeiraPagina + 1} de ${grupo.ultimaPagina - grupo.primeiraPagina + 1}`,
        pageWidth(doc) - MARGIN, doc.internal.pageSize.getHeight() - 5,
        { align: 'right' },
      )
    }
  }
  doc.setPage(totalPaginas)

  const sanitized = (clean(numeroLote) || loteId).replace(/[^0-9A-Za-z_-]/g, '_')
  const fileName = `lote-tiss-${sanitized}-guias.pdf`
  if (modo !== 'download') doc.autoPrint()
  const bytes = await composeOfficialPdf(doc)
  if (modo === 'download') {
    downloadOfficialPdf(bytes, fileName)
    return { fileName, quantidadeGuias: dadosGuias.length, paginas: totalPaginas }
  }

  const url = officialPdfUrl(bytes)
  if (janela && !janela.closed) {
    janela.location.href = url
    try { janela.opener = null } catch { /* navegador pode impedir alteração */ }
    return { fileName, quantidadeGuias: dadosGuias.length, paginas: totalPaginas }
  }

  const popup = window.open(url, '_blank')
  if (!popup) {
    URL.revokeObjectURL(url)
    downloadOfficialPdf(bytes, fileName)
    return { fileName, quantidadeGuias: dadosGuias.length, paginas: totalPaginas, popupBloqueado: true }
  }
  try { popup.opener = null } catch { /* navegador pode impedir alteração */ }
  return { fileName, quantidadeGuias: dadosGuias.length, paginas: totalPaginas }
}

export async function gerarGuiaTissPdfClinica({ tenantId, guiaId, modo = 'imprimir', janela = null }) {
  const dados = await carregarGuiaImpressaoClinica({ tenantId, guiaId })
  const orientation = officialGuideOrientation(dados.guia.tipo_guia)
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' })
  doc.setProperties({
    title: `Guia TISS ${clean(dados.guia.numero_guia_prestador) || dados.guia.id}`,
    subject: `${dados.guia.tipo_guia} · ${clean(dados.convenio?.nome)}`,
    creator: 'MedSync Clínica',
  })

  if (dados.guia.tipo_guia !== 'SP_SADT' && dados.itens.some(item => item.tipo_lancamento === 'outra_despesa')) {
    throw new Error('Anexo de outras despesas exige guia SP/SADT.')
  }
  if (dados.guia.tipo_guia === 'CONSULTA') {
    await renderConsulta(doc, dados)
  } else if (dados.guia.tipo_guia === 'SP_SADT') {
    await renderSadt(doc, dados)
    await renderOutrasDespesas(doc, dados)
  } else if (dados.guia.tipo_guia === 'HONORARIO_INDIVIDUAL') {
    await renderHonorario(doc, dados)
  } else {
    throw new Error(`Tipo de guia ainda não suportado para impressão: ${dados.guia.tipo_guia || 'não informado'}.`)
  }

  stampPageNumbers(doc, dados)

  const fileName = `guia-tiss-${clean(dados.guia.numero_guia_prestador) || dados.guia.id}.pdf`
  if (modo !== 'download') doc.autoPrint()
  const bytes = await composeOfficialPdf(doc)
  if (modo === 'download') {
    downloadOfficialPdf(bytes, fileName)
    return { fileName, dados }
  }

  const url = officialPdfUrl(bytes)
  if (janela && !janela.closed) {
    janela.location.href = url
    try { janela.opener = null } catch { /* navegador pode impedir alteração */ }
    return { fileName, dados }
  }

  const popup = window.open(url, '_blank')
  if (!popup) {
    URL.revokeObjectURL(url)
    downloadOfficialPdf(bytes, fileName)
    return { fileName, dados, popupBloqueado: true }
  }
  try { popup.opener = null } catch { /* navegador pode impedir alteração */ }
  return { fileName, dados }
}


async function carregarLogoColorido(url) {
  if (!clean(url) || typeof window === 'undefined') return null
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const blob = await response.blob()
    return await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

function dimensoesLogo(doc, dataUrl, x, y, maxWidth, maxHeight) {
  const props = doc.getImageProperties(dataUrl)
  const ratio = Math.min(maxWidth / props.width, maxHeight / props.height)
  const width = props.width * ratio
  const height = props.height * ratio
  return { x: x + (maxWidth - width) / 2, y: y + (maxHeight - height) / 2, width, height }
}

function nomeArquivoRelacao(numero, convenio, unidade, data, detalhado) {
  const safe = (value) => clean(value)
    .normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .replace(/[^0-9A-Za-z-]+/g, '_').replace(/^_+|_+$/g, '') || 'NAO_INFORMADO'
  const stamp = [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, '0'),
    String(data.getDate()).padStart(2, '0'),
  ].join('') + '_' + [
    String(data.getHours()).padStart(2, '0'),
    String(data.getMinutes()).padStart(2, '0'),
    String(data.getSeconds()).padStart(2, '0'),
  ].join('')
  return [safe(numero), safe(convenio), safe(unidade), detalhado ? 'DETALHADA' : '', stamp]
    .filter(Boolean).join('_') + '.pdf'
}

function datasPeriodoConta(conta) {
  const valores = [
    ...(conta.itens || []).map((item) => item?.data_execucao),
    ...(Array.isArray(conta.atendimento?.metadata?.procedimentos_serie)
      ? conta.atendimento.metadata.procedimentos_serie.map((item) => item?.data || item)
      : []),
    conta.atendimento?.data_entrada,
    conta.atendimento?.data_saida,
  ]
  const datas = new Set()
  for (const valor of valores) {
    if (!valor) continue
    const raw = String(valor).trim()
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})/)
    if (match) {
      const date = new Date(match[1] + 'T12:00:00')
      if (!Number.isNaN(date.getTime())) datas.add(match[1])
      continue
    }
    const date = new Date(raw)
    if (!Number.isNaN(date.getTime())) {
      const key = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
      datas.add(key)
    }
  }
  return [...datas].sort()
}

function periodoAtendimento(conta) {
  const datas = datasPeriodoConta(conta)
  if (!datas.length) return '—'
  if (datas.length === 1) return dateBr(datas[0])
  return dateBr(datas[0]) + ' a ' + dateBr(datas[datas.length - 1])
}

/** Gera a relação administrativa das contas vinculadas a um lote TISS. */
export async function gerarRelacaoContasLoteTissPdfClinica({ tenantId, lote, detalhado = false, janela = null, onProgress }) {
  if (!tenantId || !lote?.id) throw new Error('Lote TISS inválido para impressão.')
  const { data: vinculos, error } = await supabase.from('clinica_lote_guias')
    .select('guia_id,valor_guia,tipo_guia').eq('tenant_id', tenantId).eq('lote_id', lote.id)
  if (error) throw error
  const ids = [...new Set((vinculos || []).map((item) => item.guia_id).filter(Boolean))]
  if (!ids.length) throw new Error('Este lote não possui contas vinculadas.')
  const contas = []
  for (let index = 0; index < ids.length; index += 1) {
    onProgress?.({ etapa: 'Carregando contas', atual: index + 1, total: ids.length })
    const dados = await carregarGuiaImpressaoClinica({ tenantId, guiaId: ids[index] })
    contas.push({ ...dados, valorVinculo: vinculos.find((item) => item.guia_id === ids[index])?.valor_guia })
  }
  const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })
  contas.sort((a, b) => collator.compare(clean(a.guia.numero_guia_prestador || a.guia.id), clean(b.guia.numero_guia_prestador || b.guia.id)))
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const numero = clean(lote.numero_lote) || lote.id
  const convenio = clean(lote.convenios?.nome) || clean(contas[0]?.convenio?.nome) || '—'
  const unidade = clean(contas[0]?.unidade?.nome) || '—'
  const total = contas.reduce((sum, item) => sum + Number(item.valorVinculo ?? item.guia.valor_total ?? 0), 0)
  const { data: tenant, error: tenantError } = await supabase
    .from('tenants')
    .select('*')
    .eq('id', tenantId)
    .maybeSingle()
  if (tenantError) throw tenantError
  const unidadeIdRelacao = lote.unidade_id || contas[0]?.unidade?.id || null;
  const { data: unidadeRelacao, error: unidadeRelacaoError } = unidadeIdRelacao
    ? await supabase.from('unidades').select('*').eq('tenant_id', tenantId)
      .eq('id', unidadeIdRelacao).maybeSingle()
    : { data: null, error: null };
  if (unidadeRelacaoError) throw unidadeRelacaoError;
  const nomeClinica = clean(tenant?.nome) || 'Clínica'
  const logoClinica = await carregarLogoColorido(unidadeRelacao?.logo_url || tenant?.configuracoes?.logo_url)
  doc.setProperties({ title: 'Relação de contas - Lote TISS ' + numero, subject: contas.length + ' contas · ' + convenio, creator: 'MedSync Clínica' })
  const convenioBase = contas[0]?.convenio || {};
  const convenioId = convenioBase.id || contas[0]?.guia?.convenio_id || null;
  let operadora = convenioBase;
  if (convenioId) {
    const { data: cadastroOperadora, error: operadoraError } = await supabase
      .from('convenios')
      .select('*')
      .eq('id', convenioId)
      .maybeSingle();
    if (operadoraError) throw operadoraError;
    operadora = { ...convenioBase, ...(cadastroOperadora || {}) };
  }
  const { data: cadastroConfigOperadora, error: configOperadoraError } = convenioId
    ? await supabase.from('clinica_convenio_configuracoes').select('*')
      .eq('tenant_id', tenantId).eq('convenio_id', convenioId).maybeSingle()
    : { data: null, error: null };
  if (configOperadoraError) throw configOperadoraError;
  const configOperadora = cadastroConfigOperadora || operadora.configuracoes || operadora.configuracao || {};
  const enderecoClinica = [
    clean(unidadeRelacao?.logradouro || tenant?.configuracoes?.endereco),
    clean(unidadeRelacao?.numero),
    clean(unidadeRelacao?.complemento),
    clean(unidadeRelacao?.bairro || tenant?.configuracoes?.bairro),
    [clean(unidadeRelacao?.cidade || tenant?.configuracoes?.cidade), clean(unidadeRelacao?.uf || tenant?.configuracoes?.uf)].filter(Boolean).join(' - '),
    clean(unidadeRelacao?.cep || tenant?.configuracoes?.cep) ? 'CEP ' + clean(unidadeRelacao?.cep || tenant.configuracoes.cep) : '',
    clean(tenant?.configuracoes?.pais),
  ].filter(Boolean).join(', ');
  const enderecoOperadora = [
    clean(configOperadora.logradouro || configOperadora.endereco || operadora.endereco),
    clean(configOperadora.numero || operadora.numero),
    clean(configOperadora.complemento || operadora.complemento),
    clean(configOperadora.bairro || operadora.bairro),
    [clean(configOperadora.cidade || operadora.cidade), clean(configOperadora.uf || operadora.uf)].filter(Boolean).join(' - '),
    (configOperadora.cep || operadora.cep) ? 'CEP ' + clean(configOperadora.cep || operadora.cep) : '',
    clean(configOperadora.pais || operadora.pais),
  ].filter(Boolean).join(', ');
  const datasLote = [...new Set(contas.flatMap((conta) => datasPeriodoConta(conta)))].sort();
  const periodoLote = datasLote.length
    ? (dateBr(datasLote[0]) + (datasLote.length > 1 ? ' a ' + dateBr(datasLote[datasLote.length - 1]) : ''))
    : 'Não informado';
  const desenharCabecalhoRelacao = (paginaAtual) => {
    const pageW = doc.internal.pageSize.getWidth();
    const right = pageW - 14;
    // Faixa superior colorida, seguindo a identidade visual Bloomy.
    const faixa = [[92, 78, 190], [117, 91, 202], [153, 102, 196], [204, 120, 171], [236, 153, 145], [244, 190, 130]];
    const faixaW = pageW / faixa.length;
    faixa.forEach((cor, i) => {
      doc.setFillColor(...cor);
      doc.rect(i * faixaW, 0, faixaW + 0.2, 2.2, 'F');
    });
    if (logoClinica) {
      try {
        const box = dimensoesLogo(doc, logoClinica, 14, 7, 42, 22);
        const formato = logoClinica.startsWith('data:image/jpeg') || logoClinica.startsWith('data:image/jpg') ? 'JPEG' : logoClinica.startsWith('data:image/webp') ? 'WEBP' : 'PNG';
        doc.addImage(logoClinica, formato, box.x, box.y, box.width, box.height, undefined, 'FAST');
      } catch { /* mantém identificação textual */ }
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(48, 43, 78);
    doc.text(nomeClinica, logoClinica ? 58 : 14, 15, { maxWidth: 45 });
    const x1 = 119, x2 = 164;
    const info = (label, value, x, y, width = 42) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(65, 59, 91);
      doc.text(label + ':', x, y);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5);
      const lines = doc.splitTextToSize(clean(value) || '—', width);
      doc.text(lines.slice(0, 3), x, y + 3.4, { lineHeightFactor: 1.05 });
    };
    info('CNPJ', unidadeRelacao?.cnpj || tenant?.cnpj, x1, 8, 40);
    info('Telefone', unidadeRelacao?.telefone || tenant?.telefone || tenant?.telefone_comercial || tenant?.celular, x2, 8, 34);
    info('Endereço', enderecoClinica || [
      tenant?.logradouro, tenant?.numero, tenant?.complemento, tenant?.bairro,
      [tenant?.cidade, tenant?.uf].filter(Boolean).join(' - '), tenant?.cep, tenant?.pais,
    ].filter(Boolean).join(', '), x1, 21, 40);
    info('Email', unidadeRelacao?.email || tenant?.email_administrativo || tenant?.email, x2, 21, 34);
    info('Site', tenant?.configuracoes?.website, x2, 39, 34);

    // Cartão de dados da operadora.
    doc.setFillColor(245, 245, 248);
    doc.setDrawColor(239, 239, 243);
    doc.roundedRect(14, 49, pageW - 28, 29, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(48, 43, 78);
    doc.text('Dados da Operadora', 18, 55);
    const opField = (label, value, x, y, width) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(55, 51, 78);
      doc.text(label + ':', x, y);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5);
      doc.text(doc.splitTextToSize(clean(value) || '—', width).slice(0, 2), x, y + 3.4, { lineHeightFactor: 1.05 });
    };
    opField('Operadora', operadora.nome, 18, 61, 54);
    opField('CNPJ', operadora.cnpj, 84, 61, 43);
    opField('Email', operadora.email || operadora.email_contato || configOperadora.email || configOperadora.email_contato, 151, 61, 43);
    opField('Telefone', operadora.telefone || operadora.telefone_contato || operadora.celular || configOperadora.telefone || configOperadora.telefone_contato, 18, 71, 54);
    opField('Endereço', enderecoOperadora, 84, 71, pageW - 102);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(48, 43, 78);
    doc.text('Período do lote guia:', 17, 85);
    doc.setFont('helvetica', 'normal'); doc.text(periodoLote, 49, 85);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor(100, 96, 115);
    doc.text('Lote ' + numero + ' · ' + (paginaAtual === 1 ? 'Relação de contas' : 'Relação de contas · continuação'), right, 85, { align: 'right' });
  };
  const y = 91;
  if (detalhado) {
    const rows = []
    for (const conta of contas) {
      const guia = conta.guia || {}
      const paciente = conta.paciente?.nome || guia.paciente_nome || 'Paciente não identificado'
      const numeroGuia = guia.numero_guia_prestador || guia.id
      const itens = conta.itens || []
      if (!itens.length) rows.push([paciente, numeroGuia, '—', 'Sem lançamentos', '—', '—', money(guia.valor_total)])
      for (const item of itens) rows.push([
        paciente, numeroGuia, dateBr(item.data_execucao || conta.atendimento?.data_entrada) || '—',
        (clean(item.codigo_procedimento) + (item.descricao ? ' · ' + clean(item.descricao) : '')).trim() || '—',
        String(item.quantidade ?? '—'), 'R$ ' + money(item.valor_unitario), 'R$ ' + money(item.valor_total),
      ])
    }
    autoTable(doc, {
      startY: y + 2, head: [['Paciente', 'Guia', 'Data', 'Procedimento / Despesa', 'Qtd.', 'Unitário', 'Total']], body: rows,
      margin: { left: 14, right: 14, top: 91, bottom: 18 },
      styles: { font: 'helvetica', fontSize: 6.5, textColor: [75, 70, 94], cellPadding: 2, overflow: 'linebreak', valign: 'middle', lineColor: [235, 234, 239], lineWidth: 0.1 },
      headStyles: { fillColor: [255, 255, 255], textColor: [112, 108, 132], fontStyle: 'bold', lineWidth: { bottom: 0.2 }, lineColor: [225, 224, 231] },
      columnStyles: { 0: { cellWidth: 31 }, 1: { cellWidth: 19 }, 2: { cellWidth: 17 }, 3: { cellWidth: 'auto' }, 4: { cellWidth: 11, halign: 'right' }, 5: { cellWidth: 22, halign: 'right' }, 6: { cellWidth: 22, halign: 'right' } },
      willDrawPage: (data) => { desenharCabecalhoRelacao(data.pageNumber) },
    })
  } else {
    const rows = contas.map((conta, index) => {
      const guia = conta.guia || {}
      return [String(index + 1).padStart(2, '0'), conta.paciente?.nome || guia.paciente_nome || 'Paciente não identificado',
        guia.numero_guia_prestador || guia.id, periodoAtendimento(conta),
        clean(guia.tipo_guia) || '—', 'R$ ' + money(conta.valorVinculo ?? guia.valor_total)]
    })
    autoTable(doc, {
      startY: y + 2, head: [['Nº', 'Paciente', 'Nº da guia', 'Atendimento', 'Tipo', 'Valor']], body: rows,
      margin: { left: 14, right: 14, top: 91, bottom: 18 },
      styles: { font: 'helvetica', fontSize: 8, textColor: [75, 70, 94], cellPadding: 2.5, overflow: 'linebreak', valign: 'middle', lineColor: [235, 234, 239], lineWidth: 0.1 },
      headStyles: { fillColor: [30, 64, 110], textColor: 255, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 1: { cellWidth: 57 }, 2: { cellWidth: 34 }, 3: { cellWidth: 27 }, 4: { cellWidth: 25 }, 5: { cellWidth: 29, halign: 'right' } },
      didDrawPage: (data) => { desenharCabecalhoRelacao(data.pageNumber) },
    })
  }
  let finalY = doc.lastAutoTable?.finalY || y + 10
  if (finalY > doc.internal.pageSize.getHeight() - 35) { doc.addPage(); desenharCabecalhoRelacao(doc.getNumberOfPages()); finalY = 30 }
  const totalY = finalY + 8
  doc.setDrawColor(180); doc.line(14, totalY, 196, totalY)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text('TOTAL DE CONTAS: ' + contas.length, 14, totalY + 7)
  doc.setFontSize(11); doc.text('VALOR TOTAL: R$ ' + money(total), 196, totalY + 7, { align: 'right' })
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7)
  doc.text('Documento para conferência interna. Não substitui o XML TISS nem comprova aceite ou pagamento pela operadora.', 14, totalY + 14)
  const pages = doc.getNumberOfPages(), pageHeight = doc.internal.pageSize.getHeight()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page); doc.setFont('helvetica', 'normal'); doc.setFontSize(7)
    doc.text('Lote ' + numero + ' | Página ' + page + ' de ' + pages, 196, pageHeight - 7, { align: 'right' })
  }
  const dataGeracao = new Date()
  const fileName = nomeArquivoRelacao(numero, convenio, unidade, dataGeracao, detalhado)
  doc.autoPrint()
  const url = doc.output('bloburl')
  if (janela && !janela.closed) {
    janela.location.href = url
    try { janela.opener = null } catch { /* navegador pode impedir alteração */ }
  } else {
    const popup = window.open(url, '_blank')
    if (!popup) { doc.save(fileName); return { fileName, quantidadeGuias: contas.length, paginas: pages, popupBloqueado: true } }
    try { popup.opener = null } catch { /* navegador pode impedir alteração */ }
  }
  return { fileName, quantidadeGuias: contas.length, paginas: pages }
}
