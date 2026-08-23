import { useMemo, useState } from 'react'
import { Copy, DollarSign, Edit3, MoreHorizontal, Plus, Search, ToggleLeft, Trash2, X } from 'lucide-react'
import { loadEquipment, nextEquipmentCode, saveEquipment } from '../lib/equipmentStore'
import type { Currency, Equipment } from '../types/catalog'
import CategorySelect from '../components/CategorySelect'
import { schedulePushLocalKey } from '../lib/serverState'

const PRICE_HISTORY_KEY = 'cotizador_v071_equipment_price_history'

type EquipmentPriceHistory = {
  id: string
  equipmentId: string
  code: string
  currency: Currency
  cost: number
  referencePrice: number
  supplier: string
  validFrom: string
  source: string
  note: string
  createdAt: string
}

function loadPriceHistory(): EquipmentPriceHistory[] {
  try { return JSON.parse(localStorage.getItem(PRICE_HISTORY_KEY) || '[]') as EquipmentPriceHistory[] }
  catch { return [] }
}

function savePriceHistory(items: EquipmentPriceHistory[]) {
  localStorage.setItem(PRICE_HISTORY_KEY, JSON.stringify(items.slice(0, 1000)))
  schedulePushLocalKey(PRICE_HISTORY_KEY)
}

const emptyForm = (): Omit<Equipment,'id'|'createdAt'|'updatedAt'|'usedInQuotes'> => ({
  code: '', system: 'DACI', category: '', name: '', brand: '', model: '', unit: 'und', supplier: '', currency: 'PEN',
  cost: 0, referencePrice: 0, description: '', notes: '', status: 'Activo',
})

const today = () => new Date().toISOString().slice(0, 10)
const money = (value:number, currency:Currency) => new Intl.NumberFormat('es-PE',{style:'currency',currency,maximumFractionDigits:2}).format(value || 0)
const dateLabel = (value:string) => new Intl.DateTimeFormat('es-PE',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(value))

