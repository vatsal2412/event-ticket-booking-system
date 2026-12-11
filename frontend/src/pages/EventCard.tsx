import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { apiRequest, ApiError } from '../lib/api'
import { formatDateTime, isEventStarted } from '../lib/dates'
import type { EventRecord } from './types'

export function EventCard({
  event,
  token,
  onBooked,
}: {
  event: EventRecord
  token: string
  onBooked: (tickets: number) => void
}) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [tickets, setTickets] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const dialogRef = useRef<HTMLDivElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const started = isEventStarted(event.dateTime)

  useEffect(() => {
    if (!dialogOpen) return
    dialogRef.current?.querySelector<HTMLInputElement>('input')?.focus()

    return () => {
      openerRef.current?.focus()
      openerRef.current = null
    }
  }, [dialogOpen])

  function handleDialogKeyDown(keyboardEvent: KeyboardEvent<HTMLDivElement>) {
    if (keyboardEvent.key === 'Escape') {
      setDialogOpen(false)
      return
    }

    if (keyboardEvent.key !== 'Tab' || !dialogRef.current) return
    const focusable = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled])',
      ),
    )
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (keyboardEvent.shiftKey && document.activeElement === first) {
      keyboardEvent.preventDefault()
      last?.focus()
    } else if (!keyboardEvent.shiftKey && document.activeElement === last) {
      keyboardEvent.preventDefault()
      first?.focus()
    }
  }

  async function book(eventTarget: FormEvent<HTMLFormElement>) {
    eventTarget.preventDefault()
    if (tickets < 1 || tickets > event.seatsAvailable) {
      setError('Choose a ticket count within the available seats.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await apiRequest(`/events/${event.id}/book`, {
        method: 'POST',
        token,
        body: { tickets },
      })
      setDialogOpen(false)
      onBooked(tickets)
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Booking could not be completed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <article className="event-card">
      <div className="event-card-topline">
        <span className="category-chip">{event.category}</span>
        <span className="event-code">{event.eventCode}</span>
      </div>
      <h2>{event.name}</h2>
      <p className="event-venue">{event.venue}</p>
      <p className="event-date">{formatDateTime(event.dateTime)}</p>
      <div className="event-card-footer">
        <div>
          <strong className="event-price">${event.ticketPrice.toFixed(2)}</strong>
          <span className="event-seats">
            {event.seatsAvailable === 0
              ? 'Sold out'
              : `${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} left`}
          </span>
        </div>
        <button
          className="button button-primary"
          disabled={started || event.seatsAvailable === 0}
          onClick={(clickEvent) => {
            openerRef.current = clickEvent.currentTarget
            setDialogOpen(true)
          }}
          type="button"
        >
          {started ? 'Event started' : event.seatsAvailable === 0 ? 'Sold out' : 'Book tickets'}
        </button>
      </div>
      {dialogOpen && (
        <div
          aria-labelledby={`booking-title-${event.id}`}
          aria-modal="true"
          className="booking-dialog"
          onKeyDown={handleDialogKeyDown}
          ref={dialogRef}
          role="dialog"
          tabIndex={-1}
        >
          <form className="dialog-card" onSubmit={book}>
            <button
              aria-label="Close booking dialog"
              className="dialog-close"
              onClick={() => setDialogOpen(false)}
              type="button"
            >
              ×
            </button>
            <p className="eyebrow">RESERVE YOUR PLACE</p>
            <h2 id={`booking-title-${event.id}`}>Book {event.name}</h2>
            <label>
              Tickets
              <input
                max={event.seatsAvailable}
                min={1}
                onChange={(change) => setTickets(Number(change.target.value))}
                required
                type="number"
                value={tickets}
              />
            </label>
            <p className="dialog-total">Total: ${(event.ticketPrice * tickets).toFixed(2)}</p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="button button-primary" disabled={submitting} type="submit">
              {submitting ? 'Booking…' : 'Confirm booking'}
            </button>
          </form>
        </div>
      )}
    </article>
  )
}
