import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { AuthRole } from './auth.types'

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string
        email: string
        role: AuthRole
      }
    }
  }
}

export function authenticate(jwtSecret: string) {
  return (request: Request, response: Response, next: NextFunction) => {
    const header = request.headers.authorization
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null
    if (!token) {
      return response.status(401).json({
        code: 'UNAUTHENTICATED',
        message: 'Authentication required',
      })
    }

    try {
      const payload = jwt.verify(token, jwtSecret) as {
        sub: string
        email: string
        role: AuthRole
      }
      request.user = {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
      }
      return next()
    } catch {
      return response.status(401).json({
        code: 'INVALID_TOKEN',
        message: 'Invalid or expired authentication token',
      })
    }
  }
}

export function requireRole(role: AuthRole) {
  return (request: Request, response: Response, next: NextFunction) => {
    if (request.user?.role !== role) {
      return response.status(403).json({
        code: 'FORBIDDEN',
        message: 'Admin access required',
      })
    }
    return next()
  }
}
