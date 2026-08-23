import type { Currency, Equipment, LaborProfile, Material, Supplier, Tool } from '../types/catalog'
import type { PreventiveInventoryLine } from '../types/quoteBuilder'
import type { PreventiveTariff } from '../types/tariff'
import type { QuoteResourceSheet } from '../types/quoteCost'
import {
  convertCost,
  laborLineFromCatalog,
  materialLineFromCatalog,
  toolLineFromCatalog,
} from './quoteCost'

export type PreventiveEstimateStatus = 'CALCULATED' | 'NO_MATRIX' | 'INCOMPLETE' | 'MISSING_PRICE' | 'EXCHANGE_RATE'

export interface PreventiveMaterialEstimate {
  code: string
  name: string
  quantity: number
  unit: string
  cost: number
}

export interface PreventiveToolEstimate {
  code: string
  name: string
  quantity: number
  billing: 'HOUR' | 'DAY'
  duration: number
  cost: number
}

export interface PreventiveLineEstimate {
  inventoryLineId: string
  equipmentId: string
  equipmentCode: string
  tariffCode: string
  activity: string
  minutesPerUnit: number
  laborProfileCode: string
  laborProfileName: string
  laborHeadcount: number
  laborHoursPerPerson: number
  totalLaborHH: number
  laborCost: number
  materialCost: number
  toolCost: number
  totalCost: number
  materials: PreventiveMaterialEstimate[]
  tools: PreventiveToolEstimate[]
  status: PreventiveEstimateStatus
  warnings: string[]
}

export interface PreventiveEstimateSummary {
  lines: PreventiveLineEstimate[]
  totalLaborHH: number
  laborCost: number
  materialCost: number
  toolCost: number
  totalCost: number
  calculatedLines: number
  missingMatrices: number
  warnings: number
}

type EstimateInput = {
  inventory: PreventiveInventoryLine[]
  equipment: Equipment[]
  tariffs: PreventiveTariff[]
  materials: Material[]
  tools: Tool[]
  labor: LaborProfile[]
  quoteCurrency: Currency
  exchangeRatePenPerUsd: number
}

function converted(value:number, from:Currency, to:Currency, rate:number, fxFlag:{missing:boolean}) {
  if (from !== to && !(rate > 0)) fxFlag.missing = true
  return convertCost(value, from, to, rate)
}

