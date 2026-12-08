const key = (id: number) => `rafal_dashboard_country:${id}`
const managedKey = (id: number) => `${key(id)}:managed`

function read(storage: 'sessionStorage' | 'localStorage', name: string) {
  try {
    return window[storage].getItem(name)
  } catch {
    return null
  }
}

export function readCountryPreferences(id: number) {
  return [read('sessionStorage', key(id)), read('localStorage', key(id))]
}

export function rememberCountry(id: number, code: string) {
  for (const storage of ['sessionStorage', 'localStorage'] as const) {
    try {
      window[storage].setItem(key(id), code)
    } catch {
      // Each preference is optional. The URL remains authoritative.
    }
  }
}

export function clearCountryTabPreference(id: number) {
  try {
    sessionStorage.removeItem(key(id))
  } catch {
    // The verified profile still determines access.
  }
}

export function previouslyManagedCountryAccess(id: number) {
  return read('localStorage', managedKey(id)) === '1'
}

export function rememberManagedCountryAccess(id: number) {
  try {
    localStorage.setItem(managedKey(id), '1')
  } catch {
    // The in-memory profile still protects the current session.
  }
}
