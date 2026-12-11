import type { NextFunction, Request, Response } from 'express'
import type { AuthService } from './auth.service'

export function createAuthController(service: AuthService) {
  return {
    register: async (request: Request, response: Response, next: NextFunction) => {
      try {
        const result = await service.register(request.body)
        response.status(201).json(result)
      } catch (error) {
        next(error)
      }
    },
    login: async (request: Request, response: Response, next: NextFunction) => {
      try {
        const result = await service.login(request.body)
        response.status(200).json(result)
      } catch (error) {
        next(error)
      }
    },
  }
}
