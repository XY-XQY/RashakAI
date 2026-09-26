import { useEffect, useMemo, useState } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Circle, CircleMarker, MapContainer, Polyline, Popup, TileLayer } from 'react-leaflet'
import {
  Activity, ArrowRight, Bell, BookOpen, Bot, Building2, Check, ChevronRight,
  CloudRain, Droplets, Gauge, HeartPulse, Home, Layers3, LocateFixed, Map,
  MapPin, Menu, Navigation, Phone, Route as RouteIcon, Search, Settings, Shield,
  ShieldAlert, Siren, SlidersHorizontal, Sparkles, TriangleAlert, Users, Waves, X, Zap,
} from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import './App.css'
import './App.extra.css'
import './App.more.css'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import AuthPage from './pages/AuthPage.jsx'
import { apiRequest } from './lib/api.js'

const PUNE = [18.5204, 73.8567]

const alerts = [
  { id: 1, level: 'high', icon: CloudRain, title: 'Heavy rainfall watch', detail: 'Intense spells may affect low-lying areas in the next 6 hours.', time: '12 min ago', area: 'Pune City' },
  { id: 2, level: 'moderate', icon: Droplets, title: 'Mula-Mutha level rising', detail: 'River monitoring stations report a steady upward trend.', time: '28 min ago', area: 'Sangamwadi' },
  { id: 3, level: 'safe', icon: RouteIcon, title: 'Evacuation corridor clear', detail: 'University Road route is open with normal traffic flow.', time: '41 min ago', area: 'Aundh' },
]

const shelters = [
  { name: 'Shivajinagar Community Hall', distance: '1.2 km', eta: '8 min', capacity: 74, beds: 120, position: [18.5314, 73.8446], amenities: ['Medical desk', 'Drinking water', 'Power'] },
  { name: 'Modern College Relief Centre', distance: '2.6 km', eta: '14 min', capacity: 46, beds: 180, position: [18.5261, 73.8479], amenities: ['Food', 'Women & children', 'Power'] },
  { name: 'COEP Emergency Shelter', distance: '3.1 km', eta: '18 min', capacity: 61, beds: 220, position: [18.5297, 73.8566], amenities: ['Medical desk', 'Pet area', 'Water'] },
]

const routes = [
  { id: 'A', name: 'University Road', status: 'Recommended', eta: '8 min', distance: '1.2 km', color: '#2d8b68', points: [PUNE, [18.524, 73.851], shelters[0].position] },
  { id: 'B', name: 'Jangli Maharaj Road', status: 'Clear', eta: '11 min', distance: '1.8 km', color: '#378add', points: [PUNE, [18.5228, 73.849], [18.527, 73.846], shelters[0].position] },
  { id: 'C', name: 'Riverside Road', status: 'Avoid', eta: '19 min', distance: '2.4 km', color: '#d85c4a', points: [PUNE, [18.518, 73.862], [18.525, 73.858], shelters[0].position] },
]

const navItems = [
  { to: '/', icon: Home, label: 'Overview' },
  { to: '/risk-map', icon: Map, label: 'Risk map' },
  { to: '/routes', icon: Navigation, label: 'Safe routes' },
  { to: '/scenario-lab', icon: SlidersHorizontal, label: 'Scenario lab' },
  { to: '/safety', icon: BookOpen, label: 'Safety guide' },
]

function Logo() {
  return <div className="brand"><div className="brand-mark"><Shield aria-hidden="true" /></div><div><strong>RAKSHAK</strong><span>AI safety network</span></div></div>
}

function RiskPill({ score = 62, compact = false }) {
  const level = score >= 75 ? 'critical' : score >= 50 ? 'high' : score >= 20 ? 'moderate' : 'safe'
  return <span className={`risk-pill ${level} ${compact ? 'compact' : ''}`}><span className="status-dot" />{level} risk{!compact && ` · ${score}%`}</span>
}

