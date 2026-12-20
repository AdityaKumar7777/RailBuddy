// Schedule minutes are relative to midnight IST on the train's originating date.
export function defaultTransferDate(stops, offset, now = Date.now()) {
  const local = new Date(now + 330 * 60000)
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes()
  const departure = stops[0]?.dep
  const finish = stops.at(-1)?.arr
  // Match Schedule's "Check previous departure" window, including its delay allowance.
  const previous = Number.isFinite(departure) && Number.isFinite(finish) &&
    minutes < departure && minutes + 1440 >= departure && minutes + 1440 <= finish + 180
  local.setUTCDate(local.getUTCDate() + offset - (previous ? 1 : 0))
  return local.toISOString().slice(0, 10)
}
