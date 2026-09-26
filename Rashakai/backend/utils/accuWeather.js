const BASE_URL = 'https://dataservice.accuweather.com'

function apiKey() {
  const key = process.env.ACCUWEATHER_API_KEY
  if (!key || key.includes('YOUR_')) {
    const error = new Error('AccuWeather is not configured. Add ACCUWEATHER_API_KEY to backend/.env.')
    error.status = 503
    throw error
  }
  return key
}

async function request(path) {
  let response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: `Bearer ${apiKey()}`,
        Accept: 'application/json',
        'Accept-Encoding': 'gzip,deflate',
      },
    })
  } catch (requestError) {
    const error = new Error(requestError.name === 'TimeoutError' ? 'AccuWeather request timed out.' : 'AccuWeather could not be reached.')
    error.status = requestError.name === 'TimeoutError' ? 504 : 502
    throw error
  }

  if (!response.ok) {
    const details = await response.json().catch(() => null)
    const error = new Error(details?.Message || `AccuWeather request failed (${response.status}).`)
    error.status = response.status === 401 || response.status === 403 ? response.status : 502
    throw error
  }
  return response.json()
}

function finite(value) {
  return Number.isFinite(value) ? value : null
}

function compactMetric(value, unit) {
  return Number.isFinite(value) ? { value, unit } : null
}

export function validateCoordinates(latitude, longitude) {
  const lat = Number(latitude)
  const lon = Number(longitude)
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
    const error = new Error('Valid latitude and longitude are required.')
    error.status = 422
    throw error
  }
  return { latitude: lat, longitude: lon }
}

async function optionalRequest(path) {
  try {
    return { available: true, data: await request(path) }
  } catch (error) {
    return { available: false, reason: error.message }
  }
}

