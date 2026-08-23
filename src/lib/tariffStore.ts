import type { ExternalServiceRate, PreventiveTariff } from '../types/tariff'
import { notifyLiveDataChange } from './liveData'
import { schedulePushLocalKey } from './serverState'

const MATRIX_KEY = 'cotizador_v072_preventive_tariffs'
const SERVICE_KEY = 'cotizador_v072_external_service_rates'
const now = () => new Date().toISOString()

const matrixSeed: PreventiveTariff[] = []

const serviceSeed: ExternalServiceRate[] = []

function load<T>(key:string, seed:T[]):T[] {
  const raw=localStorage.getItem(key)
  if(!raw){localStorage.setItem(key,JSON.stringify(seed));schedulePushLocalKey(key);return seed}
  try{return JSON.parse(raw) as T[]}catch{return seed}
}
function save<T>(key:string, rows:T[]){localStorage.setItem(key,JSON.stringify(rows));schedulePushLocalKey(key)}

export const loadPreventiveTariffs=()=>load(MATRIX_KEY,matrixSeed)
export const savePreventiveTariffs=(rows:PreventiveTariff[])=>{save(MATRIX_KEY,rows);notifyLiveDataChange('tariffs','Cartilla preventiva guardada')}
export const loadExternalServiceRates=()=>load(SERVICE_KEY,serviceSeed)
export const saveExternalServiceRates=(rows:ExternalServiceRate[])=>{save(SERVICE_KEY,rows);notifyLiveDataChange('services','Servicios externos actualizados')}

export function nextPreventiveTariffCode(rows:Array<{code:string}>,system:string){
  const sys=system.toUpperCase();const r=new RegExp(`^TAR-MP-${sys}-(\\d+)$`,'i')
  const max=rows.reduce((a,x)=>{const m=x.code.match(r);return m?Math.max(a,Number(m[1])):a},0)
  return `TAR-MP-${sys}-${String(max+1).padStart(4,'0')}`
}
export function nextServiceRateCode(rows:Array<{code:string}>,system:string){
  const sys=system.toUpperCase();const r=new RegExp(`^SER-${sys}-(\\d+)$`,'i')
  const max=rows.reduce((a,x)=>{const m=x.code.match(r);return m?Math.max(a,Number(m[1])):a},0)
  return `SER-${sys}-${String(max+1).padStart(4,'0')}`
}
