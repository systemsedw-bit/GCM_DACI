import type { Client, ClientContact, ClientSite } from '../types/client'
import { schedulePushLocalKey } from './serverState'

const KEYS = {
  clients: 'cotizador_v05_clients',
  sites: 'cotizador_v05_client_sites',
  contacts: 'cotizador_v05_client_contacts',
}
const now=()=>new Date().toISOString()

const clientSeed: Client[]=[]
const siteSeed: ClientSite[]=[]
const contactSeed: ClientContact[]=[]

function load<T>(key:string,seed:T[]):T[]{const raw=localStorage.getItem(key);if(!raw){localStorage.setItem(key,JSON.stringify(seed));schedulePushLocalKey(key);return seed}try{return JSON.parse(raw) as T[]}catch{return seed}}
function save<T>(key:string,items:T[]){localStorage.setItem(key,JSON.stringify(items));schedulePushLocalKey(key)}
export const loadClients=()=>load(KEYS.clients,clientSeed)
export const saveClients=(x:Client[])=>save(KEYS.clients,x)
export const loadClientSites=()=>load(KEYS.sites,siteSeed)
export const saveClientSites=(x:ClientSite[])=>save(KEYS.sites,x)
export const loadClientContacts=()=>load(KEYS.contacts,contactSeed)
export const saveClientContacts=(x:ClientContact[])=>save(KEYS.contacts,x)

export function nextGlobalCode(prefix:string,items:Array<{code:string}>){const p=prefix.toUpperCase();const re=new RegExp(`^${p}-(\\d+)$`,'i');const max=items.reduce((m,x)=>{const hit=x.code.match(re);return hit?Math.max(m,Number(hit[1])):m},0);return `${p}-${String(max+1).padStart(4,'0')}`}
