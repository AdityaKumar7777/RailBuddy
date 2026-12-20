export const stations = [
  ['NDLS', 'New Delhi'],
  ['CNB', 'Kanpur Central'],
  ['LKO', 'Lucknow'],
  ['AGC', 'Agra Cantt'],
  ['PRYJ', 'Prayagraj'],
  ['BPL', 'Bhopal'],
  ['JP', 'Jaipur'],
  ['DDU', 'Pt. Deen Dayal'],
  ['BSB', 'Varanasi'],
  ['PNBE', 'Patna'],
  ['HWH', 'Howrah'],
  ['CSMT', 'Mumbai CSMT'],
].map(([code, name]) => ({ code, name }))

export const station = (code) => stations.find((s) => s.code === code)
export const two = (n) => String(n).padStart(2, '0')
export const time = (minutes) => two(Math.floor(minutes / 60) % 24) + ':' + two(minutes % 60)
export const simulatedTrain = '12002'
