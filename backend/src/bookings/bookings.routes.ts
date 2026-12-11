import { Router } from 'express'
import { authenticate, requireRole } from '../auth/auth.middleware'
import type { BookingsService } from './bookings.service'
import { createBookingsController } from './bookings.controller'

export function createBookingsRouter(service: BookingsService, jwtSecret: string) {
  const router = Router()
  const controller = createBookingsController(service)
  router.use(authenticate(jwtSecret))
  router.post('/:id/book', controller.book)
  router.post('/:id/add-seats', requireRole('ADMIN'), controller.addSeats)
  return router
}
