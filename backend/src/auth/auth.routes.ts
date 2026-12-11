import { Router } from 'express'
import type { AuthService } from './auth.service'
import { createAuthController } from './auth.controller'

export function createAuthRouter(service: AuthService) {
  const router = Router()
  const controller = createAuthController(service)
  router.post('/register', controller.register)
  router.post('/login', controller.login)
  return router
}
