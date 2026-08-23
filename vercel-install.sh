#!/bin/bash
set -euo pipefail

cat runtime-pack-fixed/part*.b64 > /tmp/ignis-runtime.b64
echo "9f7d3aa31e1692af6fc61664a9511a4bb3bedeb39af9dfda590559380556f8ea  /tmp/ignis-runtime.b64" | sha256sum -c -

base64 -d /tmp/ignis-runtime.b64 > /tmp/ignis-runtime.tar.xz
echo "d3a78c55a95ac36e790d2416ba047bd82f5accc8e28c48deb13b02076e0f7240  /tmp/ignis-runtime.tar.xz" | sha256sum -c -

tar -xJf /tmp/ignis-runtime.tar.xz -C .

node <<'NODE'
const fs = require('fs')

const authPath = 'src/lib/auth.ts'
let auth = fs.readFileSync(authPath, 'utf8')
if (!auth.includes('export function isGoogleAuthEnabled()')) {
  auth = auth.replace(
    "export function isDemoAuthEnabled() {\n  return import.meta.env.VITE_DEMO_AUTH === 'true'\n}\n",
    "export function isDemoAuthEnabled() {\n  return import.meta.env.VITE_DEMO_AUTH === 'true'\n}\n\nexport function isGoogleAuthEnabled() {\n  return import.meta.env.VITE_GOOGLE_AUTH_ENABLED === 'true'\n}\n"
  )
}
if (!auth.includes("if (!isGoogleAuthEnabled())")) {
  auth = auth.replace(
    "export async function signInWithGoogle() {\n",
    "export async function signInWithGoogle() {\n  if (!isGoogleAuthEnabled()) throw new Error('El acceso con Google está pendiente de activación. Ingresa con correo y contraseña.')\n"
  )
}
fs.writeFileSync(authPath, auth)

const loginPath = 'src/pages/LoginPage.tsx'
let login = fs.readFileSync(loginPath, 'utf8')
if (!login.includes('isGoogleAuthEnabled,')) {
  login = login.replace('  isDemoAuthEnabled,\n', '  isDemoAuthEnabled,\n  isGoogleAuthEnabled,\n')
}
if (!login.includes('const googleAuthEnabled = isGoogleAuthEnabled()')) {
  login = login.replace(
    "export default function LoginPage() {\n",
    "export default function LoginPage() {\n  const googleAuthEnabled = isGoogleAuthEnabled()\n"
  )
}
login = login.replace(
  '<button className="auth-google" type="button" onClick={handleGoogle} disabled={Boolean(loading)}>',
  '<button className="auth-google" type="button" onClick={handleGoogle} disabled={Boolean(loading) || !googleAuthEnabled} title={!googleAuthEnabled?\'Google OAuth está pendiente de activación en Supabase.\':\'\'}>'
)
login = login.replace(
  "<GoogleMark/>{loading==='google'?'Conectando…':'Continuar con Google'}",
  "<GoogleMark/>{googleAuthEnabled ? (loading==='google'?'Conectando…':'Continuar con Google') : 'Google · pendiente de activación'}"
)
if (!login.includes('Usa correo y contraseña mientras se completa la activación de Google OAuth.')) {
  login = login.replace(
    '        </button>\n\n        <div className="auth-divider">',
    '        </button>\n        {!googleAuthEnabled&&<p className="mt-2 text-center text-xs text-slate-500">Usa correo y contraseña mientras se completa la activación de Google OAuth.</p>}\n\n        <div className="auth-divider">'
  )
}
fs.writeFileSync(loginPath, login)
NODE

cat > .env.production <<'ENVEOF'
VITE_SUPABASE_URL=https://zqkzzagwviapqfwkruex.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_MkZNE99uVrA3bvKBc9Dd6A_zROr6KQd
VITE_DEMO_AUTH=false
VITE_GOOGLE_AUTH_ENABLED=false
ENVEOF

npm install --no-audit --no-fund