export function estimatePreventiveMaintenance(input: EstimateInput): PreventiveEstimateSummary {
  const lines: PreventiveLineEstimate[] = input.inventory
    .filter(x => x.equipmentId && Number(x.quantity) > 0)
    .map(line => {
      const eq = input.equipment.find(x => x.id === line.equipmentId)
      const tariff = eq ? input.tariffs.find(x => x.status === 'Activo' && x.system === eq.system && x.equipmentCode === eq.code) : undefined
      const base: PreventiveLineEstimate = {
        inventoryLineId: line.id,
        equipmentId: line.equipmentId,
        equipmentCode: eq?.code || '',
        tariffCode: tariff?.code || '',
        activity: tariff?.activity || '',
        minutesPerUnit: tariff?.minutesPerUnit || 0,
        laborProfileCode: tariff?.laborProfileCode || '',
        laborProfileName: '',
        laborHeadcount: tariff?.laborHeadcount || 0,
        laborHoursPerPerson: 0,
        totalLaborHH: 0,
        laborCost: 0,
        materialCost: 0,
        toolCost: 0,
        totalCost: 0,
        materials: [],
        tools: [],
        status: 'NO_MATRIX',
        warnings: [],
      }
      if (!eq || !tariff) {
        base.warnings.push('No existe una matriz preventiva activa para este equipo.')
        return base
      }

      const laborProfile = input.labor.find(x => x.code === tariff.laborProfileCode && x.status === 'Activo')
      if (!laborProfile) {
        base.status = 'INCOMPLETE'
        base.warnings.push(`No se encontró el perfil ${tariff.laborProfileCode} de la matriz.`)
        return base
      }

      const qty = Math.max(0, Number(line.quantity) || 0)
      const hoursPerPerson = qty * tariff.minutesPerUnit / 60
      const totalHH = hoursPerPerson * Math.max(1, tariff.laborHeadcount)
      const fxFlag = {missing:false}
      let missingPrice = !(laborProfile.costPerHour > 0)
      const laborCost = totalHH * converted(laborProfile.costPerHour, laborProfile.currency, input.quoteCurrency, input.exchangeRatePenPerUsd, fxFlag)

      const materialEstimates: PreventiveMaterialEstimate[] = tariff.materialRules.map(rule => {
        const material = input.materials.find(x => x.code === rule.materialCode && x.status === 'Activo')
        if (!material) {
          base.warnings.push(`Material ${rule.materialCode} no disponible.`)
          return {code:rule.materialCode,name:'No disponible',quantity:0,unit:'',cost:0}
        }
        let required = (qty / Math.max(0.0001, rule.basisUnits)) * Math.max(0, rule.quantity)
        if (rule.roundUp) required = Math.ceil(required)
        if (!(material.cost > 0)) missingPrice = true
        const unitCost = converted(material.cost, material.currency, input.quoteCurrency, input.exchangeRatePenPerUsd, fxFlag)
        return {code:material.code,name:material.name,quantity:required,unit:material.unit,cost:required*unitCost}
      })

      const toolEstimates: PreventiveToolEstimate[] = tariff.toolRules.map(rule => {
        const tool = input.tools.find(x => x.code === rule.toolCode && x.status === 'Activo')
        if (!tool) {
          base.warnings.push(`Herramienta ${rule.toolCode} no disponible.`)
          return {code:rule.toolCode,name:'No disponible',quantity:0,billing:rule.billing,duration:0,cost:0}
        }
        const sourceRate = rule.billing === 'DAY' ? tool.costPerDay : tool.costPerHour
        if (!(sourceRate > 0)) missingPrice = true
        const unitRate = converted(sourceRate, tool.currency, input.quoteCurrency, input.exchangeRatePenPerUsd, fxFlag)
        return {code:tool.code,name:tool.name,quantity:rule.quantity,billing:rule.billing,duration:rule.duration,cost:Math.max(0,rule.quantity)*Math.max(0,rule.duration)*unitRate}
      })

      const materialCost = materialEstimates.reduce((s,x)=>s+x.cost,0)
      const toolCost = toolEstimates.reduce((s,x)=>s+x.cost,0)
      const totalCost = laborCost + materialCost + toolCost

      base.laborProfileName = laborProfile.profile
      base.laborHoursPerPerson = hoursPerPerson
      base.totalLaborHH = totalHH
      base.laborCost = laborCost
      base.materialCost = materialCost
      base.toolCost = toolCost
      base.totalCost = totalCost
      base.materials = materialEstimates
      base.tools = toolEstimates
      if (fxFlag.missing) {
        base.status = 'EXCHANGE_RATE'
        base.warnings.push('Falta tipo de cambio para convertir uno o más costos.')
      } else if (missingPrice) {
        base.status = 'MISSING_PRICE'
        base.warnings.push('Uno o más recursos vinculados no tienen costo vigente mayor a cero.')
      } else if (base.warnings.length) {
        base.status = 'INCOMPLETE'
      } else {
        base.status = 'CALCULATED'
      }
      return base
    })

  return {
    lines,
    totalLaborHH: lines.reduce((s,x)=>s+x.totalLaborHH,0),
    laborCost: lines.reduce((s,x)=>s+x.laborCost,0),
    materialCost: lines.reduce((s,x)=>s+x.materialCost,0),
    toolCost: lines.reduce((s,x)=>s+x.toolCost,0),
    totalCost: lines.reduce((s,x)=>s+x.totalCost,0),
    calculatedLines: lines.filter(x=>x.status==='CALCULATED').length,
    missingMatrices: lines.filter(x=>x.status==='NO_MATRIX').length,
    warnings: lines.filter(x=>x.status!=='CALCULATED').length,
  }
}