function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  useEffect(() => { setMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }, [location.pathname])

  useEffect(() => {
    const context = document.modelContext
    if (!context?.registerTool) return undefined
    const lifecycle = new AbortController()
    const pages = { overview: '/', risk_map: '/risk-map', safe_routes: '/routes', scenario_lab: '/scenario-lab', safety_guide: '/safety' }
    Promise.resolve(context.registerTool({
      name: 'navigate_rakshak',
      title: 'Open a Rakshak AI workspace',
      description: 'Navigate to a primary Rakshak AI workspace without changing stored data.',
      inputSchema: { type: 'object', properties: { page: { type: 'string', enum: Object.keys(pages) } }, required: ['page'], additionalProperties: false },
      annotations: { readOnlyHint: true, untrustedContentHint: false },
      execute(input) {
        if (!input || !pages[input.page]) throw new Error('Choose a valid Rakshak AI page.')
        navigate(pages[input.page])
        return { page: input.page, path: pages[input.page] }
      },
    }, { signal: lifecycle.signal })).catch(() => {})
    return () => lifecycle.abort()
  }, [navigate])

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
      <div className="sidebar-head"><Logo /><button className="icon-button mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X /></button></div>
      <nav aria-label="Primary navigation">
        <span className="nav-label">COMMAND CENTRE</span>
        {navItems.map(({ to, icon: Icon, label }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}><Icon /><span>{label}</span><ChevronRight className="nav-chevron" /></NavLink>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="preparedness"><div className="preparedness-top"><span>Preparedness score</span><strong>78%</strong></div><div className="progress"><span style={{ width: '78%' }} /></div><small>2 actions left to complete</small></div>
        <a className="emergency-link" href="tel:112"><Phone /><span><small>Emergency helpline</small><strong>Call 112</strong></span></a>
        <button className="profile-row" onClick={logout} title="Sign out"><span className="avatar">{user?.name?.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'RA'}</span><span><strong>{user?.name || 'Rakshak user'}</strong><small>{user?.location?.city || 'Pune'}, {user?.location?.state || 'Maharashtra'} · Sign out</small></span><Settings /></button>
      </div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}

    <main className="main-area">
      <header className="topbar">
        <button className="icon-button menu-button" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu /></button>
        <div className="location-chip"><MapPin /><span><small>MONITORING</small><strong>Pune, Maharashtra</strong></span></div>
        <div className="topbar-actions">
          <button className="search-button"><Search /><span>Search anything</span><kbd>⌘ K</kbd></button>
          <div className="notification-wrap">
            <button className="icon-button notification-button" onClick={() => setNotificationsOpen(!notificationsOpen)} aria-label="Open notifications"><Bell /><span /></button>
            {notificationsOpen && <div className="notification-popover"><div className="popover-head"><strong>Live notifications</strong><button onClick={() => setNotificationsOpen(false)} aria-label="Close"><X /></button></div>{alerts.slice(0,2).map((alert) => <div className="popover-alert" key={alert.id}><span className={`alert-dot ${alert.level}`} /><div><strong>{alert.title}</strong><small>{alert.time}</small></div></div>)}</div>}
          </div>
          <span className="live-indicator"><span /> Live data</span>
        </div>
      </header>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/risk-map" element={<RiskMapPage />} />
        <Route path="/routes" element={<RoutesPage />} />
        <Route path="/scenario-lab" element={<ScenarioLab />} />
        <Route path="/safety" element={<SafetyGuide />} />
      </Routes>
    </main>
  </div>
}

function PageHeader({ eyebrow, title, description, action }) {
  return <div className="page-header"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>
}

