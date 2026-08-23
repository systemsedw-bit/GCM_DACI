import type { Equipment } from '../types/catalog'
import { notifyLiveDataChange } from './liveData'
import { schedulePushLocalKey } from './serverState'

const KEY = 'cotizador_v02_equipment'

const seed: Equipment[] = []

export function loadEquipment(): Equipment[] {
  const raw = localStorage.getItem(KEY)
  if (!raw) {
    localStorage.setItem(KEY, JSON.stringify(seed))
    schedulePushLocalKey(KEY)
    return seed
  }
  try {
    const items = JSON.parse(raw) as Equipment[]
    const migrated = items.map(x => ({...x, category: x.category === 'Panel' ? 'Paneles de control' : x.category === 'Iniciación' ? 'Iniciación manual' : x.category}))
    localStorage.setItem(KEY, JSON.stringify(migrated))
    return migrated
  } catch { return seed }
}

export function saveEquipment(items: Equipment[]) {
  localStorage.setItem(KEY, JSON.stringify(items))
  schedulePushLocalKey(KEY)
  notifyLiveDataChange('equipment', 'Equipos o precios actualizados')
}

export function nextEquipmentCode(items: Equipment[], system: string) {
  const sys = system.trim().toUpperCase()
  const pattern = new RegExp(`^EQ-${sys}-(\\d+)$`, 'i')
  const max = items.reduce((acc, item) => {
    const match = item.code.match(pattern)
    if (!match) return acc
    return Math.max(acc, Number(match[1]))
  }, 0)
  return `EQ-${sys}-${String(max + 1).padStart(4, '0')}`
}
