import { useMemo, useState } from 'react'
import { FileText, MessageSquarePlus, Plus, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { loadFollowUps, loadQuotes } from '../lib/quoteStore'
import { loadQuoteBuilderDrafts } from '../lib/quoteBuilderStore'
import type { CommercialQuote, QuoteFollowUp, QuoteStatus } from '../types/commercial'
import { quoteStatusLabel } from '../types/commercial'
import type { QuoteServiceType, QuoteSystem } from '../types/quoteBuilder'
import { ServiceCards, StepTitle, SystemCards } from '../components/QuoteEntryCards'
import { FollowUpModal } from './Dashboard'

const money = (n:number,c:'PEN'|'USD') => new Intl.NumberFormat('es-PE',{style:'currency',currency:c}).format(n)

function badge(status: QuoteStatus) {
  if (['WON','APPROVED'].includes(status)) return 'bg-emerald-50 text-emerald-700'
  if (['CHANGE_REQUESTED','NEGOTIATION','CLIENT_INTERESTED'].includes(status)) return 'bg-amber-50 text-amber-800'
  if (['NO_RESPONSE','REJECTED','LOST'].includes(status)) return 'bg-rose-50 text-rose-700'
  if (['SENT','AWAITING_RESPONSE'].includes(status)) return 'bg-sky-50 text-sky-700'
  return 'bg-slate-100 text-slate-700'
}

function draftReadyForProposal(draft: ReturnType<typeof loadQuoteBuilderDrafts>[number] | undefined) {
  if (!draft?.clientId || !draft.siteId || !draft.contactId) return false
  if (draft.serviceType === 'PREVENTIVE') return draft.preventiveInventory.some(x=>x.equipmentId && x.quantity>0)
  if (draft.serviceType === 'CORRECTIVE') return draft.correctiveIssues.some(x=>x.condition.trim() && x.proposedWork.trim())
  if (draft.serviceType === 'PROJECT') return Boolean(draft.project.scope.trim())
  return Boolean(draft.other.customServiceName.trim() && draft.other.description.trim())
}

export default function QuotesPage() {
  const navigate = useNavigate()
  const [quotes, setQuotes] = useState<CommercialQuote[]>(loadQuotes)
  const [followUps, setFollowUps] = useState<QuoteFollowUp[]>(loadFollowUps)
  const [query, setQuery] = useState('')
  const [system, setSystem] = useState('Todos')
  const [status, setStatus] = useState('Todos')
  const [selected, setSelected] = useState<CommercialQuote | null>(null)
  const [newQuoteSystem, setNewQuoteSystem] = useState<QuoteSystem|''>('')
  const drafts = useMemo(()=>loadQuoteBuilderDrafts(),[])
  const draftById = useMemo(()=>new Map(drafts.map(x=>[x.id,x])),[drafts])
  const draftIds = useMemo(()=>new Set(drafts.map(x=>x.id)),[drafts])

  const filtered = useMemo(() => quotes.filter(q => {
    const hay = `${q.code} ${q.client} ${q.site} ${q.service}`.toLowerCase()
    return (!query.trim() || hay.includes(query.trim().toLowerCase())) && (system === 'Todos' || q.system === system) && (status === 'Todos' || q.status === status)
  }), [quotes, query, system, status])

  function saved(r:{quotes:CommercialQuote[];followUps:QuoteFollowUp[]}) { setQuotes(r.quotes); setFollowUps(r.followUps); setSelected(null) }
  function beginService(service:QuoteServiceType) {
    if (!newQuoteSystem) return
    navigate(`/cotizaciones/nueva?system=${newQuoteSystem}&service=${service}`)
  }

  return <div className="mx-auto max-w-[1500px] p-5 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><div className="text-sm font-semibold text-sky-600">GESTIÓN COMERCIAL</div><h1 className="mt-1 text-3xl font-bold">Cotizaciones</h1><p className="mt-2 text-slate-500">Crea una propuesta por sistema y cartilla, o consulta el seguimiento de cotizaciones existentes.</p></div><Link to="/cotizaciones/nueva" className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-3 font-semibold text-white shadow-sm hover:bg-sky-700"><Plus size={18}/>Nueva cotización</Link></div>

    <section className="mt-6 rounded-[22px] border border-stone-200 bg-[#f8f5ef] p-4 shadow-sm md:p-5">
      <StepTitle number="01" title="Selecciona el sistema" subtitle="Elige el sistema para iniciar una nueva cotización." onClear={()=>setNewQuoteSystem('')}/>
      <SystemCards selected={newQuoteSystem} onSelect={setNewQuoteSystem}/>
      {newQuoteSystem&&<div className="mt-5 border-t border-stone-200 pt-5">
        <StepTitle number="02" title="Selecciona el tipo de servicio" subtitle={`Sistema seleccionado: ${newQuoteSystem}`}/>
        <ServiceCards system={newQuoteSystem} selected="" onSelect={beginService}/>
      </div>}
    </section>

    <div className="mb-3 mt-7 flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-950">Historial y seguimiento</h2><p className="mt-1 text-xs text-slate-500">El listado comercial aprobado se mantiene intacto debajo del acceso de nueva cotización.</p></div></div>
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="grid gap-3 border-b border-slate-200 p-4 md:grid-cols-[1fr_180px_230px]">
        <label className="relative"><Search size={18} className="absolute left-3 top-3 text-slate-400"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar cliente, código, sede o servicio..." className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 outline-none focus:border-sky-500"/></label>
        <select value={system} onChange={e=>setSystem(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2.5"><option>Todos</option><option>DACI</option><option>ACI</option><option>BCI</option><option>CCTV</option></select>
        <select value={status} onChange={e=>setStatus(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2.5"><option>Todos</option>{Object.entries(quoteStatusLabel).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Cotización</th><th className="px-4 py-3">Cliente</th><th className="px-4 py-3">Servicio</th><th className="px-4 py-3">Importe</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Próximo seguimiento</th><th className="px-4 py-3"></th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map(q => <tr key={q.id} className="hover:bg-slate-50"><td className="whitespace-nowrap px-4 py-4"><div className="font-mono text-xs font-semibold">{q.code}</div><div className="mt-1 text-xs text-slate-400">{q.system}</div></td><td className="px-4 py-4"><div className="font-semibold">{q.client}</div><div className="text-xs text-slate-400">{q.site}</div></td><td className="px-4 py-4 text-slate-600">{q.service}</td><td className="whitespace-nowrap px-4 py-4 font-semibold">{q.amount>0?money(q.amount,q.currency):q.directCost?<> <div>{money(q.directCost,q.currency)}</div><div className="mt-1 text-[10px] font-medium text-slate-400">Costo directo · borrador</div></>:money(0,q.currency)}</td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge(q.status)}`}>{quoteStatusLabel[q.status]}</span></td><td className="whitespace-nowrap px-4 py-4 text-slate-500">{q.nextFollowUp || '—'}</td><td className="px-4 py-4"><div className="flex flex-wrap gap-2">{draftIds.has(q.id)&&<button onClick={()=>navigate(`/cotizaciones/nueva?draft=${q.id}`)} className="inline-flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100">Continuar</button>}{draftReadyForProposal(draftById.get(q.id))&&<button onClick={()=>navigate(`/cotizaciones/${q.id}/propuesta`)} className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"><FileText size={15}/>PDF</button>}<button onClick={()=>setSelected(q)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-white"><MessageSquarePlus size={15}/>Seguimiento</button></div></td></tr>)}
            {!filtered.length && <tr><td colSpan={7} className="px-4 py-14 text-center text-slate-400">No se encontraron cotizaciones.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-400">{filtered.length} registros · {followUps.length} interacciones registradas</div>
    </div>
    {selected && <FollowUpModal quote={selected} onClose={()=>setSelected(null)} onSaved={saved}/>} 
  </div>
}
