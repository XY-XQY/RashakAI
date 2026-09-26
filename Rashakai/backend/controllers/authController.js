import User from '../models/User.js'
import { isDatabaseReady } from '../config/database.js'
import { authCookieOptions, cookieName, createToken } from '../utils/token.js'

function requireDatabase(res) {
  if (isDatabaseReady()) return true
  res.status(503).json({ error: 'Authentication is waiting for MongoDB. Add MONGO_URL in backend/.env and restart the server.' })
  return false
}

export async function register(req, res) {
  if (!requireDatabase(res)) return
  const { name, email, password, pincode = '' } = req.body
  const existing = await User.findOne({ email: email.toLowerCase() })
  if (existing) return res.status(409).json({ error: 'An account with this email already exists.' })

  const user = await User.create({ name, email, password, location: { pincode } })
  res.cookie(cookieName(), createToken(user.id), authCookieOptions())
  res.status(201).json({ user: user.toSafeObject() })
}

export async function login(req, res) {
  if (!requireDatabase(res)) return
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+password')
  if (!user || !(await user.comparePassword(req.body.password))) {
    return res.status(401).json({ error: 'Email or password is incorrect.' })
  }
  res.cookie(cookieName(), createToken(user.id), authCookieOptions())
  res.json({ user: user.toSafeObject() })
}

export function logout(_req, res) {
  res.clearCookie(cookieName(), { ...authCookieOptions(), maxAge: undefined })
  res.status(204).end()
}

export function currentUser(req, res) {
  res.json({ user: req.user.toSafeObject() })
}
