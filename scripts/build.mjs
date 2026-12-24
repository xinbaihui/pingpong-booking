import { build } from 'esbuild'
import { cp, mkdir, readdir, rm } from 'node:fs/promises'
import { join, relative } from 'node:path'
const source = 'miniprogram',
  out = 'dist/miniprogram'
const entries = []
async function visit(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, item.name)
    if (item.isDirectory()) await visit(path)
    else if (path.endsWith('.ts')) entries.push(path)
    else await cp(path, join(out, relative(source, path)))
  }
}
await rm(out, { recursive: true, force: true })
await mkdir(out, { recursive: true })
await visit(source)
await build({
  entryPoints: entries,
  outdir: out,
  outbase: source,
  bundle: true,
  platform: 'neutral',
  format: 'cjs',
  target: 'es2018',
})
