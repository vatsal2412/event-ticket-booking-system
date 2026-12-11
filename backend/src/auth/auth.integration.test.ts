import request from 'supertest'
import { PrismaClient } from '@prisma/client'
import { createApp } from '../app'

const prisma = new PrismaClient()

describe('Auth API', () => {
  beforeAll(async () => {
    await prisma.user.deleteMany()
  })

  afterAll(async () => {
    await prisma.user.deleteMany()
    await prisma.$disconnect()
  })

  it('registers and logs in a user', async () => {
    const registration = await request(createApp()).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'password1',
    })

    expect(registration.status).toBe(201)
    expect(registration.body).toMatchObject({
      user: {
        name: 'Test User',
        email: 'test@example.com',
        role: 'USER',
      },
    })

    const login = await request(createApp())
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'password1' })

    expect(login.status).toBe(200)
    expect(login.body.token).toEqual(expect.any(String))
  })

  it('rejects duplicate registration', async () => {
    const response = await request(createApp()).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'password1',
    })

    expect(response.status).toBe(409)
    expect(response.body.code).toBe('EMAIL_IN_USE')
  })

  it('rejects a missing bearer token and expired token', async () => {
    const missing = await request(createApp()).get('/api/events')
    expect(missing.status).toBe(401)

    const jwt = require('jsonwebtoken')
    const expired = jwt.sign(
      { sub: 'missing', email: 'missing@example.com', role: 'USER' },
      process.env.JWT_SECRET!,
      { expiresIn: -1 },
    )
    const response = await request(createApp())
      .get('/api/events')
      .set('Authorization', `Bearer ${expired}`)
    expect(response.status).toBe(401)
  })
})
