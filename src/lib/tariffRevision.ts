import { schedulePushLocalKey } from './serverState'
export interface TariffRevisionMeta {
  revision: number
  savedAt: string
  section: string
}

const KEY='cotizador_v081_tariff_revision'

export function getTariffRevision():TariffRevisionMeta {
  try {
    const raw=localStorage.getItem(KEY)
    if(raw) return JSON.parse(raw) as TariffRevisionMeta
  } catch { /* no-op */ }
  return {revision:0,savedAt:'',section:''}
}

export function recordTariffRevision(section:string):TariffRevisionMeta {
  const current=getTariffRevision()
  const next={revision:current.revision+1,savedAt:new Date().toISOString(),section}
  localStorage.setItem(KEY,JSON.stringify(next))
  schedulePushLocalKey(KEY)
  return next
}
