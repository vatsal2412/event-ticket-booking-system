import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../errors/app-error'
import type { EventsService } from './events.service'

function getEventId(request: Request) {
  const { id } = request.params
  if (typeof id !== 'string') {
    throw new AppError(400, 'INVALID_EVENT_ID', 'Event ID must be a single value')
  }
  return id
}

export function createEventsController(service: EventsService) {
  return {
    list: async (_request: Request, response: Response, next: NextFunction) => {
      try {
        response.status(200).json(await service.list())
      } catch (error) {
        next(error)
      }
    },
    search: async (request: Request, response: Response, next: NextFunction) => {
      try {
        response.status(200).json(await service.search(request.query))
      } catch (error) {
        next(error)
      }
    },
    create: async (request: Request, response: Response, next: NextFunction) => {
      try {
        response.status(201).json(await service.create(request.body))
      } catch (error) {
        next(error)
      }
    },
    update: async (request: Request, response: Response, next: NextFunction) => {
      try {
        response.status(200).json(await service.update(getEventId(request), request.body))
      } catch (error) {
        next(error)
      }
    },
    delete: async (request: Request, response: Response, next: NextFunction) => {
      try {
        await service.delete(getEventId(request))
        response.status(204).end()
      } catch (error) {
        next(error)
      }
    },
  }
}
