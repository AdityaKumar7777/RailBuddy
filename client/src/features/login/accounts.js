// Public examples for the local prototype. No credentials are sent to a server.
export const accounts = {
  passenger: {
    label: 'Passenger',
    email: 'passenger@railbuddy.example',
    password: 'Journey24',
    home: 'trains',
  },
  admin: {
    label: 'Admin',
    email: 'admin@railbuddy.example',
    password: 'Dispatch24',
    home: 'admin',
  },
}

export function matchesAccount(role, email, password) {
  const account = accounts[role]
  return !!account && email.trim().toLowerCase() === account.email && password === account.password
}

export function permittedPage(role, page) {
  if (!role) return page === 'signup' ? 'signup' : 'login'
  if (role === 'admin') return 'admin'
  return ['trains', 'lockers', 'essentials', 'videos'].includes(page) ? page : 'trains'
}
