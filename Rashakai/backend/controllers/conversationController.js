import Conversation from '../models/Conversation.js'
import { isDatabaseReady } from '../config/database.js'
import { fetchLiveAreaWeather, validateCoordinates } from '../utils/accuWeather.js'
import { generateWithGemini } from '../utils/gemini.js'

function requireDatabase() {
  if (isDatabaseReady()) return
  const error = new Error('MongoDB is required to store What If chat history.')
  error.status = 503
  throw error
}

function handle(error, res) {
  res.status(error.status || 500).json({ error: error.message })
}

export async function getConversation(req, res) {
  try {
    requireDatabase()
    const conversation = await Conversation.findOne({ user: req.user.id }).lean()
    res.json({ messages: conversation?.messages || [] })
  } catch (error) {
    handle(error, res)
  }
}

export async function sendMessage(req, res) {
  try {
    requireDatabase()
    const question = String(req.body?.message || '').trim()
    if (!question || question.length > 2000) {
      const error = new Error('Enter a question between 1 and 2,000 characters.')
      error.status = 422
      throw error
    }
    const coordinates = validateCoordinates(req.body?.latitude, req.body?.longitude)
    const weather = await fetchLiveAreaWeather(coordinates.latitude, coordinates.longitude)
    const existing = await Conversation.findOne({ user: req.user.id }).lean()
    const history = (existing?.messages || []).slice(-10).map((message) => `${message.role.toUpperCase()}: ${message.content}`).join('\n')
    const prompt = `You are Rakshak AI's "What If?" disaster-preparedness assistant. Answer the user's hypothetical using the current AccuWeather context for their 5 km awareness radius. Clearly separate current facts from hypothetical outcomes. Never invent a current disaster, official alert, exact casualty count, evacuation order, road closure, or guaranteed outcome. Explain assumptions, likely local impacts, warning signs to monitor, and practical actions. Use concise sections with plain-text headings and bullet points. Remind the user to follow official authorities for emergencies.

CURRENT ACCUWEATHER CONTEXT:
${JSON.stringify(weather)}

RECENT SAVED CONVERSATION:
${history || 'No previous messages.'}

USER'S NEW WHAT-IF QUESTION:
${question}`
    const result = await generateWithGemini(prompt, { maxOutputTokens: 1400 })
    const conversation = await Conversation.findOneAndUpdate(
      { user: req.user.id },
      {
        $set: { lastCoordinates: coordinates },
        $push: {
          messages: {
            $each: [
              { role: 'user', content: question, weatherFetchedAt: weather.fetchedAt },
              { role: 'assistant', content: result.text, weatherFetchedAt: weather.fetchedAt },
            ],
            $slice: -100,
          },
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )
    res.status(201).json({ messages: conversation.messages.slice(-2), weatherContext: { location: weather.location, fetchedAt: weather.fetchedAt } })
  } catch (error) {
    handle(error, res)
  }
}

export async function clearConversation(req, res) {
  try {
    requireDatabase()
    await Conversation.deleteOne({ user: req.user.id })
    res.status(204).end()
  } catch (error) {
    handle(error, res)
  }
}
