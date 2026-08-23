import { useEffect, useMemo, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { loadCategories, saveCategories } from '../lib/categoryStore'
import type { Category, ResourceType } from '../types/catalog'

type Props = {
  system: string
  resourceType: ResourceType
  value: string
  onChange: (value: string) => void
  required?: boolean
}

export default function CategorySelect({system, resourceType, value, onChange, required}: Props) {
  const [items, setItems] = useState<Category[]>(loadCategories)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')

  const options = useMemo(
    () => items.filter(c => c.system === system && c.resourceType === resourceType && c.status === 'Activo').sort((a,b)=>a.name.localeCompare(b.name)),
    [items, system, resourceType]
  )

  useEffect(() => {
    if (value && !options.some(c => c.name === value)) onChange('')
  }, [system, resourceType]) // eslint-disable-line react-hooks/exhaustive-deps

  function createCategory(e: React.FormEvent) {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    if (items.some(c => c.system === system && c.resourceType === resourceType && c.name.trim().toLowerCase() === clean.toLowerCase())) {
      setError('Ya existe una categoría con ese nombre para este sistema y tipo de recurso.')
      return
    }
    const now = new Date().toISOString()
    const item: Category = { id: crypto.randomUUID(), system, resourceType, name: clean, description: description.trim(), status:'Activo', createdAt:now, updatedAt:now, usedInResources:0 }
    const next = [item, ...items]
    saveCategories(next); setItems(next); onChange(clean)
    setName(''); setDescription(''); setError(''); setOpen(false)
  }

  return <>
    <div className="flex gap-2">
      <select className="input flex-1" required={required} value={value} onChange={e=>onChange(e.target.value)}>
        <option value="">Seleccionar categoría</option>
        {options.map(c=><option key={c.id} value={c.name}>{c.name}</option>)}
      </select>
      <button type="button" onClick={()=>setOpen(true)} title="Agregar nueva categoría" className="inline-flex w-11 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100"><Plus size={18}/></button>
    </div>
    {!options.length && <div className="mt-1 text-xs text-amber-700">No hay categorías activas para {system} · {resourceType}. Crea una con el botón +.</div>}
    {open && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4">
      <form onSubmit={createCategory} className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 p-5"><div><div className="text-xs font-bold text-sky-600">NUEVA CATEGORÍA</div><h3 className="mt-1 text-xl font-bold">{system} · {resourceType}</h3><p className="mt-1 text-sm text-slate-500">Se agregará al catálogo maestro y quedará disponible inmediatamente.</p></div><button type="button" onClick={()=>setOpen(false)} className="rounded-lg p-2 hover:bg-slate-100"><X size={20}/></button></div>
        <div className="space-y-4 p-5">
          <label className="block"><span className="mb-1.5 block text-sm font-semibold">Nombre *</span><input autoFocus required className="input" value={name} onChange={e=>{setName(e.target.value);setError('')}} placeholder="Ej.: Detección especial"/></label>
          <label className="block"><span className="mb-1.5 block text-sm font-semibold">Descripción</span><textarea className="input min-h-20" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Uso o alcance de esta categoría..."/></label>
          {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-200 p-5"><button type="button" onClick={()=>setOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2.5 font-semibold">Cancelar</button><button className="rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white hover:bg-sky-700">Guardar categoría</button></div>
      </form>
    </div>}
  </>
}
