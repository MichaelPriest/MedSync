"""Verify versioned ANS contracts and their shared application catalog, offline."""
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
VERSIONS = ('4.01.00', '4.02.00', '4.03.00')
NS = {
    'w': 'http://schemas.xmlsoap.org/wsdl/',
    's': 'http://schemas.xmlsoap.org/wsdl/soap/',
    'x': 'http://www.w3.org/2001/XMLSchema',
}
ANS = 'http://www.ans.gov.br/padroes/tiss/schemas'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify_manifest(folder, manifest, expected):
    entries = {}
    for line in (folder / manifest).read_text(encoding='ascii').splitlines():
        match = re.fullmatch(r'([0-9a-f]{64})  ([\w.-]+)', line)
        require(match is not None, f'{folder.name}/{manifest}: invalid entry')
        digest, name = match.groups()
        require(name not in entries, f'{folder.name}/{manifest}: duplicate {name}')
        entries[name] = digest
    require(set(entries) == expected, f'{folder.name}/{manifest}: unexpected file set')
    for name, digest in entries.items():
        require(hashlib.sha256((folder / name).read_bytes()).hexdigest() == digest,
                f'{folder.name}/{name}: SHA-256 mismatch')



def verify_runtime_bundle(folder, version, schemas, schema_filename):
    suffix = version.replace('.', '')[:3]
    bundle = (ROOT / 'supabase' / 'functions' / '_shared' /
              f'tissSchemas{suffix}.generated.ts').read_text(encoding='utf-8')
    manifest = hashlib.sha256((folder / 'SHA256SUMS').read_bytes()).hexdigest()
    require(f"TISS_XSD_{suffix}_SOURCE_MANIFEST_SHA256 = '{manifest}'" in bundle,
            f'{version}: runtime manifest mismatch')
    require(f"TISS_XSD_{suffix}_VERSION = '{version}'" in bundle and
            f"TISS_XSD_{suffix}_MAIN = '{schema_filename}'" in bundle,
            f'{version}: runtime version or main schema mismatch')
    blocks = re.findall(r"^  '([\w.-]+\.xsd)': \[\n([\s\S]*?)^  \],", bundle, re.M)
    require(len(blocks) == len(schemas) and {name for name, _ in blocks} == schemas,
            f'{version}: incomplete or duplicate runtime schema bundle')
    for name, block in blocks:
        chunks = re.findall(r"'([A-Za-z0-9+/=]+)'", block)
        require(bool(chunks), f'{version}/{name}: empty runtime chunks')
        data = gzip.decompress(base64.b64decode(''.join(chunks), validate=True))
        require(data == (folder / name).read_bytes(), f'{version}/{name}: runtime bytes differ')


def one(node, path, label):
    results = node.findall(path, NS)
    require(len(results) == 1, f'{label}: expected exactly one {path}')
    return results[0]


def validate_wsdl(path, contract, schema_filename, roots):
    label = str(path.relative_to(ROOT))
    namespaces = dict(event for _, event in ET.iterparse(path, events=('start-ns',)))
    root = ET.parse(path).getroot()
    require(root.tag == '{' + NS['w'] + '}definitions', f'{label}: not WSDL')
    target = root.get('targetNamespace')

    def qname(value):
        prefix, separator, local = (value or '').partition(':')
        require(separator and prefix in namespaces, f'{label}: invalid QName')
        return namespaces[prefix], local

    imported = one(root, 'w:types/x:schema/x:import', label)
    require(imported.get('namespace') == ANS and imported.get('schemaLocation') == schema_filename,
            f'{label}: wrong schema import')
    messages = {item.get('name'): item for item in root.findall('w:message', NS)}
    port = one(root, 'w:portType', label)
    operation = one(port, 'w:operation', label)
    for direction, expected_root in (('input', contract['requestRoot']), ('output', contract['responseRoot'])):
        ref = one(operation, 'w:' + direction, label)
        namespace, name = qname(ref.get('message'))
        require(namespace == target and name in messages, f'{label}: wrong {direction} message')
        part = one(messages[name], 'w:part', label)
        require(qname(part.get('element')) == (ANS, expected_root) and expected_root in roots,
                f'{label}: wrong {direction} XSD root')
    binding = one(root, 'w:binding', label)
    require(qname(binding.get('type')) == (target, port.get('name')), f'{label}: wrong binding type')
    soap = one(binding, 's:binding', label)
    require(soap.get('style') == 'document' and soap.get('transport') == 'http://schemas.xmlsoap.org/soap/http',
            f'{label}: unexpected SOAP binding')
    bound_operation = one(binding, 'w:operation', label)
    require(bound_operation.get('name') == operation.get('name'), f'{label}: mismatched operation')
    require(one(bound_operation, 's:operation', label).get('soapAction') == '',
            f'{label}: unexpected official SOAPAction; review transport')
    for direction in ('input', 'output'):
        require(one(bound_operation, 'w:' + direction + '/s:body', label).get('use') == 'literal',
                f'{label}: non-literal SOAP body')
    service_port = one(root, 'w:service/w:port', label)
    require(qname(service_port.get('binding')) == (target, binding.get('name')), f'{label}: wrong service binding')


def main():
    catalog = json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import {tissServiceMatrix} from './supabase/functions/_shared/tissWebserviceCatalog.mjs';"
        "console.log(JSON.stringify(Object.fromEntries(['4.01.00','4.02.00','4.03.00'].map(v=>[v,tissServiceMatrix(v)]))))"
    ], cwd=ROOT, text=True))
    total = 0
    for version in VERSIONS:
        token = version.replace('.', '_')
        folder = ROOT / 'schemas' / 'tiss' / version
        schema_filename = f'tissWebServicesV{token}.xsd'
        schemas = {f'tiss{name}V{token}.xsd' for name in ('', 'SimpleTypes', 'ComplexTypes', 'Guias', 'WebServices')}
        schemas.update({'tissAssinaturaDigital_v1.01.xsd', 'xmldsig-core-schema.xsd'})
        contracts = list(catalog[version].values())
        require(len(contracts) == 12 and len({item['wsdl'] for item in contracts}) == 12,
                f'{version}: incomplete service catalog')
        require(all(item['xsdPackaged'] and item['wsdlPackaged'] for item in contracts),
                f'{version}: catalog does not mark contracts packaged')
        verify_manifest(folder, 'SHA256SUMS', schemas)
        verify_runtime_bundle(folder, version, schemas, schema_filename)
        verify_manifest(folder, 'WSDL_SHA256SUMS', {item['wsdl'] for item in contracts})
        schema = ET.parse(folder / schema_filename).getroot()
        require(schema.get('targetNamespace') == ANS, f'{version}: wrong XSD namespace')
        roots = {item.get('name') for item in schema.findall('x:element', NS)}
        for contract in contracts:
            validate_wsdl(folder / contract['wsdl'], contract, schema_filename, roots)
            total += 1
        print(f'{version}: {len(schemas)} XSD checksums, 12 WSDL contracts and 24 message roots verified')
    print(f'{total} version/service contracts verified; no operator endpoint was called.')


if __name__ == '__main__':
    main()
