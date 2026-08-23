import { supabase } from './supabase'
import { notifyLiveDataChange, type LiveDataScope } from './liveData'
import type { QuoteBuilderDraft } from '../types/quoteBuilder'
import type { QuoteFollowUp } from '../types/commercial'

export type CloudStatus = 'unconfigured' | 'syncing' | 'connected' | 'offline'

const CLOUD_STATUS_EVENT = 'ignis:cloud-status'
const CLOUD_DATA_EVENT = 'ignis:cloud-data-hydrated'

export const CLOUD_KEYS = [
  'cotizador_v02_equipment',
  'cotizador_v03_materials',
  'cotizador_v03_tools',
  'cotizador_v03_labor',
  'cotizador_v03_suppliers',
  'cotizador_v04_categories',
  'cotizador_v05_clients',
  'cotizador_v05_client_sites',
  'cotizador_v05_client_contacts',
  'cotizador_v072_preventive_tariffs',
  'cotizador_v072_external_service_rates',
  'cotizador_v081_tariff_revision',
  'cotizador_v071_equipment_price_history',
  'cotizador_v02_quotes',
  'cotizador_v02_followups',
  'cotizador_v06_quote_builder_drafts',
  'cotizador_v09_quote_documents',
] as const

type CloudKey = typeof CLOUD_KEYS[number]

let cloudStatus: CloudStatus = supabase ? 'offline' : 'unconfigured'
const timers = new Map<string, ReturnType<typeof setTimeout>>()
let realtimeCleanup: (() => void) | null = null

function setCloudStatus(next: CloudStatus) {
  cloudStatus = next
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLOUD_STATUS_EVENT, { detail: next }))
  }
}

export function getCloudStatus() { return cloudStatus }

export function subscribeCloudStatus(callback: (status: CloudStatus) => void) {
  const handler = (event: Event) => callback((event as CustomEvent<CloudStatus>).detail)
  window.addEventListener(CLOUD_STATUS_EVENT, handler)
  callback(cloudStatus)
  return () => window.removeEventListener(CLOUD_STATUS_EVENT, handler)
}

function parseLocalPayload(key: string): unknown | undefined {
  const raw = localStorage.getItem(key)
  if (raw == null) return undefined
  try { return JSON.parse(raw) } catch { return raw }
}

function writeLocalPayload(key: string, payload: unknown) {
  localStorage.setItem(key, typeof payload === 'string' ? payload : JSON.stringify(payload))
}

function liveScopeForKey(key: string): LiveDataScope | null {
  if (key.includes('equipment')) return 'equipment'
  if (key.includes('materials')) return 'materials'
  if (key.includes('tools')) return 'tools'
  if (key.includes('labor')) return 'labor'
  if (key.includes('suppliers')) return 'suppliers'
  if (key.includes('preventive_tariffs')) return 'tariffs'
  if (key.includes('external_service')) return 'services'
  return null
}

async function currentUserId() {
  if (!supabase) return null
  const { data, error } = await supabase.auth.getUser()
  if (error) return null
  return data.user?.id || null
}

export async function pushLocalKey(key: CloudKey | string) {
  if (!supabase) return
  const payload = parseLocalPayload(key)
  if (payload === undefined) return
  try {
    const userId = await currentUserId()
    if (!userId) return
    const { error } = await supabase.from('app_state').upsert({
      scope: key,
      payload,
      updated_by: userId,
    }, { onConflict: 'scope' })
    if (error) throw error
    setCloudStatus('connected')
  } catch (error) {
    console.error('[IGNIS] No se pudo sincronizar el estado con Supabase:', error)
    setCloudStatus('offline')
  }
}

export function schedulePushLocalKey(key: CloudKey | string, delay = 450) {
  if (!supabase) return
  const previous = timers.get(key)
  if (previous) clearTimeout(previous)
  timers.set(key, setTimeout(() => {
    timers.delete(key)
    void pushLocalKey(key)
  }, delay))
}

