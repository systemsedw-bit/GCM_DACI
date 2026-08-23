import type { LaborProfile, Material, Supplier, Tool } from '../types/catalog'
import { notifyLiveDataChange } from './liveData'
import { schedulePushLocalKey } from './serverState'

const KEYS = {
  materials: 'cotizador_v03_materials',
  tools: 'cotizador_v03_tools',
  labor: 'cotizador_v03_labor',
  suppliers: 'cotizador_v03_suppliers',
}

const now = () => new Date().toISOString()

const supplierSeed: Supplier[] = []

const materialSeed: Material[] = []

const toolSeed: Tool[] = []

const laborSeed: LaborProfile[] = []

function load<T>(key: string, seed: T[]): T[] {
  const raw = localStorage.getItem(key)
  if (!raw) { localStorage.setItem(key, JSON.stringify(seed)); schedulePushLocalKey(key); return seed }
  try { return JSON.parse(raw) as T[] } catch { return seed }
}
function save<T>(key: string, items: T[]) { localStorage.setItem(key, JSON.stringify(items)); schedulePushLocalKey(key) }

export const loadMaterials = () => load(KEYS.materials, materialSeed)
export const saveMaterials = (items: Material[]) => { save(KEYS.materials, items); notifyLiveDataChange('materials', 'Materiales actualizados') }
export const loadTools = () => { const rows=load(KEYS.tools, toolSeed).map(x=>({...x, category:x.category==='Acceso'?'Acceso en altura':x.category})); save(KEYS.tools,rows); return rows }
export const saveTools = (items: Tool[]) => { save(KEYS.tools, items); notifyLiveDataChange('tools', 'Herramientas actualizadas') }
export const loadLabor = () => { const rows=load(KEYS.labor, laborSeed).map(x=>({...x, category:(x as LaborProfile & {category?:string}).category || (x.profile.toLowerCase().includes('supervisor')?'Supervisión':x.profile.toLowerCase().includes('prevencion')?'Seguridad y salud':'Técnico')})); save(KEYS.labor,rows); return rows }
export const saveLabor = (items: LaborProfile[]) => { save(KEYS.labor, items); notifyLiveDataChange('labor', 'Mano de obra actualizada') }
export const loadSuppliers = () => load(KEYS.suppliers, supplierSeed)
export const saveSuppliers = (items: Supplier[]) => { save(KEYS.suppliers, items); notifyLiveDataChange('suppliers', 'Proveedores actualizados') }

export function nextScopedCode(prefix: string, items: Array<{code:string}>, system: string) {
  const p = prefix.trim().toUpperCase(); const sys = system.trim().toUpperCase()
  const pattern = new RegExp(`^${p}-${sys}-(\\d+)$`, 'i')
  const max = items.reduce((acc, item) => { const match = item.code.match(pattern); return match ? Math.max(acc, Number(match[1])) : acc }, 0)
  return `${p}-${sys}-${String(max + 1).padStart(4, '0')}`
}

export function nextSupplierCode(items: Array<{code:string}>) {
  const pattern = /^PRV-(\d+)$/i
  const max = items.reduce((acc, item) => { const match = item.code.match(pattern); return match ? Math.max(acc, Number(match[1])) : acc }, 0)
  return `PRV-${String(max + 1).padStart(4, '0')}`
}
