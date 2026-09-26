import { Router } from 'express'
import { generateAdvice, getEarthquakes, getWeather } from '../controllers/dataController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()
router.use(requireAuth)
router.get('/weather', getWeather)
router.get('/earthquakes', getEarthquakes)
router.post('/advice', generateAdvice)
export default router
