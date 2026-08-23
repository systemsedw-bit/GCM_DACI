import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Boxes, ClipboardList, Gauge, Package, Settings, Users, Wrench, HardHat, Menu, X,
  Truck, Tags, Calculator, LogOut, ChevronDown, ChevronRight, PlusCircle, History,
  LayoutGrid, ShieldCheck, LogIn, Database,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { signOutUser } from '../lib/auth'
import { getCloudStatus, subscribeCloudStatus, type CloudStatus } from '../lib/serverState'

type MenuChild = { to: string; label: string; icon?: typeof Gauge; tab?: string }
type MenuGroup = { id: string; label: string; icon: typeof Gauge; to?: string; children?: MenuChild[] }

const menuGroups: MenuGroup[] = [
  { id:'inicio', label:'Inicio', icon:Gauge, to:'/' },
  { id:'comercial', label:'Cotizaciones', icon:ClipboardList, children:[
    { to:'/cotizaciones/nueva', label:'Nueva cotización', icon:PlusCircle },
    { to:'/cotizaciones', label:'Historial y seguimiento', icon:History },
  ]},
  { id:'clientes', label:'Clientes', icon:Users, to:'/clientes' },
  { id:'catalogo', label:'Catálogo maestro', icon:LayoutGrid, children:[
    { to:'/equipos', label:'Equipos', icon:Boxes },
    { to:'/materiales', label:'Materiales', icon:Package },
    { to:'/herramientas', label:'Herramientas', icon:Wrench },
    { to:'/mano-obra', label:'Mano de obra', icon:HardHat },
    { to:'/proveedores', label:'Proveedores', icon:Truck },
    { to:'/categorias', label:'Categorías', icon:Tags },
  ]},
  { id:'tarifarios', label:'Tarifarios', icon:Calculator, children:[
    { to:'/tarifarios?tab=matrix', label:'Mantenimiento preventivo', tab:'matrix' },
    { to:'/tarifarios?tab=labor', label:'Mano de obra', tab:'labor' },
    { to:'/tarifarios?tab=tools', label:'Herramientas', tab:'tools' },
    { to:'/tarifarios?tab=consumables', label:'Consumibles', tab:'consumables' },
    { to:'/tarifarios?tab=services', label:'Servicios externos', tab:'services' },
  ]},
  { id:'admin', label:'Administración', icon:Settings, children:[
    { to:'/configuracion', label:'Configuración', icon:Settings },
  ]},
]

function pathActive(pathname:string, search:string, child:MenuChild) {
  const [childPath] = child.to.split('?')
  if (pathname !== childPath) return false
  if (!child.tab) return true
  const currentTab = new URLSearchParams(search).get('tab') || 'matrix'
  return currentTab === child.tab
}

