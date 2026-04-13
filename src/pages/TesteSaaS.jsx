import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase/client'

export default function TesteConexao() {
  const [status, setStatus] = useState('Testando...')
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState(null)

  useEffect(() => {
    testarConexao()
  }, [])

  const testarConexao = async () => {
    try {
      setStatus('Conectando ao Supabase...')
      
      // Teste 1: Verificar se as variáveis de ambiente estão carregadas
      const url = import.meta.env.VITE_SUPABASE_URL
      const key = import.meta.env.VITE_SUPABASE_ANON_KEY
      
      console.log('URL:', url ? '✅ Configurada' : '❌ Não configurada')
      console.log('KEY:', key ? '✅ Configurada' : '❌ Não configurada')
      
      if (!url || !key) {
        throw new Error('Variáveis de ambiente não configuradas!')
      }

      // Teste 2: Tentar consulta simples
      const { data, error } = await supabase
        .from('tenants')
        .select('count', { count: 'exact', head: true })

      if (error) {
        if (error.message.includes('does not exist')) {
          setStatus('⚠️ Tabela "tenants" não existe. Execute o SQL primeiro!')
        } else {
          throw error
        }
      } else {
        setStatus('✅ Conexão com Supabase funcionando!')
        setDados({ count: data })
      }
    } catch (err) {
      console.error('Erro:', err)
      setStatus('❌ Erro na conexão')
      setErro(err.message)
    }
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Teste de Conexão Supabase</h1>
      
      <div className="bg-white rounded-lg shadow p-6">
        <div className="mb-4">
          <h2 className="font-semibold mb-2">Status:</h2>
          <div className={`p-3 rounded ${
            status.includes('✅') ? 'bg-green-50 text-green-700' :
            status.includes('⚠️') ? 'bg-yellow-50 text-yellow-700' :
            status.includes('❌') ? 'bg-red-50 text-red-700' :
            'bg-gray-50 text-gray-700'
          }`}>
            {status}
          </div>
        </div>

        {dados && (
          <div className="mb-4">
            <h2 className="font-semibold mb-2">Dados:</h2>
            <pre className="bg-gray-100 p-3 rounded text-sm">
              {JSON.stringify(dados, null, 2)}
            </pre>
          </div>
        )}

        {erro && (
          <div className="mb-4">
            <h2 className="font-semibold mb-2 text-red-600">Erro:</h2>
            <pre className="bg-red-50 p-3 rounded text-sm text-red-700">
              {erro}
            </pre>
          </div>
        )}

        <button
          onClick={testarConexao}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Testar Novamente
        </button>
      </div>

      <div className="mt-6 bg-blue-50 p-4 rounded">
        <h3 className="font-semibold text-blue-900 mb-2">📋 Checklist:</h3>
        <ul className="list-disc list-inside text-sm text-blue-800 space-y-1">
          <li>Arquivo .env configurado com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY</li>
          <li>URL começa com https://...supabase.co</li>
          <li>KEY começa com sb_publishable_...</li>
          <li>SQL das tabelas executado no Supabase</li>
          <li>Servidor reiniciado após configurar .env</li>
        </ul>
      </div>
    </div>
  )
}