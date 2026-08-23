export type QuoteStatus =
  | 'DRAFT'
  | 'INTERNAL_REVIEW'
  | 'INTERNAL_APPROVED'
  | 'SENT'
  | 'AWAITING_RESPONSE'
  | 'CLIENT_INTERESTED'
  | 'CHANGE_REQUESTED'
  | 'NEGOTIATION'
  | 'APPROVED'
  | 'REJECTED'
  | 'WON'
  | 'LOST'
  | 'NO_RESPONSE'

export type FollowUpChannel = 'CALL' | 'EMAIL' | 'WHATSAPP' | 'MEETING' | 'CLIENT_RESPONSE' | 'NOTE' | 'SYSTEM'

export interface CommercialQuote {
  id: string
  code: string
  system: 'DACI' | 'ACI' | 'BCI' | 'CCTV'
  client: string
  site: string
  service: string
  amount: number
  directCost?: number
  currency: 'PEN' | 'USD'
  status: QuoteStatus
  owner: string
  sentAt?: string
  validUntil?: string
  nextFollowUp?: string
  lastContactAt?: string
  responseNote?: string
  createdAt: string
  updatedAt: string
}

export interface QuoteFollowUp {
  id: string
  quoteId: string
  channel: FollowUpChannel
  note: string
  statusAfter?: QuoteStatus
  nextFollowUp?: string
  createdAt: string
  createdBy: string
}

export const quoteStatusLabel: Record<QuoteStatus, string> = {
  DRAFT: 'Borrador',
  INTERNAL_REVIEW: 'En revisión interna',
  INTERNAL_APPROVED: 'Aprobada internamente',
  SENT: 'Enviada',
  AWAITING_RESPONSE: 'Esperando respuesta',
  CLIENT_INTERESTED: 'Cliente interesado',
  CHANGE_REQUESTED: 'Solicita modificación',
  NEGOTIATION: 'En negociación',
  APPROVED: 'Aprobada',
  REJECTED: 'Rechazada',
  WON: 'Venta ganada',
  LOST: 'Venta perdida',
  NO_RESPONSE: 'Sin respuesta',
}

export const followUpChannelLabel: Record<FollowUpChannel, string> = {
  CALL: 'Llamada',
  EMAIL: 'Correo',
  WHATSAPP: 'WhatsApp',
  MEETING: 'Reunión',
  CLIENT_RESPONSE: 'Respuesta del cliente',
  NOTE: 'Nota',
  SYSTEM: 'Sistema',
}
