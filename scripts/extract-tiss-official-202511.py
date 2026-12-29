"""Extrai as 18 matrizes oficiais ANS (novembro/2025) do PDF de referência."""
import argparse
import hashlib
import json
from pathlib import Path
import fitz
from tiss_trace_scan import trace_scan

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
# Consulta e honorários: folha A4 retrato, sem girar nem deformar o
# formulário horizontal da edição de referência. Recorte somente margens.
portrait_crops = {"consulta": (126, 57, 700, 512), "honorarios": (70, 17, 767, 573)}
portrait_geometry = {}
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
            # Reconstrói contornos sem incorporar imagens nem OCR inexato.
            trace_scan(page, masks[number], destination / f"{name}.pdf")
            with fitz.open(destination / f"{name}.pdf") as traced:
                if traced[0].get_images():
                    raise RuntimeError(f"Reconstrução {name} contém imagem")
                traced[0].get_pixmap(matrix=fitz.Matrix(scale, scale), colorspace=fitz.csGRAY,
                                     alpha=False).save(destination / f"{name}.png")
        else:
            # Preserva os operadores gráficos e fontes originais, sem rasterizar.
            if page.get_images():
                raise RuntimeError(f"Página {number} contém imagem inesperada")
            with fitz.open() as single:
                single.insert_pdf(doc, from_page=number - 1, to_page=number - 1, links=False, annots=False)
                single.set_metadata({"title": f"ANS TISS 2025-11 - {name}"})
                single.subset_fonts()
                if name in portrait_crops:
                    clip = fitz.Rect(*portrait_crops[name])
                    width, height, margin = 595.32, 841.92, 20
                    factor = (width - 2 * margin) / clip.width
                    target = fitz.Rect(margin, margin, width - margin, margin + clip.height * factor)
                    portrait_geometry[name] = {"scale": factor, "dx": margin - clip.x0 * factor, "dy": margin - clip.y0 * factor}
                    with fitz.open() as portrait:
                        new = portrait.new_page(width=width, height=height)
                        new.show_pdf_page(target, single, 0, clip=clip, keep_proportion=True)
                        portrait.set_metadata({"title": f"ANS TISS 2025-11 - {name} - A4 retrato"})
                        portrait.save(destination / f"{name}.pdf", garbage=4, deflate=True)
                        new.get_pixmap(matrix=fitz.Matrix(scale, scale), colorspace=fitz.csGRAY, alpha=False).save(destination / f"{name}.png")
                else:
                    single.save(destination / f"{name}.pdf", garbage=4, deflate=True)
                    pixmap.save(destination / f"{name}.png")
geometry_path = destination.parents[2] / "src/services/tiss/officialPortraitGeometry.js"
geometry_path.write_text("// Gerado por scripts/extract-tiss-official-202511.py. Coordenadas em pontos PDF.\nexport const OFFICIAL_PORTRAIT_GEOMETRY = " + json.dumps(portrait_geometry, indent=2) + "\n", encoding="utf-8")
