import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, CalendarDays, ClipboardList, FileText, FlaskConical, HeartPulse, Image, LayoutDashboard, Menu, Microscope, PlusCircle, ScanLine, Settings, Wallet, X, Stethoscope, ArrowLeft, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { DIAGNOSTICS_NAV } from '../../../lib/diagnosticos/navigation.js'

const icons={dashboard:LayoutDashboard,new:PlusCircle,queue:ClipboardList,calendar:CalendarDays,lab:FlaskConical,image:Image,microscope:Microscope,heart:HeartPulse,activity:Activity,scope:ScanLine,special:Stethoscope,report:FileText,billing:Wallet,settings:Settings}
export default function DiagnosticosLayout({section,onNavigate,children}){
  const [collapsed,setCollapsed]=useState(false)
  const [mobileOpen,setMobileOpen]=useState(false)
  const compact=collapsed&&!mobileOpen
  return <div className="min-h-screen bg-slate-100 text-slate-900">
    <a href="#diagnosticos-content" onClick={e=>{e.preventDefault();document.getElementById('diagnosticos-content')?.focus()}} className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Ir para conteúdo</a>
    <div className="flex min-h-screen flex-col lg:flex-row">
      <header className="flex items-center justify-between border-b border-slate-800 bg-slate-950 p-4 text-white lg:hidden"><div className="flex items-center gap-2"><Activity size={24} className="text-cyan-400"/><span className="font-semibold">MedSync Diagnósticos</span></div><button type="button" className="rounded-lg p-2 hover:bg-slate-800" aria-expanded={mobileOpen} aria-controls="diagnosticos-sidebar" aria-label={mobileOpen?'Fechar menu':'Abrir menu'} onClick={()=>setMobileOpen(v=>!v)}>{mobileOpen?<X size={22}/>:<Menu size={22}/>}</button></header>
      <aside id="diagnosticos-sidebar" className={`shrink-0 border-r border-slate-800 bg-slate-950 text-slate-300 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col ${mobileOpen?'block':'hidden'} ${collapsed?'lg:w-20':'lg:w-64'}`}>
        <div className="hidden items-center gap-3 border-b border-slate-800 px-4 py-5 lg:flex">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-500/15 text-cyan-300"><Activity size={25}/></div>
          {!collapsed&&<div className="min-w-0 flex-1"><p className="text-xs font-medium text-slate-400">MedSync</p><p className="truncate text-base font-semibold text-white">Diagnósticos</p></div>}
          {!collapsed&&<button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="Recolher sidebar" onClick={()=>setCollapsed(true)}><PanelLeftClose size={19}/></button>}
        </div>
        {collapsed&&<button type="button" className="mx-auto mt-2 hidden rounded p-2 hover:bg-slate-800 lg:block" aria-label="Expandir sidebar" onClick={()=>setCollapsed(false)}><PanelLeftOpen size={20}/></button>}
        <nav aria-label="Menu do MedSync Diagnósticos" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {DIAGNOSTICS_NAV.map(group=><div key={group.label}>
            <div className={`mb-2 px-2 text-[10px] font-semibold tracking-wide text-slate-500 ${compact?'sr-only':''}`}>{group.label}</div>
            <div className="space-y-1">{group.items.map(item=>{const Icon=icons[item.icon],active=section.id===item.id;return <button type="button" key={item.id} aria-current={active?'page':undefined} title={item.label} aria-label={compact?item.label:undefined} onClick={()=>{onNavigate(item.id);setMobileOpen(false)}} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400 ${active?'bg-cyan-500/15 text-cyan-200':'text-slate-300 hover:bg-slate-800 hover:text-white'} ${compact?'lg:justify-center':''}`}><Icon size={18} className="shrink-0"/><span className={compact?'lg:sr-only':''}>{item.label}</span></button>})}</div>
          </div>)}
        </nav>
        <div className="border-t border-slate-800 p-3">
          <p className={`mb-2 text-xs text-amber-300 ${compact?'lg:sr-only':''}`}>Ambiente de teste · não clínico. Sair descarta dados da sessão.</p>
          <Link to="/configuracoes/conta" title="Voltar à conta MedSync (encerra a sessão de teste)" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-slate-800" aria-label="Voltar à conta MedSync"><ArrowLeft size={18} className="shrink-0"/><span className={compact?'lg:sr-only':''}>Voltar à conta</span></Link>
        </div>
      </aside>
      <main id="diagnosticos-content" className="min-w-0 flex-1" tabIndex={-1}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <p className="text-sm text-slate-500">Diagnósticos <span aria-hidden="true">/</span> <span className="font-semibold text-slate-800">{section.label}</span></p>
          <div className="flex items-center gap-2 text-xs font-medium text-amber-800"><span className="h-2 w-2 rounded-full bg-amber-500"/> Dados fictícios</div>
        </div>
        {children}
      </main>
    </div>
  </div>
}
