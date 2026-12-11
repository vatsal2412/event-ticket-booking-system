import { Prisma, type Event, type EventCategory, type PrismaClient } from '@prisma/client'
import { AppError } from '../errors/app-error'

export interface EventData {
  eventCode: string
  name: string
  venue: string
  category: EventCategory
  dateTime: Date
  ticketPrice: number
  seatsAvailable: number
}

export type EventUpdate = Partial<EventData>

export interface EventSearchFilters {
  name?: string
  venue?: string
  category?: EventCategory
  dateFrom?: Date
  dateTo?: Date
  minPrice?: number
  maxPrice?: number
}

export interface EventsRepository {
  listUpcoming(): Promise<Event[]>
  searchUpcoming(filters: EventSearchFilters): Promise<Event[]>
  findById(id: string): Promise<Event | null>
  findByCode(eventCode: string): Promise<Event | null>
  create(input: EventData): Promise<Event>
  update(id: string, input: EventUpdate): Promise<Event>
  delete(id: string): Promise<Event>
}

function isEventCodeConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return false
  }
  const target = error.meta?.target
  return Array.isArray(target) ? target.includes('eventCode') : target === 'eventCode'
}

function translateEventCodeConflict<T>(operation: () => Promise<T>): Promise<T> {
  return operation().catch((error: unknown) => {
    if (isEventCodeConflict(error)) {
      throw new AppError(409, 'EVENT_CODE_IN_USE', 'An event with this code already exists')
    }
    throw error
  })
}

export function createEventsRepository(prisma: PrismaClient): EventsRepository {
  function upcomingWhere(filters: EventSearchFilters = {}): Prisma.EventWhereInput {
    return {
      dateTime: {
        gt: new Date(),
        ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
        ...(filters.dateTo ? { lte: filters.dateTo } : {}),
      },
      ...(filters.name ? { name: { contains: filters.name } } : {}),
      ...(filters.venue ? { venue: { contains: filters.venue } } : {}),
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
        ? {
            ticketPrice: {
              ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
              ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
            },
          }
        : {}),
    }
  }

  return {
    listUpcoming: () =>
      prisma.event.findMany({
        where: upcomingWhere(),
        orderBy: { dateTime: 'asc' },
      }),
    searchUpcoming: (filters) =>
      prisma.event.findMany({
        where: upcomingWhere(filters),
        orderBy: { dateTime: 'asc' },
      }),
    findById: (id) => prisma.event.findUnique({ where: { id } }),
    findByCode: (eventCode) => prisma.event.findUnique({ where: { eventCode } }),
    create: (input) => translateEventCodeConflict(() => prisma.event.create({ data: input })),
    update: (id, input) =>
      translateEventCodeConflict(() => prisma.event.update({ where: { id }, data: input })),
    delete: (id) => prisma.event.delete({ where: { id } }),
  }
}
