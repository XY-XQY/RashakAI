function config() {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey || apiKey.includes('YOUR_')) {
    const error = new Error('Gemini is not configured. Add GEMINI_API_KEY to backend/.env.')
    error.status = 503
    throw error
  }
  return { apiKey, model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' }
}

export async function generateWithGemini(prompt, { json = false, maxOutputTokens = 1200 } = {}) {
  const { apiKey, model } = config()
  let response
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(60000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens,
          temperature: 0.25,
          ...(json ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    })
  } catch (requestError) {
    const error = new Error(requestError.name === 'TimeoutError' ? 'Rakshak analysis took too long. Please retry.' : 'Rakshak analysis service could not be reached.')
    error.status = requestError.name === 'TimeoutError' ? 504 : 502
    throw error
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {})
    const message = response.status === 403
      ? 'Gemini rejected the configured API key. Verify that the key is active and allowed to use the selected model.'
      : response.status === 429
        ? 'Gemini rate limit reached. Wait briefly and try again.'
        : response.status === 400
          ? 'Gemini could not process this request with the configured model.'
          : `Gemini is temporarily unavailable (${response.status}).`
    const error = new Error(message)
    error.status = [400, 403, 429].includes(response.status) ? response.status : 502
    throw error
  }
  const data = await response.json()
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text).join('\n').trim()
  if (!text) {
    const error = new Error('Gemini returned an empty response.')
    error.status = 502
    throw error
  }
  return { text }
}
