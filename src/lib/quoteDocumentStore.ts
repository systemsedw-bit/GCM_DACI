import type { QuoteBuilderDraft } from '../types/quoteBuilder'
import type { ProposalSection, QuoteDocumentConfig } from '../types/quoteDocument'
import { equipmentLineCost, materialLineCost, toolLineCost, laborLineCost, customLineCost } from './quoteCost'
import { loadEquipment } from './equipmentStore'
import { schedulePushLocalKey } from './serverState'

const KEY = 'cotizador_v09_quote_documents'

const defaultInclusions = [
  'Suministro e instalación de equipos y/o ejecución del servicio descrito en la presente oferta.',
  'Transporte de equipos, materiales y herramientas considerados en el alcance.',
  'Transporte del personal técnico requerido para la ejecución.',
  'EPP certificados y SCTR cuando corresponda al alcance contratado.',
  'Entrega de documentación técnica indicada en la propuesta.',
  'Garantía de los trabajos ejecutados según las condiciones de la oferta.',
].join('\n')

const defaultExclusions = [
  'Trabajos de obras civiles, soldadura o estructuras especiales, salvo indicación expresa en la propuesta.',
  'Pago de sindicatos, permisos o licencias no indicados en el alcance.',
  'Equipos, materiales o servicios que no se encuentren expresamente incluidos en la presente oferta.',
].join('\n')

const defaultClarifications = [
  'Los tiempos establecidos consideran disponibilidad de frente de trabajo y facilidades de acceso por parte del cliente.',
  'Cualquier modificación del alcance, ejecución por etapas no contempladas o condición no informada podrá requerir una reevaluación económica.',
].join('\n')

function read(): QuoteDocumentConfig[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') as QuoteDocumentConfig[] } catch { return [] }
}
function write(rows: QuoteDocumentConfig[]) { localStorage.setItem(KEY, JSON.stringify(rows)); schedulePushLocalKey(KEY) }

export function defaultQuoteDocument(draft: QuoteBuilderDraft): QuoteDocumentConfig {
  return {
    quoteId: draft.id,
    subject: draft.serviceName,
    project: draft.system === 'DACI' ? 'Sistema de Detección y Alarma Contra Incendio' : draft.system,
    intro: 'Por medio de la presente le hacemos llegar la cotización que se describe a continuación:',
    paymentTerms: '50% con la Orden de Compra.\n50% contra conformidad de entrega o culminación del servicio.',
    executionTime: 'Por definir según coordinación y disponibilidad de frente de trabajo.',
    inclusions: defaultInclusions,
    exclusions: defaultExclusions,
    clarifications: defaultClarifications,
    additionalObservations: '',
    includeIgv: false,
    igvPct: 18,
    salePrices: {},
    signerName: 'Jose Vasquez Galvez',
    signerCompany: 'GCM GROUP DETECTION & SUPPRESSION SYSTEM S.A.C.',
    signerPhone: '946490103',
    updatedAt: new Date().toISOString(),
  }
}

export function loadQuoteDocument(draft: QuoteBuilderDraft) {
  return read().find(x => x.quoteId === draft.id) || defaultQuoteDocument(draft)
}

export function saveQuoteDocument(doc: QuoteDocumentConfig) {
  const rows = read()
  const next = {...doc, updatedAt:new Date().toISOString()}
  const idx = rows.findIndex(x=>x.quoteId===doc.quoteId)
  write(idx >= 0 ? rows.map(x=>x.quoteId===doc.quoteId?next:x) : [next,...rows])
  return next
}

function effectiveQty(qty:number,wastePct:number) { return Math.max(0,qty)*(1+Math.max(0,wastePct)/100) }

