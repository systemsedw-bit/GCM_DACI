#!/bin/bash
set -euo pipefail

cat runtime-pack-fixed/part*.b64 > /tmp/ignis-runtime.b64
echo "9f7d3aa31e1692af6fc61664a9511a4bb3bedeb39af9dfda590559380556f8ea  /tmp/ignis-runtime.b64" | sha256sum -c -
base64 -d /tmp/ignis-runtime.b64 > /tmp/ignis-runtime.tar.xz
echo "d3a78c55a95ac36e790d2416ba047bd82f5accc8e28c48deb13b02076e0f7240  /tmp/ignis-runtime.tar.xz" | sha256sum -c -
tar -xJf /tmp/ignis-runtime.tar.xz -C .

python3 <<'PY'
from pathlib import Path

p = Path('src/lib/auth.ts')
s = p.read_text()
if 'getGoogleAuthAvailability' not in s:
    marker = "export const DEMO_AUTH_KEY = 'ignis_demo_session_v084'\n"
    insert = marker + "\nexport type GoogleAuthAvailability = 'checking' | 'enabled' | 'disabled' | 'unavailable'\n\nexport async function getGoogleAuthAvailability(): Promise<GoogleAuthAvailability> {\n  const url = import.meta.env.VITE_SUPABASE_URL\n  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY\n  if (!url || !key) return 'unavailable'\n  try {\n    const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })\n    if (!response.ok) return 'unavailable'\n    const settings = await response.json() as { external?: Record<string, boolean> }\n    return settings?.external?.google === true ? 'enabled' : 'disabled'\n  } catch {\n    return 'unavailable'\n  }\n}\n"
    s = s.replace(marker, insert)
old_google = """export async function signInWithGoogle() {
  if (!supabase) throw new Error('Supabase no está configurado. Completa las variables de entorno antes de usar Google.')
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  if (error) throw error
  return data
}
"""
new_google = """export async function signInWithGoogle() {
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
"""
s = s.replace(old_google, new_google)
p.write_text(s)

p = Path('src/pages/LoginPage.tsx')
s = p.read_text()
s = s.replace("import { FormEvent, useState } from 'react'", "import { FormEvent, useEffect, useState } from 'react'")
s = s.replace("  createDemoSession,\n", "  createDemoSession,\n  getGoogleAuthAvailability,\n  type GoogleAuthAvailability,\n")
state_marker = "  const [notice, setNotice] = useState('')\n"
if 'const [googleAuth' not in s:
    s = s.replace(state_marker, state_marker + "  const [googleAuth, setGoogleAuth] = useState<GoogleAuthAvailability>('checking')\n\n  useEffect(() => {\n    let active = true\n    getGoogleAuthAvailability().then(status => { if (active) setGoogleAuth(status) })\n    return () => { active = false }\n  }, [])\n")
old_handle = """  async function handleGoogle() {
    setError(''); setNotice(''); setLoading('google')
    try { await signInWithGoogle() }
    catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.')
      setLoading('')
    }
  }
"""
new_handle = """  async function handleGoogle() {
    setError(''); setNotice('')
    if (googleAuth !== 'enabled') {
      setNotice(googleAuth === 'checking' ? 'Verificando Google OAuth…' : 'Google OAuth está pendiente de activación en Supabase. Usa correo y contraseña mientras se completa la configuración.')
      return
    }
    setLoading('google')
    try { await signInWithGoogle() }
    catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.')
      setLoading('')
    }
  }
"""
s = s.replace(old_handle, new_handle)
old_button = """        <button className="auth-google" type="button" onClick={handleGoogle} disabled={Boolean(loading)}>
          <GoogleMark/>{loading==='google'?'Conectando…':'Continuar con Google'}
        </button>
"""
new_button = """        <button className="auth-google" type="button" onClick={handleGoogle} disabled={Boolean(loading) || googleAuth !== 'enabled'} title={googleAuth === 'disabled' ? 'Google OAuth está pendiente de activación en Supabase.' : undefined}>
          <GoogleMark/>{loading==='google'?'Conectando…':googleAuth==='checking'?'Verificando Google…':googleAuth==='enabled'?'Continuar con Google':'Google · pendiente de activación'}
        </button>
        {googleAuth !== 'enabled' && googleAuth !== 'checking' && <p className="mt-2 text-center text-sm text-slate-500">Usa correo y contraseña mientras se completa la activación de Google OAuth.</p>}
"""
s = s.replace(old_button, new_button)
p.write_text(s)
PY

cat > .env.production <<'ENVEOF'
VITE_SUPABASE_URL=https://zqkzzagwviapqfwkruex.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_MkZNE99uVrA3bvKBc9Dd6A_zROr6KQd
VITE_DEMO_AUTH=false
ENVEOF

npm install --no-audit --no-fund
