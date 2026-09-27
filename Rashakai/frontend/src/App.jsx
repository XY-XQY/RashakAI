import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet'
import {
  AlertTriangle, ArrowRight, Bell, Bot, ChevronRight, Compass,
  Droplets, Eye, Gauge, LocateFixed, LogOut, MapPin, Menu, MessageSquareText,
  Navigation, PanelLeftClose, PanelLeftOpen, RefreshCw, Search, Send, Shield, Sparkles,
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

function useLiveLocation(enabled = true) {
  const [state, setState] = useState({ status: enabled ? 'locating' : 'idle', coordinates: null, error: '' })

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
    if (!enabled) return undefined
    const task = window.setTimeout(requestLocation, 0)
    return () => window.clearTimeout(task)
  }, [enabled, requestLocation])
  return { ...state, requestLocation }
}

function Logo({ compact = false }) {
  return <div className="brand"><span className="brand-shield"><Shield /></span>{!compact && <span><strong>RAKSHAK</strong><small>AI SAFETY NETWORK</small></span>}</div>
}

function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const location = useLocation()
  const isWhatIf = location.pathname === '/what-if'
  const liveLocation = useLiveLocation(!isWhatIf)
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
          <div className="topbar-location"><span className={`live-dot ${isWhatIf ? 'ready' : liveLocation.status}`} /><span><small>{isWhatIf ? 'SCENARIO WORKSPACE' : 'LIVE POSITION'}</small><strong>{isWhatIf ? 'Independent location context' : liveLocation.status === 'ready' ? `${liveLocation.coordinates.latitude.toFixed(5)}, ${liveLocation.coordinates.longitude.toFixed(5)}` : liveLocation.status === 'locating' ? 'Locating…' : 'Location unavailable'}</strong></span></div>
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

function WhatIfPage() { return <WhatIfContent /> }

