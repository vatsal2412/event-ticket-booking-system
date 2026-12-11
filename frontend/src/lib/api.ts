const API_BASE_URL = import.meta.env.VITE_API_URL ?? '/api'

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  token?: string
  body?: unknown
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { token, body, headers: requestHeaders, ...requestOptions } = options
  const headers = new Headers(requestHeaders)

  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...requestOptions,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })

  if (response.status === 204) return undefined as T

  const isJson = response.headers.get('Content-Type')?.includes('application/json')
  const responseBody: unknown = isJson ? await response.json() : await response.text()

  if (!response.ok) {
    const errorBody =
      typeof responseBody === 'object' && responseBody !== null
        ? (responseBody as { message?: unknown; code?: unknown })
        : {}
    throw new ApiError(
      typeof errorBody.message === 'string' ? errorBody.message : 'The request failed',
      response.status,
      typeof errorBody.code === 'string' ? errorBody.code : 'REQUEST_FAILED',
    )
  }

  return responseBody as T
}
