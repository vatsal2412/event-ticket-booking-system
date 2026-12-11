import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthContext'
import { AuthPage } from './AuthPage'

function renderAuthPage(mode: 'login' | 'register') {
  return render(
    <AuthProvider>
      <MemoryRouter>
        <Routes>
          <Route path="/events" element={<p>Events dashboard</p>} />
          <Route path="*" element={<AuthPage mode={mode} />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

describe('AuthPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('submits registration and navigates to the events dashboard', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            token: 'registered-token',
            user: {
              id: 'user-1',
              email: 'new@example.com',
              name: 'New User',
              role: 'USER',
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )
    renderAuthPage('register')

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'New User' } })
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'new@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Events dashboard')).toBeInTheDocument()
    expect(localStorage.getItem('event-booking-auth')).toContain('registered-token')
  })

  it('announces rejected credentials accessibly', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } },
          ),
        ),
    )
    renderAuthPage('login')

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'user@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
  })
})
