import { FormEvent, useEffect, useState } from 'react'
import { Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react'
import {
  createDemoSession,
  getGoogleAuthAvailability,
  type GoogleAuthAvailability,
  isDemoAuthEnabled,
  isSupabaseConfigured,
  requestPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/auth'

function GoogleMark() {
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.23-.2-1.78H12v3.42h5.52a4.7 4.7 0 0 1-2.05 3.08l-.02.11 2.98 2.31.21.02c1.93-1.78 2.96-4.4 2.96-7.16Z"/>
    <path fill="#34A853" d="M12 22c2.69 0 4.95-.89 6.6-2.42l-3.15-2.44c-.84.57-1.97.96-3.45.96-2.58 0-4.77-1.74-5.55-4.15l-.11.01-3.1 2.4-.04.1A10 10 0 0 0 12 22Z"/>
    <path fill="#FBBC05" d="M6.45 13.95A6.02 6.02 0 0 1 6.1 12c0-.68.12-1.33.34-1.95v-.12L3.3 7.49l-.1.05A10 10 0 0 0 2 12c0 1.6.38 3.12 1.2 4.46l3.25-2.51Z"/>
    <path fill="#EA4335" d="M12 5.9c1.86 0 3.11.8 3.82 1.46l2.84-2.77C16.94 2.98 14.69 2 12 2a10 10 0 0 0-8.8 5.54l3.24 2.51C7.23 7.64 9.42 5.9 12 5.9Z"/>
  </svg>
}

export default function LoginPage() {
  const [mode, setMode] = useState<'login'|'signup'>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState<'email'|'google'|'reset'|''>('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [googleAuth, setGoogleAuth] = useState<GoogleAuthAvailability>('checking')

  useEffect(() => {
    let active = true
    getGoogleAuthAvailability().then(status => { if (active) setGoogleAuth(status) })
    return () => { active = false }
  }, [])

  async function handleEmail(event: FormEvent) {
    event.preventDefault()
    setError(''); setNotice('')
    if (!email.trim() || !password) return setError('Ingresa tu correo y contraseña.')
    if (mode === 'signup' && password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    setLoading('email')
    try {
      if (mode === 'signup') {
        const data = await signUpWithEmail(email.trim(), password, fullName)
        if (!data.session) setNotice('Cuenta creada. Revisa tu correo y confirma el acceso para ingresar a IGNIS.')
      } else {
        await signInWithEmail(email.trim(), password)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar el acceso.')
    } finally { setLoading('') }
  }

  async function handleGoogle() {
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

  async function handleReset() {
    setError(''); setNotice('')
    if (!email.trim()) return setError('Escribe primero tu correo para recuperar la contraseña.')
    setLoading('reset')
    try {
      await requestPasswordReset(email.trim())
      setNotice('Te enviamos un correo para restablecer la contraseña.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el correo de recuperación.')
    } finally { setLoading('') }
  }

  function handleDemo() {
    if (createDemoSession()) window.location.reload()
  }

  return <main className="auth-shell">
    <section className="auth-hero" aria-label="IGNIS · Cotiza con precisión">
      <img src="/ignis-login.svg" alt="IGNIS · Cotiza con precisión · Sistemas DACI, ACI y BCI"/>
      <div className="auth-hero-shade"/>
      <div className="auth-hero-caption">
        <span>PLATAFORMA DE INGENIERÍA</span>
        <strong>Cotizaciones técnicas con trazabilidad de costos.</strong>
      </div>
    </section>

    <section className="auth-panel">
      <div className="auth-card">
        <div className="auth-badge"><ShieldCheck size={18}/> Base de datos segura · Supabase</div>
        <div className="auth-brand">IGNIS<span>.</span></div>
        <h1>{mode==='login'?'Iniciar sesión':'Crear cuenta'}</h1>
        <p className="auth-copy">{mode==='login'?'Accede al cotizador para gestionar DACI, ACI, BCI y CCTV desde una sola plataforma.':'Registra el usuario que trabajará con el cotizador. El primer usuario del sistema recibe rol Administrador.'}</p>

        <button className="auth-google" type="button" onClick={handleGoogle} disabled={Boolean(loading) || googleAuth !== 'enabled'} title={googleAuth === 'disabled' ? 'Google OAuth está pendiente de activación en Supabase.' : undefined}>
          <GoogleMark/>{loading==='google'?'Conectando…':googleAuth==='checking'?'Verificando Google…':googleAuth==='enabled'?'Continuar con Google':'Google · pendiente de activación'}
        </button>
        {googleAuth !== 'enabled' && googleAuth !== 'checking' && <p className="mt-2 text-center text-sm text-slate-500">Usa correo y contraseña mientras se completa la activación de Google OAuth.</p>}

        <div className="auth-divider"><span/>o continúa con correo<span/></div>

        <form onSubmit={handleEmail} className="auth-form">
          {mode==='signup'&&<><label>Nombre completo</label><div className="auth-input-wrap"><UserRound size={18}/><input type="text" autoComplete="name" placeholder="Nombre y apellidos" value={fullName} onChange={e=>setFullName(e.target.value)}/></div></>}

          <label>Correo electrónico</label>
          <div className="auth-input-wrap"><Mail size={18}/><input type="email" autoComplete="email" placeholder="nombre@empresa.com" value={email} onChange={e=>setEmail(e.target.value)}/></div>

          <label>Contraseña</label>
          <div className="auth-input-wrap"><LockKeyhole size={18}/><input type={showPassword?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} placeholder="••••••••" value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" className="auth-eye" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Ocultar contraseña':'Mostrar contraseña'}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>

          {error&&<div className="auth-error">{error}</div>}
          {notice&&<div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
          <button className="auth-submit" disabled={Boolean(loading)}>{loading==='email'?'Procesando…':mode==='login'?'Entrar con correo':'Crear cuenta'}</button>
        </form>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <button type="button" className="font-semibold text-sky-700 hover:underline" onClick={()=>{setMode(mode==='login'?'signup':'login');setError('');setNotice('')}}>{mode==='login'?'Crear una cuenta':'Ya tengo una cuenta'}</button>
          {mode==='login'&&<button type="button" className="font-semibold text-slate-500 hover:text-sky-700" disabled={Boolean(loading)} onClick={handleReset}>{loading==='reset'?'Enviando…':'Olvidé mi contraseña'}</button>}
        </div>

        {!isSupabaseConfigured&&<div className="auth-setup">Configura Supabase para habilitar el acceso real.</div>}
        {isDemoAuthEnabled()&&<button type="button" className="auth-demo" onClick={handleDemo}>Entrar en modo demostración</button>}

        <p className="auth-footer">Acceso reservado a usuarios autorizados · IGNIS</p>
      </div>
    </section>
  </main>
}
