import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle, ArrowRight, BellRing, CalendarClock, CheckCircle2, ChevronRight,
  CircleDollarSign, ClipboardList, Clock3, MessageSquareText, PhoneCall, RefreshCw,
  Send, TrendingUp, X,
} from 'lucide-react'
import { daysSince, loadFollowUps, loadQuotes, updateQuoteWithFollowUp } from '../lib/quoteStore'
import type { CommercialQuote, FollowUpChannel, QuoteFollowUp, QuoteStatus } from '../types/commercial'
import { followUpChannelLabel, quoteStatusLabel } from '../types/commercial'

const money = (n: number, currency: 'PEN' | 'USD' = 'PEN') => new Intl.NumberFormat('es-PE', {
  style: 'currency', currency, maximumFractionDigits: 0,
}).format(n)

const dateLabel = (value?: string) => value ? new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${value.slice(0,10)}T12:00:00`)) : '—'
const dateTimeLabel = (value: string) => new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value))

const pendingStatuses: QuoteStatus[] = ['SENT', 'AWAITING_RESPONSE', 'CLIENT_INTERESTED', 'CHANGE_REQUESTED', 'NEGOTIATION', 'NO_RESPONSE']
const approvedStatuses: QuoteStatus[] = ['APPROVED', 'WON']

function statusClass(status: QuoteStatus) {
  if (status === 'WON' || status === 'APPROVED') return 'bg-emerald-50 text-emerald-700 ring-emerald-600/10'
  if (status === 'CHANGE_REQUESTED' || status === 'NEGOTIATION' || status === 'CLIENT_INTERESTED') return 'bg-amber-50 text-amber-800 ring-amber-600/10'
  if (status === 'NO_RESPONSE' || status === 'REJECTED' || status === 'LOST') return 'bg-rose-50 text-rose-700 ring-rose-600/10'
  if (status === 'AWAITING_RESPONSE' || status === 'SENT') return 'bg-sky-50 text-sky-700 ring-sky-600/10'
  return 'bg-slate-100 text-slate-700 ring-slate-600/10'
}

function StatusBadge({ status }: { status: QuoteStatus }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusClass(status)}`}>{quoteStatusLabel[status]}</span>
}

type Attention = { quote: CommercialQuote; level: 'urgent' | 'high' | 'medium' | 'good'; title: string; detail: string; score: number }

function attentionForQuote(q: CommercialQuote, today: Date): Attention | null {
  const last = q.lastContactAt || q.sentAt || q.createdAt
  const silentDays = daysSince(last, today)
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const valid = q.validUntil ? new Date(`${q.validUntil}T12:00:00`).getTime() : undefined
  const daysToExpiry = valid === undefined ? 999 : Math.ceil((valid - todayStart) / 86400000)

  if (q.status === 'CHANGE_REQUESTED') return { quote: q, level: 'high', title: 'Cliente solicita modificación', detail: q.responseNote || 'Revisar cambios solicitados por el cliente.', score: 95 }
  if (q.status === 'APPROVED') return { quote: q, level: 'good', title: 'Cotización aprobada', detail: 'Lista para convertir a venta y coordinar ejecución.', score: 90 }
  if (pendingStatuses.includes(q.status) && silentDays >= 7) return { quote: q, level: 'urgent', title: `${silentDays} días sin respuesta`, detail: 'Seguimiento comercial urgente.', score: 100 + silentDays }
  if (pendingStatuses.includes(q.status) && daysToExpiry <= 1) return { quote: q, level: 'medium', title: daysToExpiry < 0 ? 'Cotización vencida' : 'Vigencia vence mañana', detail: `Vigencia: ${dateLabel(q.validUntil)}`, score: 80 }
  if (pendingStatuses.includes(q.status) && silentDays >= 5) return { quote: q, level: 'high', title: `${silentDays} días sin respuesta`, detail: 'Requiere seguimiento.', score: 75 + silentDays }
  if (q.nextFollowUp && new Date(`${q.nextFollowUp}T12:00:00`).getTime() <= todayStart + 86400000) return { quote: q, level: 'medium', title: 'Seguimiento próximo', detail: `Programado: ${dateLabel(q.nextFollowUp)}`, score: 60 }
  return null
}

