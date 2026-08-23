import {
  BellRing, Camera, ClipboardCheck, Construction, Droplets,
  FileText, Gauge, RotateCcw, Wrench, ChevronRight,
} from 'lucide-react'
import type { QuoteServiceType, QuoteSystem } from '../types/quoteBuilder'

export const quoteSystems: Array<{code:QuoteSystem;title:string;subtitle:string;icon:typeof BellRing}> = [
  { code:'DACI', title:'DACI', subtitle:'Detección y alarma', icon:BellRing },
  { code:'ACI', title:'ACI', subtitle:'Agua contra incendio', icon:Droplets },
  { code:'BCI', title:'BCI', subtitle:'Bombas contra incendio', icon:Gauge },
  { code:'CCTV', title:'CCTV', subtitle:'Videovigilancia', icon:Camera },
]

export const quoteServices: Array<{type:QuoteServiceType;title:string;description:string;icon:typeof Wrench;suboptions:string[]}> = [
  { type:'PREVENTIVE', title:'Mantenimiento Preventivo', description:'Inspección, limpieza, pruebas y verificación funcional.', icon:ClipboardCheck, suboptions:['Inventario del sistema','Matriz preventiva','Recursos y HH','Costo directo'] },
  { type:'CORRECTIVE', title:'Mantenimiento Correctivo', description:'Diagnóstico, reparación, reemplazo y levantamiento de fallas.', icon:Wrench, suboptions:['Fallas / observaciones','Diagnóstico técnico','Repuestos','Recursos y costos'] },
  { type:'PROJECT', title:'Proyecto', description:'Ingeniería, suministro, instalación, pruebas y puesta en marcha.', icon:Construction, suboptions:['Alcance','Metrado','Suministro','Instalación y pruebas'] },
  { type:'OTHER', title:'Otros', description:'Programación, diagnóstico, capacitación u otro servicio especial.', icon:FileText, suboptions:['Servicio personalizado','Alcance','Recursos','Costos y observaciones'] },
]

export function StepTitle({number,title,subtitle,onClear}:{number:string;title:string;subtitle?:string;onClear?:()=>void}) {
  return <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
    <div className="flex items-start gap-3">
      <span className="pt-0.5 text-[11px] font-black tracking-wider text-red-500">{number}</span>
      <div><h3 className="m-0 text-base font-bold text-slate-950">{title}</h3>{subtitle&&<p className="mt-1 text-xs text-slate-500">{subtitle}</p>}</div>
    </div>
    {onClear&&<button onClick={onClear} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white hover:text-slate-900"><RotateCcw size={14}/>Limpiar</button>}
  </div>
}

export function SystemCards({selected,onSelect}:{selected:QuoteSystem|'';onSelect:(value:QuoteSystem)=>void}) {
  return <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
    {quoteSystems.map(item=>{const Icon=item.icon;const active=selected===item.code;return <button
      key={item.code}
      type="button"
      onClick={()=>onSelect(item.code)}
      className={`group relative flex min-h-[82px] items-center gap-3 rounded-xl border bg-white px-3.5 py-3 text-left transition ${active?'border-red-500 ring-1 ring-red-500 shadow-sm':'border-stone-300 hover:border-red-300 hover:shadow-sm'}`}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-500"><Icon size={21}/></span>
      <span className="min-w-0 flex-1"><b className="block text-base text-slate-950">{item.title}</b><small className="mt-1 block truncate text-[10px] text-slate-500">{item.subtitle}</small></span>
      <span title="4 cartillas disponibles" className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1.5 text-[10px] font-black text-white">4</span>
    </button>})}
  </div>
}

export function ServiceCards({system,selected,onSelect}:{system:QuoteSystem;selected:QuoteServiceType|'';onSelect:(value:QuoteServiceType)=>void}) {
  return <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
    {quoteServices.map(item=>{const Icon=item.icon;const active=selected===item.type;return <button
      key={item.type}
      type="button"
      onClick={()=>onSelect(item.type)}
      className={`group flex min-h-[238px] flex-col rounded-xl border bg-white p-4 text-left transition ${active?'border-red-500 ring-1 ring-red-500 shadow-sm':'border-stone-300 hover:border-red-300 hover:shadow-sm'}`}
    >
      <div className="flex gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-red-50 text-red-500"><Icon size={19}/></span><div><b className="block text-sm text-slate-950">{item.title}</b><p className="mt-1 text-[11px] leading-5 text-slate-500">{item.description}</p></div></div>
      <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/80 p-2.5">
        <div className="mb-1.5 text-[9px] font-black uppercase tracking-[.12em] text-slate-400">Subopciones</div>
        <div className="space-y-1.5">{item.suboptions.map(sub=><div key={sub} className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-600"><ChevronRight size={12} className="text-red-400"/><span>{sub}</span></div>)}</div>
      </div>
      <div className={`mt-auto pt-3 text-[10px] font-black ${active?'text-red-600':'text-slate-500 group-hover:text-red-500'}`}>{active?'Seleccionado':'Entrar a cartilla'} {system} →</div>
    </button>})}
  </div>
}
