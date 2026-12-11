import { useState, type ReactNode } from 'react'
import { apiRequest } from '../lib/api'
import { AuthContext } from './auth-context'
import type { AuthContextValue, AuthResponse } from './auth.types'

type AuthSession = AuthResponse

const STORAGE_KEY = 'event-booking-auth'

function isAuthSession(value: unknown): value is AuthSession {
  if (typeof value !== 'object' || value === null) return false
  const session = value as Partial<AuthSession>
  return (
    typeof session.token === 'string' &&
    typeof session.user?.id === 'string' &&
    typeof session.user.name === 'string' &&
    typeof session.user.email === 'string' &&
    (session.user.role === 'USER' || session.user.role === 'ADMIN')
  )
}

function loadSession(): AuthSession | null {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (!stored) return null

  try {
    const parsed: unknown = JSON.parse(stored)
    if (isAuthSession(parsed)) return parsed
  } catch {
    // Discard malformed local state rather than preventing the sign-in screen from loading.
  }

  localStorage.removeItem(STORAGE_KEY)
  return null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(loadSession)

  async function saveAuthResponse(response: Promise<AuthResponse>) {
    const result = await response
    const nextSession = { token: result.token, user: result.user }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession))
    setSession(nextSession)
  }

  function login(email: string, password: string) {
    return saveAuthResponse(
      apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { email, password },
      }),
    )
  }

  function register(name: string, email: string, password: string) {
    return saveAuthResponse(
      apiRequest<AuthResponse>('/auth/register', {
        method: 'POST',
        body: { name, email, password },
      }),
    )
  }

  function logout() {
    localStorage.removeItem(STORAGE_KEY)
    setSession(null)
  }

  const value: AuthContextValue = {
    token: session?.token ?? null,
    user: session?.user ?? null,
    isAuthenticated: session !== null,
    login,
    register,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
