import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/useAuth'
import { ApiError, apiRequest } from '../lib/api'
import { EventCard } from './EventCard'
import type { EventRecord } from './types'

export function EventsPage() {
  const { token } = useAuth()
  const [events, setEvents] = useState<EventRecord[]>([])
  const [queryPath, setQueryPath] = useState('/events')
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true

    apiRequest<EventRecord[]>(queryPath, { token: token ?? undefined })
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
  }, [queryPath, refreshVersion, token])

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    const formData = new FormData(event.currentTarget)
    const params = new URLSearchParams()
    for (const key of ['name', 'venue', 'category', 'dateFrom', 'dateTo', 'minPrice', 'maxPrice']) {
      let value = String(formData.get(key) ?? '').trim()
      if (value && key === 'dateFrom' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        value = `${value}T00:00:00.000Z`
      }
      if (value && key === 'dateTo' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        value = `${value}T23:59:59.999Z`
      }
      if (value) params.set(key, value)
    }
    setNotice('')
    setError('')
    const nextPath = params.size ? `/events/search?${params.toString()}` : '/events'
    if (nextPath === queryPath) setRefreshVersion((version) => version + 1)
    setQueryPath(nextPath)
  }

  function resetSearch() {
    setError('')
    setLoading(true)
    if (queryPath === '/events') setRefreshVersion((version) => version + 1)
    setQueryPath('/events')
    setNotice('')
  }

  function handleBooked(tickets: number) {
    setNotice(`Booking confirmed — ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} reserved.`)
    setRefreshVersion((version) => version + 1)
  }

  return (
    <main className="page-shell">
      <section className="page-heading">
        <div>
          <p className="eyebrow">MAKE IT A NIGHT TO REMEMBER</p>
          <h1>Find your next experience</h1>
          <p>Discover live events worth looking forward to.</p>
        </div>
      </section>
      <form className="search-panel" onSubmit={search}>
        <label className="search-wide">
          Search events
          <input
            autoComplete="off"
            name="name"
            placeholder="Artist, team, or event"
            type="search"
          />
        </label>
        <label>
          Venue
          <input name="venue" placeholder="City or venue" />
        </label>
        <label>
          Category
          <select defaultValue="" name="category">
            <option value="">All categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
        </label>
        <label>
          From
          <input name="dateFrom" type="date" />
        </label>
        <label>
          To
          <input name="dateTo" type="date" />
        </label>
        <label>
          Min price
          <input min="0" name="minPrice" placeholder="$0" type="number" />
        </label>
        <label>
          Max price
          <input min="0" name="maxPrice" placeholder="Any" type="number" />
        </label>
        <div className="search-actions">
          <button className="button button-primary" type="submit">
            Search
          </button>
          <button className="button button-secondary" onClick={resetSearch} type="reset">
            Clear filters
          </button>
        </div>
      </form>
      {notice && (
        <p className="toast" role="status">
          {notice}
        </p>
      )}
      {loading ? (
        <p className="state-message" role="status">
          Loading events…
        </p>
      ) : error ? (
        <p className="state-message state-error" role="alert">
          {error}
        </p>
      ) : events.length === 0 ? (
        <div className="empty-state">
          <span aria-hidden="true" className="empty-icon">
            ✦
          </span>
          <h2>No events match those filters.</h2>
          <p>Try widening your search or clearing the filters.</p>
        </div>
      ) : (
        <section aria-label="Upcoming events" className="event-grid">
          {events.map((event) => (
            <EventCard event={event} key={event.id} onBooked={handleBooked} token={token ?? ''} />
          ))}
        </section>
      )}
    </main>
  )
}
