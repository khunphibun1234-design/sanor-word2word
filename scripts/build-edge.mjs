// Bundle the `pair` Edge Function (shared server rules + zod) into one file for Supabase.
// `npm:` imports stay external: the Supabase Edge Runtime (Deno) resolves them.
import { build } from 'esbuild';

await build({
  entryPoints: ['supabase/functions/pair/index.ts'],
  outfile: 'supabase/functions/pair/dist/index.js',
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  mainFields: ['module', 'main'],
  external: ['npm:*'],
  // zod is loaded by the Edge Runtime from npm (same version as the app), not bundled.
  plugins: [{ name: 'npm-zod', setup(b) { b.onResolve({ filter: /^zod$/ }, () => ({ path: 'npm:zod@4.6.7', external: true })); } }],
  legalComments: 'none',
  minify: true,
  charset: 'utf8',
  logLevel: 'info',
});
