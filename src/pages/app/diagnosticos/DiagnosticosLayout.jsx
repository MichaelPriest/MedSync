import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Building2, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, FileText, FlaskConical, HeartPulse, Image, LayoutDashboard, Menu, Microscope, Moon, PlusCircle, ScanLine, Search, Settings, Sun, Wallet, X, Stethoscope, ArrowLeft, UsersRound } from 'lucide-react'
import MedSyncSidebarIcon from '../../../components/layout/MedSyncSidebarIcons'
import { applyTheme, getSavedTheme, resolveTheme } from '../../../lib/theme'
import { DIAGNOSTICS_NAV } from '../../../lib/diagnosticos/navigation.js'

const icons={patients:UsersRound,dashboard:LayoutDashboard,new:PlusCircle,queue:ClipboardList,calendar:CalendarDays,lab:FlaskConical,image:Image,microscope:Microscope,heart:HeartPulse,activity:Activity,scope:ScanLine,special:Stethoscope,report:FileText,billing:Wallet,settings:Settings,resource:Building2}
const sections=DIAGNOSTICS_NAV.flatMap(g=>g.items)
const normalize=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export default function DiagnosticosLayout({section,onNavigate,children}){
  const [collapsed,setCollapsed]=useState(false)
  const [mobileOpen,setMobileOpen]=useState(false)
  const [query,setQuery]=useState('')
  const [searchOpen,setSearchOpen]=useState(false)
  const [dark,setDark]=useState(()=>resolveTheme(getSavedTheme())==='dark')
  useEffect(()=>{
    const sync=()=>setDark(resolveTheme(getSavedTheme())==='dark')
    window.addEventListener('medsync:theme-change',sync)
    window.addEventListener('storage',sync)
    return ()=>{window.removeEventListener('medsync:theme-change',sync);window.removeEventListener('storage',sync)}
  },[])
  const compact=collapsed&&!mobileOpen
  const matches=sections.filter(i=>normalize(i.label).includes(normalize(query.trim())))
  function choose(id){onNavigate(id);setMobileOpen(false);setSearchOpen(false);setQuery('')}
  function toggleTheme(){const next=dark?'light':'dark';localStorage.setItem('theme',next);applyTheme(next);setDark(next==='dark')}
  return <div className="min-h-screen bg-gray-50 text-slate-900">
    <a href="#diagnosticos-content" onClick={e=>{e.preventDefault();document.getElementById('diagnosticos-content')?.focus()}} className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Ir para conteúdo</a>
    <div className="flex min-h-screen flex-col lg:h-screen lg:flex-row">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden"><div className="flex items-center gap-2"><Activity className="text-blue-600" size={24}/><span className="font-extrabold tracking-tight">MedSync Diagnósticos</span></div><button type="button" className="rounded-xl border border-slate-200 p-2 hover:bg-slate-50" aria-expanded={mobileOpen} aria-controls="diagnosticos-sidebar" aria-label={mobileOpen?'Fechar menu':'Abrir menu'} onClick={()=>setMobileOpen(v=>!v)}>{mobileOpen?<X size={22}/>:<Menu size={22}/>}</button></header>
      <aside id="diagnosticos-sidebar" className={`shrink-0 border-r border-slate-200/80 bg-white text-slate-900 shadow-[10px_0_35px_rgba(15,23,42,0.035)] transition-all duration-300 lg:flex lg:h-screen lg:flex-col ${mobileOpen?'block':'hidden'} ${collapsed?'lg:w-20':'lg:w-64'}`}>
        <div className={`hidden h-[72px] shrink-0 items-center border-b border-slate-100 px-4 lg:flex ${collapsed?'justify-center':'justify-between'}`}>
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center"><span className="absolute h-8 w-3 rounded-full bg-gradient-to-b from-cyan-400 to-blue-600"/><span className="absolute h-3 w-8 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600"/></div>
            {!collapsed&&<div className="min-w-0"><div className="text-[21px] font-extrabold tracking-[-0.03em] text-slate-950">MedSync</div><p className="-mt-0.5 text-[10px] font-medium text-slate-500">Gestão que cuida</p></div>}
          </div>
          {!collapsed&&<button type="button" className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-50" aria-label="Recolher sidebar" onClick={()=>setCollapsed(true)}><ChevronLeft size={18}/></button>}
        </div>
        <div className="p-3"><div className={`flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-2.5 text-blue-800 ${compact?'lg:justify-center':''}`}><MedSyncSidebarIcon fallback={Activity} active/><div className={compact?'lg:sr-only':''}><p className="text-[10px] font-semibold uppercase tracking-wider text-blue-700">Módulo</p><p className="text-sm font-bold">Diagnósticos</p></div></div></div>
        {collapsed&&<button type="button" className="mx-auto mt-1 hidden h-8 w-8 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 lg:grid" aria-label="Expandir sidebar" onClick={()=>setCollapsed(false)}><ChevronRight size={18}/></button>}
        <nav aria-label="Menu do MedSync Diagnósticos" className={`flex-1 space-y-5 overflow-y-auto overflow-x-hidden py-3 ${compact?'px-2':'px-3'}`}>
          {DIAGNOSTICS_NAV.map(group=><div key={group.label}>
            <div className={`mb-1.5 px-2 text-[10px] font-extrabold uppercase tracking-[0.10em] text-slate-500 ${compact?'sr-only':''}`}>{group.label}</div>
            <div className="space-y-1">{group.items.map(item=>{const Icon=icons[item.icon],active=section.id===item.id;return <button type="button" key={item.id} aria-current={active?'page':undefined} title={item.label} aria-label={item.label} onClick={()=>choose(item.id)} className={`group relative flex min-h-11 w-full items-center rounded-xl text-left transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 ${active?'bg-gradient-to-r from-blue-50 to-indigo-50 text-[#0b56e8] shadow-[inset_0_0_0_1px_rgba(59,130,246,0.08)]':'text-slate-700 hover:bg-slate-50 hover:text-[#0b56e8]'} ${compact?'lg:justify-center px-1':'gap-3 px-3'}`}>{active&&<span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-blue-500 to-indigo-500"/>}<MedSyncSidebarIcon fallback={Icon} active={active}/><span className={`min-w-0 flex-1 truncate text-[13px] font-semibold ${compact?'lg:sr-only':''}`}>{item.label}</span></button>})}</div>
          </div>)}
        </nav>
        <div className="shrink-0 border-t border-slate-100 px-3 pb-4 pt-3">
          <button type="button" onClick={toggleTheme} aria-pressed={dark} aria-label={dark?'Ativar modo claro':'Ativar modo escuro'} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{dark?<Sun size={16}/>:<Moon size={16}/>}<span className={compact?'lg:sr-only':''}>{dark?'Modo claro':'Modo escuro'}</span></button>
          <p className={`mt-3 rounded-xl border border-amber-100 bg-amber-50 p-2.5 text-[11px] text-amber-800 ${compact?'lg:sr-only':''}`}>Ambiente de teste. Sair descarta os dados da sessão.</p>
          <Link to="/configuracoes/conta" title="Voltar à conta MedSync (encerra a sessão de teste)" className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50" aria-label="Voltar à conta MedSync"><ArrowLeft size={18} className="shrink-0"/><span className={compact?'lg:sr-only':''}>Voltar à conta</span></Link>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col lg:overflow-hidden">
        <div className="relative z-20 flex min-h-[72px] flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3 shadow-[0_4px_24px_rgba(15,23,42,0.03)] sm:px-6">
          <div className="relative min-w-[180px] flex-1 sm:max-w-[640px]">
            <form onSubmit={e=>{e.preventDefault();if(matches[0])choose(matches[0].id)}} className="flex h-10 items-center gap-3 rounded-xl border border-slate-200 bg-[#f7faff] px-3 text-slate-500 focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
              <Search size={17} className="shrink-0"/><input aria-label="Buscar área do Diagnósticos" type="search" value={query} onFocus={()=>setSearchOpen(true)} onChange={e=>{setQuery(e.target.value);setSearchOpen(true)}} onKeyDown={e=>{if(e.key==='Escape')setSearchOpen(false)}} placeholder="Buscar no Diagnósticos..." className="min-w-0 flex-1 bg-transparent text-[13px] text-slate-800 outline-none"/>{searchOpen&&<button type="button" onClick={()=>setSearchOpen(false)} aria-label="Fechar busca"><X size={16}/></button>}
            </form>
            {searchOpen&&<div className="absolute inset-x-0 top-[calc(100%+8px)] z-30 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"><p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Acesso rápido · {matches.length} resultado(s)</p>{matches.map(i=><button type="button" key={i.id} onClick={()=>choose(i.id)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-800 hover:bg-blue-50"><MedSyncSidebarIcon fallback={icons[i.icon]} compact/>{i.label}</button>)}{!matches.length&&<p className="p-4 text-center text-sm text-slate-500">Nenhuma área encontrada.</p>}</div>}
          </div>
          <div className="flex items-center gap-2 sm:gap-3"><div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm sm:flex"><span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600"><Building2 size={16}/></span><div><p className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-600">Unidade</p><p className="text-[11px] font-semibold text-slate-700">Demonstrativa</p></div></div><span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Dados fictícios</span></div>
        </div>
        <main id="diagnosticos-content" className="min-w-0 flex-1 overflow-y-auto" tabIndex={-1}>{children}</main>
      </div>
    </div>
  </div>
}
