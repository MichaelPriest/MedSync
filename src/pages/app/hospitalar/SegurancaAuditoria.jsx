import { useEffect, useState } from 'react'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { useTenant } from '../../../contexts/TenantContext'
import { tasy } from '../../../services/hospitalarKernelService'

export default function SegurancaAuditoria() {
  const { tenantAtual } = useTenant()
  const [usuarios, setUsuarios] = useState([])
  const [email, setEmail] = useState('')

  const carregar = async () => {
    if (!tenantAtual?.id) return
    const { data } = await tasy.usuario.auditoria({ tenantId: tenantAtual.id })
    setUsuarios(data || [])
  }
  useEffect(() => { carregar() }, [tenantAtual?.id])

  const criar = async () => {
    if (!tenantAtual?.id || !email) return
    await tasy.usuario.criar({ payload: { tenant_id: tenantAtual.id, email, perfil: 'assistencial' } })
    setEmail('')
    carregar()
  }

  return <div className="space-y-4"><HospitalarModuloBase etapa="financeiro" titulo="Segurança e Auditoria" descricao="Usuários, permissões e rastreabilidade." comandos={['tasy.usuario.criar()','tasy.usuario.permissao()','tasy.log.rastrear_acoes()']} /><div className="bg-white border rounded-2xl p-5 mx-6 mb-6"><div className="flex gap-2"><input className="border rounded px-3 py-2 flex-1" placeholder="E-mail do usuário" value={email} onChange={(e) => setEmail(e.target.value)} /><button className="bg-blue-600 text-white rounded px-3 py-2" onClick={criar}>Criar usuário</button></div><div className="mt-3 space-y-2">{usuarios.map((u) => <div key={u.id} className="border rounded p-2 text-sm">{u.acao || 'log'} · {u.entidade || '-'}</div>)}</div></div></div>
}
