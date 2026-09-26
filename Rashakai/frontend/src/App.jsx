import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet'
import {
  AlertTriangle, ArrowRight, Bell, Bot, ChevronRight, Compass,
  Droplets, Eye, Gauge, LocateFixed, LogOut, MapPin, Menu, MessageSquareText,
  Navigation, PanelLeftClose, PanelLeftOpen, RefreshCw, Send, Shield, Sparkles,
  Sun, Thermometer, Trash2, Wind, X,
} from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import './App.css'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import AuthPage from './pages/AuthPage.jsx'
import { apiRequest } from './lib/api.js'

const LocationContext = createContext(null)
const WorkspaceContext = createContext(null)
const WORKSPACE_SESSION_KEY = 'rakshak_live_workspace'

function formatDate(value, options = {}) {
  if (!value) return 'Not provided'
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', ...options }).format(new Date(value))
}

function metric(item, fallbackUnit = '') {
  if (!item || item.value === null || item.value === undefined) return null
  return `${item.value}${item.unit ? ` ${item.unit}` : fallbackUnit}`
}

function useLiveLocation() {
  const [state, setState] = useState({ status: 'locating', coordinates: null, error: '' })

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setState({ status: 'error', coordinates: null, error: 'This browser does not support location services.' })
      return
    }
    setState((current) => ({ ...current, status: 'locating', error: '' }))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setState({
        status: 'ready',
        coordinates: { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy },
        error: '',
      }),
      (error) => setState({
        status: 'error',
        coordinates: null,
        error: error.code === 1
          ? 'Location permission is required for live local analysis. Enable it in your browser settings and retry.'
          : 'Your current location could not be determined. Check location services and retry.',
      }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    )
  }, [])

  useEffect(() => {
    const task = window.setTimeout(requestLocation, 0)
    return () => window.clearTimeout(task)
  }, [requestLocation])
  return { ...state, requestLocation }
}

function Logo({ compact = false }) {
  return <div className="brand"><span className="brand-shield"><Shield /></span>{!compact && <span><strong>RAKSHAK</strong><small>AI SAFETY NETWORK</small></span>}</div>
}

