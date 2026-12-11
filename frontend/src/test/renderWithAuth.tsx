import type { ReactNode } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'

export function renderWithAuth(ui: ReactNode, role: 'USER' | 'ADMIN' = 'USER') {
  localStorage.setItem(
    'event-booking-auth',
    JSON.stringify({
      token: 'test-token',
      user: { id: 'user-1', name: 'Test User', email: 'user@example.com', role },
    }),
  )

  return render(
    <MemoryRouter>
      <AuthProvider>{ui}</AuthProvider>
    </MemoryRouter>,
  )
}
