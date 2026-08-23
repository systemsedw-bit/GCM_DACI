import { supabase, isSupabaseConfigured } from './supabase'
import { flushPendingCloudWrites } from './serverState'

export const DEMO_AUTH_KEY = 'ignis_demo_session_v084'

export type GoogleAuthAvailability = 'checking' | 'enabled' | 'disabled' | 'unavailable'

export async function getGoogleAuthAvailability(): Promise<GoogleAuthAvailability> {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) return 'unavailable'
  try {
    const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    if (!response.ok) return 'unavailable'
    const settings = await response.json() as { external?: Record<string, boolean> }
    return settings?.external?.google === true ? 'enabled' : 'disabled'
  } catch {
    return 'unavailable'
  }
}

export function isDemoAuthEnabled() {
  return import.meta.env.VITE_DEMO_AUTH === 'true'
}

export function hasDemoSession() {
  return isDemoAuthEnabled() && window.localStorage.getItem(DEMO_AUTH_KEY) === '1'
}

export function createDemoSession() {
  if (!isDemoAuthEnabled()) return false
  window.localStorage.setItem(DEMO_AUTH_KEY, '1')
  window.dispatchEvent(new Event('ignis:auth-change'))
  return true
}

export async function signInWithEmail(email: string, password: string) {
  if (!supabase) throw new Error('Supabase no está configurado. Completa VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY.')
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signUpWithEmail(email: string, password: string, fullName = '') {
  if (!supabase) throw new Error('Supabase no está configurado.')
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName.trim() || email.split('@')[0] },
      emailRedirectTo: window.location.origin,
    },
  })
  if (error) throw error
  return data
}

export async function requestPasswordReset(email: string) {
  if (!supabase) throw new Error('Supabase no está configurado.')
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/`,
  })
  if (error) throw error
  return data
}

export async function signInWithGoogle() {
  if (!supabase) throw new Error('Supabase no está configurado. Completa las variables de entorno antes de usar Google.')
  const availability = await getGoogleAuthAvailability()
  if (availability !== 'enabled') throw new Error('Google OAuth todavía no está habilitado en Supabase. Usa correo y contraseña mientras se completa la configuración.')
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  if (error) throw error
  return data
}

export async function signOutUser() {
  window.localStorage.removeItem(DEMO_AUTH_KEY)
  await flushPendingCloudWrites()
  if (supabase) {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }
  window.dispatchEvent(new Event('ignis:auth-change'))
}

export { isSupabaseConfigured }
