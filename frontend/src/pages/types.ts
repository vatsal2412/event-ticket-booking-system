export interface EventRecord {
  id: string
  eventCode: string
  name: string
  venue: string
  category: 'concert' | 'conference' | 'sports' | 'theatre'
  dateTime: string
  ticketPrice: number
  seatsAvailable: number
}

export interface BookingRecord {
  id: string
  userId: string
  eventId: string
  tickets: number
  totalPrice: number
  bookedAt: string
  status: 'CONFIRMED' | 'CANCELLED'
  event: EventRecord
}
