import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthContext'
import { useAuth } from './useAuth'

function AuthProbe() {
  const { user, login, logout } = useAuth()
  return (
    <div>
      <p>{user?.email ?? 'Signed out'}</p>
      <button onClick={() => void login('user@example.com', 'password1')}>Log in</button>
      <button onClick={logout}>Log out</button>
    </div>
  )
}

describe('AuthProvider', () => {
  afterEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('stores the login session and clears it on logout', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            token: 'signed-token',
            user: {
              id: 'user-1',
              email: 'user@example.com',
              name: 'Test User',
              role: 'USER',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    )

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Log in' }))
    })

    expect(screen.getByText('user@example.com')).toBeInTheDocument()
    expect(localStorage.getItem('event-booking-auth')).toContain('signed-token')

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(screen.getByText('Signed out')).toBeInTheDocument()
    expect(localStorage.getItem('event-booking-auth')).toBeNull()
  })

  it('restores a valid saved session', () => {
    localStorage.setItem(
      'event-booking-auth',
      JSON.stringify({
        token: 'saved-token',
        user: { id: 'user-1', email: 'user@example.com', name: 'Test User', role: 'USER' },
      }),
    )

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    )

    expect(screen.getByText('user@example.com')).toBeInTheDocument()
  })
})
