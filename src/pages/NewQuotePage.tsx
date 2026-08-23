import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowLeft, BellRing, Boxes, Building2, Camera, ChevronRight,
  ClipboardCheck, Construction, Droplets, FileText, Gauge, LogOut, Plus, Save, Trash2, Wrench,
} from 'lucide-react'
import { loadClients, loadClientContacts, loadClientSites } from '../lib/clientStore'
import { loadEquipment } from '../lib/equipmentStore'
import { loadLabor, loadMaterials, loadSuppliers, loadTools } from '../lib/catalogStore'
import { loadPreventiveTariffs } from '../lib/tariffStore'
import { subscribeLiveDataChanges } from '../lib/liveData'
import { estimatePreventiveMaintenance, stripPreventiveAutoResources, syncPreventiveAutoResources } from '../lib/preventiveEstimator'
import { buildServiceName, clearActiveDraftId, getActiveDraftId, loadQuoteBuilderDraft, nextQuoteCode, persistDraft, persistWorkingDraft, setActiveDraftId } from '../lib/quoteBuilderStore'
import type { Equipment } from '../types/catalog'
import QuoteResourcesSection from '../components/QuoteResourcesSection'
import { emptyResourceSheet, summarizeResourceSheet } from '../lib/quoteCost'
import type {
  CorrectiveIssueLine, PreventiveInventoryLine, ProjectKind, QuoteBuilderDraft,
  QuoteServiceType, QuoteSystem,
} from '../types/quoteBuilder'
import { projectKindLabel, serviceTypeLabel } from '../types/quoteBuilder'

const systems: Array<{code: QuoteSystem; title: string; subtitle: string; icon: typeof BellRing}> = [
  { code:'DACI', title:'DACI', subtitle:'Detección y alarma', icon: BellRing },
  { code:'ACI', title:'ACI', subtitle:'Agua contra incendio', icon: Droplets },
  { code:'BCI', title:'BCI', subtitle:'Bombas contra incendio', icon: Gauge },
  { code:'CCTV', title:'CCTV', subtitle:'Videovigilancia', icon: Camera },
]

const services: Array<{type:QuoteServiceType; title:string; description:string; icon:typeof Wrench; suboptions:string[]}> = [
  { type:'PREVENTIVE', title:'Mantenimiento Preventivo', description:'Inspección, limpieza, pruebas, verificación funcional e inventario del sistema.', icon: ClipboardCheck, suboptions:['Inventario del sistema','Matriz preventiva','Recursos y HH','Costo directo'] },
  { type:'CORRECTIVE', title:'Mantenimiento Correctivo', description:'Diagnóstico, reparación, reemplazo y levantamiento de fallas u observaciones.', icon: Wrench, suboptions:['Fallas / observaciones','Diagnóstico técnico','Repuestos','Recursos y costos'] },
  { type:'PROJECT', title:'Proyecto', description:'Ingeniería, suministro, instalación, programación, pruebas y puesta en marcha.', icon: Construction, suboptions:['Alcance','Metrado','Suministro','Instalación y pruebas'] },
  { type:'OTHER', title:'Otros', description:'Programación, diagnóstico, capacitación, visita técnica u otro servicio personalizado.', icon: FileText, suboptions:['Servicio personalizado','Alcance','Recursos','Costos y observaciones'] },
]

const today = () => new Date().toISOString().slice(0,10)
const blankInventory = (): PreventiveInventoryLine => ({id:crypto.randomUUID(),equipmentId:'',quantity:1,area:'',notes:''})
const blankIssue = (): CorrectiveIssueLine => ({id:crypto.randomUUID(),equipmentId:'',quantity:1,condition:'',proposedWork:'',replacementRequired:false,replacementEquipmentId:'',notes:''})

