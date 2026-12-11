export function isEventStarted(dateTime: string) {
  return Date.parse(dateTime) <= Date.now()
}

export function formatDateTime(dateTime: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(dateTime))
}