export default function Layout() {
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>(getCloudStatus())
  useEffect(() => subscribeCloudStatus(setCloudStatus), [])
  const location = useLocation()
  const currentGroupIds = useMemo(() => menuGroups.filter(g =>
    g.to === location.pathname || g.children?.some(c => pathActive(location.pathname, location.search, c))
  ).map(g=>g.id), [location.pathname, location.search])
  const [expanded, setExpanded] = useState<Record<string,boolean>>({comercial:true,catalogo:true,tarifarios:true,admin:true})

  async function handleSignOut() {
    setSigningOut(true)
    try { await signOutUser(); window.location.assign('/') } finally { setSigningOut(false) }
  }

  function toggleGroup(id:string) { setExpanded(v=>({...v,[id]:!v[id]})) }

  return <div className="min-h-screen bg-slate-50">
    <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
      <div className="flex items-center gap-3"><button onClick={()=>setOpen(!open)} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Menú">{open?<X size={22}/>:<Menu size={22}/>}</button><div><div className="text-xs font-black tracking-[.18em] text-sky-600">IGNIS</div><div className="text-sm font-semibold">Cotizador técnico</div></div></div>
      <button onClick={handleSignOut} disabled={signingOut} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"><LogOut size={15}/>{signingOut?'Saliendo…':'Salir'}</button>
    </header>

    <aside className={`fixed inset-y-0 left-0 z-30 flex w-72 flex-col bg-slate-950 text-white transition-transform lg:translate-x-0 ${open?'translate-x-0':'-translate-x-full'}`}>
      <div className="border-b border-slate-800 px-6 py-6">
        <div className="text-xs font-semibold tracking-[0.25em] text-sky-400">IGNIS / INGENIERÍA</div>
        <div className="mt-2 text-xl font-black">Cotizador Técnico</div>
        <div className="mt-1 text-xs text-slate-400">V1.0 · Backend Supabase</div>
      </div>

      <nav className="flex-1 overflow-y-auto p-4">
        <div className="mb-2 px-3 text-[10px] font-black uppercase tracking-[.18em] text-slate-500">Navegación</div>
        <div className="space-y-1.5">
          {menuGroups.map(group => {
            const Icon = group.icon
            const hasChildren = Boolean(group.children?.length)
            const groupActive = currentGroupIds.includes(group.id)
            if (!hasChildren && group.to) return <NavLink key={group.id} to={group.to} onClick={()=>setOpen(false)} className={({isActive})=>`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${isActive?'bg-sky-500 text-white shadow-sm':'text-slate-300 hover:bg-slate-900 hover:text-white'}`}><Icon size={18}/>{group.label}</NavLink>
            return <div key={group.id} className={`rounded-xl ${groupActive?'bg-slate-900/70':''}`}>
              <button type="button" onClick={()=>toggleGroup(group.id)} className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${groupActive?'text-white':'text-slate-300 hover:bg-slate-900 hover:text-white'}`}>
                <Icon size={18}/><span className="flex-1">{group.label}</span>{expanded[group.id]?<ChevronDown size={16}/>:<ChevronRight size={16}/>} 
              </button>
              {expanded[group.id]&&<div className="mb-2 ml-5 border-l border-slate-800 pl-3 pr-2">
                {group.children!.map(child => {
                  const ChildIcon = child.icon
                  const active = pathActive(location.pathname, location.search, child)
                  return <NavLink key={child.to} to={child.to} onClick={()=>setOpen(false)} className={`my-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition ${active?'bg-sky-500/15 text-sky-300 ring-1 ring-inset ring-sky-500/30':'text-slate-400 hover:bg-slate-900 hover:text-white'}`}>
                    {ChildIcon?<ChildIcon size={15}/>:<span className={`h-1.5 w-1.5 rounded-full ${active?'bg-sky-400':'bg-slate-600'}`}/>}<span className="flex-1">{child.label}</span>{active&&<ChevronRight size={13}/>} 
                  </NavLink>
                })}
              </div>}
            </div>
          })}
        </div>
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-slate-900 px-3 py-3"><span className={`grid h-9 w-9 place-items-center rounded-lg ${cloudStatus==='connected'?'bg-emerald-500/15 text-emerald-400':'bg-amber-500/15 text-amber-300'}`}><Database size={18}/></span><div className="min-w-0"><div className="text-xs font-bold text-white">{cloudStatus==='connected'?'Supabase conectado':cloudStatus==='syncing'?'Sincronizando datos':'Modo local temporal'}</div><div className="truncate text-[10px] text-slate-500">Base PostgreSQL · sesión protegida</div></div></div>
        <button onClick={handleSignOut} disabled={signingOut} className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-300 transition hover:bg-rose-500/20 hover:text-white"><LogOut size={17}/>{signingOut?'Cerrando sesión…':'Salir del sistema'}</button>
      </div>
    </aside>

    {open&&<button className="fixed inset-0 z-20 bg-black/30 lg:hidden" onClick={()=>setOpen(false)} aria-label="Cerrar menú"/>}

    <main className="pt-16 lg:ml-72 lg:pt-0">
      <div className="hidden h-16 items-center justify-between border-b border-slate-200 bg-white px-6 lg:flex">
        <div className="flex items-center gap-2 text-sm text-slate-500"><LogIn size={16} className="text-emerald-500"/><span>Entrada autorizada</span><span className="text-slate-300">•</span><b className="text-slate-700">Sesión activa</b><span className="text-slate-300">•</span><span className={cloudStatus==='connected'?'font-semibold text-emerald-600':'font-semibold text-amber-600'}>{cloudStatus==='connected'?'BD sincronizada':'BD sin conexión'}</span></div>
        <button onClick={handleSignOut} disabled={signingOut} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2 text-sm font-bold text-rose-600 transition hover:bg-rose-50"><LogOut size={16}/>{signingOut?'Saliendo…':'Salida / Cerrar sesión'}</button>
      </div>
      <Outlet/>
    </main>
  </div>
}
