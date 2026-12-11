export type AuthRole = 'USER' | 'ADMIN'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: AuthRole
}

export interface AuthRecord extends AuthUser {
  passwordHash: string
}
