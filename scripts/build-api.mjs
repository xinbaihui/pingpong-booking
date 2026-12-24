import { build } from 'esbuild'

await build({
  stdin: {
    contents:
      "export * from './miniprogram/utils/venue-time'; export {courts,slotCount} from './shared/schedule'",
    resolveDir: process.cwd(),
  },
  outfile: 'cloudfunctions/booking/venue.js',
  bundle: true,
  platform: 'node',
  format: 'cjs',
})
