import { z } from 'zod'
import { AppError } from '../errors/app-error'
import type {
  EventData,
  EventSearchFilters,
  EventUpdate,
  EventsRepository,
} from './events.repository'

const eventSchema = z.object({
  eventCode: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(200),
  venue: z.string().trim().min(1).max(200),
  category: z.enum(['concert', 'conference', 'sports', 'theatre']),
  dateTime: z.iso.datetime().transform((value) => new Date(value)),
  ticketPrice: z.number().finite().nonnegative(),
  seatsAvailable: z.number().int().nonnegative(),
})

const updateEventSchema = eventSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required')

function optionalQueryNumber(value: unknown) {
  if (typeof value === 'string' && value.trim() === '') return undefined
  return value
}

const searchSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: z.enum(['concert', 'conference', 'sports', 'theatre']).optional(),
    dateFrom: z.iso
      .datetime()
      .transform((value) => new Date(value))
      .optional(),
    dateTo: z.iso
      .datetime()
      .transform((value) => new Date(value))
      .optional(),
    minPrice: z.preprocess(
      optionalQueryNumber,
      z.coerce.number().finite().nonnegative().optional(),
    ),
    maxPrice: z.preprocess(
      optionalQueryNumber,
      z.coerce.number().finite().nonnegative().optional(),
    ),
  })
  .refine(
    (filters) =>
      filters.dateFrom === undefined ||
      filters.dateTo === undefined ||
      filters.dateFrom <= filters.dateTo,
    { path: ['dateTo'], message: 'dateTo must be on or after dateFrom' },
  )
  .refine(
    (filters) =>
      filters.minPrice === undefined ||
      filters.maxPrice === undefined ||
      filters.minPrice <= filters.maxPrice,
    { path: ['maxPrice'], message: 'maxPrice must be greater than or equal to minPrice' },
  )

export class EventsService {
  constructor(private readonly repository: EventsRepository) {}

  list() {
    return this.repository.listUpcoming()
  }

  search(input: unknown) {
    const filters: EventSearchFilters = searchSchema.parse(input)
    return this.repository.searchUpcoming(filters)
  }

  async create(input: unknown) {
    const data: EventData = eventSchema.parse(input)
    if (await this.repository.findByCode(data.eventCode)) {
      throw this.eventCodeConflict()
    }
    return this.repository.create(data)
  }

  async update(id: string, input: unknown) {
    const parsed: EventUpdate = updateEventSchema.parse(input)
    await this.requireEvent(id)

    if (parsed.eventCode) {
      const eventWithCode = await this.repository.findByCode(parsed.eventCode)
      if (eventWithCode && eventWithCode.id !== id) {
        throw this.eventCodeConflict()
      }
    }
    return this.repository.update(id, parsed)
  }

  async delete(id: string) {
    await this.requireEvent(id)
    await this.repository.delete(id)
  }

  private async requireEvent(id: string) {
    const event = await this.repository.findById(id)
    if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found')
    return event
  }

  private eventCodeConflict() {
    return new AppError(409, 'EVENT_CODE_IN_USE', 'An event with this code already exists')
  }
}
