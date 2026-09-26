import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Activity, ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, MapPin, Shield, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'

const initialForm = { name: '', email: '', password: '', pincode: '' }

export default function AuthPage() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(initialForm)
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState({})
  const { user, login, register, demoLogin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  if (user) return <Navigate to="/" replace />

  const update = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setFields((current) => ({ ...current, [event.target.name]: '' }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true); setError(''); setFields({})
    try {
      if (mode === 'login') await login({ email: form.email, password: form.password })
      else await register(form)
      navigate(location.state?.from || '/', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
      setFields(requestError.fields || {})
    } finally { setBusy(false) }
  }

  const enterDemo = () => {
    demoLogin()
    navigate('/', { replace: true })
  }

  return <main className="min-h-screen bg-[#eef3f2] text-rakshak-950 lg:grid lg:grid-cols-[1.05fr_.95fr]">
    <section className="relative hidden min-h-screen overflow-hidden bg-rakshak-950 p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
      <div className="absolute -right-36 -top-36 size-[32rem] rounded-full border border-white/10 shadow-[0_0_0_70px_rgba(255,255,255,.025),0_0_0_140px_rgba(255,255,255,.018)]" />
      <div className="relative flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-signal text-rakshak-950"><Shield className="size-6" /></span><div><strong className="block tracking-[.18em]">RAKSHAK</strong><span className="text-xs text-white/55">AI safety network</span></div></div>
      <div className="relative max-w-xl">
        <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-signal/25 bg-signal/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[.14em] text-orange-200"><Activity className="size-4" />Preparedness starts here</span>
        <h1 className="font-serif text-5xl leading-[1.08] tracking-tight xl:text-6xl">Know the risk.<br />Choose the safer move.</h1>
        <p className="mt-6 max-w-lg text-base leading-7 text-white/62">Personalised disaster intelligence, verified alerts, safer evacuation routes, and practical guidance for the people and places you care about.</p>
      </div>
      <div className="relative grid grid-cols-3 gap-3">{['Location-aware alerts', 'Safer route planning', 'AI safety brief'].map((item) => <div key={item} className="border-t border-white/15 pt-4 text-sm text-white/70"><Check className="mb-2 size-4 text-signal" />{item}</div>)}</div>
    </section>

    <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10">
      <div className="w-full max-w-[29rem]">
        <div className="mb-9 flex items-center gap-3 lg:hidden"><span className="grid size-10 place-items-center rounded-xl bg-signal text-rakshak-950"><Shield className="size-5" /></span><div><strong className="block tracking-[.16em]">RAKSHAK</strong><span className="text-xs text-slate-500">AI safety network</span></div></div>
        <span className="text-xs font-extrabold uppercase tracking-[.16em] text-rakshak-600">Secure access</span>
        <h2 className="mt-3 font-serif text-4xl font-semibold tracking-tight">{mode === 'login' ? 'Welcome back.' : 'Create your safety profile.'}</h2>
        <p className="mt-3 text-sm leading-6 text-slate-600">{mode === 'login' ? 'Sign in to see alerts and guidance for your monitored location.' : 'Your location helps Rakshak personalise risk and evacuation guidance.'}</p>

        <div className="mt-7 grid grid-cols-2 rounded-lg bg-slate-200/80 p-1 text-sm font-bold"><button className={`rounded-md px-4 py-2.5 transition ${mode === 'login' ? 'bg-white text-rakshak-950 shadow-sm' : 'text-slate-500'}`} onClick={() => { setMode('login'); setError('') }}>Sign in</button><button className={`rounded-md px-4 py-2.5 transition ${mode === 'register' ? 'bg-white text-rakshak-950 shadow-sm' : 'text-slate-500'}`} onClick={() => { setMode('register'); setError('') }}>Create account</button></div>

        <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
          {mode === 'register' && <Field icon={UserRound} label="Full name" name="name" value={form.name} onChange={update} placeholder="Prem Kulkarni" error={fields.name} autoComplete="name" />}
          <Field icon={Mail} label="Email address" name="email" type="email" value={form.email} onChange={update} placeholder="you@example.com" error={fields.email} autoComplete="email" />
          <Field icon={LockKeyhole} label="Password" name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={update} placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'} error={fields.password} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} action={<button type="button" className="text-slate-400 hover:text-rakshak-950" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>} />
          {mode === 'register' && <Field icon={MapPin} label="Pincode" name="pincode" value={form.pincode} onChange={update} placeholder="411005" error={fields.pincode} inputMode="numeric" maxLength="6" />}
          {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</div>}
          <button className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-rakshak-950 text-sm font-extrabold text-white shadow-lg shadow-rakshak-950/10 transition hover:bg-rakshak-800 disabled:cursor-wait disabled:opacity-70" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in securely' : 'Create account'}<ArrowRight className="size-4" /></button>
        </form>

        {import.meta.env.VITE_ENABLE_DEMO_AUTH === 'true' && <><div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-300" />OR<span className="h-px flex-1 bg-slate-300" /></div><button className="h-12 w-full rounded-lg border border-slate-300 bg-white text-sm font-bold text-rakshak-950 transition hover:border-rakshak-600 hover:bg-slate-50" onClick={enterDemo}>Explore with demo data</button></>}
        <p className="mt-6 text-center text-xs leading-5 text-slate-500"><LockKeyhole className="mr-1 inline size-3.5" />Passwords are hashed before storage. Rakshak never stores your raw password.</p>
      </div>
    </section>
  </main>
}

function Field({ icon: Icon, label, error, action, ...input }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-700">{label}</span><span className={`flex h-12 items-center gap-3 rounded-lg border bg-white px-3 transition focus-within:border-rakshak-600 focus-within:ring-3 focus-within:ring-rakshak-600/10 ${error ? 'border-red-400' : 'border-slate-300'}`}><Icon className="size-4 text-slate-400" /><input className="min-w-0 flex-1 border-0 bg-transparent text-sm text-rakshak-950 outline-none placeholder:text-slate-400" {...input} />{action}</span>{error && <span className="mt-1 block text-xs text-red-600">{error}</span>}</label>
}