export async function flushPendingCloudWrites() {
  const keys = [...timers.keys()]
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
  await Promise.all(keys.map(key => pushLocalKey(key)))
}

export async function initializeCloudCache() {
  if (!supabase) {
    setCloudStatus('unconfigured')
    return
  }

  setCloudStatus('syncing')
  try {
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) {
      setCloudStatus('offline')
      return
    }

    const { data, error } = await supabase
      .from('app_state')
      .select('scope,payload,updated_at')
      .in('scope', [...CLOUD_KEYS])
    if (error) throw error

    const serverScopes = new Set<string>()
    for (const row of data || []) {
      serverScopes.add(row.scope)
      writeLocalPayload(row.scope, row.payload)
    }

    // First login / empty backend: preserve the clean local master data and push it.
    const missing = CLOUD_KEYS.filter(key => !serverScopes.has(key) && localStorage.getItem(key) !== null)
    if (missing.length) await Promise.all(missing.map(key => pushLocalKey(key)))

    window.dispatchEvent(new Event(CLOUD_DATA_EVENT))
    setCloudStatus('connected')
  } catch (error) {
    console.error('[IGNIS] Error al hidratar datos desde Supabase:', error)
    setCloudStatus('offline')
  }
}

export function startCloudRealtime() {
  if (!supabase) return () => undefined
  if (realtimeCleanup) realtimeCleanup()

  const channel = supabase
    .channel('ignis-app-state-v1')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_state' }, payload => {
      const next = payload.new as { scope?: string; payload?: unknown } | undefined
      if (!next?.scope || next.payload === undefined) return
      writeLocalPayload(next.scope, next.payload)
      const scope = liveScopeForKey(next.scope)
      if (scope) notifyLiveDataChange(scope, 'Actualización recibida desde Supabase')
      window.dispatchEvent(new CustomEvent('ignis:server-state-changed', { detail: { key: next.scope } }))
      setCloudStatus('connected')
    })
    .subscribe(status => {
      if (status === 'SUBSCRIBED') setCloudStatus('connected')
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setCloudStatus('offline')
    })

  realtimeCleanup = () => {
    void supabase.removeChannel(channel)
    realtimeCleanup = null
  }
  return realtimeCleanup
}

function patchLocalQuoteCode(id: string, code: string) {
  const draftKey = 'cotizador_v06_quote_builder_drafts'
  const quoteKey = 'cotizador_v02_quotes'
  for (const key of [draftKey, quoteKey]) {
    try {
      const rows = JSON.parse(localStorage.getItem(key) || '[]') as Array<{ id: string; code: string }>
      let changed = false
      const next = rows.map(row => {
        if (row.id !== id || row.code === code) return row
        changed = true
        return { ...row, code }
      })
      if (changed) {
        localStorage.setItem(key, JSON.stringify(next))
        schedulePushLocalKey(key, 100)
      }
    } catch { /* ignore malformed cache */ }
  }
}

