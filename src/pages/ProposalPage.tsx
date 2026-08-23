import { useMemo, useState } from 'react'
import { ArrowLeft, FileDown, Save, ShieldCheck } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { loadQuoteBuilderDrafts } from '../lib/quoteBuilderStore'
import { loadClients, loadClientContacts, loadClientSites } from '../lib/clientStore'
import { buildProposalSections, loadQuoteDocument, saveQuoteDocument, sectionSaleTotal } from '../lib/quoteDocumentStore'
import type { QuoteDocumentConfig } from '../types/quoteDocument'

const money=(n:number,c:'PEN'|'USD')=>new Intl.NumberFormat('es-PE',{style:'currency',currency:c,minimumFractionDigits:2}).format(n)
const datePE=(iso:string)=>new Intl.DateTimeFormat('es-PE',{day:'2-digit',month:'long',year:'numeric'}).format(new Date(`${iso}T12:00:00`))
const lines=(text:string)=>text.split('\n').map(x=>x.trim()).filter(Boolean)

export default function ProposalPage(){
  const navigate=useNavigate(); const {id=''}=useParams()
  const draft=useMemo(()=>loadQuoteBuilderDrafts().find(x=>x.id===id),[id])
  const clients=useMemo(loadClients,[]), sites=useMemo(loadClientSites,[]), contacts=useMemo(loadClientContacts,[])
  const [saved,setSaved]=useState(false)
  const [error,setError]=useState('')
  const [doc,setDoc]=useState<QuoteDocumentConfig|null>(()=>draft?loadQuoteDocument(draft):null)
  if(!draft||!doc)return <div className="p-8"><button className="btn" onClick={()=>navigate('/cotizaciones')}>Volver</button><p className="mt-4 text-slate-500">No se encontró el detalle técnico de esta cotización.</p></div>
  const currentDoc = doc
  const client=clients.find(x=>x.id===draft.clientId), site=sites.find(x=>x.id===draft.siteId), contact=contacts.find(x=>x.id===draft.contactId)
  const sections=buildProposalSections(draft)
  const subtotal=sections.reduce((a,s)=>a+sectionSaleTotal(s,currentDoc),0)
  const igv=currentDoc.includeIgv?subtotal*(Math.max(0,currentDoc.igvPct)/100):0
  const total=subtotal+igv
  const missing=sections.flatMap(s=>s.priceMode==='SECTION'?(sectionSaleTotal(s,currentDoc)<=0?[s.title]:[]):s.details.filter(l=>(Number(doc.salePrices[l.key])||0)<=0).map(l=>l.description))

  function patch<K extends keyof QuoteDocumentConfig>(key:K,value:QuoteDocumentConfig[K]){setSaved(false);setDoc({...currentDoc,[key]:value})}
  function price(key:string,value:number){setSaved(false);setDoc({...currentDoc,salePrices:{...currentDoc.salePrices,[key]:Math.max(0,value)}})}
  function save(){setDoc(saveQuoteDocument(currentDoc));setSaved(true)}
  function printPdf(){
    if(missing.length){setError(`Faltan precios comerciales por definir: ${missing.slice(0,4).join(', ')}${missing.length>4?'…':''}`);return}
    saveQuoteDocument(currentDoc);setError('');setTimeout(()=>window.print(),80)
  }
  const currencyText=draft.currency==='PEN'?'Soles':'Dólares Americanos'

  return <div className="proposal-shell">
    <div className="proposal-toolbar screen-only">
      <button onClick={()=>navigate('/cotizaciones')} className="tool-btn"><ArrowLeft size={17}/>Cotizaciones</button>
      <div className="flex-1"><b>Plantilla comercial · {draft.code}</b><span className="block text-xs text-slate-500">Basada en la cotización manual GCM GROUP. Los costos internos no se imprimen.</span></div>
      <button onClick={save} className="tool-btn"><Save size={17}/>{saved?'Guardado':'Guardar plantilla'}</button>
      <button onClick={printPdf} className="tool-btn primary"><FileDown size={17}/>Generar PDF</button>
    </div>
    {error&&<div className="screen-only mx-auto mb-4 max-w-[1100px] rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800">{error}</div>}

    <div className="screen-only mx-auto mb-5 grid max-w-[1100px] gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
      <div className="md:col-span-2 flex items-center gap-2 border-b border-slate-100 pb-3"><ShieldCheck size={18} className="text-emerald-600"/><div><b>Configuración comercial del PDF</b><p className="text-xs text-slate-500">Define aquí lo que verá el cliente. La columna “Costo interno” es de control y nunca sale en el PDF.</p></div></div>
      <Field label="Asunto"><input className="input" value={currentDoc.subject} onChange={e=>patch('subject',e.target.value)}/></Field>
      <Field label="Proyecto"><input className="input" value={currentDoc.project} onChange={e=>patch('project',e.target.value)}/></Field>
      <Field label="Forma de pago"><textarea className="input min-h-24" value={currentDoc.paymentTerms} onChange={e=>patch('paymentTerms',e.target.value)}/></Field>
      <Field label="Tiempo de ejecución"><textarea className="input min-h-24" value={currentDoc.executionTime} onChange={e=>patch('executionTime',e.target.value)}/></Field>
      <Field label="Inclusiones"><textarea className="input min-h-36" value={currentDoc.inclusions} onChange={e=>patch('inclusions',e.target.value)}/></Field>
      <Field label="Exclusiones"><textarea className="input min-h-36" value={currentDoc.exclusions} onChange={e=>patch('exclusions',e.target.value)}/></Field>
      <div className="md:col-span-2"><Field label="Aclaraciones"><textarea className="input min-h-28" value={currentDoc.clarifications} onChange={e=>patch('clarifications',e.target.value)}/></Field></div>
      <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="grid gap-3 md:grid-cols-3"><label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={currentDoc.includeIgv} onChange={e=>patch('includeIgv',e.target.checked)}/>Incluir IGV en el total</label><Field label="IGV %"><input className="input" type="number" value={currentDoc.igvPct} onChange={e=>patch('igvPct',Number(e.target.value))}/></Field><div className="self-end rounded-lg bg-white p-3 text-sm"><span className="text-slate-500">Total comercial</span><b className="block text-lg">{money(total,draft.currency)}</b></div></div></div>
      <div className="md:col-span-2"><CommercialPricing sections={sections} doc={currentDoc} currency={draft.currency} onPrice={price}/></div>
    </div>

    <article className="proposal-print" id="proposal-document">
      <header className="quote-header">
        <img src="/gcm-logo.svg" className="gcm-logo"/>
        <div className="company-meta"><div><b>RUC:</b> 20611330694</div><div><b>Dirección:</b> Calle. Agustin Tovar N° 132 - Urb. Pando - San Miguel</div></div>
        <div className="quote-date">Lima, {datePE(draft.quoteDate)}</div>
        <div className="quote-code">{draft.code.replaceAll('-','_')}</div>
        <div className="client-meta">
          <div><b>Empresa:</b> {client?.businessName||'—'}</div>
          <div><b>Atención:</b> {contact?.position?`${contact.position} `:''}{contact?.fullName||'—'}</div>
          <div><b>Asunto:</b> {currentDoc.subject}</div>
          <div><b>Proyecto:</b> {currentDoc.project}{site?.name?` - ${site.name}`:''}</div>
        </div>
        <p className="intro">{doc.intro}</p>
      </header>

      <table className="quote-table"><thead><tr><th>ITEM</th><th>MARCA</th><th>DESCRIPCIÓN</th><th>UND<br/>MEDIDA</th><th>CANT</th><th>P. UNITARIO</th><th>P. TOTAL</th></tr></thead><tbody>
        {sections.map((section,si)=><SectionRows key={section.key} section={section} item={si+1} doc={currentDoc} currency={draft.currency}/>) }
        <tr className="total-row"><td colSpan={5}></td><td>PRECIO PARCIAL {draft.currency==='PEN'?'S/':'US$'}</td><td>{money(subtotal,draft.currency)}</td></tr>
        {currentDoc.includeIgv&&<><tr className="total-row minor"><td colSpan={5}></td><td>IGV {currentDoc.igvPct}%</td><td>{money(igv,draft.currency)}</td></tr><tr className="total-row grand"><td colSpan={5}></td><td>TOTAL</td><td>{money(total,draft.currency)}</td></tr></>}
      </tbody></table>

      <DocSection title="OBSERVACIONES:" items={[
        `Los precios están expresados en ${currencyText} - ${currentDoc.includeIgv?'Incluyen':'No Incluyen'} I.G.V.`,
        `Validez de la oferta: ${draft.validityDays} días.`,
        `Forma de Pago: ${currentDoc.paymentTerms.replaceAll('\n',' / ')}`,
        `Tiempo de instalación / ejecución: ${currentDoc.executionTime.replaceAll('\n',' ')}`,
        ...lines(currentDoc.additionalObservations),
      ]}/>
      <DocSection title="INCLUSIONES" items={lines(currentDoc.inclusions)}/>
      <DocSection title="EXCLUSIONES" items={lines(currentDoc.exclusions)}/>
      <DocSection title="ACLARACIONES:" items={lines(currentDoc.clarifications)}/>

      <footer className="quote-footer"><p>Esperando poder brindarles nuestros servicios.</p><p>Me despido de Ud.</p><p>Atentamente.</p><div className="signature"><b>{currentDoc.signerName}</b><br/><b>{currentDoc.signerCompany}</b><br/>CEL: {currentDoc.signerPhone}</div></footer>
    </article>
  </div>
}

