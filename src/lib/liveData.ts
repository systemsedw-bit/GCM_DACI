export type LiveDataScope = 'equipment' | 'materials' | 'tools' | 'labor' | 'suppliers' | 'tariffs' | 'services' | 'all'

export interface LiveDataChange {
  scope: LiveDataScope
  at: string
  source?: string
}

const EVENT_NAME = 'cotizador:live-data-changed'
const WATCHED_KEYS = [
  'cotizador_v02_equipment',
  'cotizador_v03_materials',
  'cotizador_v03_tools',
  'cotizador_v03_labor',
  'cotizador_v03_suppliers',
  'cotizador_v072_preventive_tariffs',
  'cotizador_v072_external_service_rates',
  'cotizador_v081_tariff_revision',
]

export function notifyLiveDataChange(scope: LiveDataScope, source?: string) {
  if (typeof window === 'undefined') return
  const detail: LiveDataChange = { scope, at: new Date().toISOString(), source }
  window.dispatchEvent(new CustomEvent<LiveDataChange>(EVENT_NAME, { detail }))
}

export function subscribeLiveDataChanges(callback: (change: LiveDataChange) => void) {
  if (typeof window === 'undefined') return () => undefined

  const customHandler = (event: Event) => {
    const detail = (event as CustomEvent<LiveDataChange>).detail
    callback(detail || { scope: 'all', at: new Date().toISOString() })
  }
  const storageHandler = (event: StorageEvent) => {
    if (!event.key || !WATCHED_KEYS.includes(event.key)) return
    callback({ scope: 'all', at: new Date().toISOString(), source: 'Cambio detectado en otra pestaña' })
  }

  window.addEventListener(EVENT_NAME, customHandler)
  window.addEventListener('storage', storageHandler)
  return () => {
    window.removeEventListener(EVENT_NAME, customHandler)
    window.removeEventListener('storage', storageHandler)
  }
}