export function buildProposalSections(draft:QuoteBuilderDraft):ProposalSection[] {
  const rate = draft.resourceSheet.exchangeRatePenPerUsd
  const currency = draft.currency
  const rs = draft.resourceSheet
  const sections:ProposalSection[]=[]

  if (draft.serviceType === 'PREVENTIVE') {
    const equipment = loadEquipment()
    const bullets = draft.preventiveInventory.map(line=>{
      const eq=equipment.find(x=>x.id===line.equipmentId)
      return `${line.quantity} ${eq?.unit || 'und'} - ${eq?.name || 'Equipo'}${line.area?` - ${line.area}`:''}`
    })
    sections.push({
      key:'preventive-service', title:'SERVICIO DE MANTENIMIENTO PREVENTIVO',
      summaryDescription:`Servicio de mantenimiento preventivo del sistema ${draft.system}`,
      brand:'GCM', details:[], bullets,
      priceMode:'SECTION', internalCost:draft.costSummary.directCost,
    })
    return sections
  }

  if (draft.serviceType === 'OTHER') {
    sections.push({
      key:'other-service', title:'SERVICIO',
      summaryDescription:draft.other.customServiceName || draft.serviceName,
      brand:'GCM', details:[], bullets:[draft.other.description].filter(Boolean),
      priceMode:'SECTION', internalCost:draft.costSummary.directCost,
    })
    return sections
  }

  const equipmentDetails = rs.equipment.filter(x=>x.usage!=='EXISTING').map(x=>({
    key:`equipment:${x.id}`, brand:x.snapshot.brand || '',
    description:`${x.snapshot.name}${x.snapshot.model?` (${x.snapshot.model})`:''}`,
    unit:x.snapshot.unit || 'und', quantity:x.quantity,
    internalUnitCost: x.quantity>0 ? equipmentLineCost(x,currency,rate)/x.quantity : 0,
  }))
  if (equipmentDetails.length) sections.push({
    key:'equipment', title:draft.serviceType==='CORRECTIVE'?'EQUIPOS / REPUESTOS':'EQUIPOS',
    summaryDescription:draft.serviceType==='CORRECTIVE'?'Suministro de equipos y repuestos':'Suministro de equipos',
    details:equipmentDetails, priceMode:'DETAILS', internalCost:equipmentDetails.reduce((a,x)=>a+x.internalUnitCost*x.quantity,0),
  })

  const materialDetails = rs.materials.map(x=>({
    key:`material:${x.id}`, brand:x.snapshot.brand || '', description:x.snapshot.name,
    unit:x.snapshot.unit || 'und', quantity:effectiveQty(x.quantity,x.wastePct),
    internalUnitCost: effectiveQty(x.quantity,x.wastePct)>0 ? materialLineCost(x,currency,rate)/effectiveQty(x.quantity,x.wastePct):0,
  }))
  if (materialDetails.length) sections.push({
    key:'materials', title:'MATERIALES', summaryDescription:'Materiales requeridos para la ejecución del servicio',
    details:materialDetails, priceMode:'DETAILS', internalCost:materialDetails.reduce((a,x)=>a+x.internalUnitCost*x.quantity,0),
  })

  if (rs.labor.length) {
    const internal=rs.labor.reduce((a,x)=>a+laborLineCost(x,currency,rate),0)
    const bullets=rs.labor.map(x=>`${x.snapshot.name}: ${x.headcount} persona(s), ${x.regularHours.toFixed(2)} HH regulares${x.overtimeHours?`, ${x.overtimeHours.toFixed(2)} HH extra`:''}`)
    sections.push({key:'labor',title:'MANO DE OBRA',summaryDescription:'Mano de obra especializada para la ejecución del servicio',brand:'GCM',details:[],bullets,priceMode:'SECTION',internalCost:internal})
  }

  const generalInternal = rs.tools.reduce((a,x)=>a+toolLineCost(x,currency,rate),0)+rs.externalServices.reduce((a,x)=>a+customLineCost(x,currency,rate),0)+rs.otherCosts.reduce((a,x)=>a+customLineCost(x,currency,rate),0)
  const generalBullets=[
    ...rs.tools.map(x=>`${x.snapshot.name} - ${x.quantity} x ${x.duration} ${x.billing==='DAY'?'día(s)':'hora(s)'}`),
    ...rs.externalServices.map(x=>x.description).filter(Boolean),
    ...rs.otherCosts.map(x=>x.description).filter(Boolean),
  ]
  if (generalBullets.length || generalInternal>0) sections.push({key:'general',title:'GASTOS GENERALES',summaryDescription:'Gastos generales y operativos asociados al servicio',brand:'GCM',details:[],bullets:generalBullets,priceMode:'SECTION',internalCost:generalInternal})
  return sections
}

export function sectionSaleTotal(section:ProposalSection,doc:QuoteDocumentConfig) {
  if (section.priceMode==='SECTION') return Math.max(0,Number(doc.salePrices[section.key])||0)
  return section.details.reduce((a,line)=>a+Math.max(0,Number(doc.salePrices[line.key])||0)*Math.max(0,line.quantity),0)
}
