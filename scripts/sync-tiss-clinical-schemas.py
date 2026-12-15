"""Import official ANS TISS communication packages, never operator endpoints."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse
from urllib.request import Request, urlopen
from io import BytesIO
from zipfile import ZipFile, is_zipfile
import base64
import gzip
import hashlib
import re
import unicodedata
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss/'
PAGE_402 = BASE + 'padrao-tiss-setembro-2025'
SOURCES = {'4.01.00': BASE + 'PadroTISSComunicao202301.zip', '4.03.00': BASE + 'PadroTISSComunicao_202511.zip'}
MAX_SIZE = 100 * 1024 * 1024
WSDL_BASES = (
    'tissCancelaGuia', 'tissComunicacaoBeneficiario', 'tissLoteAnexo', 'tissLoteGuias',
    'tissRecursoGlosa', 'tissSolicitacaoDemonstrativoRetorno', 'tissSolicitacaoProcedimento',
    'tissSolicitacaoStatusAutorizacao', 'tissSolicitacaoStatusProtocolo', 'tissVerificaElegibilidade',
    'tissSolicitacaoStatusRecursoGlosa', 'tissEnvioDocumentos',
)


def official(url):
    parsed = urlparse(url)
    return parsed.scheme == 'https' and parsed.hostname == 'www.gov.br' and parsed.path.startswith('/ans/')


def download(url):
    if not official(url):
        raise ValueError('Only official ANS URLs allowed')
    req = Request(url, headers={'User-Agent': 'MedSync-TISS-Schema-Sync/1.0'})
    with urlopen(req, timeout=45) as response:
        if not official(response.geturl()):
            raise ValueError('Unexpected download host')
        data = response.read(MAX_SIZE + 1)
    if len(data) > MAX_SIZE:
        raise ValueError('Package exceeds size limit')
    return data


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.href = None
        self.label = []

    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            self.href = dict(attrs).get('href')
            self.label = []

    def handle_data(self, data):
        if self.href:
            self.label.append(data)

    def handle_endtag(self, tag):
        if tag == 'a' and self.href:
            self.links.append((self.href, ' '.join(self.label)))
            self.href = None


def normalized(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text.lower()) if not unicodedata.combining(c))


def candidates_402():
    parser = Links()
    parser.feed(download(PAGE_402).decode('utf-8', errors='replace'))
    candidates = []
    for href, label in parser.links:
        url = urljoin(PAGE_402, href)
        hint = normalized(href + ' ' + label)
        if official(url) and 'comunic' in hint and ('.zip' in hint or '@@download' in hint):
            if url not in candidates:
                candidates.append(url)
    if not candidates:
        raise RuntimeError('ANS page does not expose the 4.02 communication archive')
    return candidates


def archive_files(data, names):
    found = {}
    pending = [(data, 0)]
    while pending:
        blob, depth = pending.pop()
        if depth > 3 or not is_zipfile(BytesIO(blob)):
            continue
        with ZipFile(BytesIO(blob)) as zf:
            for info in zf.infolist():
                name = info.filename.replace('\\', '/').rsplit('/', 1)[-1]
                if info.is_dir() or info.file_size > MAX_SIZE:
                    continue
                if name in names:
                    raw = zf.read(info)
                    if name in found and found[name] != raw:
                        raise ValueError(f'Conflicting archive entry: {name}')
                    found[name] = raw
                elif name.lower().endswith('.zip'):
                    pending.append((zf.read(info), depth + 1))
        if len(found) == len(names):
            return found
    missing = sorted(set(names) - set(found))
    raise ValueError(f'Missing official files: {missing}')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def manifest(folder, names, filename):
    raw = ''.join(f'{sha((folder / name).read_bytes())}  {name}\n' for name in sorted(names)).encode()
    (folder / filename).write_bytes(raw)
    return sha(raw)


def sync(version, urls):
    token = 'V' + version.replace('.', '_')
    folder = ROOT / 'schemas' / 'tiss' / version
    wsdl_names = [name + token + '.wsdl' for name in WSDL_BASES]
    xsd_names = ['tiss' + token + '.xsd', 'tissSimpleTypes' + token + '.xsd',
                 'tissComplexTypes' + token + '.xsd', 'tissGuias' + token + '.xsd',
                 'tissWebServices' + token + '.xsd', 'tissAssinaturaDigital_v1.01.xsd',
                 'xmldsig-core-schema.xsd']
    wanted = wsdl_names + (xsd_names if version == '4.02.00' else [])
    for url in urls:
        try:
            found = archive_files(download(url), set(wanted))
            break
        except Exception as exc:
            print(f'Package candidate rejected: {url} ({type(exc).__name__}: {exc})')
    else:
        raise RuntimeError(f'No official package with all required artifacts for {version}')
    # WSDL definitions and XSD roots are parsed offline. No imports are fetched over HTTP.
    for name in wsdl_names:
        root = ET.fromstring(found[name])
        if root.tag != '{http://schemas.xmlsoap.org/wsdl/}definitions':
            raise ValueError(f'Invalid WSDL definitions: {name}')
        if not root.findall('{http://schemas.xmlsoap.org/wsdl/}binding'):
            raise ValueError(f'Missing WSDL binding: {name}')
    if version == '4.02.00':
        for name in xsd_names:
            if ET.fromstring(found[name]).tag != '{http://www.w3.org/2001/XMLSchema}schema':
                raise ValueError(f'Invalid XSD: {name}')
    folder.mkdir(parents=True, exist_ok=True)
    for name, raw in found.items():
        (folder / name).write_bytes(raw)
    manifest(folder, wsdl_names, 'WSDL_SHA256SUMS')
    (folder / 'WSDL_SOURCE.md').write_text(f'# Official WSDLs {version}\n\nSource: {url}\n\nIntegrity: WSDL_SHA256SUMS. These bindings do not certify a specific operator endpoint.\n', encoding='utf-8')
    if version != '4.02.00':
        return
    manifest_hash = manifest(folder, xsd_names, 'SHA256SUMS')
    (folder / 'README.md').write_text(f'# TISS 4.02.00 — official ANS package\n\nSource: {url}\n\nPreserved original bytes; SHA256SUMS verifies integrity. No cross-version fallback.\n', encoding='utf-8')
    lines = ['// GENERATED FILE — DO NOT EDIT BY HAND.', f"export const TISS_XSD_402_VERSION = '{version}'",
             f"export const TISS_XSD_402_MAIN = 'tissWebServices{token}.xsd'",
             f"export const TISS_XSD_402_SOURCE_MANIFEST_SHA256 = '{manifest_hash}'",
             'export const TISS_XSD_402_GZIP_BASE64_CHUNKS: Readonly<Record<string, readonly string[]>> = Object.freeze({']
    for name in xsd_names:
        encoded = base64.b64encode(gzip.compress(found[name], compresslevel=9, mtime=0)).decode('ascii')
        lines.append(f'  {name!r}: [')
        lines.extend(f'    {encoded[i:i+1800]!r},' for i in range(0, len(encoded), 1800))
        lines.append('  ],')
    lines.extend(['})', ''])
    (ROOT / 'supabase/functions/_shared/tissSchemas402.generated.ts').write_text('\n'.join(lines), encoding='utf-8')


def main():
    sync('4.02.00', candidates_402())
    for version, url in SOURCES.items():
        sync(version, [url])
    (ROOT / 'supabase/functions/_shared/tissSchemaAvailability.mjs').write_text(
        "// Generated from verified official ANS communication packages.\n"
        "export const TISS_PACKAGED_XSD_VERSIONS = Object.freeze(['4.01.00', '4.02.00', '4.03.00'])\n"
        "export const TISS_PACKAGED_WSDL_VERSIONS = Object.freeze(['4.01.00', '4.02.00', '4.03.00'])\n",
        encoding='utf-8',
    )


if __name__ == '__main__':
    main()