function CommercialPricing({sections,doc,currency,onPrice}:{sections:any[];doc:QuoteDocumentConfig;currency:'PEN'|'USD';onPrice:(k:string,v:number)=>void}){
  return <div className="rounded-xl border border-slate-200 bg-white"><div className="border-b border-slate-200 p-3"><b>Precios comerciales por sección</b><p className="text-xs text-slate-500">El precio de venta es el único que se traslada al PDF. El costo interno se muestra aquí solo para control.</p></div><div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2 text-left">Sección / concepto</th><th className="px-3 py-2 text-right">Costo interno</th><th className="px-3 py-2 text-right">Precio de venta</th></tr></thead><tbody className="divide-y divide-slate-100">{sections.flatMap((s:any)=>s.priceMode==='SECTION'?[<tr key={s.key}><td className="px-3 py-3"><b>{s.title}</b><div className="text-xs text-slate-400">{s.summaryDescription}</div></td><td className="px-3 py-3 text-right text-slate-400">{money(s.internalCost,currency)}</td><td className="px-3 py-3"><input className="input ml-auto max-w-40 text-right" type="number" min="0" step="0.01" value={doc.salePrices[s.key]||0} onChange={e=>onPrice(s.key,Number(e.target.value))}/></td></tr>]:s.details.map((l:any)=><tr key={l.key}><td className="px-3 py-3"><b>{l.description}</b><div className="text-xs text-slate-400">{l.brand||'Sin marca'} · {l.quantity.toFixed(2)} {l.unit}</div></td><td className="px-3 py-3 text-right text-slate-400">{money(l.internalUnitCost,currency)} / {l.unit}</td><td className="px-3 py-3"><input className="input ml-auto max-w-40 text-right" type="number" min="0" step="0.01" value={doc.salePrices[l.key]||0} onChange={e=>onPrice(l.key,Number(e.target.value))}/></td></tr>))}</tbody></table></div></div>
}

