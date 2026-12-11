import { z } from 'zod'
import type { BookingsRepository } from './bookings.repository'

const ticketCountSchema = z.object({
  tickets: z.number().int().min(1),
})

const addedSeatsSchema = z.object({
  seats: z.number().int().min(1),
})

export class BookingsService {
  constructor(private readonly repository: BookingsRepository) {}

  book(userId: string, eventId: string, input: unknown) {
    const { tickets } = ticketCountSchema.parse(input)
    return this.repository.create(userId, eventId, tickets)
  }

  addSeats(eventId: string, input: unknown) {
    const { seats } = addedSeatsSchema.parse(input)
    return this.repository.addSeats(eventId, seats)
  }

  listByUser(userId: string) {
    return this.repository.listByUser(userId)
  }

  cancel(userId: string, bookingId: string) {
    return this.repository.cancel(userId, bookingId)
  }
}