export default function NewQuotePage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const systemParam = searchParams.get('system')
  const serviceParam = searchParams.get('service')
  const draftParam = searchParams.get('draft')
  const initialSystem = systems.some(x=>x.code===systemParam) ? systemParam as QuoteSystem : ''
  const initialService = initialSystem && services.some(x=>x.type===serviceParam) ? serviceParam as QuoteServiceType : ''
  const [liveRevision, setLiveRevision] = useState(0)
  const [lastLiveRefresh, setLastLiveRefresh] = useState(new Date().toISOString())
  const [lastLiveSource, setLastLiveSource] = useState('Datos cargados')
  const clients = useMemo(loadClients, [])
  const sites = useMemo(loadClientSites, [])
  const contacts = useMemo(loadClientContacts, [])
  const equipment = useMemo(loadEquipment, [liveRevision])
  const materials = useMemo(loadMaterials, [liveRevision])
  const tools = useMemo(loadTools, [liveRevision])
  const labor = useMemo(loadLabor, [liveRevision])
  const suppliers = useMemo(loadSuppliers, [liveRevision])
  const preventiveTariffs = useMemo(loadPreventiveTariffs, [liveRevision])

  const [system, setSystem] = useState<QuoteSystem | ''>(initialSystem)
  const [serviceType, setServiceType] = useState<QuoteServiceType | ''>(initialService)
  const [clientId, setClientId] = useState('')
  const [siteId, setSiteId] = useState('')
  const [contactId, setContactId] = useState('')
  const [currency, setCurrency] = useState<'PEN'|'USD'>('PEN')
  const [quoteDate, setQuoteDate] = useState(today())
  const [validityDays, setValidityDays] = useState(15)
  const [owner, setOwner] = useState('Edwin Guevara')
  const [notes, setNotes] = useState('')
  const [resourceSheet, setResourceSheet] = useState(emptyResourceSheet)
  const [preventiveInventory, setPreventiveInventory] = useState<PreventiveInventoryLine[]>([blankInventory()])
  const [correctiveIssues, setCorrectiveIssues] = useState<CorrectiveIssueLine[]>([blankIssue()])
  const [projectKind, setProjectKind] = useState<ProjectKind>('NEW')
  const [projectScope, setProjectScope] = useState('')
  const [engineeringNotes, setEngineeringNotes] = useState('')
  const [otherServiceName, setOtherServiceName] = useState('')
  const [otherDescription, setOtherDescription] = useState('')
  const [error, setError] = useState('')
  const [draftId, setDraftId] = useState('')
  const [draftCode, setDraftCode] = useState('')
  const [draftCreatedAt, setDraftCreatedAt] = useState('')
  const [autoSaveAt, setAutoSaveAt] = useState('')
  const [autoSaveState, setAutoSaveState] = useState<'idle'|'saved'|'recovered'>('idle')
  const hydratedRef = useRef(false)

  useEffect(() => {
    if (hydratedRef.current) return
    hydratedRef.current = true
    const requestedId = draftParam || ((!systemParam && !serviceParam) ? getActiveDraftId() : '')
    if (!requestedId) return
    const existing = loadQuoteBuilderDraft(requestedId)
    if (!existing) { clearActiveDraftId(requestedId); return }
    setDraftId(existing.id); setDraftCode(existing.code); setDraftCreatedAt(existing.createdAt)
    setSystem(existing.system); setServiceType(existing.serviceType)
    setClientId(existing.clientId || ''); setSiteId(existing.siteId || ''); setContactId(existing.contactId || '')
    setCurrency(existing.currency); setQuoteDate(existing.quoteDate); setValidityDays(existing.validityDays)
    setOwner(existing.owner || ''); setNotes(existing.notes || '')
    setPreventiveInventory(existing.preventiveInventory?.length ? existing.preventiveInventory : [blankInventory()])
    setCorrectiveIssues(existing.correctiveIssues?.length ? existing.correctiveIssues : [blankIssue()])
    setProjectKind(existing.project?.projectKind || 'NEW'); setProjectScope(existing.project?.scope || ''); setEngineeringNotes(existing.project?.engineeringNotes || '')
    setOtherServiceName(existing.other?.customServiceName || ''); setOtherDescription(existing.other?.description || '')
    setResourceSheet(existing.resourceSheet || emptyResourceSheet())
    setActiveDraftId(existing.id)
    setAutoSaveAt(existing.updatedAt || existing.createdAt)
    setAutoSaveState('recovered')
    setSearchParams({system:existing.system, service:existing.serviceType, draft:existing.id}, {replace:true})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => subscribeLiveDataChanges(change => {
    setLastLiveRefresh(change.at)
    setLastLiveSource(change.source || 'Catálogo actualizado')
    setLiveRevision(v => v + 1)
  }), [])

  function forceLiveRefresh() {
    setLastLiveRefresh(new Date().toISOString())
    setLastLiveSource('Recalculo manual')
    setLiveRevision(v => v + 1)
  }

  const activeClients = clients.filter(x=>x.status==='Activo')
  const clientSites = sites.filter(x=>x.clientId===clientId && x.status==='Activo')
  const clientContacts = contacts.filter(x=>x.clientId===clientId && x.status==='Activo' && (!x.siteId || x.siteId===siteId))
  const systemEquipment = equipment.filter(x=>x.system===system && x.status==='Activo')
  const quotableEquipment = systemEquipment.filter(isQuotableEquipment)
  const invalidEquipmentCount = systemEquipment.length - quotableEquipment.length
  const codePreview = draftCode || (system ? nextQuoteCode(system, quoteDate) : 'Se generará automáticamente')

  const preventiveResourceFingerprint = preventiveInventory.map(x=>`${x.id}:${x.equipmentId}:${x.quantity}`).join('|')
  const preventiveEstimate = useMemo(() => estimatePreventiveMaintenance({
    inventory: preventiveInventory, equipment, tariffs: preventiveTariffs, materials, tools, labor,
    quoteCurrency: currency, exchangeRatePenPerUsd: resourceSheet.exchangeRatePenPerUsd,
  }), [preventiveInventory, equipment, preventiveTariffs, materials, tools, labor, currency, resourceSheet.exchangeRatePenPerUsd])

  // V0.8: the preventive matrix automatically proposes HH, consumables and tools in the resource sheet.
  // Manual lines are preserved. Only PREVENTIVE_MATRIX lines are rebuilt when the technical inventory changes.
  useEffect(() => {
    setResourceSheet(prev => {
      const next = serviceType === 'PREVENTIVE'
        ? syncPreventiveAutoResources({sheet:prev, inventory:preventiveInventory, equipment, tariffs:preventiveTariffs, materials, tools, labor, suppliers})
        : stripPreventiveAutoResources(prev)
      return JSON.stringify(next) === JSON.stringify(prev) ? prev : next
    })
  }, [serviceType, preventiveResourceFingerprint, equipment, preventiveTariffs, materials, tools, labor, suppliers])


  useEffect(() => {
    if (!system || !serviceType || draftId) return
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    const code = nextQuoteCode(system, quoteDate)
    setDraftId(id); setDraftCode(code); setDraftCreatedAt(now); setActiveDraftId(id)
    setSearchParams({system, service:serviceType, draft:id}, {replace:true})
  }, [system, serviceType, draftId, quoteDate, setSearchParams])

  function buildCurrentDraft(): QuoteBuilderDraft | null {
    if (!system || !serviceType || !draftId || !draftCode) return null
    const now = new Date().toISOString()
    const custom = serviceType==='OTHER' ? otherServiceName : ''
    const costSummary = summarizeResourceSheet(resourceSheet, currency)
    return {
      id:draftId, code:draftCode, system, serviceType,
      serviceName:buildServiceName(system, serviceType, custom),
      clientId, siteId, contactId, currency, quoteDate, validityDays,
      owner:owner.trim(), notes:notes.trim(), status:'DRAFT',
      preventiveInventory,
      correctiveIssues,
      project:{projectKind, scope:projectScope, engineeringNotes},
      other:{customServiceName:otherServiceName, description:otherDescription},
      resourceSheet, costSummary,
      createdAt:draftCreatedAt || now, updatedAt:now,
    }
  }

  function saveCurrentProgress() {
    const draft = buildCurrentDraft()
    if (!draft) return null
    const client = clients.find(x=>x.id===clientId)
    const site = sites.find(x=>x.id===siteId)
    persistWorkingDraft(draft, client?.businessName || '', site?.name || '')
    setAutoSaveAt(draft.updatedAt); setAutoSaveState('saved')
    return draft
  }

  // Autosave inmediato: cualquier cambio de datos, inventario o recursos queda persistido.
  useEffect(() => {
    if (!hydratedRef.current || !draftId || !draftCode || !system || !serviceType) return
    saveCurrentProgress()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, draftCode, system, serviceType, clientId, siteId, contactId, currency, quoteDate, validityDays, owner, notes,
      preventiveInventory, correctiveIssues, projectKind, projectScope, engineeringNotes, otherServiceName, otherDescription, resourceSheet])

  function selectSystem(value: QuoteSystem) {
    if (value !== system) {
      saveCurrentProgress()
      setDraftId(''); setDraftCode(''); setDraftCreatedAt(''); setAutoSaveState('idle')
      setSystem(value)
      setServiceType('')
      setClientId(''); setSiteId(''); setContactId('')
      setPreventiveInventory([blankInventory()])
      setCorrectiveIssues([blankIssue()])
      setProjectKind('NEW'); setProjectScope(''); setEngineeringNotes('')
      setOtherServiceName(''); setOtherDescription('')
      setResourceSheet(emptyResourceSheet())
    }
    setSearchParams({system:value})
    setError('')
  }
  function selectService(value: QuoteServiceType) {
    setServiceType(value)
    if (system) setSearchParams({system, service:value})
    setError('')
  }
  function clearQuote() {
    if (draftId && !window.confirm('La cotización actual ya está guardada como borrador. ¿Deseas limpiar la pantalla y comenzar otra?')) return
    saveCurrentProgress(); clearActiveDraftId(draftId)
    setSearchParams({})
    setDraftId(''); setDraftCode(''); setDraftCreatedAt(''); setAutoSaveAt(''); setAutoSaveState('idle')
    setSystem(''); setServiceType('')
    setClientId(''); setSiteId(''); setContactId('')
    setCurrency('PEN'); setQuoteDate(today()); setValidityDays(15)
    setNotes(''); setPreventiveInventory([blankInventory()]); setCorrectiveIssues([blankIssue()])
    setProjectKind('NEW'); setProjectScope(''); setEngineeringNotes('')
    setOtherServiceName(''); setOtherDescription(''); setResourceSheet(emptyResourceSheet()); setError('')
  }
  function leaveQuote() { saveCurrentProgress(); navigate('/cotizaciones') }
  function changeClient(value:string) { setClientId(value); setSiteId(''); setContactId('') }
  function changeSite(value:string) { setSiteId(value); setContactId('') }

  function saveDraft() {
    if (!system || !serviceType) return
    if (!clientId || !siteId || !contactId) { setError('Cliente, sede y contacto son obligatorios para guardar la cotización.'); return }
    if (!owner.trim()) { setError('El responsable de la cotización es obligatorio.'); return }
    if (serviceType==='PREVENTIVE') {
      const lines = preventiveInventory.filter(x=>x.equipmentId && x.quantity>0)
      if (!lines.length) { setError('Agrega por lo menos un equipo válido al inventario del mantenimiento preventivo.'); return }
    }
    if (serviceType==='CORRECTIVE') {
      const lines = correctiveIssues.filter(x=>x.condition.trim() && x.proposedWork.trim())
      if (!lines.length) { setError('Registra por lo menos una falla/observación y el trabajo propuesto.'); return }
    }
    if (serviceType==='PROJECT' && !projectScope.trim()) { setError('Describe el alcance principal del proyecto.'); return }
    if (serviceType==='OTHER' && (!otherServiceName.trim() || !otherDescription.trim())) { setError('Indica el nombre y la descripción del servicio personalizado.'); return }

    const now = new Date().toISOString()
    const client = clients.find(x=>x.id===clientId)!
    const site = sites.find(x=>x.id===siteId)!
    const custom = serviceType==='OTHER' ? otherServiceName : ''
    const costSummary = summarizeResourceSheet(resourceSheet, currency)
    const draft: QuoteBuilderDraft = {
      id: draftId || crypto.randomUUID(),
      code: draftCode || nextQuoteCode(system, quoteDate),
      system,
      serviceType,
      serviceName: buildServiceName(system, serviceType, custom),
      clientId, siteId, contactId, currency, quoteDate, validityDays, owner:owner.trim(), notes:notes.trim(), status:'DRAFT',
      preventiveInventory: preventiveInventory.filter(x=>x.equipmentId && x.quantity>0),
      correctiveIssues: correctiveIssues.filter(x=>x.condition.trim() || x.proposedWork.trim() || x.equipmentId),
      project: {projectKind, scope:projectScope.trim(), engineeringNotes:engineeringNotes.trim()},
      other: {customServiceName:otherServiceName.trim(), description:otherDescription.trim()},
      resourceSheet,
      costSummary,
      createdAt:draftCreatedAt || now, updatedAt:now,
    }
    persistDraft(draft, client.businessName, site.name)
    clearActiveDraftId(draft.id)
    navigate('/cotizaciones')
  }

  return <div className="mx-auto max-w-[1550px] p-5 md:p-8">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <button onClick={leaveQuote} className="rounded-xl border border-slate-300 bg-white p-2.5 hover:bg-slate-50" title="Volver a cotizaciones"><ArrowLeft size={20}/></button>
        <div><div className="text-sm font-semibold text-red-500">NUEVA COTIZACIÓN</div><h1 className="mt-1 text-3xl font-bold text-slate-950">Construye la propuesta paso a paso</h1><p className="mt-1 text-sm text-slate-500">Selecciona el sistema y la cartilla; dentro del mismo flujo completa la cotización.</p></div>
      </div>
      {serviceType&&<button onClick={leaveQuote} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50"><LogOut size={17}/>Salir de cartilla</button>}
    </div>

    {serviceType && <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${autoSaveState==='recovered'?'border-sky-200 bg-sky-50 text-sky-800':'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
      <div><b>{autoSaveState==='recovered'?'Borrador recuperado':'Guardado automático activo'}</b><span className="ml-2">{draftCode || codePreview}</span>{autoSaveAt&&<span className="ml-2 text-xs opacity-70">· {new Date(autoSaveAt).toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</span>}</div>
      <span className="text-xs font-semibold">Puedes cambiar de módulo y continuar después sin perder el avance.</span>
    </div>}

    <div className="space-y-5 rounded-[24px] border border-stone-200 bg-[#f8f5ef] p-4 shadow-sm md:p-6">
      <WizardHeader number="01" title="Selecciona el sistema" onClear={clearQuote}/>
      <SystemSelection selected={system} onSelect={selectSystem}/>

      {system && <>
        <div className="border-t border-stone-200 pt-5">
          <WizardHeader number="02" title="Selecciona el tipo de servicio" subtitle={`Sistema seleccionado: ${system}`}/>
          <ServiceSelection system={system} selected={serviceType} onSelect={selectService}/>
        </div>
      </>}

      {system && serviceType && <div className="border-t border-stone-200 pt-5">
        <WizardHeader number="03" title="Datos de la cotización" subtitle={`${serviceTypeLabel[serviceType]} · ${system}`}/>
        <CommonHeader
          codePreview={codePreview} system={system} serviceType={serviceType}
          clients={activeClients} sites={clientSites} contacts={clientContacts}
          clientId={clientId} siteId={siteId} contactId={contactId}
          currency={currency} quoteDate={quoteDate} validityDays={validityDays} owner={owner} notes={notes}
          onClient={changeClient} onSite={changeSite} onContact={setContactId} onCurrency={setCurrency}
          onQuoteDate={setQuoteDate} onValidity={setValidityDays} onOwner={setOwner} onNotes={setNotes}
        />

        <div className="mt-5">
          <WizardHeader number="04" title="Desarrollo de la cotización" subtitle="Contenido técnico según la cartilla seleccionada"/>
        </div>
        {serviceType==='PREVENTIVE' && <PreventiveSection equipment={quotableEquipment} invalidCount={invalidEquipmentCount} lines={preventiveInventory} setLines={setPreventiveInventory} estimate={preventiveEstimate} currency={currency} lastLiveRefresh={lastLiveRefresh} lastLiveSource={lastLiveSource} onForceRefresh={forceLiveRefresh}/>}
        {serviceType==='CORRECTIVE' && <CorrectiveSection equipment={quotableEquipment} invalidCount={invalidEquipmentCount} lines={correctiveIssues} setLines={setCorrectiveIssues}/>}
        {serviceType==='PROJECT' && <ProjectSection kind={projectKind} setKind={setProjectKind} scope={projectScope} setScope={setProjectScope} engineeringNotes={engineeringNotes} setEngineeringNotes={setEngineeringNotes}/>}
        {serviceType==='OTHER' && <OtherSection name={otherServiceName} setName={setOtherServiceName} description={otherDescription} setDescription={setOtherDescription}/>}

        <div className="mt-6 border-t border-stone-200 pt-5">
          <WizardHeader number="05" title="Hoja de recursos y costo directo" subtitle="Recursos tomados de los catálogos maestros, con snapshot de precios y conversión PEN / USD."/>
          <QuoteResourcesSection system={system} quoteCurrency={currency} sheet={resourceSheet} onChange={setResourceSheet}/>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4"><div><div className="font-semibold">Borrador de cotización</div><p className="mt-1 text-sm text-slate-500">El avance se guarda automáticamente. El botón confirma el borrador cuando ya completaste los datos obligatorios; los precios aplicados quedan congelados en ese borrador.</p></div><button onClick={saveDraft} className="inline-flex items-center gap-2 rounded-xl bg-red-500 px-5 py-3 font-semibold text-white hover:bg-red-600"><Save size={18}/>Guardar borrador</button></div>
          {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">{error}</div>}
        </div>
      </div>}
    </div>
  </div>
}

function WizardHeader({number,title,subtitle,onClear}:{number:string;title:string;subtitle?:string;onClear?:()=>void}) {
  return <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-start gap-3"><span className="pt-0.5 text-xs font-black tracking-wider text-red-500">{number}</span><div><h2 className="text-lg font-bold text-slate-950">{title}</h2>{subtitle&&<p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}</div></div>
    {onClear&&<button onClick={onClear} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-white hover:text-slate-800">↻ Limpiar</button>}
  </div>
}

function SystemSelection({selected,onSelect}:{selected:QuoteSystem|'';onSelect:(s:QuoteSystem)=>void}) {
  return <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{systems.map(s=>{const Icon=s.icon;const active=selected===s.code;return <button key={s.code} onClick={()=>onSelect(s.code)} className={`group flex min-h-[78px] items-center gap-4 rounded-xl border bg-white px-3.5 py-3 text-left transition ${active?'border-red-500 ring-2 ring-red-100':'border-stone-300 hover:border-red-300 hover:shadow-sm'}`}>
    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-red-50 text-red-500"><Icon size={22}/></div>
    <div className="min-w-0 flex-1"><div className="text-base font-extrabold text-slate-950">{s.title}</div><div className="mt-0.5 truncate text-[11px] text-slate-500">{s.subtitle}</div></div>
    <span title={`${services.length} tipos de servicio disponibles`} className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">{services.length}</span>
  </button>})}</div>
}

function ServiceSelection({system,selected,onSelect}:{system:QuoteSystem;selected:QuoteServiceType|'';onSelect:(t:QuoteServiceType)=>void}) {
  return <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{services.map(s=>{const Icon=s.icon;const active=selected===s.type;return <button key={s.type} onClick={()=>onSelect(s.type)} className={`group flex min-h-[250px] flex-col rounded-xl border bg-white p-4 text-left transition ${active?'border-red-500 ring-2 ring-red-100 shadow-sm':'border-stone-300 hover:border-red-300 hover:shadow-sm'}`}>
    <div className="flex items-start gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-500"><Icon size={20}/></div><div><h3 className="font-extrabold text-slate-950">{s.title}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{s.description}</p></div></div>
    <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/80 p-2.5"><div className="mb-1.5 text-[9px] font-black uppercase tracking-[.12em] text-slate-400">Subopciones</div><div className="space-y-1.5">{s.suboptions.map(item=><div key={item} className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-600"><ChevronRight size={12} className="text-red-400"/>{item}</div>)}</div></div>
    <div className={`mt-auto inline-flex items-center gap-1 pt-3 text-xs font-bold ${active?'text-red-600':'text-slate-500 group-hover:text-red-500'}`}>{active?'Seleccionado':'Entrar a cartilla'} {system}<ChevronRight size={14}/></div>
  </button>})}</div>
}

function CommonHeader(props:{
  codePreview:string;system:QuoteSystem;serviceType:QuoteServiceType;clients:any[];sites:any[];contacts:any[];
  clientId:string;siteId:string;contactId:string;currency:'PEN'|'USD';quoteDate:string;validityDays:number;owner:string;notes:string;
  onClient:(v:string)=>void;onSite:(v:string)=>void;onContact:(v:string)=>void;onCurrency:(v:'PEN'|'USD')=>void;onQuoteDate:(v:string)=>void;onValidity:(v:number)=>void;onOwner:(v:string)=>void;onNotes:(v:string)=>void;
}) {
  return <div className="rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-200 p-5"><div className="flex items-center gap-2 font-bold"><Building2 size={19} className="text-sky-600"/>Datos de la cotización</div><p className="mt-1 text-sm text-slate-500">Cliente, sede y contacto se filtran usando el maestro creado en V0.5.</p></div><div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
    <Field label="Código"><div className="input bg-slate-50 font-mono text-sm font-semibold text-slate-600">{props.codePreview}</div></Field>
    <Field label="Sistema"><div className="input bg-slate-50 font-semibold">{props.system}</div></Field>
    <Field label="Cartilla"><div className="input bg-slate-50 font-semibold">{serviceTypeLabel[props.serviceType]}</div></Field>
    <Field label="Moneda *"><select className="input" value={props.currency} onChange={e=>props.onCurrency(e.target.value as 'PEN'|'USD')}><option value="PEN">Soles (PEN / S/)</option><option value="USD">Dólares (USD / US$)</option></select></Field>
    <Field label="Cliente *"><select className="input" value={props.clientId} onChange={e=>props.onClient(e.target.value)}><option value="">Seleccionar cliente</option>{props.clients.map(x=><option key={x.id} value={x.id}>{x.businessName} · {x.ruc}</option>)}</select></Field>
    <Field label="Sede *"><select className="input" value={props.siteId} disabled={!props.clientId} onChange={e=>props.onSite(e.target.value)}><option value="">{props.clientId?'Seleccionar sede':'Selecciona primero el cliente'}</option>{props.sites.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
    <Field label="Contacto *"><select className="input" value={props.contactId} disabled={!props.clientId} onChange={e=>props.onContact(e.target.value)}><option value="">{props.clientId?'Seleccionar contacto':'Selecciona primero el cliente'}</option>{props.contacts.map(x=><option key={x.id} value={x.id}>{x.fullName}{x.position?` · ${x.position}`:''}</option>)}</select></Field>
    <Field label="Fecha *"><input className="input" type="date" value={props.quoteDate} onChange={e=>props.onQuoteDate(e.target.value)}/></Field>
    <Field label="Validez (días) *"><input className="input" type="number" min="1" value={props.validityDays} onChange={e=>props.onValidity(Number(e.target.value))}/></Field>
    <Field label="Responsable *"><input className="input" value={props.owner} onChange={e=>props.onOwner(e.target.value)}/></Field>
    <div className="md:col-span-2"><Field label="Observaciones generales"><textarea className="input min-h-20" value={props.notes} onChange={e=>props.onNotes(e.target.value)} placeholder="Condiciones o notas generales de esta propuesta..."/></Field></div>
  </div></div>
}

function PreventiveSection({equipment,invalidCount,lines,setLines,estimate,currency,lastLiveRefresh,lastLiveSource,onForceRefresh}:{equipment:Equipment[];invalidCount:number;lines:PreventiveInventoryLine[];setLines:(v:PreventiveInventoryLine[])=>void;estimate:ReturnType<typeof estimatePreventiveMaintenance>;currency:'PEN'|'USD';lastLiveRefresh:string;lastLiveSource:string;onForceRefresh:()=>void}) {
  function patch(id:string,p:Partial<PreventiveInventoryLine>){setLines(lines.map(x=>x.id===id?{...x,...p}:x))}
  const money=(n:number)=>new Intl.NumberFormat('es-PE',{style:'currency',currency,minimumFractionDigits:2}).format(n||0)
  const estimateByLine=new Map(estimate.lines.map(x=>[x.inventoryLineId,x]))
  const statusMeta=(status:string)=>status==='CALCULATED'
    ? {label:'Calculado',cls:'bg-emerald-50 text-emerald-700 border-emerald-200'}
    : status==='NO_MATRIX'
      ? {label:'Sin matriz',cls:'bg-amber-50 text-amber-700 border-amber-200'}
      : status==='EXCHANGE_RATE'
        ? {label:'Falta T.C.',cls:'bg-orange-50 text-orange-700 border-orange-200'}
        : status==='MISSING_PRICE'
          ? {label:'Revisar costos',cls:'bg-rose-50 text-rose-700 border-rose-200'}
          : {label:'Incompleta',cls:'bg-slate-100 text-slate-600 border-slate-200'}

  return <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
      <div>
        <div className="flex items-center gap-2 font-bold"><Boxes size={19} className="text-sky-600"/>Inventario del sistema</div>
        <p className="mt-1 text-sm text-slate-500">El inventario activa automáticamente la matriz preventiva: HH, consumibles, herramientas y costo base de mantenimiento. El precio de compra del equipo existente no se suma.</p>
      </div>
      <button onClick={()=>setLines([...lines,blankInventory()])} className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-700"><Plus size={17}/>Agregar equipo</button>
    </div>
    {invalidCount>0 && <div className="mx-5 mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><AlertTriangle size={19} className="shrink-0"/><div><b>{invalidCount} equipo(s) del catálogo no están habilitados para cotizar.</b><div>Completa Marca, Modelo y Unidad en el módulo Equipos. No se ha modificado ni eliminado ningún registro.</div></div></div>}
    <div className="overflow-x-auto p-5">
      <table className="min-w-[1540px] w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr>
          <th className="px-3 py-3">Equipo *</th><th className="px-3 py-3">Marca / Modelo</th><th className="px-3 py-3">Cantidad *</th><th className="px-3 py-3">Und.</th>
          <th className="px-3 py-3">Matriz / tiempo</th><th className="px-3 py-3">HH estimadas</th><th className="px-3 py-3">Costo mantenimiento</th><th className="px-3 py-3">Estado</th>
          <th className="px-3 py-3">Área / ubicación</th><th className="px-3 py-3">Observación</th><th></th>
        </tr></thead>
        <tbody className="divide-y divide-slate-100">{lines.map(line=>{const eq=equipment.find(x=>x.id===line.equipmentId);const est=estimateByLine.get(line.id);const sm=statusMeta(est?.status||'NO_MATRIX');const detail=est?[`Mano de obra: ${money(est.laborCost)}`,`Consumibles: ${money(est.materialCost)}`,`Herramientas: ${money(est.toolCost)}`,...est.warnings].join('\n'):'';return <tr key={line.id} className={est?.status==='NO_MATRIX'&&line.equipmentId?'bg-amber-50/20':''}>
          <td className="px-3 py-3"><select className="input min-w-64" value={line.equipmentId} onChange={e=>patch(line.id,{equipmentId:e.target.value})}><option value="">Seleccionar equipo</option>{equipment.map(x=><option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}</select></td>
          <td className="px-3 py-3 text-slate-600">{eq?`${eq.brand} / ${eq.model}`:'—'}</td>
          <td className="px-3 py-3"><input className="input w-24" type="number" min="1" value={line.quantity} onChange={e=>patch(line.id,{quantity:Number(e.target.value)})}/></td>
          <td className="px-3 py-3">{eq?.unit||'—'}</td>
          <td className="px-3 py-3">{est?.tariffCode?<div className="min-w-44"><div className="font-mono text-[11px] font-bold text-sky-700">{est.tariffCode}</div><div className="mt-1 text-xs text-slate-600">{est.minutesPerUnit.toFixed(1)} min/und · {(60/est.minutesPerUnit).toFixed(2)} und/h</div><div className="mt-0.5 max-w-52 truncate text-[11px] text-slate-400" title={est.activity}>{est.activity}</div></div>:<span className="text-xs text-slate-400">Sin regla vinculada</span>}</td>
          <td className="px-3 py-3">{est?.tariffCode?<div><b className="text-slate-900">{est.totalLaborHH.toFixed(2)} HH</b><div className="mt-1 text-[11px] text-slate-400">{est.laborProfileName||est.laborProfileCode} · {est.laborHeadcount} pers.</div></div>:'—'}</td>
          <td className="px-3 py-3"><div title={detail} className="min-w-36"><b className="text-slate-950">{est?.tariffCode?money(est.totalCost):'—'}</b>{est?.tariffCode&&<div className="mt-1 text-[11px] text-slate-400">MO {money(est.laborCost)} · MAT {money(est.materialCost)} · HER {money(est.toolCost)}</div>}</div></td>
          <td className="px-3 py-3"><span title={est?.warnings.join('\n')||''} className={`inline-flex whitespace-nowrap rounded-full border px-2 py-1 text-[10px] font-bold ${sm.cls}`}>{sm.label}</span></td>
          <td className="px-3 py-3"><input className="input min-w-40" value={line.area} onChange={e=>patch(line.id,{area:e.target.value})} placeholder="Ej.: Piso 1"/></td>
          <td className="px-3 py-3"><input className="input min-w-48" value={line.notes} onChange={e=>patch(line.id,{notes:e.target.value})} placeholder="Opcional"/></td>
          <td className="px-3 py-3"><button disabled={lines.length===1} onClick={()=>setLines(lines.filter(x=>x.id!==line.id))} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-30"><Trash2 size={17}/></button></td>
        </tr>})}</tbody>
      </table>
    </div>
    <div className="border-t border-slate-100 px-5 py-4 text-sm text-slate-500">Inventario actual: <b className="text-slate-700">{lines.filter(x=>x.equipmentId).reduce((s,x)=>s+(Number(x.quantity)||0),0)} unidades</b> en {lines.filter(x=>x.equipmentId).length} líneas.</div>

    <div className="border-t border-slate-200 bg-slate-50/70 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><div className="font-bold text-slate-900">Resumen preventivo generado</div><div className="mt-1 text-xs text-slate-500">Costo base automático según matrices activas y costos vigentes de los catálogos maestros.</div><div className="mt-1 text-[11px] font-semibold text-emerald-700">● Sincronizado en vivo · {new Date(lastLiveRefresh).toLocaleTimeString('es-PE')} · {lastLiveSource}</div></div><div className="flex items-center gap-2"><button type="button" onClick={onForceRefresh} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50">↻ Recalcular ahora</button><span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-700">{estimate.calculatedLines}/{estimate.lines.length} líneas calculadas</span></div></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryBox label="HH técnicas" value={`${estimate.totalLaborHH.toFixed(2)} HH`} />
        <SummaryBox label="Mano de obra" value={money(estimate.laborCost)} />
        <SummaryBox label="Consumibles" value={money(estimate.materialCost)} />
        <SummaryBox label="Herramientas" value={money(estimate.toolCost)} />
        <SummaryBox label="Costo base preventivo" value={money(estimate.totalCost)} strong />
      </div>
      {(estimate.missingMatrices>0||estimate.warnings>0)&&<div className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertTriangle size={16} className="shrink-0"/><span><b>Revisión requerida:</b> {estimate.missingMatrices} línea(s) sin matriz y {estimate.warnings} línea(s) con advertencias. Las líneas sin matriz no generan costo automático hasta configurar su tarifario.</span></div>}
      <p className="mt-3 text-[11px] leading-5 text-slate-400">La matriz genera automáticamente recursos en la Hoja de Recursos. EPP, SCTR, movilidad, viáticos y otros costos generales no se repiten por cada equipo; se agregan una sola vez cuando corresponda al servicio.</p>
    </div>
  </div>
}

function SummaryBox({label,value,strong=false}:{label:string;value:string;strong?:boolean}){return <div className={`rounded-xl border p-3 ${strong?'border-sky-200 bg-sky-50':'border-slate-200 bg-white'}`}><div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</div><div className={`mt-1 ${strong?'text-lg font-black text-sky-800':'font-bold text-slate-800'}`}>{value}</div></div>}

function CorrectiveSection({equipment,invalidCount,lines,setLines}:{equipment:Equipment[];invalidCount:number;lines:CorrectiveIssueLine[];setLines:(v:CorrectiveIssueLine[])=>void}) {
  function patch(id:string,p:Partial<CorrectiveIssueLine>){setLines(lines.map(x=>x.id===id?{...x,...p}:x))}
  return <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5"><div><div className="font-bold">Observaciones / fallas a corregir</div><p className="mt-1 text-sm text-slate-500">Cada observación podrá vincular recursos y costos en la siguiente versión.</p></div><button onClick={()=>setLines([...lines,blankIssue()])} className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-700"><Plus size={17}/>Agregar observación</button></div>{invalidCount>0&&<div className="mx-5 mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{invalidCount} equipo(s) incompletos no están disponibles para selección hasta completar Marca, Modelo y Unidad.</div>}<div className="space-y-4 p-5">{lines.map((line,i)=><div key={line.id} className="rounded-xl border border-slate-200 p-4"><div className="mb-4 flex items-center justify-between"><b>Observación {String(i+1).padStart(2,'0')}</b><button disabled={lines.length===1} onClick={()=>setLines(lines.filter(x=>x.id!==line.id))} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-30"><Trash2 size={17}/></button></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"><Field label="Equipo afectado"><select className="input" value={line.equipmentId} onChange={e=>patch(line.id,{equipmentId:e.target.value})}><option value="">No especificado</option>{equipment.map(x=><option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}</select></Field><Field label="Cantidad"><input className="input" type="number" min="1" value={line.quantity} onChange={e=>patch(line.id,{quantity:Number(e.target.value)})}/></Field><Field label="Condición / falla *"><input className="input" value={line.condition} onChange={e=>patch(line.id,{condition:e.target.value})} placeholder="Ej.: NO ANSWER"/></Field><Field label="Trabajo propuesto *"><input className="input" value={line.proposedWork} onChange={e=>patch(line.id,{proposedWork:e.target.value})} placeholder="Ej.: Reemplazo y programación"/></Field><Field label="¿Requiere reemplazo?"><select className="input" value={line.replacementRequired?'Sí':'No'} onChange={e=>patch(line.id,{replacementRequired:e.target.value==='Sí',replacementEquipmentId:e.target.value==='Sí'?line.replacementEquipmentId:''})}><option>No</option><option>Sí</option></select></Field>{line.replacementRequired&&<Field label="Equipo de reemplazo"><select className="input" value={line.replacementEquipmentId} onChange={e=>patch(line.id,{replacementEquipmentId:e.target.value})}><option value="">Seleccionar</option>{equipment.map(x=><option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}</select></Field>}<div className="md:col-span-2"><Field label="Observaciones"><input className="input" value={line.notes} onChange={e=>patch(line.id,{notes:e.target.value})}/></Field></div></div></div>)}</div></div>
}

function ProjectSection({kind,setKind,scope,setScope,engineeringNotes,setEngineeringNotes}:{kind:ProjectKind;setKind:(v:ProjectKind)=>void;scope:string;setScope:(v:string)=>void;engineeringNotes:string;setEngineeringNotes:(v:string)=>void}) {
  return <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-200 p-5"><div className="font-bold">Datos del proyecto</div><p className="mt-1 text-sm text-slate-500">La Hoja de Recursos de proyecto se incorporará sobre esta estructura sin reemplazarla.</p></div><div className="grid gap-4 p-5 md:grid-cols-2"><Field label="Tipo de proyecto *"><select className="input" value={kind} onChange={e=>setKind(e.target.value as ProjectKind)}>{Object.entries(projectKindLabel).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field><div/><Field label="Alcance principal *"><textarea className="input min-h-28" value={scope} onChange={e=>setScope(e.target.value)} placeholder="Describe suministro, instalación, ampliación, áreas involucradas y alcance general..."/></Field><Field label="Ingeniería / consideraciones"><textarea className="input min-h-28" value={engineeringNotes} onChange={e=>setEngineeringNotes(e.target.value)} placeholder="Planos, programación, matriz causa-efecto, puesta en marcha, capacitación..."/></Field></div></div>
}

function OtherSection({name,setName,description,setDescription}:{name:string;setName:(v:string)=>void;description:string;setDescription:(v:string)=>void}) {
  return <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-200 p-5"><div className="font-bold">Servicio personalizado</div><p className="mt-1 text-sm text-slate-500">La cartilla Otros permanece flexible para servicios no cubiertos por Preventivo, Correctivo o Proyecto.</p></div><div className="grid gap-4 p-5 md:grid-cols-2"><Field label="Nombre del servicio *"><input className="input" value={name} onChange={e=>setName(e.target.value)} placeholder="Ej.: Programación de panel Simplex"/></Field><div/><div className="md:col-span-2"><Field label="Descripción / alcance *"><textarea className="input min-h-32" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Detalla exactamente qué se cotizará..."/></Field></div></div></div>
}

function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>{children}</label> }
function isQuotableEquipment(x:Equipment) { return Boolean(x.brand.trim() && x.model.trim() && x.unit.trim()) }
