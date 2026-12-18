// Inline build assets for a portable file that can be opened with no server.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const read = (path) => readFileSync(resolve('dist', path), 'utf8')
const dataUrl = (path, type) => 'data:' + type + ';base64,' + readFileSync(path).toString('base64')
const html = read('index.html')
  .replace(
    /<link rel="icon" href="([^"]+)" \/>/,
    (_, f) => '<link rel="icon" href="' + dataUrl(resolve('dist', f), 'image/svg+xml') + '"/>',
  )
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_, f) => {
    const css = read(f).replace(/url\(([^)]+)\)/g, (_, path) => {
      const src = path.replaceAll(/['"]/g, '')
      const mime = src.endsWith('.svg') ? 'image/svg+xml' : 'font/woff2'
      return 'url(' + dataUrl(resolve('dist/assets', src), mime) + ')'
    })
    return '<style>' + css + '</style>'
  })
  .replace(
    /<script type="module" crossorigin src="([^"]+)"><\/script>/,
    (_, f) => '<script type="module">' + read(f).replaceAll('</script', '<\\/script') + '</script>',
  )
mkdirSync('demo', { recursive: true })
writeFileSync('demo/RailBuddy.html', html)
