import { ReactNode, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import LoginPage from '../pages/LoginPage'
import { hasDemoSession, signOutUser } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { initializeCloudCache, startCloudRealtime } from '../lib/serverState'

export default function AuthGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<Session|null>(null)
  const [demo, setDemo] = useState(hasDemoSession())
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    let mounted = true
    let stopRealtime: (() => void) | null = null
    let lastUserId = ''

    const refreshDemo = () => { if (mounted) setDemo(hasDemoSession()) }
    window.addEventListener('ignis:auth-change', refreshDemo)

    async function activate(nextSession: Session | null) {
      if (!mounted) return
      setSession(nextSession)
      if (!nextSession) {
        lastUserId = ''
        setBlocked(false)
        stopRealtime?.()
        stopRealtime = null
        setReady(true)
        return
      }

      if (nextSession.user.id !== lastUserId) {
        setReady(false)
        const { data: profile } = await supabase!
          .from('user_profiles')
          .select('id,role,is_active')
          .eq('id', nextSession.user.id)
          .maybeSingle()
        if (!mounted) return
        if (!profile?.is_active) {
          setBlocked(true)
          lastUserId = nextSession.user.id
          setReady(true)
          return
        }

        setBlocked(false)
        await initializeCloudCache()
        if (!mounted) return
        stopRealtime?.()
        stopRealtime = startCloudRealtime()
        lastUserId = nextSession.user.id
      }
      setReady(true)
    }

    if (!supabase) {
      setReady(true)
      return () => {
        mounted = false
        window.removeEventListener('ignis:auth-change', refreshDemo)
      }
    }

    supabase.auth.getSession().then(({ data }) => void activate(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void activate(nextSession)
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
      stopRealtime?.()
      window.removeEventListener('ignis:auth-change', refreshDemo)
    }
  }, [])

  if (!ready) return <div className="auth-loading"><div className="auth-spinner"/><span>Sincronizando con Supabase…</span></div>
  if (!session && !demo) return <LoginPage/>
  if (session && blocked) return <main className="grid min-h-screen place-items-center bg-slate-950 p-6"><section className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center text-white shadow-2xl"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-500/15 text-2xl">⏳</div><h1 className="mt-5 text-2xl font-black">Cuenta pendiente de activación</h1><p className="mt-3 text-sm leading-6 text-slate-400">Tu cuenta ya fue registrada correctamente, pero un administrador de IGNIS debe activarla y asignarte un rol antes de acceder a la información comercial.</p><button className="mt-6 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-950" onClick={()=>void signOutUser()}>Salir</button></section></main>
  return <>{children}</>
}
