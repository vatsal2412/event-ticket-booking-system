import { useEffect, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { ApiError, apiRequest } from '../lib/api'
import { formatDateTime, isEventStarted } from '../lib/dates'
import type { BookingRecord } from './types'

export function MyBookingsPage() {
  const { token } = useAuth()
  const [bookings, setBookings] = useState<BookingRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    apiRequest<BookingRecord[]>('/bookings/me', { token: token ?? undefined })
      .then((result) => {
        if (active) setBookings(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof ApiError ? cause.message : 'Bookings could not be loaded')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [token])

  async function cancelBooking(booking: BookingRecord) {
    setNotice('')
    setError('')
    try {
      const updated = await apiRequest<BookingRecord>(`/bookings/${booking.id}/cancel`, {
        method: 'POST',
        token: token ?? undefined,
      })
      setBookings((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      setNotice('Booking cancelled. Your seats are back in the event inventory.')
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Booking could not be cancelled')
    }
  }

  if (loading)
    return (
      <main className="page-shell">
        <p role="status">Loading your bookings…</p>
      </main>
    )
  if (error && bookings.length === 0) {
    return (
      <main className="page-shell">
        <p className="state-error" role="alert">
          {error}
        </p>
      </main>
    )
  }

  return (
    <main className="page-shell">
      <header className="page-heading">
        <div>
          <p className="eyebrow">YOUR PLANS, ALL IN ONE PLACE</p>
          <h1>My bookings</h1>
          <p>Keep track of every experience you have lined up.</p>
        </div>
      </header>
      {notice && (
        <p className="toast" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="state-error" role="alert">
          {error}
        </p>
      )}
      {bookings.length === 0 ? (
        <div className="empty-state">
          <span aria-hidden="true" className="empty-icon">
            ✦
          </span>
          <h2>No bookings yet</h2>
          <p>When you reserve a ticket, it will show up here.</p>
        </div>
      ) : (
        <section aria-label="Your bookings" className="booking-list">
          {bookings.map((booking) => {
            const cancellable =
              booking.status === 'CONFIRMED' && !isEventStarted(booking.event.dateTime)
            return (
              <article className="booking-card" key={booking.id}>
                <div className="booking-card-main">
                  <span className={`status-chip status-${booking.status.toLowerCase()}`}>
                    {booking.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
                  </span>
                  <h2>{booking.event.name}</h2>
                  <p>
                    {booking.event.venue} · {formatDateTime(booking.event.dateTime)}
                  </p>
                  <p>
                    {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} ·{' '}
                    <strong>${booking.totalPrice.toFixed(2)}</strong>
                  </p>
                  <p className="booking-reference">
                    Booked {formatDateTime(booking.bookedAt)} · Ref {booking.id.slice(-8)}
                  </p>
                </div>
                {cancellable && (
                  <button
                    className="button button-danger"
                    onClick={() => void cancelBooking(booking)}
                    type="button"
                  >
                    Cancel booking
                  </button>
                )}
              </article>
            )
          })}
        </section>
      )}
    </main>
  )
}
