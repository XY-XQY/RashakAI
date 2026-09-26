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

export async function getWeather(req, res) {
  const lat = Number(req.query.lat || req.user?.location?.latitude || 18.5204)
  const lon = Number(req.query.lon || req.user?.location?.longitude || 73.8567)
  if (!process.env.ACCUWEATHER_API_KEY || process.env.ACCUWEATHER_API_KEY.includes('YOUR_')) return res.json(demoWeather)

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
      source: 'accuweather', location: `${location.LocalizedName}, ${location.AdministrativeArea?.LocalizedName || location.Country?.LocalizedName}`,
      condition: conditions.WeatherText, temperature: conditions.Temperature?.Metric?.Value,
      feelsLike: conditions.RealFeelTemperature?.Metric?.Value, humidity: conditions.RelativeHumidity,
      windKph: conditions.Wind?.Speed?.Metric?.Value, rainProbability: forecast.DailyForecasts?.[0]?.Day?.RainProbability ?? 0,
      headline: forecast.Headline?.Text, updatedAt: conditions.LocalObservationDateTime,
    })
  } catch (error) {
    res.json({ ...demoWeather, notice: error.message })
  }
}

export async function getEarthquakes(req, res) {
  const lat = Number(req.query.lat || req.user?.location?.latitude || 18.5204)
  const lon = Number(req.query.lon || req.user?.location?.longitude || 73.8567)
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
}

export async function generateAdvice(req, res) {
  const { location = 'Pune', risk = 62, disaster = 'flood', context = '' } = req.body || {}
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.includes('YOUR_')) return res.json({ source: 'demo', advice: fallbackAdvice })
  try {
    const prompt = `You are Rakshak AI, a cautious disaster-safety assistant for India. Give exactly 3 short, concrete, non-alarmist actions for a resident in ${location}. Current ${disaster} risk is ${risk}/100. Context: ${context}. Never claim certainty. Do not use markdown headings; return one action per line.`
    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash'
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 220 } }) })
    if (!response.ok) throw new Error(`Gemini request failed (${response.status})`)
    const data = await response.json()
    const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text).join('\n') || ''
    const advice = text.split('\n').map((line) => line.replace(/^[-*\d.)\s]+/, '').trim()).filter(Boolean).slice(0, 3)
    res.json({ source: 'gemini', advice: advice.length ? advice : fallbackAdvice })
  } catch (error) {
    res.json({ source: 'demo', advice: fallbackAdvice, notice: error.message })
  }
}
