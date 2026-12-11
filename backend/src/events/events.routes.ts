import { Router } from 'express'
import { authenticate, requireRole } from '../auth/auth.middleware'
import type { EventsService } from './events.service'
import { createEventsController } from './events.controller'

export function createEventsRouter(service: EventsService, jwtSecret: string) {
  const router = Router()
  const controller = createEventsController(service)
  router.use(authenticate(jwtSecret))
  router.get('/search', controller.search)
  router.get('/', controller.list)
  router.post('/', requireRole('ADMIN'), controller.create)
  router.put('/:id', requireRole('ADMIN'), controller.update)
  router.delete('/:id', requireRole('ADMIN'), controller.delete)
  return router
}