const attentionStyle = {
  urgent: { dot: 'bg-rose-500', box: 'border-rose-200 bg-rose-50/50', text: 'text-rose-700' },
  high: { dot: 'bg-orange-500', box: 'border-orange-200 bg-orange-50/40', text: 'text-orange-700' },
  medium: { dot: 'bg-amber-400', box: 'border-amber-200 bg-amber-50/40', text: 'text-amber-800' },
  good: { dot: 'bg-emerald-500', box: 'border-emerald-200 bg-emerald-50/40', text: 'text-emerald-700' },
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [quotes, setQuotes] = useState<CommercialQuote[]>(loadQuotes)
  const [followUps, setFollowUps] = useState<QuoteFollowUp[]>(loadFollowUps)
  const [system, setSystem] = useState('Todos')
  const [followQuote, setFollowQuote] = useState<CommercialQuote | null>(null)

  const scoped = useMemo(() => system === 'Todos' ? quotes : quotes.filter(q => q.system === system), [quotes, system])
  const today = new Date()

  const kpis = useMemo(() => {
    const sent = scoped.filter(q => q.sentAt).length
    const waiting = scoped.filter(q => pendingStatuses.includes(q.status)).length
    const approved = scoped.filter(q => approvedStatuses.includes(q.status)).length
    const won = scoped.filter(q => q.status === 'WON').reduce((a, q) => a + q.amount, 0)
    const quoted = scoped.filter(q => q.status !== 'DRAFT').reduce((a, q) => a + q.amount, 0)
    const pipeline = scoped.filter(q => ['AWAITING_RESPONSE', 'CLIENT_INTERESTED', 'CHANGE_REQUESTED', 'NEGOTIATION', 'NO_RESPONSE', 'SENT'].includes(q.status)).reduce((a, q) => a + q.amount, 0)
    return { total: scoped.length, sent, waiting, approved, won, quoted, pipeline }
  }, [scoped])

  const attention = useMemo(() => scoped.map(q => attentionForQuote(q, today)).filter(Boolean).sort((a, b) => (b?.score || 0) - (a?.score || 0)).slice(0, 6) as Attention[], [scoped])

  const upcoming = useMemo(() => scoped.filter(q => q.nextFollowUp).sort((a,b) => (a.nextFollowUp || '').localeCompare(b.nextFollowUp || '')).slice(0,5), [scoped])

  const recentActivity = useMemo(() => followUps
    .filter(f => scoped.some(q => q.id === f.quoteId))
    .sort((a,b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0,6), [followUps, scoped])

  const stages = useMemo(() => [
    { label: 'Creadas', value: scoped.length },
    { label: 'Enviadas', value: scoped.filter(q => q.sentAt).length },
    { label: 'Con respuesta', value: scoped.filter(q => ['CLIENT_INTERESTED','CHANGE_REQUESTED','NEGOTIATION','APPROVED','REJECTED','WON','LOST'].includes(q.status)).length },
    { label: 'Negociación', value: scoped.filter(q => ['CLIENT_INTERESTED','CHANGE_REQUESTED','NEGOTIATION'].includes(q.status)).length },
    { label: 'Ganadas', value: scoped.filter(q => q.status === 'WON').length },
  ], [scoped])
  const maxStage = Math.max(1, ...stages.map(s => s.value))

  function saved(result: { quotes: CommercialQuote[]; followUps: QuoteFollowUp[] }) {
    setQuotes(result.quotes); setFollowUps(result.followUps); setFollowQuote(null)
  }

  return (
    <div className="mx-auto max-w-[1500px] p-5 md:p-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="text-sm font-semibold text-sky-600">RESUMEN GENERAL</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Dashboard comercial</h1>
          <p className="mt-2 max-w-3xl text-slate-500">Prioriza cotizaciones, registra respuestas del cliente y controla seguimientos desde un solo lugar.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={system} onChange={e => setSystem(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium">
            <option>Todos</option><option>DACI</option><option>ACI</option><option>BCI</option><option>CCTV</option>
          </select>
          <button onClick={() => navigate('/cotizaciones')} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"><ClipboardList size={17}/>Ver cotizaciones</button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi icon={ClipboardList} label="Cotizaciones" value={String(kpis.total)} note={`${kpis.sent} ya enviadas`} />
        <Kpi icon={Clock3} label="Esperando cliente" value={String(kpis.waiting)} note="Requieren seguimiento" tone="amber" />
        <Kpi icon={CheckCircle2} label="Aprobadas" value={String(kpis.approved)} note="Incluye ventas ganadas" tone="emerald" />
        <Kpi icon={TrendingUp} label="Pipeline abierto" value={money(kpis.pipeline)} note="Pendiente de decisión" tone="sky" />
        <Kpi icon={CircleDollarSign} label="Ventas ganadas" value={money(kpis.won)} note={`Cotizado: ${money(kpis.quoted)}`} tone="emerald" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_.85fr]">
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div><h2 className="font-bold text-slate-900">Necesitan tu atención</h2><p className="mt-0.5 text-xs text-slate-500">Priorizado por respuesta, vencimiento y días sin contacto.</p></div>
            <div className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700">{attention.length} alertas</div>
          </div>
          <div className="space-y-3 p-4">
            {attention.map(item => {
              const s = attentionStyle[item.level]
              return <div key={item.quote.id} className={`rounded-xl border p-4 ${s.box}`}>
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${s.dot}`}/><span className="font-mono text-xs font-semibold text-slate-500">{item.quote.code}</span><StatusBadge status={item.quote.status}/></div>
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-2"><span className="font-bold text-slate-900">{item.quote.client}</span><span className="text-sm text-slate-400">· {item.quote.site}</span></div>
                    <div className={`mt-1 text-sm font-semibold ${s.text}`}>{item.title}</div>
                    <div className="mt-0.5 truncate text-xs text-slate-500">{item.detail}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="mr-2 text-right"><div className="font-bold text-slate-900">{money(item.quote.amount, item.quote.currency)}</div><div className="text-xs text-slate-400">{item.quote.system}</div></div>
                    <button onClick={() => setFollowQuote(item.quote)} className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800">Registrar respuesta</button>
                  </div>
                </div>
              </div>
            })}
            {attention.length === 0 && <div className="p-8 text-center text-sm text-slate-400">No hay alertas comerciales para este filtro.</div>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between"><div><h2 className="font-bold">Embudo comercial</h2><p className="mt-0.5 text-xs text-slate-500">Conversión de propuestas.</p></div><TrendingUp size={20} className="text-sky-600"/></div>
          <div className="mt-6 space-y-4">
            {stages.map((stage, i) => <div key={stage.label}>
              <div className="mb-1.5 flex items-center justify-between text-sm"><span className="font-medium text-slate-600">{stage.label}</span><span className="font-bold text-slate-900">{stage.value}</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-500" style={{ width: `${Math.max(stage.value ? 8 : 0, stage.value / maxStage * 100)}%`, opacity: 1 - i * 0.1 }}/></div>
            </div>)}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5">
            <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">Valor cotizado</div><div className="mt-1 font-bold">{money(kpis.quoted)}</div></div>
            <div className="rounded-xl bg-sky-50 p-3"><div className="text-xs text-sky-700">Pipeline</div><div className="mt-1 font-bold text-sky-900">{money(kpis.pipeline)}</div></div>
          </div>
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 className="font-bold">Próximos seguimientos</h2><p className="mt-0.5 text-xs text-slate-500">Agenda comercial pendiente.</p></div><CalendarClock size={20} className="text-sky-600"/></div>
          <div className="divide-y divide-slate-100">
            {upcoming.map(q => <button key={q.id} onClick={() => setFollowQuote(q)} className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-slate-50">
              <div className="w-16 shrink-0 rounded-xl bg-slate-100 py-2 text-center"><div className="text-[10px] font-bold uppercase text-slate-400">Fecha</div><div className="mt-0.5 text-xs font-bold">{dateLabel(q.nextFollowUp).slice(0,5)}</div></div>
              <div className="min-w-0 flex-1"><div className="truncate font-semibold">{q.client}</div><div className="mt-0.5 truncate text-xs text-slate-500">{q.code} · {q.service}</div></div>
              <StatusBadge status={q.status}/><ChevronRight size={16} className="text-slate-300"/>
            </button>)}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 className="font-bold">Actividad reciente</h2><p className="mt-0.5 text-xs text-slate-500">Historial de contactos y respuestas.</p></div><RefreshCw size={18} className="text-slate-400"/></div>
          <div className="divide-y divide-slate-100 px-5">
            {recentActivity.map(f => {
              const q = quotes.find(x => x.id === f.quoteId)
              return <div key={f.id} className="flex gap-3 py-4">
                <div className="mt-0.5 rounded-lg bg-slate-100 p-2 text-slate-500">{f.channel === 'CALL' ? <PhoneCall size={15}/> : f.channel === 'EMAIL' ? <Send size={15}/> : <MessageSquareText size={15}/>}</div>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-sm">{q?.client || 'Cotización'}</span><span className="text-[11px] text-slate-400">{dateTimeLabel(f.createdAt)}</span></div><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{f.note}</p></div>
              </div>
            })}
          </div>
        </section>
      </div>

      <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
        <div className="flex gap-3"><BellRing size={20} className="shrink-0"/><div><span className="font-bold">Criterio de semáforo:</span> 0–2 días normal · 3–4 atención · 5–7 seguimiento requerido · más de 7 urgente. Los umbrales quedarán configurables en Administración.</div></div>
      </div>

      {followQuote && <FollowUpModal quote={followQuote} onClose={() => setFollowQuote(null)} onSaved={saved}/>} 
    </div>
  )
}

function Kpi({ icon: Icon, label, value, note, tone = 'slate' }: { icon: React.ComponentType<{size?:number}>; label:string; value:string; note:string; tone?:'slate'|'sky'|'amber'|'emerald' }) {
  const tones = { slate:'bg-slate-100 text-slate-700', sky:'bg-sky-50 text-sky-700', amber:'bg-amber-50 text-amber-800', emerald:'bg-emerald-50 text-emerald-700' }
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><div className="text-sm text-slate-500">{label}</div><div className="mt-2 text-2xl font-bold tracking-tight text-slate-950">{value}</div></div><div className={`rounded-xl p-3 ${tones[tone]}`}><Icon size={20}/></div></div><div className="mt-4 text-xs text-slate-400">{note}</div></div>
}

export function FollowUpModal({ quote, onClose, onSaved }: { quote: CommercialQuote; onClose:()=>void; onSaved:(r:{quotes:CommercialQuote[];followUps:QuoteFollowUp[]})=>void }) {
  const [channel, setChannel] = useState<FollowUpChannel>('CLIENT_RESPONSE')
  const [status, setStatus] = useState<QuoteStatus>(quote.status)
  const [note, setNote] = useState(quote.responseNote || '')
  const [next, setNext] = useState(quote.nextFollowUp || '')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!note.trim()) return
    onSaved(updateQuoteWithFollowUp(quote.id, { channel, note: note.trim(), statusAfter: status, nextFollowUp: next || undefined, createdBy: 'Usuario actual' }))
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
    <form onSubmit={submit} className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
      <div className="flex items-start justify-between border-b border-slate-200 p-5"><div><div className="text-xs font-bold text-sky-600">SEGUIMIENTO COMERCIAL</div><h2 className="mt-1 text-xl font-bold">Registrar respuesta</h2><div className="mt-1 text-sm text-slate-500">{quote.client} · {quote.code}</div></div><button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100"><X size={20}/></button></div>
      <div className="grid gap-4 p-5 md:grid-cols-2">
        <Field label="Canal"><select value={channel} onChange={e => setChannel(e.target.value as FollowUpChannel)} className="input">{Object.entries(followUpChannelLabel).filter(([k]) => k !== 'SYSTEM').map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Nuevo estado"><select value={status} onChange={e => setStatus(e.target.value as QuoteStatus)} className="input">{Object.entries(quoteStatusLabel).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <div className="md:col-span-2"><Field label="Respuesta / observación *"><textarea required value={note} onChange={e => setNote(e.target.value)} className="input min-h-28" placeholder="Ej.: Cliente indica que la propuesta está en evaluación interna..."/></Field></div>
        <Field label="Próximo seguimiento"><input type="date" value={next} onChange={e => setNext(e.target.value)} className="input"/></Field>
        <div className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500"><div className="font-semibold text-slate-700">Último contacto</div>{quote.lastContactAt ? dateTimeLabel(quote.lastContactAt) : 'Sin registro previo'}</div>
      </div>
      <div className="flex justify-end gap-3 border-t border-slate-200 p-5"><button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-4 py-2.5 font-semibold">Cancelar</button><button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white hover:bg-sky-700"><CheckCircle2 size={17}/>Guardar seguimiento</button></div>
    </form>
  </div>
}

function Field({label, children}:{label:string;children:React.ReactNode}) { return <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>{children}</label> }
