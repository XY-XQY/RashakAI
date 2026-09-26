import { Router } from 'express'
import { createScenario, listScenarios } from '../controllers/scenarioController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()
router.use(requireAuth)
router.get('/', listScenarios)
router.post('/', createScenario)
export default router