function Dashboard() {
  const navigate = useNavigate()
  const [weather, setWeather] = useState({ temperature: 24, condition: 'Cloudy with light rain', humidity: 82, rainProbability: 72, source: 'demo' })
  const [advice, setAdvice] = useState([
    'Keep phones charged and place medicines and identity documents in a waterproof pouch.',
    'Avoid underpasses and low-lying roads if rainfall becomes heavy.',
    'Share your planned route with a trusted contact before leaving.',
  ])
  const [adviceLoading, setAdviceLoading] = useState(false)

  useEffect(() => {
    apiRequest('/weather').then(setWeather).catch(() => {})
    apiRequest('/advice', { method: 'POST', body: JSON.stringify({ location: 'Pune, Maharashtra', risk: 62, disaster: 'urban flood', context: 'Heavy rainfall watch and river level rising.' }) })
      .then((data) => setAdvice(data.advice)).catch(() => {})
  }, [])

  const refreshAdvice = () => {
    setAdviceLoading(true)
    setTimeout(() => { setAdvice((items) => [...items.slice(1), items[0]]); setAdviceLoading(false) }, 650)
  }

  return <div className="page dashboard-page">
    <PageHeader eyebrow="SATURDAY, 26 SEPTEMBER" title="Good morning, Prem." description="Here’s what needs your attention around Pune right now." action={<button className="primary-button" onClick={() => navigate('/risk-map')}><LocateFixed />View live risk map</button>} />

    <section className="risk-hero">
      <div className="risk-hero-copy">
        <div className="hero-icon"><Waves /></div>
        <div><RiskPill score={62} /><h2>Stay alert for urban flooding</h2><p>Heavy rainfall and rising river levels may affect low-lying roads this evening. No evacuation order is active.</p><div className="hero-actions"><button className="light-button" onClick={() => navigate('/safety')}>View safety actions <ArrowRight /></button><span><Activity /> Updated 4 min ago</span></div></div>
      </div>
      <div className="risk-gauge" style={{ '--score': 62 }}><div><strong>62</strong><small>OUT OF 100</small></div></div>
    </section>

    <section className="metric-grid" aria-label="Situation overview">
      <MetricCard icon={CloudRain} tone="blue" label="Rain probability" value={`${weather.rainProbability ?? 72}%`} meta={`${weather.condition || 'Weather update'} · today`} />
      <MetricCard icon={Siren} tone="orange" label="Active alerts" value="03" meta="1 high priority" />
      <MetricCard icon={Shield} tone="green" label="Nearest shelter" value="1.2 km" meta="8 min via safe route" />
      <MetricCard icon={RouteIcon} tone="purple" label="Available routes" value="02" meta="1 route to avoid" />
    </section>

    <div className="dashboard-grid">
      <div className="dashboard-main">
        <SectionHeading title="Live alerts" note="For your monitored area" action={<button className="text-button">View all <ArrowRight /></button>} />
        <div className="alerts-list">{alerts.map((alert) => <AlertRow key={alert.id} alert={alert} />)}</div>

        <section className="ai-panel">
          <div className="ai-panel-head"><div className="ai-title"><span><Sparkles /></span><div><small>RAKSHAK INTELLIGENCE</small><h2>Your safety brief</h2></div></div><button className="outline-button" onClick={refreshAdvice} disabled={adviceLoading}><Bot />{adviceLoading ? 'Updating…' : 'Refresh advice'}</button></div>
          <div className="advice-list">{advice.map((item, index) => <div className="advice-item" key={item}><span>{String(index + 1).padStart(2, '0')}</span><p>{item}</p><Check /></div>)}</div>
          <p className="ai-disclaimer">AI guidance supports—never replaces—official instructions from local authorities.</p>
        </section>
      </div>

      <aside className="dashboard-rail">
        <SectionHeading title="Your area" note="Shivajinagar · 411005" />
        <div className="mini-map-card" onClick={() => navigate('/risk-map')} role="button" tabIndex="0">
          <MapContainer center={PUNE} zoom={12} zoomControl={false} dragging={false} scrollWheelZoom={false} doubleClickZoom={false} attributionControl={false}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Circle center={[18.52, 73.86]} radius={2600} pathOptions={{ color: '#e2784e', fillColor: '#f1a162', fillOpacity: .22, weight: 2 }} />
            <CircleMarker center={PUNE} radius={8} pathOptions={{ color: '#fff', fillColor: '#0b2730', fillOpacity: 1, weight: 3 }} />
          </MapContainer>
          <div className="map-card-footer"><span><span className="pulse-dot" />Monitoring a 5 km radius</span><ArrowRight /></div>
        </div>
        <div className="shelter-card"><div className="shelter-icon"><Building2 /></div><div><small>NEAREST SAFE PLACE</small><h3>{shelters[0].name}</h3><p><MapPin /> {shelters[0].distance} away · {shelters[0].eta}</p><button onClick={() => navigate('/routes')}>Get safest route <Navigation /></button></div></div>
        <div className="weather-card"><div><span className="weather-temp">{Math.round(weather.temperature ?? 24)}°</span><div><strong>{weather.condition || 'Weather update'}</strong><small>Feels like {Math.round(weather.feelsLike ?? 25)}°</small></div></div><div className="weather-stats"><span><Droplets /> {weather.humidity ?? 82}% humidity</span><span><CloudRain /> {weather.rainProbability ?? 72}% rain</span></div><small className="data-source">{weather.source === 'accuweather' ? 'Live via AccuWeather' : 'Demo weather · add API key for live data'}</small></div>
      </aside>
    </div>
  </div>
}

