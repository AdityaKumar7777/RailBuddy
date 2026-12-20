import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

// Fingerprint the application shell after Vite has resolved asset names.
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((item) => item.isFile() && item.name !== 'sw.js')
  .map((item) => (item.parentPath + '/' + item.name).replaceAll('\\', '/').slice(5))
const hash = createHash('sha256')
for (const file of files.sort()) hash.update(readFileSync('dist/' + file))
const cache = 'railbuddy-' + hash.digest('hex').slice(0, 14)
writeFileSync(
  'dist/sw.js',
  `
importScripts('./push.js')
const current='${cache}'
const files=${JSON.stringify(files)}
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(current).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(names=>Promise.all(names
    .filter(name=>name.startsWith('railbuddy-') && name!==current)
    .map(name=>caches.delete(name)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET' || !request.url.startsWith(self.registration.scope))return
  const path=request.url.slice(self.registration.scope.length).split(/[?#]/)[0] || 'index.html'
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).catch(()=>caches.open(current).then(cache=>cache.match('./index.html'))))
    return
  }
  if(!files.includes(path))return
  event.respondWith(caches.open(current).then(cache=>cache.match(path)).then(response=>response || fetch(request)))
})
`,
)
