import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { AppError } from './app-error'

export function errorHandler(
  error: unknown,
  _request: Request,
  response: Response,
  _next: NextFunction,
) {
  if (error instanceof ZodError) {
    return response.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Invalid request data',
      issues: error.issues,
    })
  }

  if (error instanceof AppError) {
    return response.status(error.statusCode).json({
      code: error.code,
      message: error.message,
    })
  }

  console.error(error)
  return response.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'Unexpected server error',
  })
}