function WhatIfContent() {
  const [scenarioLocation, setScenarioLocation] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [searching, setSearching] = useState(false)
  const [selecting, setSelecting] = useState('')
  const [searchError, setSearchError] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    apiRequest('/what-if').then((data) => { setScenarioLocation(data.location); setMessages(data.messages) }).catch((requestError) => setError(requestError.message)).finally(() => setLoading(false))
  }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, sending])
  useEffect(() => {
    const term = query.trim()
    if (scenarioLocation || term.length < 2) return undefined
    let active = true
    const task = window.setTimeout(() => {
      setSearching(true)
      apiRequest(`/what-if/locations?q=${encodeURIComponent(term)}`)
        .then((data) => { if (active) setSuggestions(data.locations) })
        .catch((requestError) => { if (active) { setSuggestions([]); setSearchError(requestError.message) } })
        .finally(() => { if (active) setSearching(false) })
    }, 350)
    return () => { active = false; window.clearTimeout(task) }
  }, [query, scenarioLocation])

  const selectLocation = async (locationResult) => {
    setSelecting(locationResult.id); setSearchError('')
    try {
      const data = await apiRequest('/what-if/location', { method: 'POST', body: JSON.stringify({ locationId: locationResult.id }) })
      setScenarioLocation(data.location); setMessages([]); setQuery(''); setSuggestions([]); setError('')
    } catch (requestError) { setSearchError(requestError.message) }
    finally { setSelecting('') }
  }

  const submit = async (event) => {
    event.preventDefault()
    const question = draft.trim()
    if (!question || sending) return
    setDraft(''); setSending(true); setError('')
    const optimistic = { _id: `pending-${Date.now()}`, role: 'user', content: question, createdAt: new Date().toISOString() }
    setMessages((current) => [...current, optimistic])
    try {
      const data = await apiRequest('/what-if/messages', { method: 'POST', body: JSON.stringify({ message: question }) })
      setMessages((current) => [...current.filter((message) => message._id !== optimistic._id), ...data.messages])
    } catch (requestError) {
      setMessages((current) => current.filter((message) => message._id !== optimistic._id))
      setDraft(question); setError(requestError.message)
    } finally { setSending(false) }
  }

  const clearContext = async () => {
    if (!window.confirm('Clear this region and its What If conversation? This cannot be undone.')) return
    try { await apiRequest('/what-if', { method: 'DELETE' }); setScenarioLocation(null); setMessages([]); setDraft(''); setQuery(''); setSuggestions([]); setError('') }
    catch (requestError) { setError(requestError.message) }
  }

  if (loading) return <PageLoading label="Loading your scenario workspace…" />

  return <div className="page what-if-page">
    <section className="page-intro chat-intro"><div><span className="eyebrow">WHAT IF?</span><h1>Explore any region. Test the possibilities.</h1><p>Choose a real location, then explore disaster and preparedness scenarios with that geographic context carried through the full conversation.</p></div>{scenarioLocation && <button className="clear-button" onClick={clearContext}><Trash2 />Clear context</button>}</section>
    {!scenarioLocation ? <section className="location-picker">
      <div className="location-picker-copy"><span className="picker-icon"><MapPin /></span><span className="eyebrow">CHOOSE SCENARIO REGION</span><h2>Where should this scenario take place?</h2><p>Search for a city, town, or postcode. Select the intended result before asking What If questions.</p></div>
      <div className="location-search"><Search /><input autoFocus value={query} onChange={(event) => { setQuery(event.target.value); setSuggestions([]); setSearchError(''); setSearching(false) }} maxLength={100} placeholder="Search Pune, Mumbai, New York…" aria-label="Search scenario location" autoComplete="off" />{searching && <RefreshCw className="spin" />}{query && !searching && <button type="button" onClick={() => { setQuery(''); setSuggestions([]); setSearchError(''); setSearching(false) }} aria-label="Clear search"><X /></button>}</div>
      {searchError && <InlineError message={searchError} />}
      {query.trim().length === 1 && <p className="search-hint">Type at least 2 characters to search.</p>}
      {query.trim().length >= 2 && !searching && !searchError && suggestions.length === 0 && <div className="no-locations"><Compass /><strong>No matching places found</strong><p>Try a city with its state or country, such as “Springfield, Illinois”.</p></div>}
      {suggestions.length > 0 && <div className="location-results" role="listbox" aria-label="Location suggestions">{suggestions.map((item) => <button type="button" role="option" aria-selected="false" key={item.id} disabled={Boolean(selecting)} onClick={() => selectLocation(item)}><span><MapPin /></span><span><strong>{item.name}</strong><small>{[item.admin1, item.admin2, item.country].filter(Boolean).join(' · ')}</small></span><span className="result-meta">{item.countryCode}{item.timezone ? ` · ${item.timezone}` : ''}</span>{selecting === item.id ? <RefreshCw className="spin" /> : <ChevronRight />}</button>)}</div>}
      <footer>Location suggestions powered by Open-Meteo geocoding data.</footer>
    </section> : <section className="chat-shell">
      <header className="chat-context"><span className="bot-orb"><Bot /></span><div><strong>Rakshak scenario analyst</strong><small><span /> Context fixed to {scenarioLocation.label} · History stored in MongoDB</small></div><div className="coordinates"><Compass />{scenarioLocation.latitude.toFixed(4)}, {scenarioLocation.longitude.toFixed(4)}</div></header>
      <div className="chat-body">
        {messages.length === 0 ? <div className="empty-chat"><span><MessageSquareText /></span><h2>{scenarioLocation.name} is ready for exploration.</h2><p>Ask a specific hypothetical about a disaster, infrastructure disruption, or preparedness decision. Answers use the selected geographic context, not live weather data.</p></div> : messages.map((message) => <article key={message._id || `${message.role}-${message.createdAt}`} className={`message ${message.role} ${message.analysis ? 'has-report' : ''}`}><span className="message-avatar">{message.role === 'assistant' ? <Bot /> : 'YOU'}</span><div><header><strong>{message.role === 'assistant' ? 'Rakshak AI' : 'You'}</strong><time>{message.createdAt ? formatDate(message.createdAt) : ''}</time></header>{message.role === 'assistant' ? message.analysis ? <ScenarioReport analysis={message.analysis} /> : <LegacyScenarioResponse content={message.content} /> : <p>{message.content}</p>}{message.role === 'assistant' && <small>Scenario analysis for {scenarioLocation.label} · No live conditions assumed</small>}</div></article>)}
        {sending && <article className="message assistant"><span className="message-avatar"><Bot /></span><div><header><strong>Rakshak AI</strong></header><div className="typing"><i /><i /><i /></div><small>Evaluating the scenario for {scenarioLocation.label}…</small></div></article>}
        <div ref={endRef} />
      </div>
      {error && <InlineError message={error} />}
      <form className="chat-composer" onSubmit={submit}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} rows="2" placeholder="Ask what could happen in a specific scenario…" onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form.requestSubmit() } }} /><div><span>{draft.length}/2000 · Enter to send · Shift+Enter for a new line</span><button disabled={!draft.trim() || sending}><Send />Send question</button></div></form>
      <footer className="chat-disclaimer"><Shield />This is hypothetical analysis without live conditions. For an active emergency, follow verified local authorities.</footer>
    </section>}
  </div>
}

