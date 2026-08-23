import type { CatalogStatus, Currency } from './catalog'

export interface PreventiveMaterialRule {
  id: string
  materialCode: string
  quantity: number
  basisUnits: number
  roundUp: boolean
}

export interface PreventiveToolRule {
  id: string
  toolCode: string
  quantity: number
  billing: 'HOUR' | 'DAY'
  duration: number
}

export interface PreventiveTariff {
  id: string
  code: string
  system: string
  equipmentCode: string
  activity: string
  minutesPerUnit: number
  laborProfileCode: string
  laborHeadcount: number
  materialRules: PreventiveMaterialRule[]
  toolRules: PreventiveToolRule[]
  notes: string
  status: CatalogStatus
  createdAt: string
  updatedAt: string
  usedInQuotes: number
}

export interface ExternalServiceRate {
  id: string
  code: string
  system: string
  name: string
  supplierId: string
  unit: string
  currency: Currency
  cost: number
  notes: string
  status: CatalogStatus
  createdAt: string
  updatedAt: string
  usedInQuotes: number
}
