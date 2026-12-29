// Private browsing and storage quotas can disable persistence. Keep the UI usable in memory.
export function readStorage(key: string): unknown {
  try {
    const value = localStorage.getItem(key)
    return value === null ? null : JSON.parse(value)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // The current page retains React state even if storage is unavailable.
  }
}
