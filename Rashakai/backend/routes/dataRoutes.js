import { Router } from 'express'
import { generateAnalysis, getLiveAnalysis } from '../controllers/dataController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()
router.use(requireAuth)
router.get('/live-analysis', getLiveAnalysis)
router.post('/analysis', generateAnalysis)
export default router
