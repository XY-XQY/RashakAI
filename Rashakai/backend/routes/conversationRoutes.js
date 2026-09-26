import { Router } from 'express'
import { clearConversation, getConversation, sendMessage } from '../controllers/conversationController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()
router.use(requireAuth)
router.get('/', getConversation)
router.post('/messages', sendMessage)
router.delete('/', clearConversation)

export default router
