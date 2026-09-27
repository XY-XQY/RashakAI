import Conversation from '../models/Conversation.js'
import { isDatabaseReady } from '../config/database.js'
import { generateWithGemini } from '../utils/gemini.js'
import { getLocationById, searchLocations } from '../utils/locationSearch.js'

function requireDatabase() {
  if (isDatabaseReady()) return
  const error = new Error('MongoDB is required to store What If chat history.')
  error.status = 503
  throw error
}

function handle(error, res) {
  res.status(error.status || 500).json({ error: error.message })
}

function parseAnalysis(text) {
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
  try {
    const raw = JSON.parse(cleaned)
    const value = (item, limit = 1800) => typeof item === 'string' ? item.trim().slice(0, limit) : ''
    const rows = (items, fields, limit) => Array.isArray(items)
      ? items.slice(0, limit).map((item) => Object.fromEntries(fields.map((field) => [field, value(item?.[field])]))).filter((item) => fields.some((field) => item[field]))
      : []
    const analysis = {
      title: value(raw?.title, 180),
      scenarioType: value(raw?.scenarioType, 100),
      riskLevel: ['low', 'guarded', 'elevated', 'high', 'critical', 'uncertain'].includes(raw?.riskLevel) ? raw.riskLevel : 'uncertain',
      overview: value(raw?.overview, 2200),
      assumptions: rows(raw?.assumptions, ['factor', 'assumption'], 6),
      geographicFactors: rows(raw?.geographicFactors, ['factor', 'relevance'], 6),
      timeline: rows(raw?.timeline, ['phase', 'timeframe', 'expectedEffects', 'priorities'], 4),
      impacts: rows(raw?.impacts, ['sector', 'severity', 'likelyEffects', 'dependencies'], 8),
      warningSignals: rows(raw?.warningSignals, ['signal', 'whyItMatters', 'sourceToCheck'], 6),
      actions: rows(raw?.actions, ['priority', 'action', 'timing', 'reason'], 9),
      uncertainties: Array.isArray(raw?.uncertainties) ? raw.uncertainties.slice(0, 6).map((item) => value(item, 1000)).filter(Boolean) : [],
      disclaimer: value(raw?.disclaimer, 1200),
    }
    if (!analysis.title || !analysis.overview) throw new Error('Missing required report fields.')
    return analysis
  } catch {
    const error = new Error('The scenario report could not be structured correctly. Please retry.')
    error.status = 502
    throw error
  }
}

export async function getConversation(req, res) {
  try {
    requireDatabase()
    const conversation = await Conversation.findOne({ user: req.user.id }).lean()
    res.json({ location: conversation?.selectedLocation || null, messages: conversation?.messages || [] })
  } catch (error) {
    handle(error, res)
  }
}

export async function searchScenarioLocations(req, res) {
  try {
    const query = String(req.query?.q || '').trim()
    if (query.length < 2 || query.length > 100) {
      const error = new Error('Enter between 2 and 100 characters to search for a location.')
      error.status = 422
      throw error
    }
    res.json({ locations: await searchLocations(query) })
  } catch (error) {
    handle(error, res)
  }
}

export async function selectScenarioLocation(req, res) {
  try {
    requireDatabase()
    const location = await getLocationById(req.body?.locationId)
    await Conversation.findOneAndUpdate(
      { user: req.user.id },
      { $set: { selectedLocation: location, messages: [] }, $unset: { lastCoordinates: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )
    res.status(201).json({ location, messages: [] })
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
    const existing = await Conversation.findOne({ user: req.user.id }).lean()
    const location = existing?.selectedLocation
    if (!location) {
      const error = new Error('Choose a scenario location before asking a What If question.')
      error.status = 409
      throw error
    }
    const history = (existing?.messages || []).slice(-8).map((message) => `${message.role.toUpperCase()}: ${message.analysis ? JSON.stringify(message.analysis) : message.content}`).join('\n')
    const prompt = `You are Rakshak AI's "What If?" disaster-preparedness analyst. The user deliberately selected the geographic location below for scenario exploration. Use that location context in every answer, together with the recent conversation, but do not claim access to live weather, live sensors, current incidents, official alerts, road status, building-level data, or real-time government information. Do not invent exact casualty counts, evacuation orders, closures, or guaranteed outcomes.

SELECTED GEOGRAPHIC CONTEXT:
${JSON.stringify(location)}

RECENT SAVED CONVERSATION:
${history || 'No previous messages.'}

USER'S NEW WHAT-IF QUESTION:
${question}

Return strict JSON using exactly this structure:
{
  "title": "specific scenario title",
  "scenarioType": "short scenario category",
  "riskLevel": "low|guarded|elevated|high|critical|uncertain",
  "overview": "3-5 sentence location-aware executive summary",
  "assumptions": [{"factor":"short factor", "assumption":"explicit hypothetical assumption"}],
  "geographicFactors": [{"factor":"local geographic feature", "relevance":"how it changes the scenario"}],
  "timeline": [{"phase":"Immediate|Near term|Recovery", "timeframe":"estimated window", "expectedEffects":"detailed effects", "priorities":"most important priorities"}],
  "impacts": [{"sector":"People|Infrastructure|Transport|Utilities|Health|Environment or another relevant sector", "severity":"low|moderate|high|critical|uncertain", "likelyEffects":"specific plausible effects", "dependencies":"conditions that make effects better or worse"}],
  "warningSignals": [{"signal":"indicator to monitor", "whyItMatters":"practical meaning", "sourceToCheck":"appropriate authoritative source"}],
  "actions": [{"priority":"Now|Prepare|If conditions worsen", "action":"specific action", "timing":"when to do it", "reason":"why it matters"}],
  "uncertainties": ["important missing information or limitation"],
  "disclaimer": "short safety and live-data limitation"
}

Include 3-5 assumptions, 3-5 geographic factors, exactly 3 timeline phases, 4-7 relevant impact sectors, 3-5 warning signals, 5-8 actions, and 3-5 uncertainties. Be comprehensive and specific while keeping each table cell concise enough to scan. Clearly separate general geographic knowledge from hypothetical assumptions. If reliable local detail is limited, say so instead of guessing. Never include Markdown because the JSON is rendered by the interface.`
    const result = await generateWithGemini(prompt, { json: true, maxOutputTokens: 3200 })
    const analysis = parseAnalysis(result.text)
    const conversation = await Conversation.findOneAndUpdate(
      { user: req.user.id },
      {
        $push: {
          messages: {
            $each: [
              { role: 'user', content: question },
              { role: 'assistant', content: analysis.overview, analysis },
            ],
            $slice: -100,
          },
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )
    res.status(201).json({ messages: conversation.messages.slice(-2), location: conversation.selectedLocation })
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
