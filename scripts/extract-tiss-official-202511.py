"""Reproduz as matrizes gráficas de novembro/2025 a partir do PDF ANS original.

Uso: python scripts/extract-tiss-official-202511.py /caminho/arquivo.pdf
Dependência: PyMuPDF 1.24+.
"""
import argparse
import hashlib
from pathlib import Path
import fitz

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path)
args = parser.parse_args()
expected = "d96ab600aa82e936738b81d18381305bde79b0aa5ede285b5b1cd6376c213d9a"
if hashlib.sha256(args.source.read_bytes()).hexdigest() != expected:
    raise SystemExit("Arquivo de referência diferente da edição examinada; revise a paginação.")
destination = Path(__file__).resolve().parents[1] / "public/tiss/oficial-202511"
destination.mkdir(parents=True, exist_ok=True)
with fitz.open(args.source) as doc:
    for number, name in [(469, "consulta"), (520, "sp-sadt"), (474, "honorarios"), (409, "outras-despesas")]:
        page = doc[number - 1]
        for label in ("12345678901234567890", "Logo da Empresa"):
            for rect in page.search_for(label):
                page.add_redact_annot(rect, fill=False, cross_out=False)
        page.apply_redactions(images=0, graphics=0, text=0)
        pixmap = page.get_pixmap(matrix=fitz.Matrix(240 / 72, 240 / 72), colorspace=fitz.csGRAY, alpha=False)
        pixmap.save(destination / f"{name}.png")