export async function fetchLiveAreaWeather(latitude, longitude, { includeProviderResponse = false } = {}) {
  const coordinates = validateCoordinates(latitude, longitude)
  const location = await request(`/locations/v1/cities/geoposition/search?q=${coordinates.latitude},${coordinates.longitude}`)
  if (!location?.Key) {
    const error = new Error('AccuWeather could not resolve this position to a supported location.')
    error.status = 404
    throw error
  }

  const key = encodeURIComponent(location.Key)
  const [conditionsResult, dailyResult, hourlyResult, alertsResult, alarmsResult] = await Promise.all([
    optionalRequest(`/currentconditions/v1/${key}?details=true`),
    optionalRequest(`/forecasts/v1/daily/1day/${key}?details=true&metric=true`),
    optionalRequest(`/forecasts/v1/hourly/12hour/${key}?details=true&metric=true`),
    optionalRequest(`/alerts/v1/${key}?details=true`),
    optionalRequest(`/alarms/v1/1day/${key}`),
  ])

  if (!conditionsResult.available && !dailyResult.available && !hourlyResult.available) {
    const error = new Error('AccuWeather returned no current conditions or forecast for this location.')
    error.status = 502
    error.details = { conditions: conditionsResult.reason, daily: dailyResult.reason, hourly: hourlyResult.reason }
    throw error
  }

  const current = conditionsResult.data?.[0] || null
  const daily = dailyResult.data?.DailyForecasts?.[0] || null
  const hours = Array.isArray(hourlyResult.data) ? hourlyResult.data : []
  const alerts = Array.isArray(alertsResult.data) ? alertsResult.data : []
  const alarms = Array.isArray(alarmsResult.data)
    ? alarmsResult.data.flatMap((day) => (day.Alarms || []).map((alarm) => ({ ...alarm, date: day.Date, link: day.Link || day.MobileLink || null })))
    : []
  const resolvedLatitude = finite(location.GeoPosition?.Latitude) ?? coordinates.latitude
  const resolvedLongitude = finite(location.GeoPosition?.Longitude) ?? coordinates.longitude

  return {
    source: 'AccuWeather',
    radiusKm: 5,
    requestedCoordinates: coordinates,
    resolvedCoordinates: { latitude: resolvedLatitude, longitude: resolvedLongitude },
    location: {
      key: location.Key,
      name: location.LocalizedName,
      area: location.AdministrativeArea?.LocalizedName || null,
      country: location.Country?.LocalizedName || null,
      timezone: location.TimeZone?.Name || null,
      elevation: compactMetric(location.GeoPosition?.Elevation?.Metric?.Value, location.GeoPosition?.Elevation?.Metric?.Unit),
    },
    current: current ? {
      observedAt: current.LocalObservationDateTime || null,
      text: current.WeatherText || null,
      icon: current.WeatherIcon || null,
      isDayTime: current.IsDayTime ?? null,
      temperature: compactMetric(current.Temperature?.Metric?.Value, current.Temperature?.Metric?.Unit),
      realFeel: compactMetric(current.RealFeelTemperature?.Metric?.Value, current.RealFeelTemperature?.Metric?.Unit),
      humidity: finite(current.RelativeHumidity),
      indoorHumidity: finite(current.IndoorRelativeHumidity),
      dewPoint: compactMetric(current.DewPoint?.Metric?.Value, current.DewPoint?.Metric?.Unit),
      wind: {
        direction: current.Wind?.Direction?.Localized || null,
        degrees: finite(current.Wind?.Direction?.Degrees),
        speed: compactMetric(current.Wind?.Speed?.Metric?.Value, current.Wind?.Speed?.Metric?.Unit),
        gust: compactMetric(current.WindGust?.Speed?.Metric?.Value, current.WindGust?.Speed?.Metric?.Unit),
      },
      visibility: compactMetric(current.Visibility?.Metric?.Value, current.Visibility?.Metric?.Unit),
      pressure: compactMetric(current.Pressure?.Metric?.Value, current.Pressure?.Metric?.Unit),
      uvIndex: finite(current.UVIndex),
      uvText: current.UVIndexText || null,
      cloudCover: finite(current.CloudCover),
      precipitationPastHour: compactMetric(current.Precip1hr?.Metric?.Value, current.Precip1hr?.Metric?.Unit),
      hasPrecipitation: current.HasPrecipitation ?? null,
      precipitationType: current.PrecipitationType || null,
      link: current.Link || current.MobileLink || null,
    } : null,
    forecast: daily ? {
      headline: dailyResult.data?.Headline?.Text || null,
      effectiveAt: dailyResult.data?.Headline?.EffectiveDate || null,
      date: daily.Date || null,
      minTemperature: compactMetric(daily.Temperature?.Minimum?.Value, daily.Temperature?.Minimum?.Unit),
      maxTemperature: compactMetric(daily.Temperature?.Maximum?.Value, daily.Temperature?.Maximum?.Unit),
      day: {
        text: daily.Day?.LongPhrase || daily.Day?.ShortPhrase || null,
        rainProbability: finite(daily.Day?.RainProbability),
        thunderstormProbability: finite(daily.Day?.ThunderstormProbability),
        precipitationProbability: finite(daily.Day?.PrecipitationProbability),
        windSpeed: compactMetric(daily.Day?.Wind?.Speed?.Value, daily.Day?.Wind?.Speed?.Unit),
        windDirection: daily.Day?.Wind?.Direction?.Localized || null,
      },
      night: {
        text: daily.Night?.LongPhrase || daily.Night?.ShortPhrase || null,
        rainProbability: finite(daily.Night?.RainProbability),
        thunderstormProbability: finite(daily.Night?.ThunderstormProbability),
        precipitationProbability: finite(daily.Night?.PrecipitationProbability),
      },
      link: daily.Link || daily.MobileLink || null,
    } : null,
    hourly: hours.map((hour) => ({
      at: hour.DateTime,
      text: hour.IconPhrase || null,
      temperature: compactMetric(hour.Temperature?.Value, hour.Temperature?.Unit),
      realFeel: compactMetric(hour.RealFeelTemperature?.Value, hour.RealFeelTemperature?.Unit),
      precipitationProbability: finite(hour.PrecipitationProbability),
      rainProbability: finite(hour.RainProbability),
      thunderstormProbability: finite(hour.ThunderstormProbability),
      windSpeed: compactMetric(hour.Wind?.Speed?.Value, hour.Wind?.Speed?.Unit),
      windDirection: hour.Wind?.Direction?.Localized || null,
      uvIndex: finite(hour.UVIndex),
    })),
    alerts: alerts.map((alert) => ({
      id: alert.AlertID || `${alert.Area?.[0]?.Name || 'alert'}-${alert.EffectiveDate || ''}`,
      area: alert.Area?.map((item) => item.Name).filter(Boolean).join(', ') || null,
      category: alert.Category || null,
      priority: finite(alert.Priority),
      description: alert.Description?.Localized || alert.Description?.English || alert.Text || alert.Area?.[0]?.Summary || alert.Area?.[0]?.Text || null,
      source: alert.Source || alert.SourceTeam || null,
      effectiveAt: alert.Area?.[0]?.StartTime || alert.Area?.[0]?.IssuedTime || null,
      expiresAt: alert.Area?.[0]?.EndTime || null,
      link: alert.Link || alert.MobileLink || null,
    })),
    alarms: alarms.map((alarm) => ({
      type: alarm.AlarmType || null,
      value: alarm.Value?.Value ?? alarm.AlarmValue?.Value ?? null,
      unit: alarm.Value?.Unit || alarm.AlarmValue?.Unit || null,
      date: alarm.date || null,
      link: alarm.link || null,
    })),
    availability: {
      currentConditions: conditionsResult.available,
      dailyForecast: dailyResult.available,
      hourlyForecast: hourlyResult.available,
      governmentAlerts: alertsResult.available,
      weatherAlarms: alarmsResult.available,
    },
    ...(includeProviderResponse ? {
      providerResponse: {
        location,
        currentConditions: conditionsResult.data ?? { unavailable: conditionsResult.reason },
        dailyForecast: dailyResult.data ?? { unavailable: dailyResult.reason },
        hourlyForecast: hourlyResult.data ?? { unavailable: hourlyResult.reason },
        governmentAlerts: alertsResult.data ?? { unavailable: alertsResult.reason },
        weatherAlarms: alarmsResult.data ?? { unavailable: alarmsResult.reason },
      },
    } : {}),
    fetchedAt: new Date().toISOString(),
  }
}
