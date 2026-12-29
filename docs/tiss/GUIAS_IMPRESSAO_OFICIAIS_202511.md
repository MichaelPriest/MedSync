# Impressão TISS — matrizes oficiais ANS (novembro/2025)

Origem: Padrão TISS, Componente de Conteúdo e Estrutura, edição novembro/2025,
seção de representação gráfica, PDF fornecido pelo responsável do sistema (541
páginas). SHA-256 do documento: `d96ab600aa82e936738b81d18381305bde79b0aa5ede285b5b1cd6376c213d9a`.

As matrizes foram extraídas diretamente das páginas indicadas, em A4. As prévias são em 240 dpi, escala de cinza. A orientação original é mantida, exceto consulta e honorários, ajustados para retrato. Apenas o número ilustrativo (quando existente) e a
legenda de logotipo foram removidos; o desenho, as bordas, as posições dos
campos, a numeração e os textos da ANS são preservados. O PDF final incorpora os operadores gráficos e fontes originais das 14 páginas
vetoriais como formulário PDF, por trás dos dados (também vetoriais). Não
rasteriza as linhas ou textos oficiais. A matriz PNG permanece apenas na
prévia do editor. As quatro matrizes digitalizadas foram reconstruídas como curvas Bézier, sem incorporar imagem nem substituir texto via OCR. Logotipos reais
continuam utilizando o arquivo cadastrado.
Não se utiliza imagem de paciente nem se incorporam dados de produção no
repositório.

## Integrações de impressão existentes da Clínica

| Tipo | Página PDF | Situação |
|---|---:|---|
| Consulta | 469 | Integrado — 1 procedimento por folha |
| SP/SADT | 520 | Integrado — 5 procedimentos, 4 executantes, 10 datas/assinaturas de série por folha |
| Honorários individuais | 474 | Integrado — 10 procedimentos, 5 executantes por folha |
| Anexo de outras despesas | 409 | Integrado — 10 despesas por folha |

Quando a identificação dos executantes atinge o limite antes dos procedimentos, abre-se
outra folha. A referência do executante identifica a posição do procedimento na
folha. Os totais completos da guia são mantidos em todas as suas folhas, como
antes; a paginação adicional do MedSync fica fora da área do formulário.
A descrição/observação pode ser limitada pelo espaço impresso, sem alteração
do registro ou XML. Identificadores que não couberem não são truncados
silenciosamente. Campos sem dados permanecem em branco; não são geradas
assinaturas, códigos regulatórios ou autorizações fictícias.

O serviço compartilhado `clinicaTissPrintService.js` é usado tanto pelo
Faturamento TISS (guia individual) quanto por Lotes TISS (PDF único). O relatório
de relação de contas é independente e mantém seu layout. Não há alteração de
dados, valores, XML, hash, APIs TISS ou transmissão.

## Catálogo oficial para demais fluxos

As 18 matrizes estão disponíveis na central Modelos oficiais TISS. As quatro
acima continuam com geração automática. As 14 abaixo permitem baixar o modelo
em branco ou preenchê-lo com dados digitados e folhas adicionais, ou selecionar
valores de um XML local pelo caminho completo. O usuário posiciona e revisa
cada campo. O preenchimento automático específico desses 14 ainda depende de
mapeamento dos respectivos fluxos e homologação. Não há persistência de dados
na central, nem transmissão ao convênio. As guias de prorrogação e solicitação de internação preservam a orientação
retrato original; consulta e honorários também são impressas em retrato por
solicitação do responsável. As demais mantêm paisagem.

| Modelo | Página PDF |
|---|---:|
| Anexo solicitação OPME | 414 |
| Anexo solicitação quimioterapia | 419 |
| Anexo solicitação radioterapia | 427 |
| Anexo guia tratamento odontológico (situação inicial) | 434 |
| Demonstrativo de análise de conta | 437 |
| Demonstrativo de pagamento odontológico | 446 |
| Demonstrativo de pagamento | 457 |
| Guia de comprovante presencial | 466 |
| Guia de prorrogação de internação/complementação de tratamento | 481 |
| Guia de recurso de glosa odontológica | 487 |
| Guia de resumo de internação | 494 |
| Guia de solicitação de internação | 505 |
| Guia de recurso de glosa | 513 |
| Guia de tratamento odontológico | 532 |

## Verificação

```sh
node --test tests/clinicaLotesTissImpressao.test.mjs tests/clinicaTissImpressaoMultipagina.test.mjs tests/tissOfficialFormCatalog.test.mjs
```

Os testes incluem as capacidades reais do formulário, paginação, dados
ausentes, preservação de itens, PNGs e geração de PDF A4 real com jsPDF.
Para validar visualmente:

```sh
TISS_SAMPLE_PDF=/tmp/guias-tiss-exemplo.pdf node --test tests/clinicaTissImpressaoMultipagina.test.mjs
```

O exemplo contém apenas dados fictícios. Antes da liberação, conferir campos
com uma guia de homologação de cada tipo, inclusive código do prestador de
cada modalidade de faturamento e autorização.

## Qualidade vetorial

As 14 páginas com conteúdo PDF nativo são extraídas individualmente com as
fontes incorporadas e subconjuntos de glifos. O motor `officialVectorPdf.js`
reutiliza cada formulário em lotes e preserva a ação de impressão e os dados
gerados pelo jsPDF. Não há fallback silencioso de vetor para PNG. As páginas
419 (quimioterapia), 466 (comprovante presencial), 481 (prorrogação) e 505
(solicitação de internação) são digitalizações no original. A reconstrução
usa Potrace (curvas Bézier), três camadas de cinza e análise a 432 dpi.
Os rótulos dessas quatro matrizes são contornos gráficos, não texto selecionável;
os dados preenchidos continuam texto PDF. A central identifica essa origem.
A reconstrução é uma aproximação gráfica das digitalizações, não equivalência
pixel a pixel. A homologação clínica de cada fluxo continua pendente.

## Consulta e honorários em A4 retrato

Por solicitação do responsável, consulta e honorários individuais usam folha
A4 retrato na central, impressão individual e lote misto. A edição de referência
contém esses dois desenhos em páginas paisagem. Recortam-se somente as margens
brancas e posiciona-se o formulário na parte superior da folha retrato, com
escala uniforme e sem rotação ou deformação. A transformação dos campos
preenchidos usa a mesma geometria da matriz; continuações preservam a orientação.
Os outros modelos não foram alterados.

A geração das matrizes digitalizadas usa `scripts/tiss_trace_scan.py` com
PyMuPDF, NumPy, SciPy, ReportLab e libpotrace (somente ambiente de geração).
O aplicativo usa os PDFs já gerados e não depende dessas bibliotecas em produção.
O teste inspeciona todos os objetos indiretos de cada PDF final e rejeita imagens
nas matrizes. A geração do PDF não tem fallback para PNG.
