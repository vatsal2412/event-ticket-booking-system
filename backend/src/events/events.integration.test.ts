import { PrismaClient } from '@prisma/client'
import type { AuthRole } from '../auth/auth.types'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { createApp } from '../app'

const prisma = new PrismaClient()
const app = createApp(prisma)
const jwtSecret = process.env.JWT_SECRET!

function token(role: AuthRole) {
  return jwt.sign(
    { sub: `${role.toLowerCase()}-test`, email: `${role.toLowerCase()}@example.com`, role },
    jwtSecret,
    { expiresIn: '1h' },
  )
}

function eventInput(eventCode: string) {
  return {
    eventCode,
    name: 'Test Concert',
    venue: 'Test Venue',
    category: 'concert',
    dateTime: '2030-06-15T19:00:00.000Z',
    ticketPrice: 75.5,
    seatsAvailable: 100,
  }
}

describe('Events API', () => {
  const adminToken = token('ADMIN')
  const userToken = token('USER')

  async function createEvent(input: ReturnType<typeof eventInput>) {
    const response = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(input)
    expect(response.status).toBe(201)
    return response.body as { id: string; eventCode: string }
  }

  async function deleteEvents(events: Array<{ id: string }>) {
    await Promise.all(events.map((event) => prisma.event.delete({ where: { id: event.id } })))
  }

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it('requires authentication to list events', async () => {
    const response = await request(app).get('/api/events')
    expect(response.status).toBe(401)
  })

  it('allows admins to create, list, update, and delete events', async () => {
    const eventCode = `CRUD-${Date.now()}`
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput(eventCode))

    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({
      eventCode,
      name: 'Test Concert',
      category: 'concert',
      ticketPrice: 75.5,
      seatsAvailable: 100,
    })

    const listed = await request(app).get('/api/events').set('Authorization', `Bearer ${userToken}`)
    expect(listed.status).toBe(200)
    expect(listed.body).toEqual(expect.arrayContaining([expect.objectContaining({ eventCode })]))

    const updated = await request(app)
      .put(`/api/events/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Concert' })
    expect(updated.status).toBe(200)
    expect(updated.body.name).toBe('Updated Concert')

    const deleted = await request(app)
      .delete(`/api/events/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
    expect(deleted.status).toBe(204)
  })

  it('rejects event creation by non-admin users', async () => {
    const adminCreated = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput(`GUARD-${Date.now()}`))
    expect(adminCreated.status).toBe(201)

    const response = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(eventInput(`USER-${Date.now()}`))

    expect(response.status).toBe(403)
    expect(response.body.code).toBe('FORBIDDEN')

    const updateResponse = await request(app)
      .put(`/api/events/${adminCreated.body.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Unauthorized Update' })
    expect(updateResponse.status).toBe(403)

    const deleteResponse = await request(app)
      .delete(`/api/events/${adminCreated.body.id}`)
      .set('Authorization', `Bearer ${userToken}`)
    expect(deleteResponse.status).toBe(403)

    await request(app)
      .delete(`/api/events/${adminCreated.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
  })

  it('rejects duplicate event codes on create and update', async () => {
    const code = `DUPLICATE-${Date.now()}`
    const first = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput(code))
    const second = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput(`${code}-SECOND`))

    expect(first.status).toBe(201)
    expect(second.status).toBe(201)

    const duplicateCreate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput(code))
    expect(duplicateCreate.status).toBe(409)
    expect(duplicateCreate.body.code).toBe('EVENT_CODE_IN_USE')

    const duplicateUpdate = await request(app)
      .put(`/api/events/${second.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: code })
    expect(duplicateUpdate.status).toBe(409)
    expect(duplicateUpdate.body.code).toBe('EVENT_CODE_IN_USE')

    const unchanged = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
    expect(unchanged.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: second.body.id, eventCode: `${code}-SECOND` }),
      ]),
    )

    await request(app)
      .delete(`/api/events/${first.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
    await request(app)
      .delete(`/api/events/${second.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
  })

  it('rejects invalid event fields', async () => {
    const response = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...eventInput(`INVALID-${Date.now()}`), category: 'festival' })

    expect(response.status).toBe(400)
    expect(response.body.code).toBe('VALIDATION_ERROR')
  })

  it('lists only upcoming events in date order', async () => {
    const events = await Promise.all([
      createEvent({
        ...eventInput(`UPCOMING-LATE-${Date.now()}`),
        dateTime: '2040-09-10T19:00:00.000Z',
      }),
      createEvent({
        ...eventInput(`UPCOMING-EARLY-${Date.now()}`),
        dateTime: '2040-03-10T19:00:00.000Z',
      }),
      createEvent({
        ...eventInput(`PAST-${Date.now()}`),
        dateTime: '2020-03-10T19:00:00.000Z',
      }),
    ])

    try {
      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
      expect(response.status).toBe(200)
      const listedIds = response.body.map((event: { id: string }) => event.id)
      expect(listedIds).toContain(events[0].id)
      expect(listedIds).toContain(events[1].id)
      expect(listedIds).not.toContain(events[2].id)
      expect(listedIds.indexOf(events[1].id)).toBeLessThan(listedIds.indexOf(events[0].id))
    } finally {
      await deleteEvents(events)
    }
  })

  it('searches upcoming events by name, venue, category, inclusive date and price bounds', async () => {
    const matching = await createEvent({
      ...eventInput(`SEARCH-MATCH-${Date.now()}`),
      name: 'Jazz Night',
      venue: 'Harbor Hall',
      category: 'concert',
      dateTime: '2041-05-10T19:00:00.000Z',
      ticketPrice: 75,
    })
    const wrongCategory = await createEvent({
      ...eventInput(`SEARCH-CATEGORY-${Date.now()}`),
      name: 'Jazz Night',
      venue: 'Harbor Hall',
      category: 'theatre',
      dateTime: '2041-05-10T19:00:00.000Z',
      ticketPrice: 75,
    })
    const outsidePrice = await createEvent({
      ...eventInput(`SEARCH-PRICE-${Date.now()}`),
      name: 'Jazz Night',
      venue: 'Harbor Hall',
      category: 'concert',
      dateTime: '2041-05-10T19:00:00.000Z',
      ticketPrice: 75.01,
    })
    const outsideDate = await createEvent({
      ...eventInput(`SEARCH-DATE-${Date.now()}`),
      name: 'Jazz Night',
      venue: 'Harbor Hall',
      category: 'concert',
      dateTime: '2041-05-11T00:00:00.000Z',
      ticketPrice: 75,
    })
    const past = await createEvent({
      ...eventInput(`SEARCH-PAST-${Date.now()}`),
      name: 'Jazz Night',
      venue: 'Harbor Hall',
      category: 'concert',
      dateTime: '2020-05-10T19:00:00.000Z',
      ticketPrice: 75,
    })

    try {
      const response = await request(app)
        .get('/api/events/search')
        .set('Authorization', `Bearer ${userToken}`)
        .query({
          name: 'Jazz',
          venue: 'Harbor',
          category: 'concert',
          dateFrom: '2041-05-10T00:00:00.000Z',
          dateTo: '2041-05-10T23:59:59.999Z',
          minPrice: 75,
          maxPrice: 75,
        })

      expect(response.status).toBe(200)
      expect(response.body.map((event: { id: string }) => event.id)).toEqual([matching.id])
      expect(response.body.map((event: { id: string }) => event.id)).not.toEqual(
        expect.arrayContaining([wrongCategory.id, outsidePrice.id, outsideDate.id, past.id]),
      )
    } finally {
      await deleteEvents([matching, wrongCategory, outsidePrice, outsideDate, past])
    }
  })

  it('requires authentication and validates search filters', async () => {
    const unauthenticated = await request(app).get('/api/events/search')
    expect(unauthenticated.status).toBe(401)

    const invalidCategory = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`)
      .query({ category: 'festival' })
    expect(invalidCategory.status).toBe(400)
    expect(invalidCategory.body.code).toBe('VALIDATION_ERROR')

    const invalidRange = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`)
      .query({ minPrice: 100, maxPrice: 20 })
    expect(invalidRange.status).toBe(400)
    expect(invalidRange.body.code).toBe('VALIDATION_ERROR')
  })
})
