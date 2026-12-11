import { Router } from 'express'
import { authenticate } from '../auth/auth.middleware'
import type { BookingsService } from './bookings.service'
import { createMyBookingsController } from './my-bookings.controller'

export function createMyBookingsRouter(service: BookingsService, jwtSecret: string) {
  const router = Router()
  const controller = createMyBookingsController(service)
  router.use(authenticate(jwtSecret))
  router.get('/me', controller.list)
  router.post('/:id/cancel', controller.cancel)
  return router
}