function SectionRows({section,item,doc,currency}:{section:any;item:number;doc:QuoteDocumentConfig;currency:'PEN'|'USD'}){
  const total=sectionSaleTotal(section,doc)
  return <>
    <tr className="section-band"><td colSpan={7}>{section.title}</td></tr>
    <tr className="section-summary"><td>{item}</td><td>{section.brand||''}</td><td>{section.summaryDescription}</td><td></td><td>{section.priceMode==='SECTION'?1:''}</td><td></td><td>{money(total,currency)}</td></tr>
    {section.priceMode==='DETAILS'&&section.details.map((l:any)=><tr key={l.key} className="detail-row"><td></td><td>{l.brand}</td><td>- {l.description}</td><td>{l.unit}</td><td>{formatQty(l.quantity)}</td><td>{money(Number(doc.salePrices[l.key])||0,currency)}</td><td>{money((Number(doc.salePrices[l.key])||0)*l.quantity,currency)}</td></tr>)}
    {section.bullets?.map((b:string,i:number)=><tr key={`${section.key}-b-${i}`} className="bullet-row"><td></td><td></td><td>- {b}</td><td></td><td></td><td></td><td></td></tr>)}
  </>
}
function DocSection({title,items}:{title:string;items:string[]}){return <section className="doc-section"><h3>{title}</h3>{items.map((x,i)=><p key={i}><span>-</span>{x}</p>)}</section>}
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>{children}</label>}
function formatQty(n:number){return Number.isInteger(n)?String(n):n.toFixed(2)}
