import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../errors/app-error'
import type { BookingsService } from './bookings.service'

function getRouteId(request: Request) {
  const { id } = request.params
  if (typeof id !== 'string') {
    throw new AppError(400, 'INVALID_EVENT_ID', 'Event ID must be a single value')
  }
  return id
}

export function createBookingsController(service: BookingsService) {
  return {
    book: async (request: Request, response: Response, next: NextFunction) => {
      try {
        if (!request.user) throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required')
        const booking = await service.book(request.user.id, getRouteId(request), request.body)
        response.status(201).json(booking)
      } catch (error) {
        next(error)
      }
    },
    addSeats: async (request: Request, response: Response, next: NextFunction) => {
      try {
        response.status(200).json(await service.addSeats(getRouteId(request), request.body))
      } catch (error) {
        next(error)
      }
    },
  }
}
