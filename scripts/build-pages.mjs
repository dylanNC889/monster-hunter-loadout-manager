// Feature 005 (FR-001, FR-002): build the static GitHub Pages site into out/.
//
// GitHub Pages serves files only, so the server-only parts (API routes, auth callbacks, server
// share links, middleware) are left out. To never touch the working copy, the build runs in a
// temporary copy of the repo with those paths deleted, then out/ is copied back.
//
// Usage: npm run build:pages   (PAGES_BASE_PATH overrides '/Monster-Hunter-Loadout-Manager')
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { spawnSync } from 'node:child_process';

export const SERVER_ONLY = [
  'app/api',
  'app/auth/callback',
  'app/auth/sign-out',
  'app/share',
  'middleware.ts',
];
const SKIP_TOP = new Set([
  'node_modules',
  '.next',
  'out',
  'test-results',
  'playwright-report',
  '.git',
]);

const root = process.cwd();
const work = mkdtempSync(join(tmpdir(), 'mhlm-pages-'));
try {
  cpSync(root, work, {
    recursive: true,
    filter: (src) => {
      const rel = relative(root, src);
      if (rel === '') return true;
      const name = rel.split(sep).pop();
      // Keep real env files out of a public static site.
      if (name.startsWith('.env') && name !== '.env.example') return false;
      return !SKIP_TOP.has(rel.split(sep)[0]);
    },
  });
  symlinkSync(join(root, 'node_modules'), join(work, 'node_modules'), 'dir');
  for (const p of SERVER_ONLY) {
    if (!existsSync(join(work, p)))
      throw new Error(`build-pages: expected ${p} to exist (update SERVER_ONLY)`);
    rmSync(join(work, p), { recursive: true });
  }
  const env = { ...process.env, PAGES_BUILD: '1', NEXT_TELEMETRY_DISABLED: '1' };
  // No backend on Pages: make sure no Supabase settings leak into the static build.
  for (const k of Object.keys(env)) if (k.includes('SUPABASE')) delete env[k];
  const next = join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
  const r = spawnSync(process.execPath, [next, 'build'], { cwd: work, stdio: 'inherit', env });
  if (r.status !== 0) process.exit(r.status ?? 1);
  rmSync(join(root, 'out'), { recursive: true, force: true });
  cpSync(join(work, 'out'), join(root, 'out'), { recursive: true });
  // Stop GitHub Pages running Jekyll, which would hide the _next/ folder.
  writeFileSync(join(root, 'out', '.nojekyll'), '');
  console.log(`build-pages: static site written to ${join(root, 'out')}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
