import type { Currency } from './catalog'

export type EquipmentUsage = 'EXISTING' | 'SUPPLY' | 'REPLACEMENT'
export type ToolBilling = 'HOUR' | 'DAY'
export type PriceFreshness = 'CURRENT' | 'REVIEW' | 'STALE' | 'MISSING'
export type ResourceOrigin = 'MANUAL' | 'PREVENTIVE_MATRIX'

export interface CatalogPriceSnapshot {
  catalogId: string
  code: string
  name: string
  brand?: string
  model?: string
  unit: string
  supplierName?: string
  sourceCurrency: Currency
  sourceUnitCost: number
  appliedUnitCost: number
  sourceUpdatedAt: string
  capturedAt: string
}

export interface EquipmentResourceLine {
  id: string
  kind: 'EQUIPMENT'
  equipmentId: string
  usage: EquipmentUsage
  quantity: number
  snapshot: CatalogPriceSnapshot
}

export interface MaterialResourceLine {
  id: string
  origin?: ResourceOrigin
  sourceInventoryLineId?: string
  sourceTariffCode?: string
  kind: 'MATERIAL'
  materialId: string
  quantity: number
  wastePct: number
  snapshot: CatalogPriceSnapshot
}

export interface ToolResourceLine {
  id: string
  origin?: ResourceOrigin
  sourceInventoryLineId?: string
  sourceTariffCode?: string
  kind: 'TOOL'
  toolId: string
  billing: ToolBilling
  quantity: number
  duration: number
  snapshot: CatalogPriceSnapshot & {
    sourceCostPerHour: number
    sourceCostPerDay: number
    appliedCostPerHour: number
    appliedCostPerDay: number
  }
}

export interface LaborResourceLine {
  id: string
  origin?: ResourceOrigin
  sourceInventoryLineId?: string
  sourceTariffCode?: string
  kind: 'LABOR'
  laborId: string
  headcount: number
  regularHours: number
  overtimeHours: number
  nightHours: number
  perDiemDays: number
  mobilityDays: number
  includeEpp: boolean
  includeSctr: boolean
  snapshot: CatalogPriceSnapshot & {
    regularRate: number
    overtimeRate: number
    nightRate: number
    perDiem: number
    mobility: number
    eppCost: number
    sctrCost: number
  }
}

export interface CustomResourceLine {
  id: string
  kind: 'EXTERNAL_SERVICE' | 'OTHER_COST'
  code: string
  description: string
  supplierName: string
  unit: string
  quantity: number
  sourceCurrency: Currency
  unitCost: number
  sourceUpdatedAt: string
  capturedAt: string
}

export interface QuoteResourceSheet {
  exchangeRatePenPerUsd: number
  equipment: EquipmentResourceLine[]
  materials: MaterialResourceLine[]
  tools: ToolResourceLine[]
  labor: LaborResourceLine[]
  externalServices: CustomResourceLine[]
  otherCosts: CustomResourceLine[]
}

export interface QuoteCostSummary {
  equipment: number
  materials: number
  tools: number
  labor: number
  externalServices: number
  otherCosts: number
  directCost: number
  quoteCurrency: Currency
}