function MetricCard({ icon: Icon, tone, label, value, meta }) {
  return <article className="metric-card"><div className={`metric-icon ${tone}`}><Icon /></div><div><span>{label}</span><strong>{value}</strong><small>{meta}</small></div><ChevronRight /></article>
}

function SectionHeading({ title, note, action }) {
  return <div className="section-heading"><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{action}</div>
}

function AlertRow({ alert }) {
  const Icon = alert.icon
  return <button className="alert-row"><span className={`alert-icon ${alert.level}`}><Icon /></span><span className="alert-content"><span className="alert-title-line"><strong>{alert.title}</strong><span className={`severity ${alert.level}`}>{alert.level}</span></span><small>{alert.detail}</small><span className="alert-meta"><MapPin />{alert.area}<i />{alert.time}</span></span><ChevronRight /></button>
}

function RiskMapPage() {
  const [layer, setLayer] = useState('flood')
  const [range, setRange] = useState('24h')
  const [events, setEvents] = useState([])

  useEffect(() => { apiRequest('/earthquakes').then((data) => setEvents(data.events || [])).catch(() => {}) }, [])

  const zones = {
    flood: [{ center: [18.514, 73.871], radius: 3200, color: '#e7774e' }, { center: [18.54, 73.83], radius: 1900, color: '#edaa58' }],
    landslide: [{ center: [18.49, 73.79], radius: 2400, color: '#c19543' }],
    tsunami: [],
  }

  return <div className="page map-page">
    <PageHeader eyebrow="LIVE SITUATION MAP" title="Risk intelligence, block by block." description="Explore active hazards, forecast windows, and recent seismic activity around your location." action={<button className="primary-button"><LocateFixed />Center on me</button>} />
    <div className="map-toolbar"><div className="segmented" aria-label="Risk layer">{['flood', 'landslide', 'earthquake', 'tsunami'].map((item) => <button key={item} className={layer === item ? 'active' : ''} onClick={() => setLayer(item)}>{item === 'flood' && <Droplets />}{item === 'landslide' && <TriangleAlert />}{item === 'earthquake' && <Activity />}{item === 'tsunami' && <Waves />}{item}</button>)}</div><div className="segmented compact">{['Now', '24h', '7d'].map((item) => <button key={item} className={range === item.toLowerCase() ? 'active' : ''} onClick={() => setRange(item.toLowerCase())}>{item}</button>)}</div></div>
    <div className="risk-map-layout">
      <div className="full-map">
        <MapContainer center={PUNE} zoom={11} scrollWheelZoom>
          <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {(zones[layer] || []).map((zone, index) => <Circle key={index} center={zone.center} radius={zone.radius} pathOptions={{ color: zone.color, fillColor: zone.color, fillOpacity: .25, weight: 2 }}><Popup><strong>{layer} risk zone</strong><br />Forecast window: {range}</Popup></Circle>)}
          {layer === 'earthquake' && events.map((event) => <CircleMarker key={event.id} center={event.coordinates} radius={Math.max(5, event.magnitude * 2)} pathOptions={{ color: '#813b36', fillColor: '#e24b4a', fillOpacity: .75 }}><Popup><strong>M {event.magnitude}</strong><br />{event.place}<br />Depth {event.depth} km</Popup></CircleMarker>)}
          <CircleMarker center={PUNE} radius={8} pathOptions={{ color: '#fff', fillColor: '#0b2730', fillOpacity: 1, weight: 3 }}><Popup>Your monitored location</Popup></CircleMarker>
        </MapContainer>
        <div className="map-legend"><strong>Risk intensity</strong><span><i className="safe" />Low</span><span><i className="moderate" />Moderate</span><span><i className="high" />High</span><span><i className="critical" />Critical</span></div>
      </div>
      <aside className="map-insights">
        <div className="insight-score"><span>LOCAL RISK SCORE</span><strong>{layer === 'flood' ? 62 : layer === 'earthquake' ? 18 : layer === 'landslide' ? 34 : 8}<small>/100</small></strong><RiskPill score={layer === 'flood' ? 62 : 18} compact /></div>
        <div className="insight-block"><span className="eyebrow">WHY THIS SCORE</span><h3>{layer === 'flood' ? 'Rainfall + river trend' : layer === 'earthquake' ? 'Regional seismic activity' : 'Terrain and current conditions'}</h3><p>{layer === 'flood' ? '72% rain probability and steadily rising Mula-Mutha readings are increasing surface-water risk.' : 'Recent events from the USGS feed are displayed for regional awareness.'}</p></div>
        <div className="insight-block"><span className="eyebrow">DATA LAYERS</span>{['Weather radar', 'River gauges', 'Recent incidents', 'Safe shelters'].map((item, index) => <label className="toggle-row" key={item}><span>{item}</span><input type="checkbox" defaultChecked={index !== 2} /><i /></label>)}</div>
        <button className="outline-button wide"><Layers3 />Create location report</button>
      </aside>
    </div>
  </div>
}

