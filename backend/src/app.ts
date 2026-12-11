import express from 'express'
import { PrismaClient } from '@prisma/client'
import { createAuthRepository } from './auth/auth.repository'
import { createAuthService } from './auth/auth.service'
import { createAuthRouter } from './auth/auth.routes'
import { errorHandler } from './errors/error-handler'
import { createEventsRepository } from './events/events.repository'
import { EventsService } from './events/events.service'
import { createEventsRouter } from './events/events.routes'
import { createBookingsRepository } from './bookings/bookings.repository'
import { BookingsService } from './bookings/bookings.service'
import { createBookingsRouter } from './bookings/bookings.routes'
import { createMyBookingsRouter } from './bookings/my-bookings.routes'

export function createApp(prisma = new PrismaClient()) {
  const app = express()
  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) throw new Error('JWT_SECRET is required')

  app.use(express.json())
  const authService = createAuthService(createAuthRepository(prisma), jwtSecret)
  app.use('/api/auth', createAuthRouter(authService))

  const bookingsService = new BookingsService(createBookingsRepository(prisma))
  app.use('/api/bookings', createMyBookingsRouter(bookingsService, jwtSecret))
  app.use('/api/events', createBookingsRouter(bookingsService, jwtSecret))
  app.use(
    '/api/events',
    createEventsRouter(new EventsService(createEventsRepository(prisma)), jwtSecret),
  )

  app.use(errorHandler)
  return app
}