export async function syncQuoteDraftToServer(draft: QuoteBuilderDraft, clientName = '', siteName = '') {
  if (!supabase) return
  try {
    const userId = await currentUserId()
    if (!userId) return

    const { data: systemRow, error: systemError } = await supabase
      .from('systems').select('id,code').eq('code', draft.system).single()
    if (systemError || !systemRow) throw systemError || new Error('Sistema no encontrado')

    const { data: existing } = await supabase.from('quotes').select('id,code').eq('id', draft.id).maybeSingle()
    const base = {
      system_id: systemRow.id,
      client_name: clientName || null,
      site_name: siteName || null,
      service_name: draft.serviceName || null,
      quote_date: draft.quoteDate,
      currency: draft.currency,
      status: 'DRAFT',
      owner_id: userId,
      owner_name: draft.owner || null,
      valid_until: addDays(draft.quoteDate, draft.validityDays),
      cartilla_type: draft.serviceType,
      current_step: inferCurrentStep(draft),
      draft_completion: inferCompletion(draft),
      last_autosaved_at: new Date().toISOString(),
    }

    let savedCode = draft.code
    if (existing) {
      const { data, error } = await supabase.from('quotes').update(base).eq('id', draft.id).select('code').single()
      if (error) throw error
      savedCode = data.code
    } else {
      let insertResult = await supabase.from('quotes').insert({ id: draft.id, code: draft.code || '', created_by: userId, ...base }).select('code').single()
      if (insertResult.error?.code === '23505') {
        insertResult = await supabase.from('quotes').insert({ id: draft.id, code: '', created_by: userId, ...base }).select('code').single()
      }
      if (insertResult.error) throw insertResult.error
      savedCode = insertResult.data.code
    }

    if (savedCode && savedCode !== draft.code) patchLocalQuoteCode(draft.id, savedCode)

    const { error: draftError } = await supabase.from('quote_drafts').upsert({
      quote_id: draft.id,
      current_step: inferCurrentStep(draft),
      draft_data: { ...draft, code: savedCode || draft.code },
      saved_by: userId,
      saved_at: new Date().toISOString(),
    }, { onConflict: 'quote_id' })
    if (draftError) throw draftError

    const { error: pricingError } = await supabase.from('quote_pricing').upsert({
      quote_id: draft.id,
      base_currency: draft.currency,
      exchange_rate: Math.max(0.000001, Number(draft.resourceSheet.exchangeRatePenPerUsd) || 1),
      direct_cost: Math.max(0, Number(draft.costSummary.directCost) || 0),
      subtotal: 0,
      final_total: 0,
    }, { onConflict: 'quote_id' })
    if (pricingError) throw pricingError

    setCloudStatus('connected')
  } catch (error) {
    console.error('[IGNIS] No se pudo guardar el borrador normalizado:', error)
    setCloudStatus('offline')
  }
}

export async function syncFollowUpToServer(followUp: QuoteFollowUp) {
  if (!supabase) return
  try {
    const userId = await currentUserId()
    if (!userId) return
    await supabase.from('quote_activities').upsert({
      id: followUp.id,
      quote_id: followUp.quoteId,
      activity_type: followUp.channel,
      activity_date: followUp.createdAt,
      note: followUp.note,
      created_by: userId,
      created_by_name: followUp.createdBy,
    })
    if (followUp.statusAfter) {
      await supabase.from('quotes').update({
        status: followUp.statusAfter,
        next_follow_up: followUp.nextFollowUp || null,
        last_contact_at: followUp.createdAt,
        response_note: followUp.note,
      }).eq('id', followUp.quoteId)
    }
  } catch (error) {
    console.error('[IGNIS] No se pudo sincronizar el seguimiento:', error)
  }
}

function addDays(date: string, days: number) {
  const d = new Date(`${date || new Date().toISOString().slice(0,10)}T12:00:00`)
  d.setDate(d.getDate() + Math.max(0, Number(days) || 0))
  return d.toISOString().slice(0,10)
}

function inferCurrentStep(draft: QuoteBuilderDraft) {
  if (draft.resourceSheet.equipment.length || draft.resourceSheet.materials.length || draft.resourceSheet.tools.length || draft.resourceSheet.labor.length) return 4
  if (draft.clientId || draft.siteId || draft.contactId) return 3
  if (draft.serviceType) return 2
  return 1
}

function inferCompletion(draft: QuoteBuilderDraft) {
  let score = 20
  if (draft.clientId) score += 15
  if (draft.siteId) score += 10
  if (draft.contactId) score += 5
  if (draft.serviceName) score += 10
  if (draft.preventiveInventory.length || draft.correctiveIssues.length || draft.project.scope || draft.other.description) score += 15
  const resources = draft.resourceSheet
  if (resources.equipment.length || resources.materials.length || resources.tools.length || resources.labor.length || resources.externalServices.length || resources.otherCosts.length) score += 20
  if (draft.costSummary.directCost > 0) score += 5
  return Math.min(100, score)
}
