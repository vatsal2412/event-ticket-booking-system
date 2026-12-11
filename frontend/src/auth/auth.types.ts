export interface User {
  id: string
  name: string
  email: string
  role: 'USER' | 'ADMIN'
}

export interface AuthResponse {
  token: string
  user: User
}

export interface AuthContextValue {
  token: string | null
  user: User | null
  isAuthenticated: boolean
  login(email: string, password: string): Promise<void>
  register(name: string, email: string, password: string): Promise<void>
  logout(): void
}
