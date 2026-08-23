import { notifyLiveDataChange } from './liveData'
export type ResetScope = 'OPERATIONS' | 'FULL_DEMO'

const KEYS = {
  quotes: 'cotizador_v02_quotes',
  followups: 'cotizador_v02_followups',
  drafts: 'cotizador_v06_quote_builder_drafts',
  clients: 'cotizador_v05_clients',
  sites: 'cotizador_v05_client_sites',
  contacts: 'cotizador_v05_client_contacts',
  equipment: 'cotizador_v02_equipment',
  equipmentPriceHistory: 'cotizador_v071_equipment_price_history',
  materials: 'cotizador_v03_materials',
  tools: 'cotizador_v03_tools',
  labor: 'cotizador_v03_labor',
  suppliers: 'cotizador_v03_suppliers',
  preventiveTariffs: 'cotizador_v072_preventive_tariffs',
  externalServices: 'cotizador_v072_external_service_rates',
  tariffRevision: 'cotizador_v081_tariff_revision',
  activeDraft: 'cotizador_v092_active_quote_draft',
}

const setEmpty = (key: string) => localStorage.setItem(key, '[]')

function normalizeUsageCounters() {
  const normalize = (key:string, counters:string[]) => {
    try {
      const rows = JSON.parse(localStorage.getItem(key) || '[]') as Record<string, unknown>[]
      const next = rows.map(row => {
        const copy = {...row}
        counters.forEach(c => { if (c in copy) copy[c] = 0 })
        return copy
      })
      localStorage.setItem(key, JSON.stringify(next))
    } catch { /* no-op */ }
  }
  normalize(KEYS.equipment, ['usedInQuotes'])
  normalize(KEYS.materials, ['usedInQuotes'])
  normalize(KEYS.tools, ['usedInQuotes'])
  normalize(KEYS.labor, ['usedInQuotes'])
  normalize(KEYS.preventiveTariffs, ['usedInQuotes'])
  normalize(KEYS.externalServices, ['usedInQuotes'])
}

export function resetTestData(scope: ResetScope) {
  ;[KEYS.quotes, KEYS.followups, KEYS.drafts, KEYS.clients, KEYS.sites, KEYS.contacts].forEach(setEmpty)
  localStorage.removeItem(KEYS.activeDraft)

  if (scope === 'FULL_DEMO') {
    ;[
      KEYS.equipment, KEYS.equipmentPriceHistory, KEYS.materials, KEYS.tools, KEYS.labor,
      KEYS.suppliers, KEYS.preventiveTariffs, KEYS.externalServices,
    ].forEach(setEmpty)
    localStorage.removeItem(KEYS.tariffRevision)
  } else {
    normalizeUsageCounters()
  }

  localStorage.setItem('cotizador_v081_real_test_ready', 'true')
  localStorage.setItem('cotizador_v081_last_reset', JSON.stringify({scope, at:new Date().toISOString()}))
  notifyLiveDataChange('all', scope === 'FULL_DEMO' ? 'Datos de prueba eliminados' : 'Operaciones de prueba eliminadas')
}

export function getDataCounts() {
  const count=(key:string)=>{try{return (JSON.parse(localStorage.getItem(key)||'[]') as unknown[]).length}catch{return 0}}
  return {
    quotes: count(KEYS.quotes), clients: count(KEYS.clients), sites: count(KEYS.sites), contacts: count(KEYS.contacts),
    equipment: count(KEYS.equipment), materials: count(KEYS.materials), tools: count(KEYS.tools), labor: count(KEYS.labor),
    suppliers: count(KEYS.suppliers), tariffs: count(KEYS.preventiveTariffs), services: count(KEYS.externalServices),
  }
}
