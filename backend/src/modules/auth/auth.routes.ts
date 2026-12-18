import { Router } from 'express'
import { authenticate } from '../../middleware/auth'
import { authController } from './auth.controller'

const router = Router()

router.post('/login', authController.login)
router.post('/forgot-password', authController.forgotPassword)
router.post('/reset-password', authController.resetPassword)
router.get('/me', authenticate, authController.me)
router.put('/profile-photo', authenticate, authController.updateProfilePhoto)
router.put('/change-password', authenticate, authController.changePassword)

export default router

