import type { Request, Response } from 'express'
import type { AuthenticatedRequest } from '../../middleware/auth'
import { usersService } from '../users/users.service'
import { authService } from './auth.service'

export const authController = {
  async login(req: Request, res: Response): Promise<void> {
    const { identifier, username, password } = req.body as {
      identifier?: string
      username?: string
      password?: string
    }

    const loginId = identifier || username
    if (!loginId || typeof loginId !== 'string' || !password || typeof password !== 'string') {
      res.status(400).json({ message: 'Email/username and password are required.' })
      return
    }

    const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null

    try {
      const outcome = await authService.login(loginId.trim(), password, ip)

      if (!outcome.ok) {
        if (outcome.reason === 'locked') {
          res.status(423).json({ message: 'Account is locked. Please contact your System Administrator.' })
          return
        }
        if (outcome.reason === 'pending') {
          res.status(403).json({ message: 'Account approval is pending. Please contact your Administrator.' })
          return
        }
        if (outcome.reason === 'inactive') {
          res.status(403).json({ message: 'Account is inactive. Access denied.' })
          return
        }
        res.status(401).json({ message: 'Invalid email, username, or password.' })
        return
      }

      res.status(200).json({
        message: 'Login successful.',
        token: outcome.token,
        user: outcome.user,
      })
    } catch (error) {
      console.error('[authController] Login error:', error)
      res.status(500).json({ message: 'Internal server error during login.' })
    }
  },

  async forgotPassword(req: Request, res: Response): Promise<void> {
    const { identifier } = req.body as { identifier?: string }
    if (!identifier || typeof identifier !== 'string' || !identifier.trim()) {
      res.status(400).json({ message: 'Email or username is required.' })
      return
    }

    const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null

    try {
      const result = await authService.requestPasswordReset(identifier.trim(), ip)
      res.status(200).json(result)
    } catch (error) {
      console.error('[authController] forgotPassword error:', error)
      res.status(500).json({ message: 'Internal server error during password reset request.' })
    }
  },

  async resetPassword(req: Request, res: Response): Promise<void> {
    const { token, password } = req.body as { token?: string; password?: string }
    if (!token || !password) {
      res.status(400).json({ message: 'Reset token and new password are required.' })
      return
    }

    const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null

    try {
      const result = await authService.resetPassword(token, password, ip)
      res.status(200).json(result)
    } catch (error: any) {
      console.error('[authController] resetPassword error:', error)
      const status = error.statusCode || 400
      res.status(status).json({ message: error.message || 'Failed to reset password.' })
    }
  },

  async me(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Authentication required.' })
      return
    }
    try {
      const user = await usersService.findById(req.user.id)
      if (!user) {
        res.status(404).json({ message: 'User account not found.' })
        return
      }
      res.status(200).json({ user })
    } catch (error) {
      console.error('[authController] me error:', error)
      res.status(500).json({ message: 'Failed to load profile.' })
    }
  },

  async updateProfilePhoto(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Authentication required.' })
      return
    }
    const { profilePhoto } = req.body as { profilePhoto?: string | null }
    if (profilePhoto !== null && profilePhoto !== undefined && typeof profilePhoto !== 'string') {
      res.status(400).json({ message: 'Invalid profile photo payload.' })
      return
    }

    const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null
    try {
      const saved = await authService.updateProfilePhoto(req.user.id, profilePhoto ?? null, ip)
      res.status(200).json({
        message: saved ? 'Profile photo updated.' : 'Profile photo removed.',
        profilePhoto: saved,
      })
    } catch (error: any) {
      console.error('[authController] updateProfilePhoto error:', error)
      const status = error.statusCode || 400
      res.status(status).json({ message: error.message || 'Failed to update profile photo.' })
    }
  },

  async changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Authentication required.' })
      return
    }
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string
      newPassword?: string
    }
    const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null
    try {
      const result = await authService.changePassword(
        req.user.id,
        currentPassword || '',
        newPassword || '',
        ip,
      )
      res.status(200).json(result)
    } catch (error: any) {
      console.error('[authController] changePassword error:', error)
      const status = error.statusCode || 400
      res.status(status).json({ message: error.message || 'Failed to change password.' })
    }
  },
}
