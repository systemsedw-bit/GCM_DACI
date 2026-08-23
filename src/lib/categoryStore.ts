import type { Category, ResourceType } from '../types/catalog'
import { schedulePushLocalKey } from './serverState'

const KEY = 'cotizador_v04_categories'
const now = () => new Date().toISOString()

function make(system:string, resourceType:ResourceType, name:string, description=''): Category {
  return { id: crypto.randomUUID(), system, resourceType, name, description, status:'Activo', createdAt:now(), updatedAt:now(), usedInResources:0 }
}

const seed: Category[] = [
  // DACI · Equipos
  make('DACI','Equipo','Paneles de control','Paneles principales y controladores del sistema.'),
  make('DACI','Equipo','Detección','Detectores puntuales automáticos.'),
  make('DACI','Equipo','Iniciación manual','Estaciones manuales y dispositivos de activación.'),
  make('DACI','Equipo','Notificación','Sirenas, estrobos y dispositivos audiovisuales.'),
  make('DACI','Equipo','Módulos e interfaces','Módulos de monitoreo, control, relés e interfaces.'),
  make('DACI','Equipo','Fuentes de alimentación','Fuentes auxiliares, NAC y extensores.'),
  make('DACI','Equipo','Comunicación / anunciación','Anunciadores y equipos de comunicación.'),
  make('DACI','Equipo','Detección especial','Fotobeam, flama, aspiración y tecnologías especiales.'),
  make('DACI','Equipo','Accesorios','Bases, aisladores y accesorios propios de equipos.'),
  make('DACI','Equipo','Otros','Equipos no clasificados en otra categoría.'),
  // DACI · Materiales
  make('DACI','Material','Cableado'), make('DACI','Material','Canalización'), make('DACI','Material','Cajas y gabinetes'),
  make('DACI','Material','Accesorios de canalización'), make('DACI','Material','Consumibles'), make('DACI','Material','Fijación'),
  make('DACI','Material','Eléctricos'), make('DACI','Material','Rotulado'), make('DACI','Material','Mantenimiento'), make('DACI','Material','Otros'),
  // DACI · Herramientas
  make('DACI','Herramienta','Medición'), make('DACI','Herramienta','Pruebas'), make('DACI','Herramienta','Instalación'),
  make('DACI','Herramienta','Acceso en altura'), make('DACI','Herramienta','Programación'), make('DACI','Herramienta','Herramientas manuales'),
  make('DACI','Herramienta','Seguridad'), make('DACI','Herramienta','Otros'),
  // DACI · Mano de obra
  make('DACI','Mano de obra','Técnico'), make('DACI','Mano de obra','Supervisión'), make('DACI','Mano de obra','Ingeniería'),
  make('DACI','Mano de obra','Seguridad y salud'), make('DACI','Mano de obra','Programación'), make('DACI','Mano de obra','Apoyo'),
  // Categorías base para otros sistemas. Se amplían desde el maestro.
  ...['ACI','BCI','CCTV'].flatMap(system => [
    make(system,'Equipo','Principal'), make(system,'Equipo','Auxiliar'), make(system,'Equipo','Accesorios'), make(system,'Equipo','Otros'),
    make(system,'Material','Instalación'), make(system,'Material','Consumibles'), make(system,'Material','Accesorios'), make(system,'Material','Otros'),
    make(system,'Herramienta','Medición'), make(system,'Herramienta','Instalación'), make(system,'Herramienta','Acceso en altura'), make(system,'Herramienta','Otros'),
    make(system,'Mano de obra','Técnico'), make(system,'Mano de obra','Supervisión'), make(system,'Mano de obra','Ingeniería'), make(system,'Mano de obra','Seguridad y salud'),
  ]),
]

export function loadCategories(): Category[] {
  const raw = localStorage.getItem(KEY)
  if (!raw) { localStorage.setItem(KEY, JSON.stringify(seed)); schedulePushLocalKey(KEY); return seed }
  try { return JSON.parse(raw) as Category[] } catch { return seed }
}
export function saveCategories(items: Category[]) { localStorage.setItem(KEY, JSON.stringify(items)); schedulePushLocalKey(KEY) }
export function activeCategories(system:string, resourceType:ResourceType) {
  return loadCategories().filter(c => c.system === system && c.resourceType === resourceType && c.status === 'Activo').sort((a,b)=>a.name.localeCompare(b.name))
}
export function categoryInUse(name:string, system:string, resourceType:ResourceType): boolean {
  const key = name.trim().toLowerCase()
  const read = (storageKey:string) => { try { return JSON.parse(localStorage.getItem(storageKey) || '[]') as Array<{system?:string;category?:string}> } catch { return [] } }
  const map: Partial<Record<ResourceType,string>> = {
    'Equipo':'cotizador_v02_equipment', 'Material':'cotizador_v03_materials', 'Herramienta':'cotizador_v03_tools', 'Mano de obra':'cotizador_v03_labor'
  }
  const storageKey = map[resourceType]
  if (!storageKey) return false
  return read(storageKey).some(x => x.system === system && (x.category || '').trim().toLowerCase() === key)
}
