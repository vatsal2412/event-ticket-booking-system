import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../errors/app-error'
import type { BookingsService } from './bookings.service'

function getUserId(request: Request) {
  const { user } = request
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required')
  return user.id
}

function getBookingId(request: Request) {
  const { id } = request.params
  if (typeof id !== 'string') {
    throw new AppError(400, 'INVALID_BOOKING_ID', 'Booking ID must be a single value')
  }
  return id
}

export function createMyBookingsController(service: BookingsService) {
  return {
    list: async (request: Request, response: Response, next: NextFunction) => {
      try {
        response.status(200).json(await service.listByUser(getUserId(request)))
      } catch (error) {
        next(error)
      }
    },
    cancel: async (request: Request, response: Response, next: NextFunction) => {
      try {
        const booking = await service.cancel(getUserId(request), getBookingId(request))
        response.status(200).json(booking)
      } catch (error) {
        next(error)
      }
    },
  }
}
