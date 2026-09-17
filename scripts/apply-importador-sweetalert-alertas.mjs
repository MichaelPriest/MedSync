import fs from 'node:fs'

const path = 'src/pages/app/ImportarDemonstrativo.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceRequired = (before, after, label) => {
  if (!source.includes(before)) throw new Error(`Trecho não encontrado: ${label}`)
  source = source.replace(before, after)
}

replaceRequired(
  "import { toast } from 'react-hot-toast';",
  "import { toast } from 'react-hot-toast';\nimport { swalError, swalWarning } from '../../lib/swal';",
  'import SweetAlert2'
)

replaceRequired(
  "      toast.error('Selecione apenas arquivos XML');",
  "      void swalWarning('Arquivo inválido', 'Selecione apenas arquivos XML.');",
  'alerta seleção XML'
)

replaceRequired(
  "      toast.error('Arraste apenas arquivos XML');",
  "      void swalWarning('Arquivo inválido', 'Arraste apenas arquivos XML.');",
  'alerta drag and drop XML'
)

replaceRequired(
  "      toast.error('Selecione pelo menos um arquivo XML');",
  "      await swalWarning('Nenhum arquivo selecionado', 'Selecione pelo menos um arquivo XML para continuar.');",
  'alerta nenhum arquivo'
)

replaceRequired(
  [
    "    const addLog = (message, type = 'info') => {",
    '      console.log(message);',
    '      setProcessLogs(prev => [...prev, { message, type, timestamp: new Date().toLocaleTimeString() }]);',
    '    };'
  ].join('\n'),
  [
    '    const alertasOperacao = [];',
    '',
    "    const addLog = (message, type = 'info') => {",
    '      console.log(message);',
    '      const registro = { message, type, timestamp: new Date().toLocaleTimeString() };',
    "      if (type === 'warning' || type === 'error') alertasOperacao.push(registro);",
    '      setProcessLogs(prev => [...prev, registro]);',
    '    };'
  ].join('\n'),
  'coleta de alertas'
)

const resultadoAntes = [
  '      if (arquivosComErro > 0) {',
  '        toast.warning(mensagem + `\\n⚠️ ${arquivosComErro} arquivo(s) com erro`);',
  '      } else {',
  '        toast.success(mensagem);',
  '      }',
  '      ',
  '      setTimeout(() => {',
  "        navigate('/conciliacao');",
  '      }, 5000);'
].join('\n')

const resultadoDepois = [
  '      const alertasUnicos = [...new Map(',
  '        alertasOperacao.map((alerta) => [',
  '          `${alerta.type}|${alerta.message}`,',
  '          alerta',
  '        ])',
  '      ).values()];',
  '      const possuiAlertas = alertasUnicos.length > 0 || arquivosComErro > 0;',
  '',
  '      if (possuiAlertas) {',
  '        const limiteAlertas = 12;',
  '        const alertasVisiveis = alertasUnicos.slice(0, limiteAlertas);',
  '        const restantes = Math.max(0, alertasUnicos.length - alertasVisiveis.length);',
  '        const detalhesAlertas = alertasVisiveis.length',
  "          ? alertasVisiveis.map((alerta, index) => `${index + 1}. ${alerta.message}`).join('\\n')",
  '          : `${arquivosComErro} arquivo(s) apresentou(aram) erro. Consulte os logs abaixo.`;',
  '        const complemento = restantes > 0',
  '          ? `\\n... e mais ${restantes} alerta(s). Consulte os logs na própria página.`',
  "          : '';",
  '',
  '        await swalWarning(',
  "          'Processamento concluído com alertas',",
  '          `${mensagem}\\n\\n⚠️ Alertas encontrados:\\n${detalhesAlertas}${complemento}\\n\\nVocê permanecerá nesta página para revisar os alertas e os logs.`',
  '        );',
  '      } else {',
  '        toast.success(mensagem);',
  '        setTimeout(() => {',
  "          navigate('/conciliacao');",
  '        }, 5000);',
  '      }'
].join('\n')

replaceRequired(
  resultadoAntes,
  resultadoDepois,
  'resultado do processamento e redirecionamento'
)

replaceRequired(
  "      toast.error('Erro ao processar arquivos: ' + error.message);",
  "      await swalError('Erro ao processar arquivos', error.message);",
  'erro geral SweetAlert2'
)

fs.writeFileSync(path, source)
console.log('Importador atualizado: alertas em SweetAlert2 e sem redirecionamento automático quando houver avisos/erros.')
