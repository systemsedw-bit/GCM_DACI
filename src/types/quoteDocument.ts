export interface QuoteDocumentConfig {
  quoteId: string
  subject: string
  project: string
  intro: string
  paymentTerms: string
  executionTime: string
  inclusions: string
  exclusions: string
  clarifications: string
  additionalObservations: string
  includeIgv: boolean
  igvPct: number
  salePrices: Record<string, number>
  signerName: string
  signerCompany: string
  signerPhone: string
  updatedAt: string
}

export interface ProposalDetailLine {
  key: string
  brand: string
  description: string
  unit: string
  quantity: number
  internalUnitCost: number
}

export interface ProposalSection {
  key: string
  title: string
  summaryDescription: string
  brand?: string
  details: ProposalDetailLine[]
  bullets?: string[]
  priceMode: 'DETAILS' | 'SECTION'
  internalCost: number
}
