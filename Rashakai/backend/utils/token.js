import jwt from 'jsonwebtoken'

export const cookieName = () => process.env.COOKIE_NAME || 'rakshak_token'

export function createToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    issuer: 'rakshak-ai',
    audience: 'rakshak-ai-web',
  })
}

export function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET, {
    issuer: 'rakshak-ai',
    audience: 'rakshak-ai-web',
  })
}

export function authCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  }
}
