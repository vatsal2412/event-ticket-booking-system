import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MyBookingsPage } from './MyBookingsPage'
import { renderWithAuth } from '../test/renderWithAuth'

const booking = {
  id: 'booking-1',
  eventId: 'event-1',
  userId: 'user-1',
  tickets: 2,
  totalPrice: 80,
  bookedAt: '2044-04-01T10:00:00.000Z',
  status: 'CONFIRMED',
  event: {
    id: 'event-1',
    name: 'Jazz Night',
    venue: 'Harbor Hall',
    dateTime: '2045-06-15T19:00:00.000Z',
  },
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('MyBookingsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('shows booking details and only offers cancellation for upcoming confirmed bookings', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse([
          booking,
          {
            ...booking,
            id: 'booking-past',
            event: { ...booking.event, dateTime: '2020-06-15T19:00:00.000Z' },
          },
        ]),
      ),
    )
    renderWithAuth(<MyBookingsPage />)

    expect(await screen.findAllByRole('heading', { name: 'Jazz Night' })).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: 'Cancel booking' })).toHaveLength(1)
  })

  it('cancels the booking and displays a confirmation toast', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([booking]))
      .mockResolvedValueOnce(jsonResponse({ ...booking, status: 'CANCELLED' }))
    vi.stubGlobal('fetch', fetchMock)
    renderWithAuth(<MyBookingsPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Booking cancelled')
    expect(fetchMock.mock.calls[1][0]).toBe('/api/bookings/booking-1/cancel')
  })
})
