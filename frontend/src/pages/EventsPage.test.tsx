import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EventsPage } from './EventsPage'
import { renderWithAuth } from '../test/renderWithAuth'

const futureEvent = {
  id: 'event-1',
  eventCode: 'JAZZ-1',
  name: 'Jazz Night',
  venue: 'Harbor Hall',
  category: 'concert',
  dateTime: '2045-06-15T19:00:00.000Z',
  ticketPrice: 40,
  seatsAvailable: 5,
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('EventsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('loads events, searches filters, and shows an empty state', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([futureEvent]))
      .mockResolvedValueOnce(jsonResponse([]))
    vi.stubGlobal('fetch', fetchMock)
    renderWithAuth(<EventsPage />)

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search events'), { target: { value: 'Jazz' } })
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2041-05-10' } })
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2041-05-11' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))

    expect(await screen.findByText('No events match those filters.')).toBeInTheDocument()
    const searchUrl = new URL(String(fetchMock.mock.calls[1][0]), 'http://localhost')
    expect(searchUrl.pathname).toBe('/api/events/search')
    expect(searchUrl.searchParams.get('name')).toBe('Jazz')
    expect(searchUrl.searchParams.get('dateFrom')).toBe('2041-05-10T00:00:00.000Z')
    expect(searchUrl.searchParams.get('dateTo')).toBe('2041-05-11T23:59:59.999Z')
  })

  it('books a selected number of tickets and disables unavailable events', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse([futureEvent, { ...futureEvent, id: 'sold-out', seatsAvailable: 0 }]),
      )
      .mockResolvedValueOnce(jsonResponse({ id: 'booking-1' }, 201))
      .mockResolvedValueOnce(jsonResponse([futureEvent]))
    vi.stubGlobal('fetch', fetchMock)
    renderWithAuth(<EventsPage />)

    expect(await screen.findByRole('button', { name: 'Sold out' })).toBeDisabled()
    fireEvent.click(await screen.findByRole('button', { name: 'Book tickets' }))
    fireEvent.change(screen.getByLabelText('Tickets'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Booking confirmed')
    expect(fetchMock.mock.calls[1][0]).toBe('/api/events/event-1/book')
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ body: JSON.stringify({ tickets: 2 }) })
  })

  it('shows a clear error state when loading events fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(jsonResponse({ code: 'INTERNAL_ERROR', message: 'Unavailable' }, 500)),
    )
    renderWithAuth(<EventsPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Unavailable')
    await waitFor(() => expect(screen.queryByText('Loading events…')).not.toBeInTheDocument())
  })

  it('disables booking for events that have already started', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse([{ ...futureEvent, dateTime: '2020-06-15T19:00:00.000Z' }]),
        ),
    )
    renderWithAuth(<EventsPage />)

    expect(await screen.findByRole('button', { name: 'Event started' })).toBeDisabled()
  })

  it('opens a labelled ticket dialog and closes it from the keyboard', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([futureEvent])))
    renderWithAuth(<EventsPage />)

    const openButton = await screen.findByRole('button', { name: 'Book tickets' })
    fireEvent.click(openButton)
    const dialog = screen.getByRole('dialog', { name: 'Book Jazz Night' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByLabelText('Tickets')).toHaveFocus()

    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(openButton).toHaveFocus()
  })
})
