import { AuthService } from './auth.service'

describe('AuthService', () => {
  it('rejects registration with a password shorter than 8 characters', async () => {
    const service = new AuthService({
      findByEmail: jest.fn(),
      createUser: jest.fn(),
      hashPassword: jest.fn(),
      comparePassword: jest.fn(),
      signToken: jest.fn(),
    })

    await expect(
      service.register({
        name: 'Test User',
        email: 'test@example.com',
        password: 'short',
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    })
  })

  it('rejects duplicate email addresses', async () => {
    const service = new AuthService({
      findByEmail: jest.fn().mockResolvedValue({
        id: 'existing',
        name: 'Existing',
        email: 'test@example.com',
        passwordHash: 'hash',
        role: 'USER',
      }),
      createUser: jest.fn(),
      hashPassword: jest.fn(),
      comparePassword: jest.fn(),
      signToken: jest.fn(),
    })

    await expect(
      service.register({
        name: 'Test User',
        email: 'test@example.com',
        password: 'password1',
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'EMAIL_IN_USE',
    })
  })

  it('logs in a user and returns a signed JWT', async () => {
    const signToken = jest.fn().mockReturnValue('signed.jwt')
    const service = new AuthService({
      findByEmail: jest.fn().mockResolvedValue({
        id: 'user-1',
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: 'hash',
        role: 'USER',
      }),
      createUser: jest.fn(),
      hashPassword: jest.fn(),
      comparePassword: jest.fn().mockResolvedValue(true),
      signToken,
    })

    await expect(
      service.login({ email: 'test@example.com', password: 'password1' }),
    ).resolves.toEqual({
      token: 'signed.jwt',
      user: {
        id: 'user-1',
        name: 'Test User',
        email: 'test@example.com',
        role: 'USER',
      },
    })
  })

  it('rejects invalid login credentials', async () => {
    const service = new AuthService({
      findByEmail: jest.fn().mockResolvedValue(null),
      createUser: jest.fn(),
      hashPassword: jest.fn(),
      comparePassword: jest.fn(),
      signToken: jest.fn(),
    })

    await expect(
      service.login({ email: 'missing@example.com', password: 'password1' }),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
    })
  })
})