function RoutesPage() {
  const [selectedRoute, setSelectedRoute] = useState(routes[0])
  const [destination, setDestination] = useState(shelters[0])
  return <div className="page routes-page">
    <PageHeader eyebrow="EVACUATION ASSIST" title="Leave safely, not just quickly." description="Routes are scored using reported hazards, road status, shelter capacity, and estimated travel time." action={<a className="primary-button" href="tel:112"><Phone />Emergency help</a>} />
    <div className="route-search"><div><span className="route-marker start"><LocateFixed /></span><label>Your location<input value="Shivajinagar, Pune" readOnly /></label></div><div><span className="route-marker finish"><Shield /></span><label>Safe destination<select value={destination.name} onChange={(event) => setDestination(shelters.find((item) => item.name === event.target.value))}>{shelters.map((item) => <option key={item.name}>{item.name}</option>)}</select></label></div><button className="primary-button"><RouteIcon />Find safe route</button></div>
    <div className="routes-layout">
      <div className="route-options">
        <SectionHeading title="3 route options" note="Recalculated just now" />
        {routes.map((route) => <button key={route.id} className={`route-card ${selectedRoute.id === route.id ? 'selected' : ''} ${route.status === 'Avoid' ? 'avoid' : ''}`} onClick={() => setSelectedRoute(route)}><span className="route-letter" style={{ background: route.color }}>{route.id}</span><span><span className="route-name"><strong>{route.name}</strong><em>{route.status}</em></span><small>{route.distance} · {route.eta} by car</small><span className="route-features"><i><Check />Low waterlogging</i><i><Check />Shelter access</i></span></span><ChevronRight /></button>)}
        <div className="route-warning"><TriangleAlert /><div><strong>Avoid riverside roads</strong><p>Water accumulation reported near Bund Garden bridge.</p></div></div>
      </div>
      <div className="route-map-wrap">
        <MapContainer center={[18.526, 73.85]} zoom={14} scrollWheelZoom>
          <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {routes.map((route) => <Polyline key={route.id} positions={route.points} pathOptions={{ color: route.color, weight: selectedRoute.id === route.id ? 7 : 4, opacity: selectedRoute.id === route.id ? 1 : .35, dashArray: route.status === 'Avoid' ? '8 8' : undefined }} />)}
          <CircleMarker center={PUNE} radius={8} pathOptions={{ color: '#fff', fillColor: '#0b2730', fillOpacity: 1, weight: 3 }}><Popup>Your location</Popup></CircleMarker>
          {shelters.map((shelter) => <CircleMarker key={shelter.name} center={shelter.position} radius={destination.name === shelter.name ? 10 : 6} pathOptions={{ color: '#fff', fillColor: '#2d8b68', fillOpacity: 1, weight: 3 }}><Popup><strong>{shelter.name}</strong><br />{shelter.capacity}% occupied</Popup></CircleMarker>)}
        </MapContainer>
        <div className="route-summary"><div><small>RECOMMENDED ROUTE</small><strong>{selectedRoute.name}</strong></div><div><small>EST. ARRIVAL</small><strong>{selectedRoute.eta}</strong></div><button>Start directions <Navigation /></button></div>
      </div>
    </div>
    <SectionHeading title="Nearby shelters" note="Capacity verified within the last hour" />
    <div className="shelter-grid">{shelters.map((shelter) => <article className="shelter-list-card" key={shelter.name}><div className="shelter-card-top"><span><Building2 /></span><em>{shelter.distance}</em></div><h3>{shelter.name}</h3><p>{shelter.amenities.join(' · ')}</p><div className="capacity-line"><span><strong>{shelter.capacity}%</strong> occupied</span><span>{shelter.beds - Math.round(shelter.beds * shelter.capacity / 100)} spaces left</span></div><div className="capacity-bar"><i style={{ width: `${shelter.capacity}%` }} /></div><button onClick={() => setDestination(shelter)}>Choose shelter <ArrowRight /></button></article>)}</div>
  </div>
}

