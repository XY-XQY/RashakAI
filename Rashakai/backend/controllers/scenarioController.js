import Scenario from '../models/Scenario.js'
import { isDatabaseReady } from '../config/database.js'

export async function listScenarios(req, res) {
  if (!isDatabaseReady()) return res.status(503).json({ error: 'MongoDB is required to load saved scenarios.' })
  const scenarios = await Scenario.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(20).lean()
  res.json({ scenarios })
}

export async function createScenario(req, res) {
  if (!isDatabaseReady()) return res.status(503).json({ error: 'MongoDB is required to save scenarios.' })
  const scenario = await Scenario.create({ ...req.body, user: req.user.id, name: String(req.body.name || 'Untitled scenario').slice(0, 80) })
  res.status(201).json({ scenario })
}
