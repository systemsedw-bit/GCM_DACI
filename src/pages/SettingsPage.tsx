import { useEffect, useState } from 'react'
import { CheckCircle2, Database, FileText, Layers3, ShieldCheck, UserCog, WalletCards } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { getCloudStatus, subscribeCloudStatus, type CloudStatus } from '../lib/serverState'

type AppRole = 'ADMIN'|'COTIZADOR'|'SUPERVISOR'|'TECNICO'|'GERENCIA'
type UserProfile = { id:string; email:string|null; full_name:string|null; role:AppRole; is_active:boolean; created_at:string }
const roles: AppRole[] = ['ADMIN','COTIZADOR','SUPERVISOR','TECNICO','GERENCIA']

export default function SettingsPage(){
  const [cloud,setCloud]=useState<CloudStatus>(getCloudStatus())
  const [me,setMe]=useState<UserProfile|null>(null)
  const [users,setUsers]=useState<UserProfile[]>([])
  const [saving,setSaving]=useState('')
  const [notice,setNotice]=useState('')

  useEffect(()=>subscribeCloudStatus(setCloud),[])
  useEffect(()=>{void loadUsers()},[])

  async function loadUsers(){
    if(!supabase)return
    const {data:{user}}=await supabase.auth.getUser()
    if(!user)return
    const {data:mine}=await supabase.from('user_profiles').select('id,email,full_name,role,is_active,created_at').eq('id',user.id).maybeSingle()
    setMe(mine as UserProfile|null)
    if(mine?.role==='ADMIN'){
      const {data}=await supabase.from('user_profiles').select('id,email,full_name,role,is_active,created_at').order('created_at',{ascending:true})
      setUsers((data||[]) as UserProfile[])
    }
  }

  async function patchUser(id:string, patch:Partial<Pick<UserProfile,'role'|'is_active'>>){
    if(!supabase)return
    setSaving(id);setNotice('')
    const {error}=await supabase.from('user_profiles').update(patch).eq('id',id)
    if(error)setNotice(`No se pudo actualizar el usuario: ${error.message}`)
    else{setNotice('Usuario actualizado correctamente.');await loadUsers()}
    setSaving('')
  }

  const cards=[
    {label:'Sistemas',value:'4',detail:'DACI · ACI · BCI · CCTV',icon:Layers3},
    {label:'Monedas',value:'2',detail:'Soles (PEN) · Dólares (USD)',icon:WalletCards},
    {label:'Base de datos',value:cloud==='connected'?'Conectada':'Revisar',detail:'Supabase · PostgreSQL · Realtime',icon:Database},
    {label:'Documento comercial',value:'Plantilla GCM',detail:'Salida PDF para cliente',icon:FileText},
  ]
  return <div>
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4"><div><div className="text-xs font-bold uppercase tracking-[.2em] text-sky-600">Administración</div><h1 className="mt-2 text-3xl font-black text-slate-950">Configuración general</h1><p className="mt-2 max-w-3xl text-sm text-slate-500">Parámetros principales, seguridad y usuarios habilitados para la operación de IGNIS.</p></div><div className={`rounded-xl border px-4 py-3 text-sm ${cloud==='connected'?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-amber-200 bg-amber-50 text-amber-800'}`}><ShieldCheck className="mr-2 inline" size={18}/>{cloud==='connected'?'Supabase operativo':'Verificar sincronización'}</div></div>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{cards.map(({label,value,detail,icon:Icon})=><div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-sm font-bold text-slate-500">{label}</span><Icon size={18} className="text-sky-600"/></div><div className="mt-3 text-2xl font-black text-slate-950">{value}</div><div className="mt-2 text-xs text-slate-500">{detail}</div></div>)}</div>
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="text-xs font-bold uppercase tracking-[.16em] text-sky-600">Cotización</div><h2 className="mt-2 text-xl font-black text-slate-950">Parámetros comerciales</h2><div className="mt-5 grid gap-3 text-sm text-slate-600"><div><b>Monedas:</b> S/ y US$</div><div><b>Tipos de servicio:</b> Preventivo, Correctivo, Proyecto y Otros</div><div><b>Códigos:</b> generación automática con respaldo en PostgreSQL</div><div><b>Borradores:</b> autoguardado centralizado y recuperación</div></div></section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="text-xs font-bold uppercase tracking-[.16em] text-sky-600">Seguridad y trazabilidad</div><h2 className="mt-2 text-xl font-black text-slate-950">Control de información</h2><div className="mt-5 grid gap-3 text-sm text-slate-600"><div><b>RLS:</b> políticas por usuario y rol</div><div><b>Realtime:</b> actualización de catálogos y tarifarios</div><div><b>PDF:</b> bucket privado para documentos emitidos</div><div><b>Acceso:</b> Supabase Auth por Google o correo</div></div></section>
    </div>

    {me?.role==='ADMIN'&&<section className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5"><div><div className="flex items-center gap-2 text-xs font-black uppercase tracking-[.16em] text-sky-600"><UserCog size={17}/>Usuarios y permisos</div><h2 className="mt-1 text-xl font-black text-slate-950">Control de acceso</h2><p className="mt-1 text-sm text-slate-500">Los usuarios nuevos quedan pendientes hasta que el administrador los active.</p></div><button onClick={()=>void loadUsers()} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold">Actualizar lista</button></div>
      {notice&&<div className="mx-5 mt-4 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">{notice}</div>}
      <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Usuario</th><th className="px-5 py-3">Rol</th><th className="px-5 py-3">Estado</th><th className="px-5 py-3">Acción</th></tr></thead><tbody className="divide-y divide-slate-100">{users.map(u=><tr key={u.id}><td className="px-5 py-4"><div className="font-bold text-slate-900">{u.full_name||'Usuario'}</div><div className="text-xs text-slate-500">{u.email||'Sin correo'}</div></td><td className="px-5 py-4"><select className="rounded-lg border border-slate-300 px-3 py-2" value={u.role} disabled={saving===u.id} onChange={e=>void patchUser(u.id,{role:e.target.value as AppRole})}>{roles.map(r=><option key={r}>{r}</option>)}</select></td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${u.is_active?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-700'}`}>{u.is_active?'Activo':'Pendiente'}</span></td><td className="px-5 py-4"><button disabled={saving===u.id||u.id===me.id} onClick={()=>void patchUser(u.id,{is_active:!u.is_active})} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold disabled:opacity-40">{u.is_active?'Desactivar':'Activar'}</button></td></tr>)}</tbody></table></div>
    </section>}
  </div>
}