function ScenarioReport({ analysis }) {
  const assumptions = Array.isArray(analysis.assumptions) ? analysis.assumptions : []
  const geographicFactors = Array.isArray(analysis.geographicFactors) ? analysis.geographicFactors : []
  const timeline = Array.isArray(analysis.timeline) ? analysis.timeline : []
  const impacts = Array.isArray(analysis.impacts) ? analysis.impacts : []
  const warningSignals = Array.isArray(analysis.warningSignals) ? analysis.warningSignals : []
  const actions = Array.isArray(analysis.actions) ? analysis.actions : []
  const uncertainties = Array.isArray(analysis.uncertainties) ? analysis.uncertainties : []
  const level = ['low', 'guarded', 'elevated', 'high', 'critical', 'uncertain'].includes(analysis.riskLevel) ? analysis.riskLevel : 'uncertain'

  return <div className="scenario-report">
    <section className="report-hero"><div><span className="eyebrow">{analysis.scenarioType || 'SCENARIO ASSESSMENT'}</span><h2>{analysis.title}</h2><p>{analysis.overview}</p></div><span className={`report-risk ${level}`}><i />{level} scenario</span></section>

    {(assumptions.length > 0 || geographicFactors.length > 0) && <section className="report-foundation">
      {assumptions.length > 0 && <div><div className="report-section-title"><span>01</span><div><small>SCENARIO BASIS</small><h3>Explicit assumptions</h3></div></div><div className="assumption-list">{assumptions.map((item, index) => <article key={`${item.factor}-${index}`}><strong>{item.factor}</strong><p>{item.assumption}</p></article>)}</div></div>}
      {geographicFactors.length > 0 && <div><div className="report-section-title"><span>02</span><div><small>LOCAL CONTEXT</small><h3>Why geography matters</h3></div></div><div className="geography-list">{geographicFactors.map((item, index) => <article key={`${item.factor}-${index}`}><Compass /><div><strong>{item.factor}</strong><p>{item.relevance}</p></div></article>)}</div></div>}
    </section>}

    {timeline.length > 0 && <section className="report-block"><div className="report-section-title"><span>03</span><div><small>DEVELOPMENT PATH</small><h3>How the scenario may unfold</h3></div></div><div className="scenario-timeline">{timeline.map((item, index) => <article key={`${item.phase}-${index}`}><span className="phase-number">{index + 1}</span><div><small>{item.timeframe}</small><h4>{item.phase}</h4><p>{item.expectedEffects}</p><strong>Priority</strong><p>{item.priorities}</p></div></article>)}</div></section>}

    {impacts.length > 0 && <section className="report-block"><div className="report-section-title"><span>04</span><div><small>IMPACT MATRIX</small><h3>Sector-by-sector assessment</h3></div></div><div className="report-table-wrap"><table className="report-table"><thead><tr><th>Sector</th><th>Severity</th><th>Likely effects</th><th>Key dependencies</th></tr></thead><tbody>{impacts.map((item, index) => <tr key={`${item.sector}-${index}`}><td><strong>{item.sector}</strong></td><td><span className={`severity ${item.severity || 'uncertain'}`}>{item.severity || 'uncertain'}</span></td><td>{item.likelyEffects}</td><td>{item.dependencies}</td></tr>)}</tbody></table></div></section>}

    {warningSignals.length > 0 && <section className="report-block monitor-block"><div className="report-section-title"><span>05</span><div><small>MONITORING</small><h3>Signals and authoritative checks</h3></div></div><div className="signal-grid">{warningSignals.map((item, index) => <article key={`${item.signal}-${index}`}><AlertTriangle /><div><strong>{item.signal}</strong><p>{item.whyItMatters}</p><small>CHECK: {item.sourceToCheck}</small></div></article>)}</div></section>}

    {actions.length > 0 && <section className="report-block"><div className="report-section-title"><span>06</span><div><small>DECISION SUPPORT</small><h3>Prioritized actions</h3></div></div><div className="report-table-wrap"><table className="report-table action-table"><thead><tr><th>Priority</th><th>Action</th><th>Timing</th><th>Why it matters</th></tr></thead><tbody>{actions.map((item, index) => <tr key={`${item.action}-${index}`}><td><span className="action-priority">{item.priority}</span></td><td><strong>{item.action}</strong></td><td>{item.timing}</td><td>{item.reason}</td></tr>)}</tbody></table></div></section>}

    {(uncertainties.length > 0 || analysis.disclaimer) && <section className="report-limits"><AlertTriangle /><div><h3>Limits and uncertainties</h3>{uncertainties.length > 0 && <ul>{uncertainties.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>}{analysis.disclaimer && <p>{analysis.disclaimer}</p>}</div></section>}
  </div>
}

function LegacyScenarioResponse({ content }) {
  const sections = []
  let current = { title: 'Scenario assessment', lines: [] }
  String(content || '').split('\n').forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line || /^\*{3,}$/.test(line)) return
    if (/^#{2,4}\s+/.test(line)) {
      if (current.lines.length) sections.push(current)
      current = { title: line.replace(/^#{2,4}\s+/, '').replace(/\*\*/g, ''), lines: [] }
      return
    }
    current.lines.push(line.replace(/^\*\s+/, '').replace(/\*\*/g, '').replace(/^\*|\*$/g, ''))
  })
  if (current.lines.length) sections.push(current)
  return <div className="legacy-report">{sections.map((section, index) => <section key={`${section.title}-${index}`}><h3>{section.title}</h3>{section.lines.map((line, lineIndex) => <p key={`${line}-${lineIndex}`}>{line}</p>)}</section>)}</div>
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
