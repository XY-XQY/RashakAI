import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { connectDatabase, isDatabaseReady } from './config/database.js'
import authRoutes from './routes/authRoutes.js'
import dataRoutes from './routes/dataRoutes.js'
import conversationRoutes from './routes/conversationRoutes.js'

const app = express()
const PORT = Number(process.env.PORT || 5001)
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((origin) => origin.trim())

app.use(helmet({ crossOriginResourcePolicy: false }))
app.use(cors({ origin: origins, credentials: true }))
app.use(express.json({ limit: '200kb' }))
app.use(cookieParser())

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, database: isDatabaseReady() ? 'connected' : 'not configured', gemini: Boolean(process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes('YOUR_')), weather: Boolean(process.env.ACCUWEATHER_API_KEY && !process.env.ACCUWEATHER_API_KEY.includes('YOUR_')) })
})
app.use('/api/auth', authRoutes)
app.use('/api', dataRoutes)
app.use('/api/what-if', conversationRoutes)

app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(500).json({ error: 'Something went wrong. Please try again.' })
})

await connectDatabase()
app.listen(PORT, () => console.log(`Rakshak API listening on http://localhost:${PORT}`))
