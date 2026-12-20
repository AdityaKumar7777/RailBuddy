import { build } from 'esbuild'
for (const [entry, outfile] of [
  ['start', 'build/local.cjs'],
  ['local', 'build/middleware.cjs'],
  ['cloud', 'build/cloud/index.js'],
]) {
  await build({
    entryPoints: ['src/' + entry + '.ts'],
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'cjs',
    outfile,
    minify: false,
    logLevel: 'info',
  })
}
