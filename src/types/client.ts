export type ClientStatus = 'Activo' | 'Inactivo'

export interface Client {
  id: string
  code: string
  businessName: string
  tradeName: string
  ruc: string
  fiscalAddress: string
  phone: string
  email: string
  notes: string
  status: ClientStatus
  createdAt: string
  updatedAt: string
  usedInQuotes: number
}

export interface ClientSite {
  id: string
  code: string
  clientId: string
  name: string
  address: string
  district: string
  province: string
  department: string
  reference: string
  notes: string
  status: ClientStatus
  createdAt: string
  updatedAt: string
  usedInQuotes: number
}

export interface ClientContact {
  id: string
  code: string
  clientId: string
  siteId: string
  fullName: string
  position: string
  phone: string
  email: string
  notes: string
  status: ClientStatus
  createdAt: string
  updatedAt: string
  usedInQuotes: number
}