function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const liveLocation = useLiveLocation()
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [workspace, setWorkspace] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(WORKSPACE_SESSION_KEY))
      return stored?.userId === user?.id ? stored : { userId: user?.id, weather: null, analysis: null, coordinates: null }
    } catch {
      return { userId: user?.id, weather: null, analysis: null, coordinates: null }
    }
  })

  useEffect(() => {
    sessionStorage.setItem(WORKSPACE_SESSION_KEY, JSON.stringify(workspace))
  }, [workspace])

  const signOut = async () => {
    sessionStorage.removeItem(WORKSPACE_SESSION_KEY)
    await logout()
    navigate('/auth', { replace: true })
  }

  const alerts = workspace.weather?.alerts || []
  const alertsAvailable = workspace.weather?.availability?.governmentAlerts

  return <LocationContext.Provider value={liveLocation}>
    <WorkspaceContext.Provider value={{ workspace, setWorkspace }}><div className={`workspace ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <Logo compact={collapsed} />
          <button className="sidebar-toggle desktop-only" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}</button>
          <button className="sidebar-toggle mobile-only" onClick={() => setMobileOpen(false)} aria-label="Close sidebar"><X /></button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {!collapsed && <span className="nav-caption">INTELLIGENCE</span>}
          <NavLink to="/" end onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} title="Live analysis"><LocateFixed /><span>Live analysis</span><ChevronRight /></NavLink>
          <NavLink to="/what-if" onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} title="What If?"><MessageSquareText /><span>What If?</span><ChevronRight /></NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="account-row"><span className="avatar">{user?.name?.split(' ').map((word) => word[0]).join('').slice(0, 2).toUpperCase() || 'RA'}</span>{!collapsed && <span className="account-copy"><strong>{user?.name}</strong><small>{user?.email}</small></span>}</div>
          <button className="logout-button" onClick={signOut} title="Log out"><LogOut /><span>Log out</span></button>
        </div>
      </aside>
      {mobileOpen && <button className="sidebar-scrim" aria-label="Close sidebar" onClick={() => setMobileOpen(false)} />}

      <main className="main-shell">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open sidebar"><Menu /></button>
          <div className="topbar-location"><span className={`live-dot ${liveLocation.status}`} /><span><small>LIVE POSITION</small><strong>{liveLocation.status === 'ready' ? `${liveLocation.coordinates.latitude.toFixed(5)}, ${liveLocation.coordinates.longitude.toFixed(5)}` : liveLocation.status === 'locating' ? 'Locating…' : 'Location unavailable'}</strong></span></div>
          <div className="topbar-actions">
            <div className="alert-notification">
              <button className={`notification-button ${alerts.length ? 'has-alerts' : ''}`} onClick={() => setNotificationsOpen((open) => !open)} aria-label="Government weather alerts" aria-expanded={notificationsOpen}><Bell />{alerts.length > 0 && <span>{alerts.length > 9 ? '9+' : alerts.length}</span>}</button>
              {notificationsOpen && <div className="notification-panel">
                <header><div><span className="eyebrow">OFFICIAL FEED</span><strong>Government weather alerts</strong></div><button onClick={() => setNotificationsOpen(false)} aria-label="Close alerts"><X /></button></header>
                {alerts.length > 0 ? <div className="notification-list">{alerts.map((alert) => <article key={alert.id}><span><AlertTriangle /></span><div><strong>{alert.description || alert.category}</strong>{alert.area && <p>{alert.area}</p>}<small>{alert.effectiveAt ? `Effective ${formatDate(alert.effectiveAt)}` : alert.source || 'Official alert feed'}{alert.expiresAt ? ` · Expires ${formatDate(alert.expiresAt)}` : ''}</small>{alert.link && <a href={alert.link} target="_blank" rel="noreferrer">View official details <ArrowRight /></a>}</div></article>)}</div> : <div className="notification-empty"><Shield /><strong>{alertsAvailable === false ? 'Alert feed unavailable' : workspace.weather ? 'No active alert returned' : 'Live feed not loaded yet'}</strong><p>{alertsAvailable === false ? 'The current AccuWeather subscription did not provide the government-alert feed.' : workspace.weather ? 'No active government weather alert was returned for the resolved location. Continue following local authorities.' : 'Open Live analysis to load the current alert feed for your location.'}</p></div>}
                {workspace.weather?.fetchedAt && <footer>Feed checked {formatDate(workspace.weather.fetchedAt)}</footer>}
              </div>}
            </div>
            <div className="topbar-meta"><Shield /><span>5 km awareness radius</span></div>
          </div>
        </header>
        <Routes location={location}>
          <Route path="/" element={<LiveAnalysisPage />} />
          <Route path="/what-if" element={<WhatIfPage />} />
        </Routes>
      </main>
    </div></WorkspaceContext.Provider>
  </LocationContext.Provider>
}

function LocationGate({ children }) {
  const location = useContext(LocationContext)
  if (location.status === 'ready') return children
  return <div className="state-screen">
    <div className="state-card">
      <span className="state-icon"><Navigation /></span>
      <span className="eyebrow">LOCATION REQUIRED</span>
      <h1>{location.status === 'locating' ? 'Finding your live position…' : 'Location access is off.'}</h1>
      <p>{location.status === 'locating' ? 'Rakshak uses your browser position only to request local conditions from the backend.' : location.error}</p>
      {location.status === 'locating' ? <div className="loading-line"><span /></div> : <button className="primary-action" onClick={location.requestLocation}><LocateFixed />Try location again</button>}
    </div>
  </div>
}

function MapRecenter({ center }) {
  const map = useMap()
  useEffect(() => { map.setView(center, 13) }, [center, map])
  return null
}

function AreaMap({ weather }) {
  const center = [weather.requestedCoordinates.latitude, weather.requestedCoordinates.longitude]
  const resolved = [weather.resolvedCoordinates.latitude, weather.resolvedCoordinates.longitude]
  return <div className="area-map">
    <MapContainer center={center} zoom={13} scrollWheelZoom>
      <MapRecenter center={center} />
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Circle center={center} radius={5000} pathOptions={{ color: '#ef7f4d', weight: 2, fillColor: '#f49a70', fillOpacity: 0.12 }} />
      <CircleMarker center={center} radius={8} pathOptions={{ color: '#fff', weight: 3, fillColor: '#0b5960', fillOpacity: 1 }}><Tooltip permanent direction="top" offset={[0, -10]}>Your live position</Tooltip></CircleMarker>
      {(resolved[0] !== center[0] || resolved[1] !== center[1]) && <CircleMarker center={resolved} radius={6} pathOptions={{ color: '#fff', weight: 2, fillColor: '#ef7f4d', fillOpacity: 1 }}><Tooltip>AccuWeather reporting location</Tooltip></CircleMarker>}
    </MapContainer>
    <div className="map-badge"><span /><div><strong>5 km live context</strong><small>Circle is geographic context—not a predicted impact zone</small></div></div>
  </div>
}

function LiveAnalysisPage() {
  return <LocationGate><LiveAnalysisContent /></LocationGate>
}

function LiveAnalysisContent() {
  const { coordinates, requestLocation } = useContext(LocationContext)
  const { workspace, setWorkspace } = useContext(WorkspaceContext)
  const weather = workspace.weather
  const analysis = workspace.analysis
  const [loading, setLoading] = useState(() => !workspace.weather)
  const [error, setError] = useState('')
  const [analysisBusy, setAnalysisBusy] = useState(false)
  const [analysisError, setAnalysisError] = useState('')

  const loadWeather = useCallback(async (clearAnalysis = false) => {
    setLoading(true); setError('')
    try {
      const params = new URLSearchParams({ lat: coordinates.latitude, lon: coordinates.longitude })
      const data = await apiRequest(`/live-analysis?${params}`)
      const { providerResponse, ...weatherSnapshot } = data.weather
      console.groupCollapsed(`[Rakshak] AccuWeather response · ${new Date(data.weather.fetchedAt).toLocaleString()}`)
      console.info('Raw AccuWeather payload', providerResponse)
      console.info('Normalized data used by the interface', weatherSnapshot)
      console.groupEnd()
      setWorkspace((current) => ({
        ...current,
        weather: weatherSnapshot,
        coordinates: { latitude: coordinates.latitude, longitude: coordinates.longitude },
        analysis: clearAnalysis ? null : current.analysis,
      }))
    } catch (requestError) {
      setError(requestError.message)
    } finally { setLoading(false) }
  }, [coordinates.latitude, coordinates.longitude, setWorkspace])

  useEffect(() => {
    const cached = workspace.coordinates
    const sameLocation = cached && Math.abs(cached.latitude - coordinates.latitude) < 0.0001 && Math.abs(cached.longitude - coordinates.longitude) < 0.0001
    if (workspace.weather && sameLocation) return undefined
    const task = window.setTimeout(() => loadWeather(true), 0)
    return () => window.clearTimeout(task)
  }, [coordinates.latitude, coordinates.longitude, loadWeather, workspace.coordinates, workspace.weather])

  const runAnalysis = async () => {
    setAnalysisBusy(true); setAnalysisError('')
    try {
      const data = await apiRequest('/analysis', { method: 'POST', body: JSON.stringify({ latitude: coordinates.latitude, longitude: coordinates.longitude }) })
      console.groupCollapsed(`[Rakshak] AccuWeather response used for deep analysis · ${new Date(data.weather.fetchedAt).toLocaleString()}`)
      console.info(data.weather)
      console.groupEnd()
      setWorkspace((current) => ({ ...current, weather: data.weather, analysis: data, coordinates: { latitude: coordinates.latitude, longitude: coordinates.longitude } }))
    } catch (requestError) { setAnalysisError(requestError.message) }
    finally { setAnalysisBusy(false) }
  }

  if (loading && !weather) return <PageLoading label="Requesting live AccuWeather conditions…" />
  if (error && !weather) return <ErrorState title="Live data could not be loaded" message={error} onRetry={() => loadWeather(true)} secondary={requestLocation} />
  if (!weather) return null

  const current = weather.current
  const forecast = weather.forecast
  const title = [weather.location.name, weather.location.area].filter(Boolean).join(', ')
  const metrics = [
    { icon: Thermometer, label: 'Temperature', value: metric(current?.temperature), note: current?.realFeel ? `Feels like ${metric(current.realFeel)}` : null },
    { icon: Droplets, label: 'Humidity', value: current?.humidity === null || current?.humidity === undefined ? null : `${current.humidity}%`, note: current?.dewPoint ? `Dew point ${metric(current.dewPoint)}` : null },
    { icon: Wind, label: 'Wind', value: metric(current?.wind?.speed), note: [current?.wind?.direction, current?.wind?.gust ? `Gust ${metric(current.wind.gust)}` : null].filter(Boolean).join(' · ') },
    { icon: Eye, label: 'Visibility', value: metric(current?.visibility), note: current?.cloudCover === null || current?.cloudCover === undefined ? null : `${current.cloudCover}% cloud cover` },
    { icon: Gauge, label: 'Pressure', value: metric(current?.pressure), note: null },
    { icon: Sun, label: 'UV index', value: current?.uvIndex === null || current?.uvIndex === undefined ? null : String(current.uvIndex), note: current?.uvText },
  ].filter((item) => item.value)

  return <div className="page live-page">
    <section className="page-intro">
      <div><span className="eyebrow">LIVE ANALYSIS</span><h1>Conditions around you, without the guesswork.</h1><p>Current observations and forecasts resolved from your browser location by AccuWeather. The map shows a 5 km awareness radius.</p></div>
      <button className="refresh-button" onClick={() => loadWeather(false)}><RefreshCw />Refresh live data</button>
    </section>

    <section className="current-hero">
      <div className="hero-weather">
        <span className="weather-symbol"><Gauge /></span>
        <div><span className="source-label"><span /> LIVE · ACCUWEATHER</span><h2>{current?.text || forecast?.headline || 'Live weather response received'}</h2><p><MapPin />{title || 'Resolved reporting location'} · {current?.observedAt ? `Observed ${formatDate(current.observedAt)}` : `Fetched ${formatDate(weather.fetchedAt)}`}</p></div>
      </div>
      {current?.temperature && <div className="hero-temperature"><strong>{current.temperature.value}°</strong><span>{current.temperature.unit || 'C'}</span></div>}
      <div className="hero-actions"><button className="analysis-button" disabled={analysisBusy} onClick={runAnalysis}>{analysisBusy ? <RefreshCw className="spin" /> : <Sparkles />}{analysisBusy ? 'Analysing live context…' : 'Run in-depth AI analysis'}<ArrowRight /></button><small>Rakshak refreshes the server-side weather context before every analysis</small></div>
    </section>

    <div className="content-grid">
      <div className="content-main">
        <AreaMap weather={weather} />
        {metrics.length > 0 && <section className="metrics-panel"><SectionHead eyebrow="CURRENT OBSERVATIONS" title="Measured at the reporting location" meta={`${metrics.length} live fields`} /><div className="metrics-grid">{metrics.map((item) => <Metric key={item.label} {...item} />)}</div></section>}
        {weather.hourly.length > 0 && <HourlyForecast hours={weather.hourly} />}
        {error && <InlineError message={error} />}
        {analysisError && <InlineError message={analysisError} />}
        {analysis && <AIAnalysis result={analysis} />}
      </div>
      <aside className="data-rail">
        <section className="rail-card"><SectionHead eyebrow="TODAY" title="Forecast" />{forecast ? <><p className="forecast-headline">{forecast.headline || forecast.day?.text}</p><div className="temperature-range"><span><small>LOW</small><strong>{metric(forecast.minTemperature) || '—'}</strong></span><i /><span><small>HIGH</small><strong>{metric(forecast.maxTemperature) || '—'}</strong></span></div><ForecastRow label="Rain probability" value={forecast.day?.rainProbability} suffix="%" /><ForecastRow label="Thunderstorm" value={forecast.day?.thunderstormProbability} suffix="%" /><ForecastRow label="Precipitation" value={forecast.day?.precipitationProbability} suffix="%" />{forecast.link && <a className="source-link" href={forecast.link} target="_blank" rel="noreferrer">View source forecast <ArrowRight /></a>}</> : <Unavailable text="Daily forecast was not available to this API key." />}</section>
      </aside>
    </div>
  </div>
}

function SectionHead({ eyebrow, title, meta }) {
  return <div className="section-head"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>{meta && <small>{meta}</small>}</div>
}

function Metric({ icon: Icon, label, value, note }) {
  return <article className="metric"><span><Icon /></span><div><small>{label}</small><strong>{value}</strong>{note && <p>{note}</p>}</div></article>
}

function ForecastRow({ label, value, suffix }) {
  if (value === null || value === undefined) return null
  return <div className="forecast-row"><span>{label}</span><strong>{value}{suffix}</strong></div>
}

function HourlyForecast({ hours }) {
  return <section className="hourly-panel"><SectionHead eyebrow="NEXT 12 HOURS" title="Hourly outlook" meta="AccuWeather forecast" /><div className="hourly-scroll">{hours.map((hour) => <article key={hour.at}><time>{new Intl.DateTimeFormat('en-IN', { hour: 'numeric' }).format(new Date(hour.at))}</time><Gauge /><strong>{metric(hour.temperature) || '—'}</strong><span>{hour.precipitationProbability ?? '—'}% precip.</span><small>{hour.text}</small></article>)}</div></section>
}

function AIAnalysis({ result }) {
  const { analysis } = result
  const actionGroups = [
    { key: 'now', label: 'Do now', tone: 'now' },
    { key: 'monitor', label: 'Monitor next', tone: 'monitor' },
    { key: 'avoid', label: 'Avoid', tone: 'avoid' },
  ]
  return <section className="ai-result">
    <div className="ai-result-head"><span><Sparkles /></span><div><span className="eyebrow">RAKSHAK INTELLIGENCE · LIVE CONTEXT</span><h2>{analysis.title}</h2><p>{analysis.summary}</p></div><div className={`risk-score ${analysis.level}`}><strong>{analysis.score}</strong><small>{analysis.level} context</small><em>{analysis.confidence || '—'} confidence</em></div></div>

    {analysis.timeHorizons?.length > 0 && <div className="analysis-section timeline-section"><div className="analysis-section-title"><span className="eyebrow">TIME-BASED OUTLOOK</span><h3>How the situation may develop</h3></div><div className="analysis-timeline">{analysis.timeHorizons.map((item, index) => <article key={item.period}><span className="timeline-marker">{index + 1}</span><small>{item.period}</small><strong>{item.assessment}</strong><ul>{item.signals?.map((signal) => <li key={signal}>{signal}</li>)}</ul></article>)}</div></div>}

    {analysis.hazards?.length > 0 && <div className="analysis-section"><div className="analysis-section-title"><span className="eyebrow">EVIDENCE REVIEW</span><h3>Hazard-by-hazard assessment</h3></div><div className="hazard-table"><div className="hazard-table-head"><span>Hazard</span><span>Status</span><span>Evidence from live data</span><span>What it means locally</span></div>{analysis.hazards.map((hazard) => <article key={`${hazard.name}-${hazard.evidence}`}><strong>{hazard.name}</strong><span><i className={hazard.status} />{hazard.status}</span><p>{hazard.evidence}</p><p>{hazard.implication}</p></article>)}</div></div>}

    <div className="analysis-section actions-section"><div className="analysis-section-title"><span className="eyebrow">DECISION SUPPORT</span><h3>Practical next actions</h3></div><div className="action-groups">{actionGroups.map((group) => <article className={group.tone} key={group.key}><h4>{group.label}</h4><ol>{analysis.actions?.[group.key]?.map((action) => <li key={action}>{action}</li>)}</ol></article>)}</div></div>

    {analysis.alertAssessment && <div className={`alert-assessment ${analysis.alertAssessment.status}`}><Shield /><div><strong>Official alert feed</strong><p>{analysis.alertAssessment.summary}</p></div></div>}
    {analysis.uncertainties?.length > 0 && <div className="uncertainties"><AlertTriangle /><p><strong>Limits of this analysis:</strong> {analysis.uncertainties.join(' ')}</p></div>}
    <footer>Generated {formatDate(result.generatedAt)} from a fresh AccuWeather response. Rakshak guidance is decision support, not an official warning.</footer>
  </section>
}

function WhatIfPage() {
  return <LocationGate><WhatIfContent /></LocationGate>
}

function WhatIfContent() {
  const { coordinates } = useContext(LocationContext)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    apiRequest('/what-if').then((data) => setMessages(data.messages)).catch((requestError) => setError(requestError.message)).finally(() => setLoading(false))
  }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, sending])

  const submit = async (event) => {
    event.preventDefault()
    const question = draft.trim()
    if (!question || sending) return
    setDraft(''); setSending(true); setError('')
    const optimistic = { _id: `pending-${Date.now()}`, role: 'user', content: question, createdAt: new Date().toISOString() }
    setMessages((current) => [...current, optimistic])
    try {
      const data = await apiRequest('/what-if/messages', { method: 'POST', body: JSON.stringify({ message: question, latitude: coordinates.latitude, longitude: coordinates.longitude }) })
      setMessages((current) => [...current.filter((message) => message._id !== optimistic._id), ...data.messages])
    } catch (requestError) {
      setMessages((current) => current.filter((message) => message._id !== optimistic._id))
      setDraft(question); setError(requestError.message)
    } finally { setSending(false) }
  }

  const clearHistory = async () => {
    if (!window.confirm('Delete your saved What If conversation? This cannot be undone.')) return
    try { await apiRequest('/what-if', { method: 'DELETE' }); setMessages([]); setError('') }
    catch (requestError) { setError(requestError.message) }
  }

  return <div className="page what-if-page">
    <section className="page-intro chat-intro"><div><span className="eyebrow">WHAT IF?</span><h1>Explore a scenario. Keep it grounded.</h1><p>Ask how a possible event could affect your current area. Every answer uses a fresh AccuWeather context and your recent saved conversation.</p></div>{messages.length > 0 && <button className="clear-button" onClick={clearHistory}><Trash2 />Clear history</button>}</section>
    <section className="chat-shell">
      <header className="chat-context"><span className="bot-orb"><Bot /></span><div><strong>Rakshak scenario analyst</strong><small><span /> Live weather context · 5 km awareness radius · History stored in MongoDB</small></div><div className="coordinates"><Compass />{coordinates.latitude.toFixed(4)}, {coordinates.longitude.toFixed(4)}</div></header>
      <div className="chat-body">
        {loading ? <PageLoading label="Loading your saved conversation…" compact /> : messages.length === 0 ? <div className="empty-chat"><span><MessageSquareText /></span><h2>Your scenario workspace is ready.</h2><p>Ask a specific hypothetical about weather or disaster preparedness. No example scenarios are preloaded, so everything shown here comes from your questions and live context.</p></div> : messages.map((message) => <article key={message._id || `${message.role}-${message.createdAt}`} className={`message ${message.role}`}><span className="message-avatar">{message.role === 'assistant' ? <Bot /> : 'YOU'}</span><div><header><strong>{message.role === 'assistant' ? 'Rakshak AI' : 'You'}</strong><time>{message.createdAt ? formatDate(message.createdAt) : ''}</time></header><p>{message.content}</p>{message.role === 'assistant' && <small>Generated using refreshed live weather context{message.weatherFetchedAt ? ` from ${formatDate(message.weatherFetchedAt)}` : ''}</small>}</div></article>)}
        {sending && <article className="message assistant"><span className="message-avatar"><Bot /></span><div><header><strong>Rakshak AI</strong></header><div className="typing"><i /><i /><i /></div><small>Refreshing AccuWeather and evaluating your scenario…</small></div></article>}
        <div ref={endRef} />
      </div>
      {error && <InlineError message={error} />}
      <form className="chat-composer" onSubmit={submit}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} rows="2" placeholder="Ask what could happen in a specific scenario…" onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form.requestSubmit() } }} /><div><span>{draft.length}/2000 · Enter to send · Shift+Enter for a new line</span><button disabled={!draft.trim() || sending}><Send />Send question</button></div></form>
      <footer className="chat-disclaimer"><Shield />AI scenario analysis can be wrong. For an active emergency, call 112 and follow official local instructions.</footer>
    </section>
  </div>
}

function PageLoading({ label, compact = false }) {
  return <div className={`page-loading ${compact ? 'compact' : ''}`}><span className="loader-ring" /><strong>{label}</strong><small>No fallback or sample data will be shown.</small></div>
}

function ErrorState({ title, message, onRetry, secondary }) {
  return <div className="state-screen"><div className="state-card error"><span className="state-icon"><AlertTriangle /></span><span className="eyebrow">REAL DATA UNAVAILABLE</span><h1>{title}</h1><p>{message}</p><div className="state-actions"><button className="primary-action" onClick={onRetry}><RefreshCw />Retry request</button>{secondary && <button className="secondary-action" onClick={secondary}><LocateFixed />Refresh location</button>}</div></div></div>
}

function InlineError({ message }) { return <div className="inline-error"><AlertTriangle /><p>{message}</p></div> }
function Unavailable({ text }) { return <div className="unavailable"><AlertTriangle /><p>{text}</p></div> }

export default function App() {
  return <HashRouter><AuthProvider><Routes>
    <Route path="/auth" element={<AuthPage />} />
    <Route path="/*" element={<ProtectedRoute><AppShell /></ProtectedRoute>} />
  </Routes></AuthProvider></HashRouter>
}
