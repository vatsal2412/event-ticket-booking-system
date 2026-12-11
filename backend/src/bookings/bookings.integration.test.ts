import { PrismaClient } from '@prisma/client'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { createApp } from '../app'

const prisma = new PrismaClient()
const app = createApp(prisma)
const jwtSecret = process.env.JWT_SECRET!
const adminToken = jwt.sign(
  { sub: 'booking-admin', email: 'booking-admin@example.com', role: 'ADMIN' },
  jwtSecret,
  { expiresIn: '1h' },
)

let userToken: string
let userId: string
let otherUserToken: string
let otherUserId: string
const createdEventIds = new Set<string>()

async function createEvent(seatsAvailable: number, dateTime = '2045-06-15T19:00:00.000Z') {
  const response = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      eventCode: `BOOKING-${Date.now()}-${Math.random()}`,
      name: 'Booking Test Event',
      venue: 'Booking Test Venue',
      category: 'concert',
      dateTime,
      ticketPrice: 40,
      seatsAvailable,
    })
  expect(response.status).toBe(201)
  const event = response.body as { id: string; seatsAvailable: number }
  createdEventIds.add(event.id)
  return event
}

async function getEvent(id: string) {
  const response = await request(app).get('/api/events').set('Authorization', `Bearer ${userToken}`)
  return response.body.find((event: { id: string }) => event.id === id)
}

describe('Booking API', () => {
  beforeAll(async () => {
    const registration = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Booking User',
        email: `booking-${Date.now()}@example.com`,
        password: 'password1',
      })
    const otherRegistration = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Other Booking User',
        email: `other-booking-${Date.now()}@example.com`,
        password: 'password1',
      })
    expect(registration.status).toBe(201)
    expect(otherRegistration.status).toBe(201)
    userToken = registration.body.token as string
    userId = registration.body.user.id as string
    otherUserToken = otherRegistration.body.token as string
    otherUserId = otherRegistration.body.user.id as string
  })

  afterAll(async () => {
    const eventIds = [...createdEventIds]
    await prisma.booking.deleteMany({ where: { eventId: { in: eventIds } } })
    await prisma.event.deleteMany({ where: { id: { in: eventIds } } })
    if (userId) await prisma.user.delete({ where: { id: userId } })
    if (otherUserId) await prisma.user.delete({ where: { id: otherUserId } })
    await prisma.$disconnect()
  })

  it('creates a booking and decrements event seats', async () => {
    const event = await createEvent(5)
    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })

    expect(response.status).toBe(201)
    expect(response.body).toMatchObject({
      eventId: event.id,
      tickets: 2,
      totalPrice: 80,
      status: 'CONFIRMED',
    })
    expect(response.body.bookedAt).toEqual(expect.any(String))
    expect((await getEvent(event.id)).seatsAvailable).toBe(3)
  })

  it('allows booking exactly the remaining number of seats', async () => {
    const event = await createEvent(2)
    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })

    expect(response.status).toBe(201)
    expect((await getEvent(event.id)).seatsAvailable).toBe(0)
  })

  it.each([
    ['zero', 0, 400],
    ['negative', -1, 400],
    ['fractional', 1.5, 400],
    ['string', 'abc', 400],
    ['more than available', 6, 409],
  ])('does not change seats when ticket count is %s', async (_label, tickets, status) => {
    const event = await createEvent(5)
    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets })

    expect(response.status).toBe(status)
    expect((await getEvent(event.id)).seatsAvailable).toBe(5)
  })

  it('does not allow bookings for past events', async () => {
    const event = await createEvent(5, '2020-06-15T19:00:00.000Z')
    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })

    expect(response.status).toBe(409)
    expect(response.body.code).toBe('EVENT_ALREADY_STARTED')
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(
      5,
    )
  })

  it('allows admins to add seats and rejects non-admin access', async () => {
    const event = await createEvent(5)
    const forbidden = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 3 })
    expect(forbidden.status).toBe(403)

    const added = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 3 })
    expect(added.status).toBe(200)
    expect(added.body.seatsAvailable).toBe(8)

    const invalid = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 1.5 })
    expect(invalid.status).toBe(400)
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(
      8,
    )
  })

  it('prevents concurrent bookings from overselling the last seat', async () => {
    const event = await createEvent(1)
    const book = () =>
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 })

    const responses = await Promise.all([book(), book()])
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409])
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(
      0,
    )
  })

  it('lists only the authenticated user bookings with event details', async () => {
    const event = await createEvent(5)
    const ownBooking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })
    const otherBooking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${otherUserToken}`)
      .send({ tickets: 1 })

    expect(ownBooking.status).toBe(201)
    expect(otherBooking.status).toBe(201)

    const response = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`)

    expect(response.status).toBe(200)
    const bookingsForEvent = response.body.filter(
      (item: { eventId: string }) => item.eventId === event.id,
    )
    expect(bookingsForEvent).toHaveLength(1)
    expect(bookingsForEvent[0]).toMatchObject({
      id: ownBooking.body.id,
      userId,
      eventId: event.id,
      tickets: 2,
      totalPrice: 80,
      status: 'CONFIRMED',
      event: { id: event.id, name: 'Booking Test Event' },
    })
    expect(bookingsForEvent.map((item: { id: string }) => item.id)).not.toContain(
      otherBooking.body.id,
    )
  })

  it('cancels only the owner booking before the event and restores seats once', async () => {
    const event = await createEvent(5)
    const booking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })
    expect(booking.status).toBe(201)

    const notOwner = await request(app)
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`)
    expect(notOwner.status).toBe(403)

    const cancelled = await request(app)
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
    expect(cancelled.status).toBe(200)
    expect(cancelled.body.status).toBe('CANCELLED')
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(
      5,
    )

    const repeated = await request(app)
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
    expect(repeated.status).toBe(409)
    expect(repeated.body.code).toBe('BOOKING_NOT_CANCELLABLE')
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(
      5,
    )
  })

  it('rejects cancellation after the event starts without restoring seats', async () => {
    const event = await createEvent(5)
    const booking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })
    expect(booking.status).toBe(201)
    await prisma.event.update({
      where: { id: event.id },
      data: { dateTime: new Date('2020-06-15T19:00:00.000Z') },
    })

    const response = await request(app)
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
    expect(response.status).toBe(409)
    expect(response.body.code).toBe('EVENT_ALREADY_STARTED')
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(
      3,
    )
  })

  it('restores seats only once when cancellation requests race', async () => {
    const event = await createEvent(5)
    const booking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })
    expect(booking.status).toBe(201)

    const cancel = () =>
      request(app)
        .post(`/api/bookings/${booking.body.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`)
    const responses = await Promise.all([cancel(), cancel()])

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409])
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(
      5,
    )
  })
})
