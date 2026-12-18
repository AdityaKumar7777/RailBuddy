import { evaluate } from '../src/features/trains/evaluate.js'
const result = evaluate()
console.log('Synthetic New Delhi transfers, seed 42, n =', result.count)
console.table(result.rows)
console.log('Backup reachable in simulated outcome', result.reachable, 'of', result.offered, 'offered')
