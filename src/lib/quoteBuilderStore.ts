import type { CommercialQuote } from '../types/commercial'
import type { QuoteBuilderDraft, QuoteServiceType, QuoteSystem } from '../types/quoteBuilder'
import { loadQuotes, saveQuotes } from './quoteStore'
import { emptyResourceSheet, summarizeResourceSheet } from './quoteCost'
import { schedulePushLocalKey, syncQuoteDraftToServer } from './serverState'

const KEY = 'cotizador_v06_quote_builder_drafts'
const ACTIVE_KEY = 'cotizador_v092_active_quote_draft'

function read(): QuoteBuilderDraft[] {
  const raw = localStorage.getItem(KEY)
  if (!raw) return []
  try {
    const rows = JSON.parse(raw) as QuoteBuilderDraft[]
    return rows.map(row => {
      const resourceSheet = row.resourceSheet || emptyResourceSheet()
      return {...row, resourceSheet, costSummary: row.costSummary || summarizeResourceSheet(resourceSheet,row.currency)}
    })
  } catch { return [] }
}

export function loadQuoteBuilderDrafts() { return read() }
export function loadQuoteBuilderDraft(id: string) { return read().find(x => x.id === id) || null }
export function saveQuoteBuilderDrafts(rows: QuoteBuilderDraft[]) { localStorage.setItem(KEY, JSON.stringify(rows)); schedulePushLocalKey(KEY) }

export function getActiveDraftId() { return localStorage.getItem(ACTIVE_KEY) || '' }
export function setActiveDraftId(id: string) { if (id) localStorage.setItem(ACTIVE_KEY, id) }
export function clearActiveDraftId(id?: string) {
  const current = getActiveDraftId()
  if (!id || current === id) localStorage.removeItem(ACTIVE_KEY)
}

export function nextQuoteCode(system: QuoteSystem, quoteDate: string) {
  const year = new Date(`${quoteDate || new Date().toISOString().slice(0,10)}T12:00:00`).getFullYear()
  const pattern = new RegExp(`^COT-${system}-${year}-(\\d+)$`, 'i')
  const allCodes = [
    ...loadQuotes().map(x => x.code),
    ...read().map(x => x.code),
  ]
  const max = allCodes.reduce((m, code) => {
    const hit = code.match(pattern)
    return hit ? Math.max(m, Number(hit[1])) : m
  }, 0)
  return `COT-${system}-${year}-${String(max + 1).padStart(4, '0')}`
}

export function buildServiceName(system: QuoteSystem, type: QuoteServiceType, custom = '') {
  if (type === 'OTHER') return `${custom.trim() || 'Otros servicios'} ${system}`
  const names: Record<Exclude<QuoteServiceType,'OTHER'>,string> = {
    PREVENTIVE: 'Mantenimiento Preventivo',
    CORRECTIVE: 'Mantenimiento Correctivo',
    PROJECT: 'Proyecto',
  }
  return `${names[type]} ${system}`
}

/**
 * Guarda un borrador aunque todavía esté incompleto. Esto permite recuperar
 * una cotización si el usuario cambia de módulo o abandona la pantalla.
 */
export function persistWorkingDraft(draft: QuoteBuilderDraft, clientName = '', siteName = '') {
  const current = read()
  const idx = current.findIndex(x => x.id === draft.id)
  const next = idx >= 0 ? current.map(x => x.id === draft.id ? draft : x) : [draft, ...current]
  saveQuoteBuilderDrafts(next)
  setActiveDraftId(draft.id)

  const quotes = loadQuotes()
  const commercial: CommercialQuote = {
    id: draft.id,
    code: draft.code,
    system: draft.system,
    client: clientName || 'Cliente pendiente',
    site: siteName || 'Sede pendiente',
    service: draft.serviceName,
    amount: 0,
    directCost: draft.costSummary.directCost,
    currency: draft.currency,
    status: 'DRAFT',
    owner: draft.owner || 'Responsable pendiente',
    validUntil: addDays(draft.quoteDate, draft.validityDays),
    createdAt: draft.createdAt,
    updatedAt: draft.updatedAt,
  }
  const qidx = quotes.findIndex(x => x.id === draft.id)
  saveQuotes(qidx >= 0 ? quotes.map(x => x.id === draft.id ? {...x, ...commercial} : x) : [commercial, ...quotes])
  void syncQuoteDraftToServer(draft, clientName, siteName)
  return draft
}

export function persistDraft(draft: QuoteBuilderDraft, clientName: string, siteName: string) {
  return persistWorkingDraft(draft, clientName, siteName)
}

function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + Math.max(0, Number(days) || 0))
  return d.toISOString().slice(0,10)
}
