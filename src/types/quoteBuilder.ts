import type { Currency } from './catalog'
import type { QuoteCostSummary, QuoteResourceSheet } from './quoteCost'

export type QuoteSystem = 'DACI' | 'ACI' | 'BCI' | 'CCTV'
export type QuoteServiceType = 'PREVENTIVE' | 'CORRECTIVE' | 'PROJECT' | 'OTHER'

export interface QuoteHeaderDraft {
  id: string
  code: string
  system: QuoteSystem
  serviceType: QuoteServiceType
  serviceName: string
  clientId: string
  siteId: string
  contactId: string
  currency: Currency
  quoteDate: string
  validityDays: number
  owner: string
  notes: string
  status: 'DRAFT'
  createdAt: string
  updatedAt: string
}

export interface PreventiveInventoryLine {
  id: string
  equipmentId: string
  quantity: number
  area: string
  notes: string
}

export interface CorrectiveIssueLine {
  id: string
  equipmentId: string
  quantity: number
  condition: string
  proposedWork: string
  replacementRequired: boolean
  replacementEquipmentId: string
  notes: string
}

export type ProjectKind = 'NEW' | 'EXPANSION' | 'REMODEL' | 'RELOCATION' | 'MIGRATION' | 'OTHER'

export interface ProjectDraftDetail {
  projectKind: ProjectKind
  scope: string
  engineeringNotes: string
}

export interface OtherServiceDraftDetail {
  customServiceName: string
  description: string
}

export interface QuoteBuilderDraft extends QuoteHeaderDraft {
  preventiveInventory: PreventiveInventoryLine[]
  correctiveIssues: CorrectiveIssueLine[]
  project: ProjectDraftDetail
  other: OtherServiceDraftDetail
  resourceSheet: QuoteResourceSheet
  costSummary: QuoteCostSummary
}

export const serviceTypeLabel: Record<QuoteServiceType, string> = {
  PREVENTIVE: 'Mantenimiento Preventivo',
  CORRECTIVE: 'Mantenimiento Correctivo',
  PROJECT: 'Proyecto',
  OTHER: 'Otros',
}

export const projectKindLabel: Record<ProjectKind, string> = {
  NEW: 'Sistema nuevo',
  EXPANSION: 'Ampliación',
  REMODEL: 'Remodelación',
  RELOCATION: 'Reubicación',
  MIGRATION: 'Migración',
  OTHER: 'Otro',
}
