import type { CommercialQuote, QuoteFollowUp, QuoteStatus } from '../types/commercial'
import { schedulePushLocalKey, syncFollowUpToServer } from './serverState'

const QUOTES_KEY = 'cotizador_v02_quotes'
const FOLLOWUPS_KEY = 'cotizador_v02_followups'

const seedQuotes: CommercialQuote[] = []

const seedFollowUps: QuoteFollowUp[] = []

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try { return JSON.parse(raw) as T } catch { return fallback }
}

export function loadQuotes(): CommercialQuote[] {
  const raw = localStorage.getItem(QUOTES_KEY)
  if (!raw) {
    localStorage.setItem(QUOTES_KEY, JSON.stringify(seedQuotes))
    schedulePushLocalKey(QUOTES_KEY)
    return seedQuotes
  }
  return safeParse(raw, seedQuotes)
}

export function saveQuotes(items: CommercialQuote[]) {
  localStorage.setItem(QUOTES_KEY, JSON.stringify(items))
  schedulePushLocalKey(QUOTES_KEY)
}

export function loadFollowUps(): QuoteFollowUp[] {
  const raw = localStorage.getItem(FOLLOWUPS_KEY)
  if (!raw) {
    localStorage.setItem(FOLLOWUPS_KEY, JSON.stringify(seedFollowUps))
    schedulePushLocalKey(FOLLOWUPS_KEY)
    return seedFollowUps
  }
  return safeParse(raw, seedFollowUps)
}

export function saveFollowUps(items: QuoteFollowUp[]) {
  localStorage.setItem(FOLLOWUPS_KEY, JSON.stringify(items))
  schedulePushLocalKey(FOLLOWUPS_KEY)
}

export function updateQuoteWithFollowUp(
  quoteId: string,
  payload: { channel: QuoteFollowUp['channel']; note: string; statusAfter: QuoteStatus; nextFollowUp?: string; createdBy?: string },
) {
  const now = new Date().toISOString()
  const quotes = loadQuotes()
  const followUps = loadFollowUps()
  const nextQuotes = quotes.map(q => q.id === quoteId ? {
    ...q,
    status: payload.statusAfter,
    nextFollowUp: payload.nextFollowUp || undefined,
    lastContactAt: now,
    responseNote: payload.note,
    updatedAt: now,
  } : q)
  const nextFollowUps: QuoteFollowUp[] = [{
    id: crypto.randomUUID(),
    quoteId,
    channel: payload.channel,
    note: payload.note,
    statusAfter: payload.statusAfter,
    nextFollowUp: payload.nextFollowUp || undefined,
    createdAt: now,
    createdBy: payload.createdBy || 'Usuario actual',
  }, ...followUps]
  saveQuotes(nextQuotes)
  saveFollowUps(nextFollowUps)
  void syncFollowUpToServer(nextFollowUps[0])
  return { quotes: nextQuotes, followUps: nextFollowUps }
}

export function daysSince(date?: string, today = new Date()) {
  if (!date) return 0
  const a = new Date(date)
  const startA = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()
  const startB = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  return Math.max(0, Math.floor((startB - startA) / 86400000))
}
