import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { AppError } from '../errors/app-error'
import type { AuthRepository } from './auth.repository'
import type { AuthUser } from './auth.types'

const registerSchema = z.object({
  name: z.string().trim().min(2),
  email: z.email(),
  password: z.string().min(8),
})

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
})

interface AuthDependencies {
  findByEmail(email: string): Promise<{
    id: string
    name: string
    email: string
    passwordHash: string
    role: 'USER' | 'ADMIN'
  } | null>
  createUser(input: {
    name: string
    email: string
    passwordHash: string
    role: 'USER' | 'ADMIN'
  }): Promise<{
    id: string
    name: string
    email: string
    passwordHash: string
    role: 'USER' | 'ADMIN'
  }>
  hashPassword(password: string): Promise<string>
  comparePassword(password: string, hash: string): Promise<boolean>
  signToken(payload: object): string
}

export class AuthService {
  constructor(private readonly dependencies: AuthDependencies) {}

  async register(input: unknown): Promise<{ token: string; user: AuthUser }> {
    const parsed = registerSchema.safeParse(input)
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid registration data')
    }
    const data = parsed.data
    const existing = await this.dependencies.findByEmail(data.email.toLowerCase())
    if (existing) {
      throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists')
    }

    const passwordHash = await this.dependencies.hashPassword(data.password)
    const user = await this.dependencies.createUser({
      name: data.name,
      email: data.email.toLowerCase(),
      passwordHash,
      role: 'USER',
    })
    return this.createSession(user)
  }

  async login(input: unknown): Promise<{ token: string; user: AuthUser }> {
    const parsed = loginSchema.safeParse(input)
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid login data')
    }
    const data = parsed.data
    const user = await this.dependencies.findByEmail(data.email.toLowerCase())
    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password')
    }
    const valid = await this.dependencies.comparePassword(data.password, user.passwordHash)
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password')
    }
    return this.createSession(user)
  }

  private createSession(user: { id: string; name: string; email: string; role: 'USER' | 'ADMIN' }) {
    const token = this.dependencies.signToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    })
    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    }
  }
}

export function createAuthService(repository: AuthRepository, jwtSecret: string): AuthService {
  return new AuthService({
    findByEmail: (email) => repository.findByEmail(email),
    createUser: (input) => repository.createUser(input),
    hashPassword: (password) => bcrypt.hash(password, 12),
    comparePassword: (password, hash) => bcrypt.compare(password, hash),
    signToken: (payload) => jwt.sign(payload, jwtSecret, { expiresIn: '2h' }),
  })
}
