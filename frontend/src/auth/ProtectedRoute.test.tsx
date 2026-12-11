import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthProvider } from './AuthContext'
import { ProtectedRoute } from './ProtectedRoute'

function renderProtectedPath(role?: 'USER' | 'ADMIN') {
  if (role) {
    localStorage.setItem(
      'event-booking-auth',
      JSON.stringify({
        token: 'saved-token',
        user: { id: 'user-1', email: 'user@example.com', name: 'Test User', role },
      }),
    )
  }
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/private']}>
        <Routes>
          <Route path="/login" element={<p>Login page</p>} />
          <Route
            path="/private"
            element={
              <ProtectedRoute>
                <p>Private page</p>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requiredRole="ADMIN">
                <p>Admin page</p>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

describe('ProtectedRoute', () => {
  afterEach(() => localStorage.clear())

  it('redirects guests to login', () => {
    renderProtectedPath()
    expect(screen.getByText('Login page')).toBeInTheDocument()
  })

  it('redirects authenticated users away from routes above their role', () => {
    localStorage.setItem(
      'event-booking-auth',
      JSON.stringify({
        token: 'saved-token',
        user: { id: 'user-1', email: 'user@example.com', name: 'Test User', role: 'USER' },
      }),
    )
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/events" element={<p>Events page</p>} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <p>Admin page</p>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    )

    expect(screen.getByText('Events page')).toBeInTheDocument()
  })
})
