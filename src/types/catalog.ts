export type CatalogStatus = 'Activo' | 'Inactivo'
export type Currency = 'PEN' | 'USD'
export type ResourceType = 'Equipo' | 'Material' | 'Herramienta' | 'Mano de obra' | 'Servicio' | 'Otro'

export interface Category {
  id: string
  system: string
  resourceType: ResourceType
  name: string
  description: string
  status: CatalogStatus
  createdAt: string
  updatedAt: string
  usedInResources: number
}

export interface Equipment {
  id: string
  code: string
  system: string
  category: string
  name: string
  brand: string
  model: string
  unit: string
  supplier: string
  currency: Currency
  cost: number
  referencePrice: number
  description: string
  notes: string
  status: CatalogStatus
  createdAt: string
  updatedAt: string
  usedInQuotes: number
}

export interface Material {
  id: string
  code: string
  system: string
  category: string
  name: string
  brand: string
  model: string
  unit: string
  supplierId: string
  currency: Currency
  cost: number
  wastePct: number
  stockReference: number
  description: string
  notes: string
  status: CatalogStatus
  createdAt: string
  updatedAt: string
  usedInQuotes: number
}

export interface Tool {
  id: string
  code: string
  system: string
  category: string
  name: string
  brand: string
  model: string
  ownership: 'Propia' | 'Alquilada'
  supplierId: string
  currency: Currency
  costPerHour: number
  costPerDay: number
  quantityAvailable: number
  notes: string
  status: CatalogStatus
  createdAt: string
  updatedAt: string
  usedInQuotes: number
}

export interface LaborProfile {
  id: string
  code: string
  system: string
  category: string
  profile: string
  specialty: string
  unit: 'HH' | 'día'
  currency: Currency
  costPerHour: number
  costPerDay: number
  hoursPerDay: number
  overtimeRate: number
  nightRate: number
  perDiem: number
  mobility: number
  eppCost: number
  sctrCost: number
  notes: string
  status: CatalogStatus
  createdAt: string
  updatedAt: string
  usedInQuotes: number
}

export interface Supplier {
  id: string
  code: string
  businessName: string
  ruc: string
  contactName: string
  phone: string
  email: string
  address: string
  currency: Currency
  paymentTerms: string
  leadTimeDays: number
  notes: string
  status: CatalogStatus
  createdAt: string
  updatedAt: string
  usedInResources: number
}
