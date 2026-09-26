import { fetchLiveAreaWeather, validateCoordinates } from '../utils/accuWeather.js'
import { generateWithGemini } from '../utils/gemini.js'

function publicError(error, res) {
  res.status(error.status || 502).json({ error: error.message, details: error.details })
}

function parseJson(text) {
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    const error = new Error('Gemini returned an invalid analysis format. Please retry.')
    error.status = 502
    throw error
  }
}

export async function getLiveAnalysis(req, res) {
  try {
    const coordinates = validateCoordinates(req.query.lat, req.query.lon)
    const weather = await fetchLiveAreaWeather(coordinates.latitude, coordinates.longitude, { includeProviderResponse: true })

    req.user.location.latitude = coordinates.latitude
    req.user.location.longitude = coordinates.longitude
    if (weather.location.name) req.user.location.city = weather.location.name
    if (weather.location.area) req.user.location.state = weather.location.area
    await req.user.save()

    res.json({ weather })
  } catch (error) {
    publicError(error, res)
  }
}

export async function generateAnalysis(req, res) {
  try {
    const coordinates = validateCoordinates(req.body?.latitude, req.body?.longitude)
    const weather = await fetchLiveAreaWeather(coordinates.latitude, coordinates.longitude)
    const prompt = `You are Rakshak AI, a cautious disaster-readiness analyst. Produce a comprehensive but readable operational brief using only the supplied live AccuWeather response for the user's 5 km awareness radius. Do not invent incidents, flooding, road closures, shelters, sensor readings, official warnings, or precision the source data does not support. Distinguish observed conditions from forecast probabilities. The 5 km radius is geographic context, not a measured impact zone. If alerts are empty, say no alert was returned by this API response—not that no danger exists. Return strict JSON with this exact shape:
{
  "level": "low|guarded|elevated|high|critical",
  "score": 0-100,
  "confidence": "low|medium|high",
  "title": "short factual headline",
  "summary": "3-5 sentence situation summary that cites the most important observed and forecast values",
  "alertAssessment": {"status":"active|none_returned|unavailable","summary":"clear interpretation of the alert feed"},
  "timeHorizons": [
    {"period":"Now","assessment":"current observed situation","signals":["measured signal"]},
    {"period":"Next 6 hours","assessment":"near-term forecast","signals":["forecast signal"]},
    {"period":"6-12 hours","assessment":"later forecast","signals":["forecast signal"]}
  ],
  "hazards": [{"name":"weather-related hazard","status":"minimal|monitor|elevated","evidence":"specific source-backed evidence","implication":"practical local meaning"}],
  "actions": {
    "now": ["specific action appropriate to current evidence"],
    "monitor": ["specific indicator or official channel to monitor"],
    "avoid": ["action or interpretation to avoid"]
  },
  "uncertainties": ["important limitation"]
}
Include 3 time horizons, 4-6 relevant hazards, 2-4 items in each action group, and 2-4 uncertainties. Use calm, specific language. A low score still requires useful monitoring guidance. This is decision support, not an official emergency warning.

LIVE ACCUWEATHER DATA:
${JSON.stringify(weather)}`
    const result = await generateWithGemini(prompt, { json: true, maxOutputTokens: 2800 })
    res.json({ source: 'Rakshak analysis of live AccuWeather data', weather, analysis: parseJson(result.text), generatedAt: new Date().toISOString() })
  } catch (error) {
    publicError(error, res)
  }
}
