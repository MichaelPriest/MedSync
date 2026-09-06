from pathlib import Path

path = Path('src/pages/app/RetornosTiss.jsx')
source = path.read_text()

import_anchor = "import { obterLeituraHumanaTiss, TISS_STATUS_HUMAN_LABELS } from '../../utils/tissRetornoHumano'\n"
import_line = "import ConsultaProtocolosPendentesTiss from '../../components/tiss/ConsultaProtocolosPendentesTiss'\n"
if import_line not in source:
    if import_anchor not in source:
        raise SystemExit('import anchor not found')
    source = source.replace(import_anchor, import_line + import_anchor, 1)

header_anchor = """      </header>\n\n      <section className=\"rounded-2xl border border-gray-200 bg-white p-2 shadow-sm\">\n"""
panel = """      </header>\n\n      <ConsultaProtocolosPendentesTiss\n        tenantId={tenantAtual?.id}\n        onConsultaConcluida={() => carregar({ silencioso: true, modoAtual: modo })}\n      />\n\n      <section className=\"rounded-2xl border border-gray-200 bg-white p-2 shadow-sm\">\n"""
if '<ConsultaProtocolosPendentesTiss' not in source:
    if header_anchor not in source:
        raise SystemExit('header anchor not found')
    source = source.replace(header_anchor, panel, 1)

path.write_text(source)
