// Keep the original keys for standalone play. A shared browser can use several
// platform accounts, including separate room tabs for the same player.
let suffix = ''

export function useAccount(user) {
  suffix = user ? ':opy:' + user.id : ''
}

export function read(key, fallback = null, store = localStorage) {
  const value = store.getItem(key + suffix)
  return value == null ? fallback : JSON.parse(value)
}

export function write(key, value, store = localStorage) {
  if (value == null) store.removeItem(key + suffix)
  else store.setItem(key + suffix, JSON.stringify(value))
}
