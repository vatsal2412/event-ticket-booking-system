import type { PrismaClient } from '@prisma/client'
import type { AuthRecord, AuthRole } from './auth.types'

export interface AuthRepository {
  findByEmail(email: string): Promise<AuthRecord | null>
  createUser(input: {
    name: string
    email: string
    passwordHash: string
    role: AuthRole
  }): Promise<AuthRecord>
}

export function createAuthRepository(prisma: PrismaClient): AuthRepository {
  return {
    async findByEmail(email) {
      const user = await prisma.user.findUnique({ where: { email } })
      if (!user) return null
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
        role: user.role,
      }
    },
    async createUser(input) {
      const user = await prisma.user.create({ data: input })
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
        role: user.role,
      }
    },
  }
}