type SyncInput = {
  sheet: QuoteResourceSheet
  inventory: PreventiveInventoryLine[]
  equipment: Equipment[]
  tariffs: PreventiveTariff[]
  materials: Material[]
  tools: Tool[]
  labor: LaborProfile[]
  suppliers: Supplier[]
}

const isAuto = (x:{origin?:string}) => x.origin === 'PREVENTIVE_MATRIX'

/**
 * Rebuilds only resources generated by preventive matrices. Manual resources are preserved.
 * Prices are snapshotted from the current master catalogs at the moment of regeneration.
 */
export function syncPreventiveAutoResources(input: SyncInput): QuoteResourceSheet {
  const generatedMaterials = [] as QuoteResourceSheet['materials']
  const generatedTools = [] as QuoteResourceSheet['tools']
  const generatedLabor = [] as QuoteResourceSheet['labor']

  for (const inv of input.inventory.filter(x=>x.equipmentId && Number(x.quantity)>0)) {
    const eq = input.equipment.find(x=>x.id===inv.equipmentId)
    if (!eq) continue
    const tariff = input.tariffs.find(x=>x.status==='Activo' && x.system===eq.system && x.equipmentCode===eq.code)
    if (!tariff) continue
    const qty = Math.max(0,Number(inv.quantity)||0)

    const lp = input.labor.find(x=>x.code===tariff.laborProfileCode && x.status==='Activo')
    if (lp) {
      const row = laborLineFromCatalog(lp)
      row.id = `auto-mp-labor-${inv.id}-${lp.code}`
      row.headcount = Math.max(1,tariff.laborHeadcount)
      row.regularHours = qty * tariff.minutesPerUnit / 60
      row.overtimeHours = 0
      row.nightHours = 0
      row.perDiemDays = 0
      row.mobilityDays = 0
      // Common site costs are not repeated per equipment line. They can be added once in the resource sheet.
      row.includeEpp = false
      row.includeSctr = false
      row.origin = 'PREVENTIVE_MATRIX'
      row.sourceInventoryLineId = inv.id
      row.sourceTariffCode = tariff.code
      generatedLabor.push(row)
    }

    for (const rule of tariff.materialRules) {
      const item = input.materials.find(x=>x.code===rule.materialCode && x.status==='Activo')
      if (!item) continue
      let required = (qty/Math.max(0.0001,rule.basisUnits))*Math.max(0,rule.quantity)
      if (rule.roundUp) required=Math.ceil(required)
      const row = materialLineFromCatalog(item,input.suppliers)
      row.id = `auto-mp-mat-${inv.id}-${item.code}-${rule.id}`
      row.quantity = required
      row.wastePct = 0
      row.origin = 'PREVENTIVE_MATRIX'
      row.sourceInventoryLineId = inv.id
      row.sourceTariffCode = tariff.code
      generatedMaterials.push(row)
    }

    for (const rule of tariff.toolRules) {
      const item = input.tools.find(x=>x.code===rule.toolCode && x.status==='Activo')
      if (!item) continue
      const row = toolLineFromCatalog(item,input.suppliers)
      row.id = `auto-mp-tool-${inv.id}-${item.code}-${rule.id}`
      row.billing = rule.billing
      row.quantity = Math.max(0,rule.quantity)
      row.duration = Math.max(0,rule.duration)
      row.origin = 'PREVENTIVE_MATRIX'
      row.sourceInventoryLineId = inv.id
      row.sourceTariffCode = tariff.code
      generatedTools.push(row)
    }
  }

  return {
    ...input.sheet,
    materials: [...input.sheet.materials.filter(x=>!isAuto(x)), ...generatedMaterials],
    tools: [...input.sheet.tools.filter(x=>!isAuto(x)), ...generatedTools],
    labor: [...input.sheet.labor.filter(x=>!isAuto(x)), ...generatedLabor],
  }
}

export function stripPreventiveAutoResources(sheet: QuoteResourceSheet): QuoteResourceSheet {
  return {
    ...sheet,
    materials: sheet.materials.filter(x=>!isAuto(x)),
    tools: sheet.tools.filter(x=>!isAuto(x)),
    labor: sheet.labor.filter(x=>!isAuto(x)),
  }
}
