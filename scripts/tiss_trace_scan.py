"""Reconstrução vetorial de páginas ANS digitalizadas.
Usa a biblioteca aberta Potrace para curvas Bézier e ReportLab para PDF.
Nenhum mapa de pixels é escrito no PDF; rótulos digitalizados são contornos.
Dependências de geração: libpotrace, numpy, scipy, reportlab e PyMuPDF.
"""
import ctypes as C
import ctypes.util
import numpy as np
import fitz
from scipy.ndimage import minimum_filter, maximum_filter
from reportlab.pdfgen.canvas import Canvas


class Bitmap(C.Structure):
    _fields_ = [("w", C.c_int), ("h", C.c_int), ("dy", C.c_int),
                ("map", C.POINTER(C.c_ulong))]


class Point(C.Structure):
    _fields_ = [("x", C.c_double), ("y", C.c_double)]


class Curve(C.Structure):
    _fields_ = [("n", C.c_int), ("tag", C.POINTER(C.c_int)),
                ("c", C.POINTER(Point * 3))]


class Path(C.Structure):
    pass


Path._fields_ = [("area", C.c_int), ("sign", C.c_int), ("curve", Curve),
                 ("next", C.POINTER(Path)), ("childlist", C.POINTER(Path)),
                 ("sibling", C.POINTER(Path)), ("priv", C.c_void_p)]


class State(C.Structure):
    _fields_ = [("status", C.c_int), ("plist", C.POINTER(Path)), ("priv", C.c_void_p)]


def trace_layer(canvas, mask, gray, scale, height):
    library = ctypes.util.find_library("potrace")
    if not library:
        raise RuntimeError("Instale libpotrace para gerar os formulários digitalizados.")
    lib = C.CDLL(library)
    lib.potrace_param_default.restype = C.c_void_p
    lib.potrace_trace.argtypes = [C.c_void_p, C.POINTER(Bitmap)]
    lib.potrace_trace.restype = C.POINTER(State)
    lib.potrace_state_free.argtypes = [C.POINTER(State)]
    lib.potrace_param_free.argtypes = [C.c_void_p]

    bits = C.sizeof(C.c_ulong) * 8
    rows, columns = mask.shape
    stride = (columns + bits - 1) // bits
    padded = np.pad(mask, ((0, 0), (0, stride * bits - columns)))
    be_dtype = np.dtype(f">u{bits // 8}")
    native_dtype = np.dtype(f"u{bits // 8}")
    words = np.packbits(padded, axis=1, bitorder="big").view(be_dtype).astype(native_dtype)
    bitmap = Bitmap(columns, rows, stride, words.ctypes.data_as(C.POINTER(C.c_ulong)))
    params = lib.potrace_param_default()
    if not params:
        raise RuntimeError("Falha ao inicializar Potrace.")
    state = None
    try:
        state = lib.potrace_trace(params, C.byref(bitmap))
        if not state or state.contents.status != 0:
            raise RuntimeError("Falha na reconstrução vetorial.")
        path = canvas.beginPath()

        def coords(point):
            return point.x / scale, height - point.y / scale

        current = state.contents.plist
        count = 0
        while current:
            curve = current.contents.curve
            if curve.n:
                path.moveTo(*coords(curve.c[curve.n - 1][2]))
                for i in range(curve.n):
                    points = curve.c[i]
                    if curve.tag[i] == 1:  # POTRACE_CURVETO
                        path.curveTo(*coords(points[0]), *coords(points[1]), *coords(points[2]))
                    elif curve.tag[i] == 2:  # POTRACE_CORNER
                        path.lineTo(*coords(points[1]))
                        path.lineTo(*coords(points[2]))
                    else:
                        raise RuntimeError("Comando Potrace inesperado.")
                path.close()
                count += 1
            current = current.contents.next
        if not count:
            raise RuntimeError("Camada vetorial vazia.")
        canvas.setFillGray(gray)
        # Even-odd preserva os vazados, inclusive os de letras e números.
        canvas.drawPath(path, stroke=0, fill=1, fillMode=0)
        return count
    finally:
        if state:
            lib.potrace_state_free(state)
        lib.potrace_param_free(params)


def trace_scan(page, clean_rects, destination, *, scale=6):
    """Desenha os contornos do original em 432 dpi de análise, em três tons."""
    pixmap = page.get_pixmap(matrix=fitz.Matrix(scale, scale),
                             colorspace=fitz.csGRAY, alpha=False)
    pixels = np.frombuffer(pixmap.samples, dtype=np.uint8).reshape(pixmap.height, pixmap.width).copy()
    for x0, y0, x1, y1 in clean_rects:
        pixels[round(y0 * scale):round(y1 * scale) + 1,
               round(x0 * scale):round(x1 * scale) + 1] = 255
    width, height = page.rect.width, page.rect.height
    canvas = Canvas(str(destination), pagesize=(width, height), pageCompression=1, invariant=1)
    canvas.setTitle("ANS TISS 2025-11 - contornos vetoriais do original digitalizado")
    # A camada clara reproduz faixas de cinza e bordas; a escura, os glifos
    # e traços. O OCR não é usado para evitar substituir rótulos oficiais.
    # Faixas claras (~224/255) não devem desaparecer. A abertura
    # retangular seleciona áreas largas, não o ruído de compressão JPEG.
    light_bands = maximum_filter(minimum_filter(pixels <= 242, size=(6, 24)), size=(6, 24))
    counts = [trace_layer(canvas, light_bands, 224 / 255, scale, height),
              trace_layer(canvas, pixels <= 220, 191 / 255, scale, height),
              trace_layer(canvas, pixels <= 155, 0.02, scale, height)]
    canvas.showPage()
    canvas.save()
    return counts
