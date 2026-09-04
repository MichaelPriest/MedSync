import fs from 'node:fs'

const path = 'src/pages/app/ConfiguracoesSistema.jsx'
let source = fs.readFileSync(path, 'utf8')

const duplicateStart = source.indexOf('// Redimensionar e otimizar imagem antes de converter para Base64')
const usuariosHeader = '// =============================================\n// COMPONENTE: Usuarios Tab (ATUALIZADO)\n// ============================================='
const usuariosHeaderIndex = source.indexOf(usuariosHeader)
if (duplicateStart >= 0 && usuariosHeaderIndex > duplicateStart) {
  source = source.slice(0, duplicateStart) + usuariosHeader + source.slice(usuariosHeaderIndex + usuariosHeader.length)
}

const usuariosStart = source.indexOf('const UsuariosTab = ({ tenant, setShowSuccess }) => {')
if (usuariosStart < 0) throw new Error('Componente UsuariosTab não encontrado.')
let before = source.slice(0, usuariosStart)
let tail = source.slice(usuariosStart)

const replaceRequired = (search, replacement, label) => {
  if (!tail.includes(search)) throw new Error(`Âncora ausente em UsuariosTab: ${label}`)
  tail = tail.replace(search, replacement)
}

if (!tail.includes('const invokeAdminUser = async')) {
  replaceRequired(
    "  const [showPassword, setShowPassword] = useState(false)\n",
    "  const [showPassword, setShowPassword] = useState(false)\n\n  const invokeAdminUser = async (functionName, body) => {\n    const { data, error } = await supabase.functions.invoke(functionName, { body })\n    if (error) throw error\n    if (!data?.success) throw new Error(data?.error || `Falha ao executar ${functionName}.`)\n    return data\n  }\n",
    'helper Edge Function'
  )
}

const salvarInicio = tail.indexOf('  const handleSalvar = async (e) => {')
const salvarFim = tail.indexOf('  const resetForm = () => {', salvarInicio)
if (salvarInicio < 0 || salvarFim < 0) throw new Error('Bloco handleSalvar não encontrado.')
const novoSalvar = `  const handleSalvar = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      if (editando) {
        await invokeAdminUser('update-user', {
          user_id: editando,
          nome_completo: formData.nome_completo,
          cargo: formData.cargo,
          telefone: formData.telefone,
          role: formData.role,
          status: formData.status
        })
        setShowSuccess('Usuário atualizado com segurança!')
      } else {
        const resultado = await invokeAdminUser('create-user', {
          email: formData.email,
          password: senha,
          nome_completo: formData.nome_completo,
          cargo: formData.cargo,
          telefone: formData.telefone,
          role: formData.role
        })
        if (formData.status === 'inativo' && resultado?.user_id) {
          await invokeAdminUser('update-user', { user_id: resultado.user_id, status: 'inativo' })
        }
        setShowSuccess('Usuário criado com segurança!')
      }

      setShowModal(false)
      setEditando(null)
      resetForm()
      await carregarUsuarios()
    } catch (error) {
      console.error('Erro ao salvar usuário:', error)
      alert('Erro ao salvar usuário: ' + (error?.message || 'Falha desconhecida'))
    } finally {
      setLoading(false)
    }
  }

`
tail = tail.slice(0, salvarInicio) + novoSalvar + tail.slice(salvarFim)

const excluirInicio = tail.indexOf('  const handleExcluir = async (id) => {')
const excluirFim = tail.indexOf('  const handleAlterarStatus = async', excluirInicio)
if (excluirInicio < 0 || excluirFim < 0) throw new Error('Bloco handleExcluir não encontrado.')
const novoExcluir = `  const handleExcluir = async (id) => {
    if (!confirm('Tem certeza que deseja excluir este usuário?')) return
    try {
      await invokeAdminUser('delete-user', { user_id: id })
      setShowSuccess('Usuário excluído com segurança!')
      await carregarUsuarios()
    } catch (error) {
      console.error('Erro ao excluir usuário:', error)
      alert('Erro ao excluir usuário: ' + (error?.message || 'Falha desconhecida'))
    }
  }

`
tail = tail.slice(0, excluirInicio) + novoExcluir + tail.slice(excluirFim)

const statusInicio = tail.indexOf('  const handleAlterarStatus = async')
const statusFim = tail.indexOf('  const usuariosFiltrados = usuarios.filter', statusInicio)
if (statusInicio < 0 || statusFim < 0) throw new Error('Bloco handleAlterarStatus não encontrado.')
const novoStatus = `  const handleAlterarStatus = async (id, statusAtual) => {
    const novoStatus = statusAtual === 'ativo' ? 'inativo' : 'ativo'
    try {
      await invokeAdminUser('update-user', { user_id: id, status: novoStatus })
      setShowSuccess(\`Usuário \${novoStatus === 'ativo' ? 'ativado' : 'inativado'} com segurança!\`)
      await carregarUsuarios()
    } catch (error) {
      console.error('Erro ao alterar status:', error)
      alert('Erro ao alterar status do usuário: ' + (error?.message || 'Falha desconhecida'))
    }
  }

`
tail = tail.slice(0, statusInicio) + novoStatus + tail.slice(statusFim)

tail = tail.replace(
  'type={showPassword ? "text" : "password"} className="w-full px-3 py-2 border rounded-lg" value={senha}',
  'type={showPassword ? "text" : "password"} minLength={8} autoComplete="new-password" className="w-full px-3 py-2 border rounded-lg" value={senha}'
)

source = before + tail
if (source.includes("fetch('/api/delete-user'")) throw new Error('Rota legada /api/delete-user ainda presente.')
if (source.includes('supabase.auth.signUp({')) throw new Error('signUp administrativo ainda presente.')
fs.writeFileSync(path, source)
console.log('Gestão segura de usuários aplicada.')
