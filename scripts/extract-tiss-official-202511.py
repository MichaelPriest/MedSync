"""Extrai as 18 matrizes oficiais ANS (novembro/2025) do PDF de referência."""
import argparse
import hashlib
from pathlib import Path
import fitz
from PIL import Image, ImageDraw

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path)
args = parser.parse_args()
expected = "d96ab600aa82e936738b81d18381305bde79b0aa5ede285b5b1cd6376c213d9a"
if hashlib.sha256(args.source.read_bytes()).hexdigest() != expected:
    raise SystemExit("Arquivo de referência diferente da edição examinada; revise a paginação.")
destination = Path(__file__).resolve().parents[1] / "public/tiss/oficial-202511"
destination.mkdir(parents=True, exist_ok=True)
models = [(469,"consulta"),(520,"sp-sadt"),(474,"honorarios"),(409,"outras-despesas"),
          (414,"opme"),(419,"quimioterapia"),(427,"radioterapia"),(434,"odontologia-inicial"),
          (437,"analise-conta"),(446,"pagamento-odontologico"),(457,"pagamento"),
          (466,"comprovante-presencial"),(481,"prorrogacao"),(487,"recurso-odontologico"),
          (494,"resumo-internacao"),(505,"solicitacao-internacao"),(513,"recurso-glosa"),(532,"tratamento-odontologico")]
# Quatro páginas são imagens, sem camada de texto. Retângulos calibrados
# nos pontos originais do PDF; removem exclusivamente os exemplos de logo/número.
masks = {
    419: [(35,38,65,44),(414,34,477,41)],
    466: [(73,59,97,72),(662,55,759,64)],
    481: [(27,52,92,60),(443.2,46,562,57)],
    505: [(41,53,99,62),(423.4,46,552,57)],
}
scale = 240 / 72
with fitz.open(args.source) as doc:
    for number, name in models:
        page = doc[number - 1]
        for label in ("12345678901234567890", "Logo da Empresa", "Logo da Operadora"):
            for rect in page.search_for(label):
                page.add_redact_annot(rect, fill=False, cross_out=False)
        page.apply_redactions(images=0, graphics=0, text=0)
        pixmap = page.get_pixmap(matrix=fitz.Matrix(scale, scale), colorspace=fitz.csGRAY, alpha=False)
        if number in masks:
            im = Image.frombytes("L", (pixmap.width, pixmap.height), pixmap.samples)
            draw = ImageDraw.Draw(im)
            for rect in masks[number]:
                draw.rectangle(tuple(round(v * scale) for v in rect), fill=255)
            im.save(destination / f"{name}.png", optimize=True)
        else:
            pixmap.save(destination / f"{name}.png")
            # Preserva os operadores gráficos e fontes originais, sem rasterizar.
            if page.get_images():
                raise RuntimeError(f"Página {number} contém imagem inesperada")
            with fitz.open() as single:
                single.insert_pdf(doc, from_page=number - 1, to_page=number - 1, links=False, annots=False)
                single.set_metadata({"title": f"ANS TISS 2025-11 - {name}"})
                single.subset_fonts()
                single.save(destination / f"{name}.pdf", garbage=4, deflate=True)
