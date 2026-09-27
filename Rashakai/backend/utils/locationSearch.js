const SEARCH_URL = 'https://geocoding-api.open-meteo.com/v1'

function cleanText(value, maxLength = 160) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : null
}

function finite(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function normalizeLocation(item) {
  const latitude = finite(item?.latitude)
  const longitude = finite(item?.longitude)
  if (!item?.id || !cleanText(item.name) || latitude === null || longitude === null) return null

  const location = {
    id: String(item.id),
    name: cleanText(item.name, 120),
    admin1: cleanText(item.admin1, 120),
    admin2: cleanText(item.admin2, 120),
    country: cleanText(item.country, 120),
    countryCode: cleanText(item.country_code, 2)?.toUpperCase() || null,
    latitude,
    longitude,
    timezone: cleanText(item.timezone, 80),
    elevation: finite(item.elevation),
    population: finite(item.population),
  }
  location.label = [location.name, location.admin1, location.country].filter(Boolean).join(', ')
  return location
}

async function request(path) {
  let response
  try {
    response = await fetch(`${SEARCH_URL}${path}`, {
      signal: AbortSignal.timeout(10000),
      headers: { Accept: 'application/json' },
    })
  } catch (requestError) {
    const error = new Error(requestError.name === 'TimeoutError' ? 'Location search timed out.' : 'Location search could not be reached.')
    error.status = requestError.name === 'TimeoutError' ? 504 : 502
    throw error
  }

  if (!response.ok) {
    const details = await response.json().catch(() => null)
    const error = new Error(details?.reason || `Location search failed (${response.status}).`)
    error.status = 502
    throw error
  }
  return response.json()
}

export async function searchLocations(query) {
  const name = cleanText(query, 100)
  if (!name || name.length < 2) return []
  const data = await request(`/search?name=${encodeURIComponent(name)}&count=7&language=en&format=json`)
  return (data.results || []).map(normalizeLocation).filter(Boolean)
}

export async function getLocationById(id) {
  const locationId = String(id || '').trim()
  if (!/^\d{1,20}$/.test(locationId)) {
    const error = new Error('Select a valid location from the search results.')
    error.status = 422
    throw error
  }
  const location = normalizeLocation(await request(`/get?id=${encodeURIComponent(locationId)}`))
  if (!location) {
    const error = new Error('That location could not be resolved. Search and select it again.')
    error.status = 404
    throw error
  }
  return location
}
