import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import mongoose from 'mongoose'

const app = express()
const PORT = Number(process.env.PORT || 5001)

app.use(helmet({ crossOriginResourcePolicy: false }))
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') || ['http://localhost:5173'] }))
app.use(express.json({ limit: '200kb' }))

let databaseStatus = 'demo'
const scenarioSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  waterLevel: { type: Number, min: 0, max: 10 },
  rainfall: { type: Number, min: 0, max: 300 },
  intensity: { type: Number, min: 1, max: 5 },
  infrastructureDamage: Boolean,
  risk: Number,
  affectedPopulation: Number,
}, { timestamps: true })
const Scenario = mongoose.models.Scenario || mongoose.model('Scenario', scenarioSchema)
const memoryScenarios = []

if (process.env.MONGO_URL) {
  mongoose.connect(process.env.MONGO_URL)
    .then(() => { databaseStatus = 'connected'; console.log('MongoDB connected') })
    .catch((error) => { databaseStatus = 'demo'; console.warn('MongoDB unavailable; using demo storage:', error.message) })
}

const demoWeather = {
  source: 'demo', location: 'Pune, Maharashtra', condition: 'Cloudy with light rain',
  temperature: 24, feelsLike: 25, humidity: 82, windKph: 13, rainProbability: 72,
  headline: 'Rain likely this evening. Low-lying roads may collect water.', updatedAt: new Date().toISOString(),
}

const fallbackAdvice = [
  'Keep phones charged and place medicines and identity documents in a waterproof pouch.',
  'Avoid underpasses and low-lying roads if rainfall becomes heavy.',
  'Share your planned route with a trusted contact before leaving.',
]

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, database: databaseStatus, gemini: Boolean(process.env.GEMINI_API_KEY), weather: Boolean(process.env.ACCUWEATHER_API_KEY) })
})

app.get('/api/weather', async (req, res) => {
  const lat = Number(req.query.lat || 18.5204)
  const lon = Number(req.query.lon || 73.8567)
  if (!process.env.ACCUWEATHER_API_KEY) return res.json(demoWeather)

  try {
    const headers = { Authorization: `Bearer ${process.env.ACCUWEATHER_API_KEY}`, 'Accept-Encoding': 'gzip,deflate' }
    const locationResponse = await fetch(`https://dataservice.accuweather.com/locations/v1/cities/geoposition/search?q=${lat},${lon}`, { headers })
    if (!locationResponse.ok) throw new Error(`Location lookup failed (${locationResponse.status})`)
    const location = await locationResponse.json()
    const [conditionsResponse, forecastResponse] = await Promise.all([
      fetch(`https://dataservice.accuweather.com/currentconditions/v1/${location.Key}?details=true`, { headers }),
      fetch(`https://dataservice.accuweather.com/forecasts/v1/daily/1day/${location.Key}?details=true&metric=true`, { headers }),
    ])
    if (!conditionsResponse.ok || !forecastResponse.ok) throw new Error('Weather service did not return a complete response')
    const [conditions] = await conditionsResponse.json()
    const forecast = await forecastResponse.json()
    res.json({
      source: 'accuweather',
      location: `${location.LocalizedName}, ${location.AdministrativeArea?.LocalizedName || location.Country?.LocalizedName}`,
      condition: conditions.WeatherText,
      temperature: conditions.Temperature?.Metric?.Value,
      feelsLike: conditions.RealFeelTemperature?.Metric?.Value,
      humidity: conditions.RelativeHumidity,
      windKph: conditions.Wind?.Speed?.Metric?.Value,
      rainProbability: forecast.DailyForecasts?.[0]?.Day?.RainProbability ?? 0,
      headline: forecast.Headline?.Text,
      updatedAt: conditions.LocalObservationDateTime,
    })
  } catch (error) {
    res.json({ ...demoWeather, notice: error.message })
  }
})

app.get('/api/earthquakes', async (req, res) => {
  const lat = Number(req.query.lat || 18.5204)
  const lon = Number(req.query.lon || 73.8567)
  try {
    const end = new Date()
    const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000)
    const params = new URLSearchParams({ format: 'geojson', starttime: start.toISOString(), endtime: end.toISOString(), latitude: String(lat), longitude: String(lon), maxradiuskm: '2000', minmagnitude: '3', orderby: 'time', limit: '12' })
    const response = await fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?${params}`)
    if (!response.ok) throw new Error('USGS feed unavailable')
    const data = await response.json()
    res.json({ source: 'USGS', events: data.features.map(({ id, properties, geometry }) => ({ id, magnitude: properties.mag, place: properties.place, time: properties.time, url: properties.url, coordinates: [geometry.coordinates[1], geometry.coordinates[0]], depth: geometry.coordinates[2] })) })
  } catch (error) {
    res.status(502).json({ source: 'USGS', events: [], error: error.message })
  }
})

app.post('/api/advice', async (req, res) => {
  const { location = 'Pune', risk = 62, disaster = 'flood', context = '' } = req.body || {}
  if (!process.env.GEMINI_API_KEY) return res.json({ source: 'demo', advice: fallbackAdvice })
  try {
    const prompt = `You are Rakshak AI, a cautious disaster-safety assistant for India. Give exactly 3 short, concrete, non-alarmist actions for a resident in ${location}. Current ${disaster} risk is ${risk}/100. Context: ${context}. Never claim certainty. Do not use markdown headings; return one action per line.`
    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash'
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 220 } }),
    })
    if (!response.ok) throw new Error(`Gemini request failed (${response.status})`)
    const data = await response.json()
    const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text).join('\n') || ''
    const advice = text.split('\n').map((line) => line.replace(/^[-*\d.)\s]+/, '').trim()).filter(Boolean).slice(0, 3)
    res.json({ source: 'gemini', advice: advice.length ? advice : fallbackAdvice })
  } catch (error) {
    res.json({ source: 'demo', advice: fallbackAdvice, notice: error.message })
  }
})

app.get('/api/scenarios', async (_req, res) => {
  const scenarios = databaseStatus === 'connected' ? await Scenario.find().sort({ createdAt: -1 }).limit(10).lean() : memoryScenarios
  res.json({ scenarios })
})

app.post('/api/scenarios', async (req, res) => {
  try {
    const payload = { ...req.body, name: String(req.body?.name || 'Untitled scenario').slice(0, 80) }
    const scenario = databaseStatus === 'connected' ? await Scenario.create(payload) : { ...payload, _id: crypto.randomUUID(), createdAt: new Date().toISOString() }
    if (databaseStatus !== 'connected') memoryScenarios.unshift(scenario)
    res.status(201).json({ scenario })
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
})

app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(500).json({ error: 'Something went wrong. Please try again.' })
})

app.listen(PORT, () => console.log(`Rakshak API listening on http://localhost:${PORT}`))
