import { Prisma, type Booking, type Event, type PrismaClient } from '@prisma/client'
import { AppError } from '../errors/app-error'

export interface BookingWithEvent extends Booking {
  event: Event
}

export interface BookingsRepository {
  create(userId: string, eventId: string, tickets: number): Promise<BookingWithEvent>
  addSeats(eventId: string, seats: number): Promise<Event>
  listByUser(userId: string): Promise<BookingWithEvent[]>
  cancel(userId: string, bookingId: string): Promise<BookingWithEvent>
}

export function createBookingsRepository(prisma: PrismaClient): BookingsRepository {
  return {
    create: (userId, eventId, tickets) =>
      prisma.$transaction(async (transaction) => {
        const event = await transaction.event.findUnique({ where: { id: eventId } })
        if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found')
        if (event.dateTime <= new Date()) {
          throw new AppError(409, 'EVENT_ALREADY_STARTED', 'This event has already started')
        }

        const updated = await transaction.event.updateMany({
          where: {
            id: eventId,
            dateTime: { gt: new Date() },
            seatsAvailable: { gte: tickets },
          },
          data: { seatsAvailable: { decrement: tickets } },
        })
        if (updated.count !== 1) {
          const currentEvent = await transaction.event.findUnique({ where: { id: eventId } })
          if (!currentEvent) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found')
          if (currentEvent.dateTime <= new Date()) {
            throw new AppError(409, 'EVENT_ALREADY_STARTED', 'This event has already started')
          }
          throw new AppError(409, 'INSUFFICIENT_SEATS', 'Not enough seats are available')
        }

        return transaction.booking.create({
          data: {
            userId,
            eventId,
            tickets,
            totalPrice: event.ticketPrice * tickets,
          },
          include: { event: true },
        })
      }),
    addSeats: async (eventId, seats) => {
      try {
        return await prisma.event.update({
          where: { id: eventId },
          data: { seatsAvailable: { increment: seats } },
        })
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
          throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found')
        }
        throw error
      }
    },
    listByUser: (userId) =>
      prisma.booking.findMany({
        where: { userId },
        include: { event: true },
        orderBy: { bookedAt: 'desc' },
      }),
    cancel: (userId, bookingId) =>
      prisma.$transaction(async (transaction) => {
        const now = new Date()
        const updated = await transaction.booking.updateMany({
          where: {
            id: bookingId,
            userId,
            status: 'CONFIRMED',
            event: { is: { dateTime: { gt: now } } },
          },
          data: { status: 'CANCELLED' },
        })

        if (updated.count !== 1) {
          const booking = await transaction.booking.findUnique({
            where: { id: bookingId },
            include: { event: true },
          })
          if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found')
          if (booking.userId !== userId) {
            throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own bookings')
          }
          if (booking.status !== 'CONFIRMED') {
            throw new AppError(409, 'BOOKING_NOT_CANCELLABLE', 'Booking is already cancelled')
          }
          throw new AppError(
            409,
            'EVENT_ALREADY_STARTED',
            'Bookings cannot be cancelled after an event starts',
          )
        }

        const booking = await transaction.booking.findUniqueOrThrow({
          where: { id: bookingId },
          include: { event: true },
        })
        await transaction.event.update({
          where: { id: booking.eventId },
          data: { seatsAvailable: { increment: booking.tickets } },
        })
        return booking
      }),
  }
}
