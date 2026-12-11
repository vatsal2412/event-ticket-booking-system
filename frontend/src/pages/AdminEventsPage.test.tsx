import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminEventsPage } from './AdminEventsPage'
import { renderWithAuth } from '../test/renderWithAuth'

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('AdminEventsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('creates an event from the accessible admin form', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            id: 'event-1',
            eventCode: 'JAZZ-2027',
            name: 'Jazz Night',
            venue: 'Harbor Hall',
            category: 'concert',
            dateTime: '2045-06-15T19:00:00.000Z',
            ticketPrice: 40,
            seatsAvailable: 30,
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse([
          {
            id: 'event-1',
            eventCode: 'JAZZ-2027',
            name: 'Jazz Night',
            venue: 'Harbor Hall',
            category: 'concert',
            dateTime: '2045-06-15T19:00:00.000Z',
            ticketPrice: 40,
            seatsAvailable: 30,
          },
        ]),
      )
    vi.stubGlobal('fetch', fetchMock)
    renderWithAuth(<AdminEventsPage />, 'ADMIN')

    fireEvent.change(screen.getByLabelText('Event code'), { target: { value: 'JAZZ-2027' } })
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Jazz Night' } })
    fireEvent.change(screen.getByLabelText('Venue'), { target: { value: 'Harbor Hall' } })
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'concert' } })
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2045-06-15T19:00' },
    })
    fireEvent.change(screen.getByLabelText('Ticket price'), { target: { value: '40' } })
    fireEvent.change(screen.getByLabelText('Available seats'), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create event' }))

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/events')
    const requestOptions = fetchMock.mock.calls[1][1] as RequestInit
    expect(requestOptions.method).toBe('POST')
    expect(new Headers(requestOptions.headers).get('Authorization')).toBe('Bearer test-token')
  })

  it('updates, replenishes, and deletes an event', async () => {
    const event = {
      id: 'event-1',
      eventCode: 'JAZZ-2027',
      name: 'Jazz Night',
      venue: 'Harbor Hall',
      category: 'concert',
      dateTime: '2045-06-15T19:00:00.000Z',
      ticketPrice: 40,
      seatsAvailable: 30,
    }
    const updated = { ...event, name: 'Jazz Unplugged' }
    const withMoreSeats = { ...updated, seatsAvailable: 35 }
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse(updated))
      .mockResolvedValueOnce(jsonResponse([updated]))
      .mockResolvedValueOnce(jsonResponse(withMoreSeats))
      .mockResolvedValueOnce(jsonResponse([withMoreSeats]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse([]))
    vi.stubGlobal('fetch', fetchMock)
    renderWithAuth(<AdminEventsPage />, 'ADMIN')

    fireEvent.click(await screen.findByRole('button', { name: 'Edit Jazz Night' }))
    fireEvent.change(screen.getByLabelText('Event name'), {
      target: { value: 'Jazz Unplugged' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Event updated.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Additional seats for Jazz Unplugged'), {
      target: { value: '5' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Add seats' }))
    expect(await screen.findByText('Seats added to Jazz Unplugged.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Delete Jazz Unplugged' }))
    expect(await screen.findByText('Jazz Unplugged deleted.')).toBeInTheDocument()
    expect(fetchMock.mock.calls.map((call) => call[1]?.method)).toEqual([
      undefined,
      'PUT',
      undefined,
      'POST',
      undefined,
      'DELETE',
      undefined,
    ])
  })
})