function ScenarioLab() {
  const [waterLevel, setWaterLevel] = useState(2.4)
  const [rainfall, setRainfall] = useState(110)
  const [intensity, setIntensity] = useState(2)
  const [damage, setDamage] = useState(false)
  const [saved, setSaved] = useState([])
  const [saving, setSaving] = useState(false)

  const result = useMemo(() => {
    const risk = Math.min(98, Math.round(18 + waterLevel * 8 + rainfall * .19 + intensity * 6 + (damage ? 14 : 0)))
    return { risk, population: Math.round((waterLevel * 6800 + rainfall * 95 + intensity * 4800) * (damage ? 1.35 : 1)), evacuation: Math.round(34 + risk * .72), routes: Math.max(1, 5 - Math.floor(risk / 25)), radius: Math.round(800 + risk * 32) }
  }, [waterLevel, rainfall, intensity, damage])

  const saveScenario = async () => {
    setSaving(true)
    const payload = { name: `Flood simulation · ${waterLevel}m`, waterLevel, rainfall, intensity, infrastructureDamage: damage, risk: result.risk, affectedPopulation: result.population }
    try { const data = await apiRequest('/scenarios', { method: 'POST', body: JSON.stringify(payload) }); setSaved((items) => [data.scenario || payload, ...items]) } catch { setSaved((items) => [{ ...payload, _id: Date.now() }, ...items]) }
    setSaving(false)
  }

  return <div className="page scenario-page">
    <PageHeader eyebrow="WHAT-IF LAB" title="Stress-test your response plan." description="Change conditions to see how risk, evacuation time, and route availability may shift. Results are planning estimates—not forecasts." action={<button className="primary-button" onClick={saveScenario} disabled={saving}><Sparkles />{saving ? 'Saving…' : 'Save scenario'}</button>} />
    <div className="scenario-layout">
      <section className="scenario-controls">
        <div className="lab-heading"><span><SlidersHorizontal /></span><div><h2>Scenario inputs</h2><p>Adjust one factor at a time to understand its effect.</p></div></div>
        <RangeControl label="Water level rise" value={waterLevel} min={0} max={10} step={0.1} unit="m" onChange={setWaterLevel} icon={Waves} />
        <RangeControl label="Rainfall intensity" value={rainfall} min={0} max={300} step={5} unit="mm/day" onChange={setRainfall} icon={CloudRain} />
        <RangeControl label="Disaster intensity" value={intensity} min={1} max={5} step={1} unit="/5" onChange={setIntensity} icon={Gauge} />
        <label className="damage-switch"><span><span className="control-icon"><Building2 /></span><span><strong>Infrastructure damage</strong><small>Assume bridges and power are partially affected</small></span></span><input type="checkbox" checked={damage} onChange={(event) => setDamage(event.target.checked)} /><i /></label>
        <button className="reset-button" onClick={() => { setWaterLevel(2.4); setRainfall(110); setIntensity(2); setDamage(false) }}>Reset to baseline</button>
      </section>
      <section className="scenario-visual">
        <div className="simulation-map">
          <MapContainer center={PUNE} zoom={12} zoomControl={false} scrollWheelZoom={false}>
            <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Circle center={PUNE} radius={result.radius} pathOptions={{ color: result.risk > 74 ? '#c94d43' : '#ea7b50', fillColor: result.risk > 74 ? '#e24b4a' : '#ef9f27', fillOpacity: .26, weight: 2 }} />
            <Circle center={[18.516, 73.87]} radius={result.radius * .62} pathOptions={{ color: '#dd6b48', fillColor: '#f3a061', fillOpacity: .25, weight: 1 }} />
            <CircleMarker center={PUNE} radius={7} pathOptions={{ color: '#fff', fillColor: '#0b2730', fillOpacity: 1, weight: 3 }} />
          </MapContainer>
          <div className="simulation-label"><span className="pulse-dot danger" /><strong>Simulated impact zone</strong><small>{(result.radius / 1000).toFixed(1)} km radius</small></div>
        </div>
        <div className="simulation-results">
          <div className="result-primary"><div><span>MODELLED RISK</span><strong>{result.risk}<small>/100</small></strong></div><RiskPill score={result.risk} compact /></div>
          <div className="result-grid"><ResultStat icon={Users} label="People affected" value={result.population.toLocaleString('en-IN')} /><ResultStat icon={Activity} label="Evacuation time" value={`${result.evacuation} min`} /><ResultStat icon={RouteIcon} label="Viable routes" value={String(result.routes).padStart(2, '0')} /><ResultStat icon={Building2} label="Shelter demand" value={`${Math.min(98, result.risk + 8)}%`} /></div>
          <div className="recommendation"><ShieldAlert /><div><strong>Recommended response</strong><p>{result.risk >= 75 ? 'Begin staged evacuation of low-lying zones and pre-position rescue teams near the river corridor.' : result.risk >= 50 ? 'Place response teams on standby and notify residents in low-lying zones to prepare go-bags.' : 'Continue monitoring and review household contact plans.'}</p></div></div>
        </div>
      </section>
    </div>
    {saved.length > 0 && <section className="saved-scenarios"><SectionHeading title="Saved this session" note="Connect MongoDB to keep these across restarts" /><div>{saved.map((item) => <article key={item._id || item.name}><span><Waves /></span><div><strong>{item.name}</strong><small>Risk {item.risk}/100 · {Number(item.affectedPopulation).toLocaleString('en-IN')} people affected</small></div><RiskPill score={item.risk} compact /></article>)}</div></section>}
  </div>
}

