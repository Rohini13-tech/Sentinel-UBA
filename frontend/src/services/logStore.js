// Session log of real API calls made by this UI (the backend exposes no log endpoint).
let entries = []
const subs = new Set()
export const logStore = {
  add(level, service, message, status) {
    entries = [{ id: entries.length + 1, ts: new Date().toISOString(), level, service, message, status }, ...entries].slice(0, 500)
    subs.forEach((f) => f())
  },
  get: () => entries,
  subscribe: (f) => { subs.add(f); return () => subs.delete(f) },
}
