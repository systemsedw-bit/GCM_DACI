import type { Currency, Equipment, LaborProfile, Material, Supplier, Tool } from '../types/catalog'
import type {
  CatalogPriceSnapshot, CustomResourceLine, EquipmentResourceLine, LaborResourceLine,
  MaterialResourceLine, PriceFreshness, QuoteCostSummary, QuoteResourceSheet, ToolResourceLine,
} from '../types/quoteCost'

export const PRICE_CURRENT_DAYS = 30
export const PRICE_REVIEW_DAYS = 60

export function emptyResourceSheet(): QuoteResourceSheet {
  return {
    exchangeRatePenPerUsd: 0,
    equipment: [], materials: [], tools: [], labor: [], externalServices: [], otherCosts: [],
  }
}

export function convertCost(value:number, from:Currency, to:Currency, ratePenPerUsd:number) {
  const v = Math.max(0, Number(value) || 0)
  if (from === to) return v
  const rate = Number(ratePenPerUsd) || 0
  if (rate <= 0) return 0
  return from === 'USD' && to === 'PEN' ? v * rate : v / rate
}

export function priceFreshness(updatedAt:string, unitCost:number, now = new Date()): PriceFreshness {
  if (!(Number(unitCost) > 0)) return 'MISSING'
  const d = new Date(updatedAt)
  if (Number.isNaN(d.getTime())) return 'STALE'
  const age = Math.max(0, Math.floor((now.getTime() - d.getTime()) / 86400000))
  if (age <= PRICE_CURRENT_DAYS) return 'CURRENT'
  if (age <= PRICE_REVIEW_DAYS) return 'REVIEW'
  return 'STALE'
}

export function priceAgeDays(updatedAt:string, now = new Date()) {
  const d = new Date(updatedAt)
  if (Number.isNaN(d.getTime())) return 9999
  return Math.max(0, Math.floor((now.getTime() - d.getTime()) / 86400000))
}

function supplierName(id:string, suppliers:Supplier[]) {
  return suppliers.find(x=>x.id===id)?.businessName || ''
}

function baseSnapshot(input:{catalogId:string;code:string;name:string;brand?:string;model?:string;unit:string;supplierName?:string;sourceCurrency:Currency;sourceUnitCost:number;sourceUpdatedAt:string}):CatalogPriceSnapshot {
  return {
    ...input,
    appliedUnitCost: input.sourceUnitCost,
    capturedAt: new Date().toISOString(),
  }
}

export function equipmentLineFromCatalog(item:Equipment):EquipmentResourceLine {
  return {
    id: crypto.randomUUID(), kind:'EQUIPMENT', equipmentId:item.id, usage:'EXISTING', quantity:1,
    snapshot: baseSnapshot({catalogId:item.id,code:item.code,name:item.name,brand:item.brand,model:item.model,unit:item.unit,supplierName:item.supplier,sourceCurrency:item.currency,sourceUnitCost:item.cost,sourceUpdatedAt:item.updatedAt}),
  }
}

export function materialLineFromCatalog(item:Material,suppliers:Supplier[]):MaterialResourceLine {
  return {
    id: crypto.randomUUID(), kind:'MATERIAL', materialId:item.id, quantity:1, wastePct:item.wastePct,
    snapshot: baseSnapshot({catalogId:item.id,code:item.code,name:item.name,brand:item.brand,model:item.model,unit:item.unit,supplierName:supplierName(item.supplierId,suppliers),sourceCurrency:item.currency,sourceUnitCost:item.cost,sourceUpdatedAt:item.updatedAt}),
  }
}

export function toolLineFromCatalog(item:Tool,suppliers:Supplier[]):ToolResourceLine {
  const base = baseSnapshot({catalogId:item.id,code:item.code,name:item.name,brand:item.brand,model:item.model,unit:item.ownership==='Alquilada'?'día':'hora',supplierName:supplierName(item.supplierId,suppliers),sourceCurrency:item.currency,sourceUnitCost:item.costPerDay || item.costPerHour,sourceUpdatedAt:item.updatedAt})
  return {
    id:crypto.randomUUID(),kind:'TOOL',toolId:item.id,billing:item.ownership==='Alquilada'?'DAY':'HOUR',quantity:1,duration:1,
    snapshot:{...base,sourceCostPerHour:item.costPerHour,sourceCostPerDay:item.costPerDay,appliedCostPerHour:item.costPerHour,appliedCostPerDay:item.costPerDay},
  }
}

export function laborLineFromCatalog(item:LaborProfile):LaborResourceLine {
  const base = baseSnapshot({catalogId:item.id,code:item.code,name:item.profile,unit:item.unit,sourceCurrency:item.currency,sourceUnitCost:item.costPerHour,sourceUpdatedAt:item.updatedAt})
  return {
    id:crypto.randomUUID(),kind:'LABOR',laborId:item.id,headcount:1,regularHours:item.hoursPerDay,overtimeHours:0,nightHours:0,perDiemDays:0,mobilityDays:0,includeEpp:true,includeSctr:true,
    snapshot:{...base,regularRate:item.costPerHour,overtimeRate:item.overtimeRate,nightRate:item.nightRate,perDiem:item.perDiem,mobility:item.mobility,eppCost:item.eppCost,sctrCost:item.sctrCost},
  }
}

