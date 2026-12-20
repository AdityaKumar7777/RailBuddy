import { local } from './local'
const m = local(process.env.RAILBUDDY_DATA || '.railbuddy-data')
import { createServer } from 'node:http'
const server = createServer((req, res) => m.handle(req, res, () => res.writeHead(404).end()))
server.listen(Number(process.env.PORT || 8787), '127.0.0.1', () =>
  console.log(
    'RailBuddy API at http://127.0.0.1:' + String(process.env.PORT || 8787) + '/api/v1/health',
  ),
)
