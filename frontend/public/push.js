self.addEventListener('push', (event) => {
  const alert = event.data?.json()
  if (!alert) return
  event.waitUntil(
    self.registration.showNotification('RailBuddy demo · ' + alert.reason, {
      body: alert.text,
      tag: 'railbuddy-connection',
      icon: './icon.svg',
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow('./#trains'))
})
