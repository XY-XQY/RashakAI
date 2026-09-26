import User from '../models/User.js'
import { cookieName, verifyToken } from '../utils/token.js'

export async function requireAuth(req, res, next) {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null
    const token = req.cookies[cookieName()] || bearer
    if (!token) return res.status(401).json({ error: 'Please sign in to continue.' })

    const payload = verifyToken(token)
    const user = await User.findById(payload.sub)
    if (!user) return res.status(401).json({ error: 'This account is no longer available.' })
    req.user = user
    next()
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' })
  }
}
