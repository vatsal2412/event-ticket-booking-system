import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/useAuth'
import { ApiError, apiRequest } from '../lib/api'
import type { EventRecord } from './types'

interface EventForm {
  eventCode: string
  name: string
  venue: string
  category: EventRecord['category']
  dateTime: string
  ticketPrice: string
  seatsAvailable: string
}

const emptyForm: EventForm = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
}

function toLocalDateTime(value: string) {
  return new Date(value).toISOString().slice(0, 16)
}

export function AdminEventsPage() {
  const { token } = useAuth()
  const [events, setEvents] = useState<EventRecord[]>([])
  const [form, setForm] = useState<EventForm>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const fetchEvents = useCallback(
    () => apiRequest<EventRecord[]>('/events', { token: token ?? undefined }),
    [token],
  )

  async function loadEvents() {
    try {
      setEvents(await fetchEvents())
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Events could not be loaded')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    fetchEvents()
      .then((result) => {
        if (active) setEvents(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof ApiError ? cause.message : 'Events could not be loaded')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [fetchEvents])

  function updateField<Key extends keyof EventForm>(key: Key, value: EventForm[Key]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    const body = {
      eventCode: form.eventCode,
      name: form.name,
      venue: form.venue,
      category: form.category,
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number(form.seatsAvailable),
    }

    try {
      await apiRequest(editingId ? `/events/${editingId}` : '/events', {
        method: editingId ? 'PUT' : 'POST',
        token: token ?? undefined,
        body,
      })
      setNotice(editingId ? 'Event updated.' : 'Event created.')
      setForm(emptyForm)
      setEditingId(null)
      await loadEvents()
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Event could not be saved')
    } finally {
      setSaving(false)
    }
  }

  function editEvent(event: EventRecord) {
    setEditingId(event.id)
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toLocalDateTime(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
    })
    setNotice('')
    setError('')
  }

  async function deleteEvent(event: EventRecord) {
    setError('')
    setNotice('')
    try {
      await apiRequest<void>(`/events/${event.id}`, {
        method: 'DELETE',
        token: token ?? undefined,
      })
      setNotice(`${event.name} deleted.`)
      await loadEvents()
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Event could not be deleted')
    }
  }

  async function addSeats(event: EventRecord, formElement: HTMLFormElement) {
    const data = new FormData(formElement)
    const seats = Number(data.get('seats'))
    setError('')
    setNotice('')
    try {
      await apiRequest<EventRecord>(`/events/${event.id}/add-seats`, {
        method: 'POST',
        token: token ?? undefined,
        body: { seats },
      })
      setNotice(`Seats added to ${event.name}.`)
      await loadEvents()
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Seats could not be added')
    }
  }

  return (
    <main className="page-shell">
      <header className="page-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Manage events</h1>
          <p>Create, update, and maintain your event inventory.</p>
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
      <section aria-labelledby="event-form-heading" className="admin-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{editingId ? 'UPDATE DETAILS' : 'ADD TO THE CALENDAR'}</p>
            <h2 id="event-form-heading">{editingId ? 'Edit event' : 'Create an event'}</h2>
          </div>
          {editingId && (
            <button
              className="button button-secondary"
              onClick={() => {
                setEditingId(null)
                setForm(emptyForm)
              }}
              type="button"
            >
              Stop editing
            </button>
          )}
        </div>
        <form className="admin-event-form" onSubmit={submitEvent}>
          <label>
            Event code
            <input
              maxLength={64}
              onChange={(change) => updateField('eventCode', change.target.value)}
              required
              value={form.eventCode}
            />
          </label>
          <label>
            Event name
            <input
              maxLength={200}
              onChange={(change) => updateField('name', change.target.value)}
              required
              value={form.name}
            />
          </label>
          <label>
            Venue
            <input
              maxLength={200}
              onChange={(change) => updateField('venue', change.target.value)}
              required
              value={form.venue}
            />
          </label>
          <label>
            Category
            <select
              onChange={(change) =>
                updateField('category', change.target.value as EventRecord['category'])
              }
              value={form.category}
            >
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </label>
          <label>
            Date and time
            <input
              onChange={(change) => updateField('dateTime', change.target.value)}
              required
              type="datetime-local"
              value={form.dateTime}
            />
          </label>
          <label>
            Ticket price
            <input
              min="0"
              onChange={(change) => updateField('ticketPrice', change.target.value)}
              required
              step="0.01"
              type="number"
              value={form.ticketPrice}
            />
          </label>
          <label>
            Available seats
            <input
              min="0"
              onChange={(change) => updateField('seatsAvailable', change.target.value)}
              required
              step="1"
              type="number"
              value={form.seatsAvailable}
            />
          </label>
          <div className="form-actions">
            <button className="button button-primary" disabled={saving} type="submit">
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create event'}
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="inventory-heading" className="admin-inventory">
        <div className="section-heading">
          <div>
            <p className="eyebrow">UPCOMING INVENTORY</p>
            <h2 id="inventory-heading">Your events</h2>
          </div>
          <span className="inventory-count">{events.length} events</span>
        </div>
        {loading ? (
          <p role="status">Loading events…</p>
        ) : events.length === 0 ? (
          <div className="empty-state">
            <h3>No upcoming events</h3>
            <p>Create an event to add it to the calendar.</p>
          </div>
        ) : (
          <div className="admin-event-list">
            {events.map((event) => (
              <article className="admin-event-row" key={event.id}>
                <div className="admin-event-summary">
                  <span className="category-chip">{event.category}</span>
                  <h3>{event.name}</h3>
                  <p>
                    {event.eventCode} · {event.venue}
                  </p>
                  <p>
                    {event.seatsAvailable} seats · ${event.ticketPrice.toFixed(2)} per ticket
                  </p>
                </div>
                <div className="admin-event-actions">
                  <form
                    className="add-seats-form"
                    onSubmit={(submit) => {
                      submit.preventDefault()
                      void addSeats(event, submit.currentTarget)
                    }}
                  >
                    <label>
                      Additional seats for {event.name}
                      <input min="1" name="seats" required step="1" type="number" />
                    </label>
                    <button className="button button-secondary" type="submit">
                      Add seats
                    </button>
                  </form>
                  <div className="button-row">
                    <button
                      className="button button-secondary"
                      onClick={() => editEvent(event)}
                      type="button"
                    >
                      Edit {event.name}
                    </button>
                    <button
                      className="button button-danger"
                      onClick={() => void deleteEvent(event)}
                      type="button"
                    >
                      Delete {event.name}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
