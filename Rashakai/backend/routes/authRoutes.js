import { Router } from 'express'
import { body } from 'express-validator'
import { currentUser, login, logout, register } from '../controllers/authController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'

const router = Router()

router.post('/register', [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Enter your full name.'),
  body('email').isEmail().normalizeEmail().withMessage('Enter a valid email address.'),
  body('password').isLength({ min: 8, max: 72 }).withMessage('Use at least 8 characters.'),
  body('pincode').optional({ checkFalsy: true }).matches(/^\d{6}$/).withMessage('Use a valid 6-digit pincode.'),
], validateRequest, register)

router.post('/login', [
  body('email').isEmail().normalizeEmail().withMessage('Enter a valid email address.'),
  body('password').notEmpty().withMessage('Enter your password.'),
], validateRequest, login)

router.post('/logout', logout)
router.get('/me', requireAuth, currentUser)

export default router