export function customLine(kind:'EXTERNAL_SERVICE'|'OTHER_COST'):CustomResourceLine {
  return {id:crypto.randomUUID(),kind,code:kind==='EXTERNAL_SERVICE'?'SER-EXT':'OTR',description:'',supplierName:'',unit:'servicio',quantity:1,sourceCurrency:'PEN',unitCost:0,sourceUpdatedAt:new Date().toISOString(),capturedAt:new Date().toISOString()}
}

export function equipmentLineCost(line:EquipmentResourceLine, quoteCurrency:Currency, rate:number) {
  if (line.usage === 'EXISTING') return 0
  return Math.max(0,line.quantity) * convertCost(line.snapshot.appliedUnitCost,line.snapshot.sourceCurrency,quoteCurrency,rate)
}
export function materialLineCost(line:MaterialResourceLine, quoteCurrency:Currency, rate:number) {
  const qty = Math.max(0,line.quantity) * (1 + Math.max(0,line.wastePct)/100)
  return qty * convertCost(line.snapshot.appliedUnitCost,line.snapshot.sourceCurrency,quoteCurrency,rate)
}
export function toolLineCost(line:ToolResourceLine, quoteCurrency:Currency, rate:number) {
  const rawRate = line.billing==='DAY' ? line.snapshot.appliedCostPerDay : line.snapshot.appliedCostPerHour
  return Math.max(0,line.quantity) * Math.max(0,line.duration) * convertCost(rawRate,line.snapshot.sourceCurrency,quoteCurrency,rate)
}
export function laborLineCost(line:LaborResourceLine, quoteCurrency:Currency, rate:number) {
  const h = Math.max(0,line.headcount)
  const s = line.snapshot
  const raw = h * (
    Math.max(0,line.regularHours)*s.regularRate +
    Math.max(0,line.overtimeHours)*s.overtimeRate +
    Math.max(0,line.nightHours)*s.nightRate +
    Math.max(0,line.perDiemDays)*s.perDiem +
    Math.max(0,line.mobilityDays)*s.mobility +
    (line.includeEpp?s.eppCost:0) + (line.includeSctr?s.sctrCost:0)
  )
  return convertCost(raw,s.sourceCurrency,quoteCurrency,rate)
}
export function customLineCost(line:CustomResourceLine, quoteCurrency:Currency, rate:number) {
  return Math.max(0,line.quantity)*convertCost(line.unitCost,line.sourceCurrency,quoteCurrency,rate)
}

export function summarizeResourceSheet(sheet:QuoteResourceSheet, quoteCurrency:Currency):QuoteCostSummary {
  const rate=sheet.exchangeRatePenPerUsd
  const equipment=sheet.equipment.reduce((a,x)=>a+equipmentLineCost(x,quoteCurrency,rate),0)
  const materials=sheet.materials.reduce((a,x)=>a+materialLineCost(x,quoteCurrency,rate),0)
  const tools=sheet.tools.reduce((a,x)=>a+toolLineCost(x,quoteCurrency,rate),0)
  const labor=sheet.labor.reduce((a,x)=>a+laborLineCost(x,quoteCurrency,rate),0)
  const externalServices=sheet.externalServices.reduce((a,x)=>a+customLineCost(x,quoteCurrency,rate),0)
  const otherCosts=sheet.otherCosts.reduce((a,x)=>a+customLineCost(x,quoteCurrency,rate),0)
  return {equipment,materials,tools,labor,externalServices,otherCosts,directCost:equipment+materials+tools+labor+externalServices+otherCosts,quoteCurrency}
}

export function needsExchangeRate(sheet:QuoteResourceSheet, quoteCurrency:Currency) {
  const currencies:Currency[] = [
    ...sheet.equipment.filter(x=>x.usage!=='EXISTING' && x.snapshot.appliedUnitCost>0).map(x=>x.snapshot.sourceCurrency),
    ...sheet.materials.filter(x=>x.snapshot.appliedUnitCost>0).map(x=>x.snapshot.sourceCurrency),
    ...sheet.tools.filter(x=>(x.billing==='DAY'?x.snapshot.appliedCostPerDay:x.snapshot.appliedCostPerHour)>0).map(x=>x.snapshot.sourceCurrency),
    ...sheet.labor.filter(x=>x.snapshot.regularRate>0 || x.snapshot.overtimeRate>0 || x.snapshot.nightRate>0).map(x=>x.snapshot.sourceCurrency),
    ...sheet.externalServices.filter(x=>x.unitCost>0).map(x=>x.sourceCurrency),
    ...sheet.otherCosts.filter(x=>x.unitCost>0).map(x=>x.sourceCurrency),
  ]
  return currencies.some(x=>x!==quoteCurrency)
}