export default function EquipmentPage() {
  const [items, setItems] = useState<Equipment[]>(loadEquipment)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('Todos')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<Equipment | null>(null)
  const [form, setForm] = useState(emptyForm())
  const [menuId, setMenuId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  const [priceItem, setPriceItem] = useState<Equipment | null>(null)
  const [priceHistory, setPriceHistory] = useState<EquipmentPriceHistory[]>(loadPriceHistory)
  const [priceForm, setPriceForm] = useState({currency:'PEN' as Currency, supplier:'', cost:0, referencePrice:0, validFrom:today(), source:'', note:''})

  const filtered = useMemo(() => items.filter(x => {
    const q = query.toLowerCase().trim()
    const text = `${x.code} ${x.name} ${x.brand} ${x.model} ${x.category}`.toLowerCase()
    return (!q || text.includes(q)) && (status === 'Todos' || x.status === status)
  }), [items, query, status])

  function persist(next: Equipment[]) { setItems(next); saveEquipment(next) }
  function persistPriceHistory(next: EquipmentPriceHistory[]) { setPriceHistory(next); savePriceHistory(next) }

  function appendPriceHistory(item: Equipment, meta?: Partial<Pick<EquipmentPriceHistory,'validFrom'|'source'|'note'>>) {
    const entry: EquipmentPriceHistory = {
      id: crypto.randomUUID(), equipmentId: item.id, code: item.code, currency: item.currency,
      cost: Number(item.cost)||0, referencePrice: Number(item.referencePrice)||0, supplier: item.supplier || '',
      validFrom: meta?.validFrom || today(), source: meta?.source || '', note: meta?.note || '', createdAt: new Date().toISOString(),
    }
    persistPriceHistory([entry, ...priceHistory])
  }

  function openNew() { setEditing(null); setForm(emptyForm()); setModal(true) }
  function openEdit(item: Equipment) {
    setEditing(item)
    const {id: _id, createdAt: _createdAt, updatedAt: _updatedAt, usedInQuotes: _usedInQuotes, ...data} = item
    setForm(data)
    setModal(true); setMenuId(null)
  }
  function openPrice(item: Equipment) {
    setPriceItem(item)
    setPriceForm({currency:item.currency, supplier:item.supplier || '', cost:Number(item.cost)||0, referencePrice:Number(item.referencePrice)||0, validFrom:today(), source:'', note:''})
    setMenuId(null)
  }
  function duplicate(item: Equipment) {
    const now = new Date().toISOString()
    const copy: Equipment = {...item, id: crypto.randomUUID(), code: nextEquipmentCode(items, item.system), name: `${item.name} (copia)`, usedInQuotes: 0, createdAt: now, updatedAt: now}
    persist([copy, ...items]); setMenuId(null); setNotice('Equipo duplicado correctamente.')
  }
  function toggle(item: Equipment) {
    persist(items.map(x => x.id === item.id ? {...x, status: x.status === 'Activo' ? 'Inactivo' : 'Activo', updatedAt: new Date().toISOString()} : x))
    setMenuId(null)
  }
  function remove(item: Equipment) {
    if (item.usedInQuotes > 0) { setNotice('Este equipo ya tiene historial. Por trazabilidad no puede eliminarse; puedes desactivarlo.'); setMenuId(null); return }
    if (confirm(`¿Eliminar definitivamente "${item.name}"?`)) persist(items.filter(x => x.id !== item.id))
    setMenuId(null)
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    const now = new Date().toISOString()
    if (!form.name.trim() || !form.category.trim() || !form.brand.trim() || !form.model.trim() || !form.unit.trim()) {
      setNotice('Para guardar un equipo debes completar Categoría, Nombre, Marca, Modelo y Unidad.')
      return
    }
    if (editing) {
      const changedPrice = Number(editing.cost)!==Number(form.cost) || Number(editing.referencePrice)!==Number(form.referencePrice) || editing.currency!==form.currency || editing.supplier!==form.supplier
      const updated: Equipment = {...editing, ...form, code: editing.code, updatedAt: now}
      persist(items.map(x => x.id === editing.id ? updated : x))
      if (changedPrice) appendPriceHistory(updated,{source:'Edición de ficha'})
    } else {
      const created: Equipment = {...form, code: nextEquipmentCode(items, form.system), id: crypto.randomUUID(), createdAt: now, updatedAt: now, usedInQuotes: 0}
      persist([created, ...items])
      if (created.cost > 0 || created.referencePrice > 0) appendPriceHistory(created,{source:'Alta de equipo'})
    }
    setModal(false); setNotice(editing ? 'Equipo actualizado correctamente.' : 'Equipo creado correctamente.')
  }

  function submitPrice(e: React.FormEvent) {
    e.preventDefault()
    if (!priceItem) return
    if (!Number.isFinite(priceForm.cost) || priceForm.cost < 0) { setNotice('Ingresa un costo unitario válido.'); return }
    const updated: Equipment = {
      ...priceItem,
      currency: priceForm.currency,
      supplier: priceForm.supplier,
      cost: Number(priceForm.cost)||0,
      referencePrice: Number(priceForm.referencePrice)||0,
      updatedAt: new Date(`${priceForm.validFrom || today()}T12:00:00`).toISOString(),
    }
    persist(items.map(x => x.id===updated.id ? updated : x))
    appendPriceHistory(updated,{validFrom:priceForm.validFrom,source:priceForm.source,note:priceForm.note})
    setPriceItem(null)
    setNotice('Precio actualizado correctamente. Las nuevas cotizaciones usarán este costo.')
  }

  function priceBadge(item: Equipment) {
    if (!(Number(item.cost)>0)) return <span className="rounded-full bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700">Sin precio</span>
    const age = Math.max(0,Math.floor((Date.now()-new Date(item.updatedAt).getTime())/86400000))
    if (age<=30) return <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">Vigente</span>
    if (age<=60) return <span className="rounded-full bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-700">Revisar</span>
    return <span className="rounded-full bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700">Desactualizado</span>
  }

  return (
    <div className="mx-auto max-w-[1500px] p-5 md:p-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div><div className="text-sm font-semibold text-sky-600">CATÁLOGO MAESTRO</div><h1 className="mt-1 text-3xl font-bold">Equipos</h1><p className="mt-2 text-slate-500">Código automático, precios, edición y trazabilidad del catálogo.</p></div>
        <button onClick={openNew} className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 font-semibold text-white shadow-sm hover:bg-sky-700"><Plus size={18}/>Nuevo equipo</button>
      </div>

      {notice && <div className="mt-5 flex items-start justify-between rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900"><span>{notice}</span><button onClick={()=>setNotice('')}><X size={16}/></button></div>}

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 md:flex-row">
          <label className="relative flex-1"><Search size={18} className="absolute left-3 top-3 text-slate-400"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por código, equipo, marca, modelo..." className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 outline-none focus:border-sky-500"/></label>
          <select value={status} onChange={e=>setStatus(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2.5"><option>Todos</option><option>Activo</option><option>Inactivo</option></select>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Código</th><th className="px-4 py-3">Equipo</th><th className="px-4 py-3">Sistema</th><th className="px-4 py-3">Marca / Modelo</th><th className="px-4 py-3">Unidad</th><th className="px-4 py-3">Costo actual</th><th className="px-4 py-3">Precio ref.</th><th className="px-4 py-3">Actualizado</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3"></th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(item => <tr key={item.id} className="hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-4 font-mono text-xs">{item.code}</td>
                <td className="px-4 py-4"><div className="font-semibold">{item.name}</div><div className="text-xs text-slate-400">{item.category}</div></td>
                <td className="px-4 py-4">{item.system}</td>
                <td className="px-4 py-4">{item.brand || '—'} {item.model ? `· ${item.model}` : ''}</td>
                <td className="px-4 py-4">{item.unit || '—'}</td>
                <td className="whitespace-nowrap px-4 py-4"><div className="font-bold">{money(item.cost,item.currency)}</div><div className="mt-1">{priceBadge(item)}</div></td>
                <td className="whitespace-nowrap px-4 py-4">{money(item.referencePrice,item.currency)}</td>
                <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">{dateLabel(item.updatedAt)}</td>
                <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.status==='Activo'?'bg-emerald-50 text-emerald-700':'bg-slate-100 text-slate-600'}`}>{item.status}</span></td>
                <td className="relative px-4 py-4 text-right"><button onClick={()=>setMenuId(menuId===item.id?null:item.id)} className="rounded-lg p-2 hover:bg-slate-100"><MoreHorizontal size={18}/></button>{menuId===item.id&&<div className="absolute right-5 top-12 z-10 w-48 rounded-xl border border-slate-200 bg-white p-1 text-left shadow-xl"><button onClick={()=>openPrice(item)} className="flex w-full gap-2 rounded-lg px-3 py-2 font-semibold text-sky-700 hover:bg-sky-50"><DollarSign size={16}/>Precios</button><button onClick={()=>openEdit(item)} className="flex w-full gap-2 rounded-lg px-3 py-2 hover:bg-slate-50"><Edit3 size={16}/>Editar</button><button onClick={()=>duplicate(item)} className="flex w-full gap-2 rounded-lg px-3 py-2 hover:bg-slate-50"><Copy size={16}/>Duplicar</button><button onClick={()=>toggle(item)} className="flex w-full gap-2 rounded-lg px-3 py-2 hover:bg-slate-50"><ToggleLeft size={16}/>{item.status==='Activo'?'Desactivar':'Reactivar'}</button><button onClick={()=>remove(item)} className="flex w-full gap-2 rounded-lg px-3 py-2 text-red-600 hover:bg-red-50"><Trash2 size={16}/>Eliminar</button></div>}</td>
              </tr>)}
              {filtered.length===0 && <tr><td colSpan={10} className="px-4 py-12 text-center text-slate-400">No se encontraron equipos.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {modal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><form onSubmit={submit} className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-slate-200 p-5"><div><div className="text-xs font-bold text-sky-600">CATÁLOGO DE EQUIPOS</div><h2 className="text-xl font-bold">{editing?'Editar equipo':'Nuevo equipo'}</h2></div><button type="button" onClick={()=>setModal(false)} className="rounded-lg p-2 hover:bg-slate-100"><X/></button></div><div className="grid gap-4 p-5 md:grid-cols-2">
        <Field label="Código"><div className="input bg-slate-50 font-mono text-sm text-slate-600">{editing ? editing.code : `${nextEquipmentCode(items, form.system)} · se asignará al guardar`}</div></Field>
        <Field label="Sistema *"><select value={form.system} onChange={e=>setForm({...form,system:e.target.value,category:''})} className="input"><option>DACI</option><option>ACI</option><option>BCI</option><option>CCTV</option></select></Field>
        <Field label="Categoría *"><CategorySelect system={form.system} resourceType="Equipo" value={form.category} onChange={category=>setForm({...form,category})} required/></Field>
        <Field label="Nombre *"><input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="input" placeholder="Detector de humo"/></Field>
        <Field label="Marca *"><input required value={form.brand} onChange={e=>setForm({...form,brand:e.target.value})} className="input" placeholder="Simplex"/></Field>
        <Field label="Modelo *"><input required value={form.model} onChange={e=>setForm({...form,model:e.target.value})} className="input" placeholder="4098-9714"/></Field>
        <Field label="Unidad *"><input required value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})} className="input" placeholder="und"/></Field>
        <Field label="Proveedor"><input value={form.supplier} onChange={e=>setForm({...form,supplier:e.target.value})} className="input"/></Field>
        <Field label="Moneda"><select value={form.currency} onChange={e=>setForm({...form,currency:e.target.value as Currency})} className="input"><option value="PEN">Soles (PEN / S/)</option><option value="USD">Dólares (USD / US$)</option></select></Field>
        <Field label="Costo unitario"><input type="number" min="0" step="0.01" value={form.cost} onChange={e=>setForm({...form,cost:Number(e.target.value)})} className="input"/></Field>
        <Field label="Precio referencial"><input type="number" min="0" step="0.01" value={form.referencePrice} onChange={e=>setForm({...form,referencePrice:Number(e.target.value)})} className="input"/></Field>
        <Field label="Estado"><select value={form.status} onChange={e=>setForm({...form,status:e.target.value as 'Activo'|'Inactivo'})} className="input"><option>Activo</option><option>Inactivo</option></select></Field>
        <div className="md:col-span-2"><Field label="Descripción"><textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})} className="input min-h-20"/></Field></div>
        <div className="md:col-span-2"><Field label="Observaciones"><textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} className="input min-h-20"/></Field></div>
      </div><div className="flex justify-end gap-3 border-t border-slate-200 p-5"><button type="button" onClick={()=>setModal(false)} className="rounded-xl border border-slate-300 px-4 py-2.5 font-semibold">Cancelar</button><button type="submit" className="rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white hover:bg-sky-700">{editing?'Guardar cambios':'Guardar equipo'}</button></div></form></div>}

      {priceItem && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4"><form onSubmit={submitPrice} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 p-5"><div><div className="text-xs font-bold text-sky-600">PRECIOS DE EQUIPOS</div><h2 className="text-xl font-bold">Actualizar precio</h2><p className="mt-1 text-xs text-slate-500">El costo guardado será el que se jale a nuevas cotizaciones.</p></div><button type="button" onClick={()=>setPriceItem(null)} className="rounded-lg p-2 hover:bg-slate-100"><X/></button></div>
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <div className="md:col-span-2"><Field label="Equipo"><div className="input bg-slate-50 font-mono text-sm text-slate-600">{priceItem.code} · {priceItem.name} · {priceItem.brand} {priceItem.model}</div></Field></div>
          <Field label="Moneda *"><select value={priceForm.currency} onChange={e=>setPriceForm({...priceForm,currency:e.target.value as Currency})} className="input"><option value="PEN">Soles (PEN / S/)</option><option value="USD">Dólares (USD / US$)</option></select></Field>
          <Field label="Proveedor"><input value={priceForm.supplier} onChange={e=>setPriceForm({...priceForm,supplier:e.target.value})} className="input" placeholder="Proveedor / referencia"/></Field>
          <Field label="Costo unitario *"><input required type="number" min="0" step="0.01" value={priceForm.cost} onChange={e=>setPriceForm({...priceForm,cost:Number(e.target.value)})} className="input"/></Field>
          <Field label="Precio referencial"><input type="number" min="0" step="0.01" value={priceForm.referencePrice} onChange={e=>setPriceForm({...priceForm,referencePrice:Number(e.target.value)})} className="input"/></Field>
          <Field label="Fecha de actualización *"><input required type="date" value={priceForm.validFrom} onChange={e=>setPriceForm({...priceForm,validFrom:e.target.value})} className="input"/></Field>
          <Field label="Fuente / referencia"><input value={priceForm.source} onChange={e=>setPriceForm({...priceForm,source:e.target.value})} className="input" placeholder="Cotización proveedor, lista, correo..."/></Field>
          <div className="md:col-span-2"><Field label="Observación del precio"><textarea value={priceForm.note} onChange={e=>setPriceForm({...priceForm,note:e.target.value})} className="input min-h-16"/></Field></div>
          <div className="md:col-span-2"><Field label="Historial reciente"><div className="overflow-hidden rounded-xl border border-slate-200">{priceHistory.filter(x=>x.equipmentId===priceItem.id).slice(0,6).map(h=><div key={h.id} className="grid grid-cols-[95px_1fr_1fr] gap-3 border-b border-slate-100 px-3 py-2 text-xs last:border-b-0"><span>{h.validFrom}</span><b>{money(h.cost,h.currency)}</b><span className="text-slate-500">{h.source || 'Sin fuente'}</span></div>)}{!priceHistory.some(x=>x.equipmentId===priceItem.id)&&<div className="p-4 text-center text-sm text-slate-400">Aún no hay historial de precios.</div>}</div></Field></div>
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-200 p-5"><button type="button" onClick={()=>setPriceItem(null)} className="rounded-xl border border-slate-300 px-4 py-2.5 font-semibold">Cancelar</button><button type="submit" className="rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white hover:bg-sky-700">Guardar precio</button></div>
      </form></div>}

      <style>{`.input{width:100%;border:1px solid #cbd5e1;border-radius:.75rem;padding:.65rem .75rem;outline:none}.input:focus{border-color:#0ea5e9;box-shadow:0 0 0 3px rgba(14,165,233,.12)}`}</style>
    </div>
  )
}

function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>{children}</label> }