function RangeControl({ label, value, min, max, step, unit, onChange, icon: Icon }) {
  const percentage = ((value - min) / (max - min)) * 100
  return <label className="range-control"><span className="range-top"><span><span className="control-icon"><Icon /></span><strong>{label}</strong></span><output>{value}<small>{unit}</small></output></span><input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} style={{ '--range': `${percentage}%` }} /><span className="range-scale"><small>{min}{unit}</small><small>{max}{unit}</small></span></label>
}

function ResultStat({ icon: Icon, label, value }) { return <div className="result-stat"><Icon /><span><small>{label}</small><strong>{value}</strong></span></div> }

function SafetyGuide() {
  const [tab, setTab] = useState('flood')
  const guides = {
    flood: { icon: Waves, color: 'blue', title: 'Urban flood readiness', intro: 'Act early. Water depth and current are difficult to judge, especially at night.', steps: ['Move medicines, documents, and electronics above expected water level.', 'Turn off electricity only if you can reach the main switch without entering water.', 'Never walk or drive through moving floodwater; use the safest marked route.', 'After flooding, avoid exposed wiring and contaminated standing water.'] },
    earthquake: { icon: Activity, color: 'orange', title: 'Earthquake response', intro: 'During shaking, protect yourself first. Move only after the shaking stops.', steps: ['Drop to your hands and knees, cover your head and neck, and hold on.', 'Stay away from glass, exterior walls, and heavy unsecured furniture.', 'Do not use lifts; use stairs after checking for visible damage.', 'Expect aftershocks and follow verified local instructions.'] },
    landslide: { icon: TriangleAlert, color: 'yellow', title: 'Landslide warning signs', intro: 'Pay attention to new cracks, tilting trees, unusual sounds, and sudden stream changes.', steps: ['Move away from slopes, gullies, and drainage channels immediately.', 'Avoid river valleys and low areas downstream of a slide.', 'Do not cross an active slide area even if the road appears passable.', 'Report blocked drains and fresh ground cracks to local authorities.'] },
  }
  const guide = guides[tab]
  const Icon = guide.icon
  return <div className="page safety-page">
    <PageHeader eyebrow="SAFETY LIBRARY" title="Know what to do before it matters." description="Short, practical checklists for your household. In an active emergency, follow official local instructions first." action={<a className="primary-button" href="tel:112"><Phone />Call 112</a>} />
    <div className="safety-tabs">{Object.entries(guides).map(([key, item]) => { const TabIcon = item.icon; return <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><TabIcon />{key}</button> })}</div>
    <div className="safety-layout">
      <section className="guide-card"><div className={`guide-icon ${guide.color}`}><Icon /></div><span className="eyebrow">QUICK ACTION GUIDE</span><h2>{guide.title}</h2><p className="guide-intro">{guide.intro}</p><div className="guide-steps">{guide.steps.map((step, index) => <div key={step}><span>{index + 1}</span><p>{step}</p></div>)}</div><button className="outline-button"><BookOpen />Download offline checklist</button></section>
      <aside className="safety-aside">
        <div className="kit-card"><span className="eyebrow">72-HOUR GO-BAG</span><h2>Pack the essentials</h2>{['Water and ready-to-eat food', 'Medicines and first-aid kit', 'Torch, power bank, and radio', 'ID copies and emergency cash', 'Clothes and hygiene supplies'].map((item) => <label key={item}><input type="checkbox" /><span><Check /></span>{item}</label>)}<p>Your checklist is saved on this device.</p></div>
        <div className="contact-card"><div><span><HeartPulse /></span><div><small>MEDICAL EMERGENCY</small><strong>Ambulance · 108</strong></div></div><div><span><Shield /></span><div><small>NATIONAL EMERGENCY</small><strong>Emergency · 112</strong></div></div><div><span><Zap /></span><div><small>FIRE & RESCUE</small><strong>Fire brigade · 101</strong></div></div></div>
        <div className="family-plan"><Users /><div><strong>Family safety plan</strong><p>Add meeting points and emergency contacts in your profile.</p><button>Set up plan <ArrowRight /></button></div></div>
      </aside>
    </div>
  </div>
}

export default function App() {
  return <HashRouter><AuthProvider><Routes>
    <Route path="/auth" element={<AuthPage />} />
    <Route path="/*" element={<ProtectedRoute><AppShell /></ProtectedRoute>} />
  </Routes></AuthProvider></HashRouter>
}
